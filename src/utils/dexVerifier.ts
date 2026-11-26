import crypto from 'node:crypto';
import { adler32 } from './androidBinary.ts';
import { compareMutf8 } from './dexAssembler.ts';

export interface DexVerificationReport {
  valid: boolean;
  errors: string[];
  stringCount: number;
  typeCount: number;
  protoCount: number;
  fieldCount: number;
  methodCount: number;
  classCount: number;
  codeItemCount: number;
  classNames: string[];
}

function readUleb128(buf: Uint8Array, pos: { off: number }): number {
  let result = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos.off++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7;
  }
  return result >>> 0;
}

function readSleb128(buf: Uint8Array, pos: { off: number }): number {
  let result = 0;
  let shift = 0;
  let b: number;
  do {
    b = buf[pos.off++];
    result |= (b & 0x7f) << shift;
    shift += 7;
  } while ((b & 0x80) !== 0);
  if (shift < 32 && (b & 0x40) !== 0) {
    result |= -(1 << shift);
  }
  return result | 0;
}

const KNOWN_INTERFACES = new Set([
  'Landroid/content/SharedPreferences;',
  'Landroid/content/SharedPreferences$Editor;',
  'Landroid/view/inputmethod/InputConnection;',
  'Landroid/view/View$OnClickListener;',
  'Landroid/speech/RecognitionListener;',
  'Ljava/lang/CharSequence;',
  'Landroid/text/Editable;',
  'Ljava/lang/Runnable;',
  'Ljava/security/interfaces/ECPublicKey;',
  'Ljava/security/Key;',
  'Ljava/security/PublicKey;',
  'Ljava/security/PrivateKey;',
]);

// Instruction word width lookup for Dalvik opcodes emitted by DexBuilder
function instrWordWidth(op: number): number {
  if (op === 0x00 || op === 0x0e) return 1; // nop, return-void
  if (
    op === 0x01 || op === 0x07 || op === 0x0a || op === 0x0c || op === 0x0d ||
    op === 0x0f || op === 0x11 || op === 0x12 || op === 0x21 || op === 0x27 ||
    op === 0x82 || op === 0x87 || op === 0x8d
  ) {
    return 1;
  }
  if (
    op === 0x02 || op === 0x08 || op === 0x13 || op === 0x15 || op === 0x1a ||
    op === 0x1c || op === 0x1f || op === 0x20 || op === 0x22 || op === 0x23 ||
    op === 0x29 || (op >= 0x32 && op <= 0x3d) || (op >= 0x44 && op <= 0x50) ||
    (op >= 0x52 && op <= 0x6a) || (op >= 0x90 && op <= 0xb0) || (op >= 0xd8 && op <= 0xe2)
  ) {
    return 2;
  }
  if (op === 0x14 || (op >= 0x6e && op <= 0x72) || (op >= 0x74 && op <= 0x78)) {
    return 3;
  }
  return -1;
}

export function verifyDexBytecode(dex: Uint8Array): DexVerificationReport {
  const errors: string[] = [];
  const dv = new DataView(dex.buffer, dex.byteOffset, dex.byteLength);

  const magic = new TextDecoder().decode(dex.subarray(0, 8));
  if (magic !== 'dex\n035\0') {
    errors.push(`Invalid DEX magic: ${JSON.stringify(magic)}`);
  }

  const fileSize = dv.getUint32(32, true);
  if (fileSize !== dex.length) {
    errors.push(`Header file_size (${fileSize}) != actual (${dex.length})`);
  }

  const expectedChecksum = adler32(dex.subarray(12));
  if (dv.getUint32(8, true) !== expectedChecksum) {
    errors.push('Adler-32 checksum mismatch');
  }

  const expectedSha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
  if (!Buffer.from(dex.subarray(12, 32)).equals(expectedSha1)) {
    errors.push('SHA-1 signature mismatch');
  }

  const mapOff = dv.getUint32(52, true);
  const strSize = dv.getUint32(56, true);
  const strOff = dv.getUint32(60, true);
  const typeSize = dv.getUint32(64, true);
  const typeOff = dv.getUint32(68, true);
  const protoSize = dv.getUint32(72, true);
  const protoOff = dv.getUint32(76, true);
  const fieldSize = dv.getUint32(80, true);
  const fieldOff = dv.getUint32(84, true);
  const methodSize = dv.getUint32(88, true);
  const methodOff = dv.getUint32(92, true);
  const classSize = dv.getUint32(96, true);
  const classOff = dv.getUint32(100, true);

  if (mapOff % 4 !== 0 || mapOff >= dex.length) {
    errors.push(`Invalid map_off: ${mapOff}`);
  }

  // Verify strings & MUTF-8 strict ascending order
  const stringBytes: Uint8Array[] = [];
  const strings: string[] = [];
  let prevMutf8: Uint8Array | null = null;
  for (let i = 0; i < strSize; i++) {
    const off = dv.getUint32(strOff + i * 4, true);
    const pos = { off };
    readUleb128(dex, pos); // utf16_size
    const start = pos.off;
    while (pos.off < dex.length && dex[pos.off] !== 0) pos.off++;
    const raw = dex.subarray(start, pos.off);
    stringBytes.push(raw);
    strings.push(new TextDecoder().decode(raw));
    if (prevMutf8 && compareMutf8(prevMutf8, raw) >= 0) {
      errors.push(`String table not strictly sorted at index ${i}`);
      break;
    }
    prevMutf8 = raw;
  }

  // Verify types sorted ascending by string index
  const types: string[] = [];
  let prevStrIdx = -1;
  for (let i = 0; i < typeSize; i++) {
    const sIdx = dv.getUint32(typeOff + i * 4, true);
    if (sIdx <= prevStrIdx) {
      errors.push(`Type table not strictly sorted at index ${i}`);
      break;
    }
    prevStrIdx = sIdx;
    types.push(strings[sIdx]);
  }

  // Verify protos sorted ascending by (return_type_idx, parameters_off)
  let prevProtoRet = -1;
  let prevProtoParamsOff = -1;
  for (let i = 0; i < protoSize; i++) {
    const base = protoOff + i * 12;
    const retIdx = dv.getUint32(base + 4, true);
    const paramsOff = dv.getUint32(base + 8, true);
    if (retIdx < prevProtoRet || (retIdx === prevProtoRet && paramsOff < prevProtoParamsOff)) {
      errors.push(`Proto table not sorted at index ${i}`);
      break;
    }
    prevProtoRet = retIdx;
    prevProtoParamsOff = paramsOff;
  }

  // Verify fields sorted ascending by (class_idx, name_idx, type_idx)
  let prevFCls = -1;
  let prevFName = -1;
  let prevFType = -1;
  for (let i = 0; i < fieldSize; i++) {
    const base = fieldOff + i * 8;
    const fCls = dv.getUint16(base, true);
    const fType = dv.getUint16(base + 2, true);
    const fName = dv.getUint32(base + 4, true);
    if (
      fCls < prevFCls ||
      (fCls === prevFCls && (fName < prevFName || (fName === prevFName && fType <= prevFType)))
    ) {
      errors.push(`Field table not strictly sorted at index ${i}`);
      break;
    }
    prevFCls = fCls;
    prevFName = fName;
    prevFType = fType;
  }

  // Verify protos & methods (methods sorted ascending by class_idx, name_idx, proto_idx)
  const methods: Array<{ owner: string; name: string; ret: string; paramCount: number }> = [];
  let prevMCls = -1;
  let prevMName = -1;
  let prevMProto = -1;
  for (let i = 0; i < methodSize; i++) {
    const base = methodOff + i * 8;
    const clsIdx = dv.getUint16(base, true);
    const protoIdx = dv.getUint16(base + 2, true);
    const nameIdx = dv.getUint32(base + 4, true);
    if (
      clsIdx < prevMCls ||
      (clsIdx === prevMCls && (nameIdx < prevMName || (nameIdx === prevMName && protoIdx <= prevMProto)))
    ) {
      errors.push(`Method table not strictly sorted at index ${i}`);
      break;
    }
    prevMCls = clsIdx;
    prevMName = nameIdx;
    prevMProto = protoIdx;

    const protoBase = protoOff + protoIdx * 12;
    const retIdx = dv.getUint32(protoBase + 4, true);
    const paramsOff = dv.getUint32(protoBase + 8, true);
    const paramCount = paramsOff ? dv.getUint32(paramsOff, true) : 0;
    methods.push({
      owner: types[clsIdx],
      name: strings[nameIdx],
      ret: types[retIdx],
      paramCount,
    });
  }

  // Verify class defs & disassemble every code_item
  const classNames: string[] = [];
  let codeItemCount = 0;

  for (let c = 0; c < classSize; c++) {
    const base = classOff + c * 32;
    const clsIdx = dv.getUint32(base, true);
    const className = types[clsIdx];
    classNames.push(className);
    const classDataOff = dv.getUint32(base + 24, true);
    if (!classDataOff) continue;

    const pos = { off: classDataOff };
    const sfSize = readUleb128(dex, pos);
    const ifSize = readUleb128(dex, pos);
    const dmSize = readUleb128(dex, pos);
    const vmSize = readUleb128(dex, pos);
    for (let i = 0; i < sfSize + ifSize; i++) {
      readUleb128(dex, pos);
      readUleb128(dex, pos);
    }

    let prevMethodIdx = 0;
    for (let section = 0; section < 2; section++) {
      prevMethodIdx = 0;
      const count = section === 0 ? dmSize : vmSize;
      for (let m = 0; m < count; m++) {
        const diff = readUleb128(dex, pos);
        const mIdx = m === 0 ? diff : prevMethodIdx + diff;
        prevMethodIdx = mIdx;
        readUleb128(dex, pos); // access_flags
        const codeOff = readUleb128(dex, pos);
        if (!codeOff) continue;
        codeItemCount++;

        if (codeOff % 4 !== 0) {
          errors.push(`Unaligned code_item for ${className}.${methods[mIdx]?.name}`);
        }
        const regsSize = dv.getUint16(codeOff, true);
        const insSize = dv.getUint16(codeOff + 2, true);
        const outsSize = dv.getUint16(codeOff + 4, true);
        const triesSize = dv.getUint16(codeOff + 6, true);
        const insnsSize = dv.getUint32(codeOff + 12, true);
        const insnsBase = codeOff + 16;

        if (insSize > regsSize) {
          errors.push(`${className}.${methods[mIdx]?.name}: insSize (${insSize}) > regsSize (${regsSize})`);
        }

        // Decode instructions, collect boundaries, branch targets, and fallthrough predecessors
        const boundaries = new Set<number>();
        const prevInsnOpAtEnd = new Map<number, number>();
        const branchTargets = new Set<number>();
        let pc = 0;
        while (pc < insnsSize) {
          boundaries.add(pc);
          const w0 = dv.getUint16(insnsBase + pc * 2, true);
          const op = w0 & 0xff;
          const width = instrWordWidth(op);
          if (width <= 0 || pc + width > insnsSize) {
            errors.push(`${className}.${methods[mIdx]?.name}: Unknown/truncated opcode 0x${op.toString(16)} at pc=${pc}`);
            break;
          }

          // Check 4-bit register bounds for common 1-word/2-word formats
          if (
            op === 0x0a || op === 0x0c || op === 0x0d || op === 0x0f || op === 0x11 ||
            op === 0x13 || op === 0x14 || op === 0x15 || op === 0x1a || op === 0x1c ||
            op === 0x1f || op === 0x22 || op === 0x27 || (op >= 0x38 && op <= 0x3d)
          ) {
            const vA = (w0 >> 8) & 0xff;
            if (vA >= regsSize) {
              errors.push(`${className}.${methods[mIdx]?.name}: Register v${vA} >= regsSize (${regsSize}) at pc=${pc}`);
            }
          }

          // Check branch targets
          if (op === 0x29 || (op >= 0x32 && op <= 0x3d)) {
            const relRaw = dv.getInt16(insnsBase + (pc + 1) * 2, true);
            const target = pc + relRaw;
            if (target < 0 || target >= insnsSize) {
              errors.push(`${className}.${methods[mIdx]?.name}: Branch out of bounds at pc=${pc} -> ${target}`);
            } else {
              branchTargets.add(target);
            }
          }

          // Check invoke arg counts, register bounds, & virtual vs interface consistency
          if ((op >= 0x6e && op <= 0x72) || (op >= 0x74 && op <= 0x78)) {
            const refIdx = dv.getUint16(insnsBase + (pc + 1) * 2, true);
            const w2 = dv.getUint16(insnsBase + (pc + 2) * 2, true);
            const isRange = op >= 0x74;
            const argCount = isRange ? (w0 >> 8) & 0xff : (w0 >> 12) & 0xf;
            if (argCount > outsSize) {
              errors.push(`${className}.${methods[mIdx]?.name}: Invoke argCount (${argCount}) > outsSize (${outsSize})`);
            }
            if (!isRange) {
              const regs = [w2 & 0xf, (w2 >> 4) & 0xf, (w2 >> 8) & 0xf, (w2 >> 12) & 0xf, (w0 >> 8) & 0xf];
              for (let r = 0; r < argCount; r++) {
                if (regs[r] >= regsSize) {
                  errors.push(`${className}.${methods[mIdx]?.name}: Invoke arg v${regs[r]} >= regsSize (${regsSize}) at pc=${pc}`);
                }
              }
            }
            const targetMethod = methods[refIdx];
            if (!targetMethod) {
              errors.push(`${className}.${methods[mIdx]?.name}: Invalid method ref ${refIdx}`);
            } else {
              const baseOp = isRange ? op - 6 : op;
              const isInterfaceOwner = KNOWN_INTERFACES.has(targetMethod.owner);
              if (baseOp === 0x72 && !isInterfaceOwner) {
                errors.push(`${className}.${methods[mIdx]?.name}: invoke-interface used on class ${targetMethod.owner}.${targetMethod.name}`);
              }
              if (baseOp === 0x6e && isInterfaceOwner) {
                errors.push(`${className}.${methods[mIdx]?.name}: invoke-virtual used on interface ${targetMethod.owner}.${targetMethod.name}`);
              }
            }
          }

          prevInsnOpAtEnd.set(pc + width, op);
          pc += width;
        }

        const isUnconditionalTerminator = (op: number | undefined) =>
          op === 0x0e || op === 0x0f || op === 0x10 || op === 0x11 || op === 0x27 || op === 0x28 || op === 0x29 || op === 0x2a;

        const validateCatchTarget = (addr: number, kind: string) => {
          if (!boundaries.has(addr) || (dv.getUint16(insnsBase + addr * 2, true) & 0xff) !== 0x0d) {
            errors.push(`${className}.${methods[mIdx]?.name}: ${kind} handler at ${addr} must begin with move-exception`);
          }
          if (branchTargets.has(addr)) {
            errors.push(`${className}.${methods[mIdx]?.name}: normal branch jumps directly into ${kind} move-exception at ${addr}`);
          }
          if (addr > 0 && !isUnconditionalTerminator(prevInsnOpAtEnd.get(addr))) {
            errors.push(`${className}.${methods[mIdx]?.name}: normal execution falls through into ${kind} move-exception at ${addr}`);
          }
        };

        // Verify tries & catch handlers
        if (triesSize > 0) {
          let tryBase = insnsBase + insnsSize * 2;
          if (insnsSize % 2 !== 0) tryBase += 2;
          const handlersBase = tryBase + triesSize * 8;
          const hPos = { off: handlersBase };
          const hListSize = readUleb128(dex, hPos);
          if (hListSize < triesSize) {
            errors.push(`${className}.${methods[mIdx]?.name}: handler list smaller than triesSize`);
          }
          for (let t = 0; t < triesSize; t++) {
            const startAddr = dv.getUint32(tryBase + t * 8, true);
            const insnCount = dv.getUint16(tryBase + t * 8 + 4, true);
            const handlerOff = dv.getUint16(tryBase + t * 8 + 6, true);
            if (!boundaries.has(startAddr) || startAddr + insnCount > insnsSize) {
              errors.push(`${className}.${methods[mIdx]?.name}: invalid try_item range`);
            }
            const curH = { off: handlersBase + handlerOff };
            const size = readSleb128(dex, curH);
            const absSize = Math.abs(size);
            for (let k = 0; k < absSize; k++) {
              readUleb128(dex, curH); // type_idx
              const addr = readUleb128(dex, curH);
              validateCatchTarget(addr, 'catch');
            }
            if (size <= 0) {
              const catchAllAddr = readUleb128(dex, curH);
              validateCatchTarget(catchAllAddr, 'catch-all');
            }
          }
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stringCount: strSize,
    typeCount: typeSize,
    protoCount: protoSize,
    fieldCount: fieldSize,
    methodCount: methodSize,
    classCount: classSize,
    codeItemCount,
    classNames,
  };
}
