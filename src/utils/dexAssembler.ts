import crypto from 'node:crypto';
import { adler32 } from './androidBinary.ts';

function writeUleb128(out: number[], value: number) {
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
}

function writeSleb128(out: number[], value: number) {
  let more = true;
  let v = value | 0;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (byte & 0x40) === 0) || (v === -1 && (byte & 0x40) !== 0)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
}

/** Encode JS UTF-16 string into Dalvik MUTF-8 bytes (encodes U+0000 as C0 80 and supplementary codepoints via surrogate pairs). */
export function encodeMutf8(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c !== 0 && c <= 0x7f) {
      bytes.push(c);
    } else if (c <= 0x7ff) {
      bytes.push(0xc0 | ((c >> 6) & 0x1f), 0x80 | (c & 0x3f));
    } else {
      bytes.push(
        0xe0 | ((c >> 12) & 0x0f),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

export function compareMutf8(a: Uint8Array, b: Uint8Array): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

export interface MethodRefSpec {
  owner: string;
  name: string;
  params: string[];
  ret: string;
}

export interface FieldRefSpec {
  owner: string;
  name: string;
  type: string;
}

interface PendingFixup {
  wordIndex: number;
  kind: 'string' | 'type' | 'field' | 'method' | 'branch16' | 'branch32';
  target: unknown;
  instrWordOffset?: number;
}

interface TryCatchSpec {
  startLabel: string;
  endLabel: string;
  handlerLabel: string;
  exceptionType: string | null; // null => catch-all
}

function protoShorty(params: string[], ret: string): string {
  const mapChar = (t: string) => (t.startsWith('L') || t.startsWith('[') ? 'L' : t);
  return mapChar(ret) + params.map(mapChar).join('');
}

function paramRegWidth(t: string): number {
  return t === 'J' || t === 'D' ? 2 : 1;
}

export class MethodAssembler {
  readonly words: number[] = [];
  readonly labels = new Map<string, number>();
  readonly fixups: PendingFixup[] = [];
  readonly tryCatches: TryCatchSpec[] = [];
  readonly localsCount: number;
  readonly insSize: number;
  readonly registersSize: number;
  maxOuts = 0;

  private readonly dex: DexBuilder;
  private readonly isStatic: boolean;
  private readonly paramRegs: number[] = [];

  constructor(
    dex: DexBuilder,
    localsCount: number,
    isStatic: boolean,
    params: string[]
  ) {
    this.dex = dex;
    this.localsCount = localsCount;
    this.isStatic = isStatic;

    let ins = isStatic ? 0 : 1;
    for (const p of params) {
      ins += paramRegWidth(p);
    }
    this.insSize = ins;
    this.registersSize = localsCount + ins;

    let cursor = localsCount;
    if (!isStatic) {
      this.paramRegs.push(cursor); // p(0) = this
      cursor += 1;
    }
    for (const p of params) {
      this.paramRegs.push(cursor);
      cursor += paramRegWidth(p);
    }
  }

  /** Local register v0 .. v(localsCount - 1) */
  v(index: number): number {
    if (index < 0 || index >= this.localsCount) {
      throw new Error(`Local register v${index} out of bounds (locals=${this.localsCount})`);
    }
    return index;
  }

  /** Parameter register p0 (this for instance methods) .. pN */
  p(index: number): number {
    if (index < 0 || index >= this.paramRegs.length) {
      throw new Error(`Param register p${index} out of bounds (count=${this.paramRegs.length})`);
    }
    return this.paramRegs[index];
  }

  private checkReg4(r: number) {
    if (r < 0 || r > 15 || r >= this.registersSize) {
      throw new Error(`Register ${r} must be 0..15 and < ${this.registersSize}`);
    }
  }

  private checkReg8(r: number) {
    if (r < 0 || r > 255 || r >= this.registersSize) {
      throw new Error(`Register ${r} must be 0..255 and < ${this.registersSize}`);
    }
  }

  label(name: string) {
    if (this.labels.has(name)) {
      throw new Error(`Duplicate label: ${name}`);
    }
    this.labels.set(name, this.words.length);
  }

  tryCatch(startLabel: string, endLabel: string, handlerLabel: string, exceptionType: string | null) {
    if (exceptionType) this.dex.internType(exceptionType);
    this.tryCatches.push({ startLabel, endLabel, handlerLabel, exceptionType });
  }

  nop() {
    this.words.push(0x0000);
  }

  move(dst: number, src: number) {
    if (dst <= 15 && src <= 15) {
      this.checkReg4(dst);
      this.checkReg4(src);
      this.words.push((src << 12) | (dst << 8) | 0x01);
    } else {
      this.checkReg8(dst);
      this.words.push((dst << 8) | 0x02, src);
    }
  }

  moveObj(dst: number, src: number) {
    if (dst <= 15 && src <= 15) {
      this.checkReg4(dst);
      this.checkReg4(src);
      this.words.push((src << 12) | (dst << 8) | 0x07);
    } else {
      this.checkReg8(dst);
      this.words.push((dst << 8) | 0x08, src);
    }
  }

  moveResult(dst: number) {
    this.checkReg8(dst);
    this.words.push((dst << 8) | 0x0a);
  }

  moveResultObj(dst: number) {
    this.checkReg8(dst);
    this.words.push((dst << 8) | 0x0c);
  }

  moveException(dst: number) {
    this.checkReg8(dst);
    this.words.push((dst << 8) | 0x0d);
  }

  retVoid() {
    this.words.push(0x000e);
  }

  ret(reg: number) {
    this.checkReg8(reg);
    this.words.push((reg << 8) | 0x0f);
  }

  retObj(reg: number) {
    this.checkReg8(reg);
    this.words.push((reg << 8) | 0x11);
  }

  constInt(dst: number, value: number) {
    const v32 = value | 0;
    if (dst <= 15 && v32 >= -8 && v32 <= 7) {
      this.checkReg4(dst);
      this.words.push(((v32 & 0xf) << 12) | (dst << 8) | 0x12);
    } else if (v32 >= -32768 && v32 <= 32767) {
      this.checkReg8(dst);
      this.words.push((dst << 8) | 0x13, v32 & 0xffff);
    } else if ((v32 & 0xffff) === 0) {
      this.checkReg8(dst);
      this.words.push((dst << 8) | 0x15, (v32 >>> 16) & 0xffff);
    } else {
      this.checkReg8(dst);
      this.words.push((dst << 8) | 0x14, v32 & 0xffff, (v32 >>> 16) & 0xffff);
    }
  }

  constFloat(dst: number, floatVal: number) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, floatVal, true);
    const bits = new DataView(buf).getInt32(0, true);
    this.constInt(dst, bits);
  }

  constNull(dst: number) {
    this.constInt(dst, 0);
  }

  constStr(dst: number, str: string) {
    this.checkReg8(dst);
    this.dex.internString(str);
    this.words.push((dst << 8) | 0x1a);
    this.fixups.push({ wordIndex: this.words.length, kind: 'string', target: str });
    this.words.push(0);
  }

  constClass(dst: number, typeDesc: string) {
    this.checkReg8(dst);
    this.dex.internType(typeDesc);
    this.words.push((dst << 8) | 0x1c);
    this.fixups.push({ wordIndex: this.words.length, kind: 'type', target: typeDesc });
    this.words.push(0);
  }

  checkCast(reg: number, typeDesc: string) {
    this.checkReg8(reg);
    this.dex.internType(typeDesc);
    this.words.push((reg << 8) | 0x1f);
    this.fixups.push({ wordIndex: this.words.length, kind: 'type', target: typeDesc });
    this.words.push(0);
  }

  instanceOf(dst: number, src: number, typeDesc: string) {
    this.checkReg4(dst);
    this.checkReg4(src);
    this.dex.internType(typeDesc);
    this.words.push((src << 12) | (dst << 8) | 0x20);
    this.fixups.push({ wordIndex: this.words.length, kind: 'type', target: typeDesc });
    this.words.push(0);
  }

  arrayLength(dst: number, arrReg: number) {
    this.checkReg4(dst);
    this.checkReg4(arrReg);
    this.words.push((arrReg << 12) | (dst << 8) | 0x21);
  }

  newInstance(dst: number, typeDesc: string) {
    this.checkReg8(dst);
    this.dex.internType(typeDesc);
    this.words.push((dst << 8) | 0x22);
    this.fixups.push({ wordIndex: this.words.length, kind: 'type', target: typeDesc });
    this.words.push(0);
  }

  newArray(dst: number, lenReg: number, arrayTypeDesc: string) {
    this.checkReg4(dst);
    this.checkReg4(lenReg);
    this.dex.internType(arrayTypeDesc);
    this.words.push((lenReg << 12) | (dst << 8) | 0x23);
    this.fixups.push({ wordIndex: this.words.length, kind: 'type', target: arrayTypeDesc });
    this.words.push(0);
  }

  throwReg(reg: number) {
    this.checkReg8(reg);
    this.words.push((reg << 8) | 0x27);
  }

  goto(label: string) {
    const start = this.words.length;
    this.words.push(0x0029); // goto/16
    this.fixups.push({
      wordIndex: this.words.length,
      kind: 'branch16',
      target: label,
      instrWordOffset: start,
    });
    this.words.push(0);
  }

  private branch22t(op: number, rA: number, rB: number, label: string) {
    this.checkReg4(rA);
    this.checkReg4(rB);
    const start = this.words.length;
    this.words.push((rB << 12) | (rA << 8) | op);
    this.fixups.push({
      wordIndex: this.words.length,
      kind: 'branch16',
      target: label,
      instrWordOffset: start,
    });
    this.words.push(0);
  }

  private branch21t(op: number, rA: number, label: string) {
    this.checkReg8(rA);
    const start = this.words.length;
    this.words.push((rA << 8) | op);
    this.fixups.push({
      wordIndex: this.words.length,
      kind: 'branch16',
      target: label,
      instrWordOffset: start,
    });
    this.words.push(0);
  }

  ifEq(a: number, b: number, label: string) {
    this.branch22t(0x32, a, b, label);
  }
  ifNe(a: number, b: number, label: string) {
    this.branch22t(0x33, a, b, label);
  }
  ifLt(a: number, b: number, label: string) {
    this.branch22t(0x34, a, b, label);
  }
  ifGe(a: number, b: number, label: string) {
    this.branch22t(0x35, a, b, label);
  }
  ifGt(a: number, b: number, label: string) {
    this.branch22t(0x36, a, b, label);
  }
  ifLe(a: number, b: number, label: string) {
    this.branch22t(0x37, a, b, label);
  }
  ifEqz(a: number, label: string) {
    this.branch21t(0x38, a, label);
  }
  ifNez(a: number, label: string) {
    this.branch21t(0x39, a, label);
  }
  ifLtz(a: number, label: string) {
    this.branch21t(0x3a, a, label);
  }
  ifGez(a: number, label: string) {
    this.branch21t(0x3b, a, label);
  }
  ifGtz(a: number, label: string) {
    this.branch21t(0x3c, a, label);
  }
  ifLez(a: number, label: string) {
    this.branch21t(0x3d, a, label);
  }

  private arrOp(op: number, valReg: number, arrReg: number, idxReg: number) {
    this.checkReg8(valReg);
    this.checkReg8(arrReg);
    this.checkReg8(idxReg);
    this.words.push((valReg << 8) | op, (idxReg << 8) | arrReg);
  }

  aget(dst: number, arr: number, idx: number) {
    this.arrOp(0x44, dst, arr, idx);
  }
  agetObj(dst: number, arr: number, idx: number) {
    this.arrOp(0x46, dst, arr, idx);
  }
  agetByte(dst: number, arr: number, idx: number) {
    this.arrOp(0x48, dst, arr, idx);
  }
  aput(val: number, arr: number, idx: number) {
    this.arrOp(0x4b, val, arr, idx);
  }
  aputObj(val: number, arr: number, idx: number) {
    this.arrOp(0x4d, val, arr, idx);
  }
  aputByte(val: number, arr: number, idx: number) {
    this.arrOp(0x4f, val, arr, idx);
  }

  private field22c(op: number, valReg: number, objReg: number, field: FieldRefSpec) {
    this.checkReg4(valReg);
    this.checkReg4(objReg);
    this.dex.internField(field);
    this.words.push((objReg << 12) | (valReg << 8) | op);
    this.fixups.push({ wordIndex: this.words.length, kind: 'field', target: field });
    this.words.push(0);
  }

  iget(dst: number, obj: number, owner: string, name: string, type: string) {
    this.field22c(0x52, dst, obj, { owner, name, type });
  }
  igetObj(dst: number, obj: number, owner: string, name: string, type: string) {
    this.field22c(0x54, dst, obj, { owner, name, type });
  }
  igetBool(dst: number, obj: number, owner: string, name: string, type = 'Z') {
    this.field22c(0x55, dst, obj, { owner, name, type });
  }
  iput(src: number, obj: number, owner: string, name: string, type: string) {
    this.field22c(0x59, src, obj, { owner, name, type });
  }
  iputObj(src: number, obj: number, owner: string, name: string, type: string) {
    this.field22c(0x5b, src, obj, { owner, name, type });
  }
  iputBool(src: number, obj: number, owner: string, name: string, type = 'Z') {
    this.field22c(0x5c, src, obj, { owner, name, type });
  }

  private field21c(op: number, valReg: number, field: FieldRefSpec) {
    this.checkReg8(valReg);
    this.dex.internField(field);
    this.words.push((valReg << 8) | op);
    this.fixups.push({ wordIndex: this.words.length, kind: 'field', target: field });
    this.words.push(0);
  }

  sget(dst: number, owner: string, name: string, type: string) {
    this.field21c(0x60, dst, { owner, name, type });
  }
  sgetObj(dst: number, owner: string, name: string, type: string) {
    this.field21c(0x62, dst, { owner, name, type });
  }
  sgetBool(dst: number, owner: string, name: string, type = 'Z') {
    this.field21c(0x63, dst, { owner, name, type });
  }
  sput(src: number, owner: string, name: string, type: string) {
    this.field21c(0x67, src, { owner, name, type });
  }
  sputObj(src: number, owner: string, name: string, type: string) {
    this.field21c(0x69, src, { owner, name, type });
  }
  sputBool(src: number, owner: string, name: string, type = 'Z') {
    this.field21c(0x6a, src, { owner, name, type });
  }

  private invoke(
    op35c: number,
    opRange: number,
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    const method: MethodRefSpec = { owner, name, params, ret };
    this.dex.internMethod(method);
    const n = regs.length;
    if (n > this.maxOuts) this.maxOuts = n;

    // Check if contiguous range is needed (e.g. >5 args or any reg >= 16)
    const needsRange = n > 5 || regs.some((r) => r > 15);
    if (needsRange) {
      for (let i = 0; i < regs.length; i++) {
        if (regs[i] >= this.registersSize) {
          throw new Error(`Register ${regs[i]} >= ${this.registersSize}`);
        }
        if (i > 0 && regs[i] !== regs[i - 1] + 1) {
          throw new Error(
            `invoke/range requires contiguous registers for ${owner}.${name} (got [${regs.join(',')}])`
          );
        }
      }
      this.words.push((n << 8) | opRange);
      this.fixups.push({ wordIndex: this.words.length, kind: 'method', target: method });
      this.words.push(0, regs[0] ?? 0);
      return;
    }

    for (const r of regs) this.checkReg4(r);
    const a = regs[0] ?? 0;
    const b = regs[1] ?? 0;
    const c = regs[2] ?? 0;
    const d = regs[3] ?? 0;
    const g = regs[4] ?? 0;
    this.words.push((n << 12) | (g << 8) | op35c);
    this.fixups.push({ wordIndex: this.words.length, kind: 'method', target: method });
    this.words.push(0, (d << 12) | (c << 8) | (b << 4) | a);
  }

  invokeVirtual(
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    this.invoke(0x6e, 0x74, regs, owner, name, params, ret);
  }

  invokeSuper(
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    this.invoke(0x6f, 0x75, regs, owner, name, params, ret);
  }

  invokeDirect(
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    this.invoke(0x70, 0x76, regs, owner, name, params, ret);
  }

  invokeStatic(
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    this.invoke(0x71, 0x77, regs, owner, name, params, ret);
  }

  invokeInterface(
    regs: number[],
    owner: string,
    name: string,
    params: string[],
    ret: string
  ) {
    this.invoke(0x72, 0x78, regs, owner, name, params, ret);
  }

  addInt(dst: number, a: number, b: number) {
    this.arrOp(0x90, dst, a, b);
  }
  subInt(dst: number, a: number, b: number) {
    this.arrOp(0x91, dst, a, b);
  }
  mulInt(dst: number, a: number, b: number) {
    this.arrOp(0x92, dst, a, b);
  }
  divInt(dst: number, a: number, b: number) {
    this.arrOp(0x93, dst, a, b);
  }
  remInt(dst: number, a: number, b: number) {
    this.arrOp(0x94, dst, a, b);
  }
  andInt(dst: number, a: number, b: number) {
    this.arrOp(0x95, dst, a, b);
  }
  orInt(dst: number, a: number, b: number) {
    this.arrOp(0x96, dst, a, b);
  }
  xorInt(dst: number, a: number, b: number) {
    this.arrOp(0x97, dst, a, b);
  }
  addFloat(dst: number, a: number, b: number) {
    this.arrOp(0xa6, dst, a, b);
  }
  mulFloat(dst: number, a: number, b: number) {
    this.arrOp(0xa8, dst, a, b);
  }
  addIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xd8, ((lit & 0xff) << 8) | src);
  }
  mulIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xda, ((lit & 0xff) << 8) | src);
  }
  divIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xdb, ((lit & 0xff) << 8) | src);
  }
  remIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xdc, ((lit & 0xff) << 8) | src);
  }
  andIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xdd, ((lit & 0xff) << 8) | src);
  }
  ushrIntLit8(dst: number, src: number, lit: number) {
    this.checkReg8(dst);
    this.checkReg8(src);
    this.words.push((dst << 8) | 0xe2, ((lit & 0xff) << 8) | src);
  }
  intToByte(dst: number, src: number) {
    this.checkReg4(dst);
    this.checkReg4(src);
    this.words.push((src << 12) | (dst << 8) | 0x8d);
  }
  intToFloat(dst: number, src: number) {
    this.checkReg4(dst);
    this.checkReg4(src);
    this.words.push((src << 12) | (dst << 8) | 0x82);
  }
  floatToInt(dst: number, src: number) {
    this.checkReg4(dst);
    this.checkReg4(src);
    this.words.push((src << 12) | (dst << 8) | 0x87);
  }
}

interface CompiledClassField {
  spec: FieldRefSpec;
  accessFlags: number;
}

interface CompiledClassMethod {
  spec: MethodRefSpec;
  accessFlags: number;
  isStatic: boolean;
  asm: MethodAssembler;
}

interface CompiledClassDef {
  descriptor: string;
  superDescriptor: string;
  interfaces: string[];
  accessFlags: number;
  staticFields: CompiledClassField[];
  instanceFields: CompiledClassField[];
  directMethods: CompiledClassMethod[];
  virtualMethods: CompiledClassMethod[];
}

function fieldKey(f: FieldRefSpec): string {
  return `${f.owner}->${f.name}:${f.type}`;
}

function methodKey(m: MethodRefSpec): string {
  return `${m.owner}->${m.name}(${m.params.join('')})${m.ret}`;
}

function protoKey(params: string[], ret: string): string {
  return `(${params.join('')})${ret}`;
}

export class DexBuilder {
  private readonly strings = new Set<string>();
  private readonly types = new Set<string>();
  private readonly protos = new Map<string, { params: string[]; ret: string; shorty: string }>();
  private readonly fields = new Map<string, FieldRefSpec>();
  private readonly methods = new Map<string, MethodRefSpec>();
  private readonly classes: CompiledClassDef[] = [];

  internString(s: string) {
    this.strings.add(s);
  }

  internType(desc: string) {
    this.types.add(desc);
    this.internString(desc);
  }

  internProto(params: string[], ret: string) {
    const shorty = protoShorty(params, ret);
    this.internString(shorty);
    this.internType(ret);
    for (const p of params) this.internType(p);
    const k = protoKey(params, ret);
    if (!this.protos.has(k)) {
      this.protos.set(k, { params: [...params], ret, shorty });
    }
  }

  internField(f: FieldRefSpec) {
    this.internType(f.owner);
    this.internType(f.type);
    this.internString(f.name);
    const k = fieldKey(f);
    if (!this.fields.has(k)) this.fields.set(k, f);
  }

  internMethod(m: MethodRefSpec) {
    this.internType(m.owner);
    this.internString(m.name);
    this.internProto(m.params, m.ret);
    const k = methodKey(m);
    if (!this.methods.has(k)) this.methods.set(k, m);
  }

  defineClass(opts: {
    descriptor: string;
    superDescriptor: string;
    interfaces?: string[];
    accessFlags?: number;
  }): ClassBuilder {
    this.internType(opts.descriptor);
    this.internType(opts.superDescriptor);
    const interfaces = opts.interfaces ?? [];
    for (const iface of interfaces) this.internType(iface);

    const def: CompiledClassDef = {
      descriptor: opts.descriptor,
      superDescriptor: opts.superDescriptor,
      interfaces,
      accessFlags: opts.accessFlags ?? 0x0001, // ACC_PUBLIC
      staticFields: [],
      instanceFields: [],
      directMethods: [],
      virtualMethods: [],
    };
    this.classes.push(def);
    return new ClassBuilder(this, def);
  }

  build(): Uint8Array {
    const enc = new TextEncoder();

    // 1. Canonical DEX sorting (MUTF-8 byte order for strings)
    const mutf8Cache = new Map<string, Uint8Array>();
    for (const s of this.strings) {
      mutf8Cache.set(s, encodeMutf8(s));
    }
    const sortedStrings = Array.from(this.strings).sort((a, b) =>
      compareMutf8(mutf8Cache.get(a)!, mutf8Cache.get(b)!)
    );
    const strIdxMap = new Map<string, number>();
    sortedStrings.forEach((s, i) => strIdxMap.set(s, i));

    // Types sorted by descriptor string index
    const sortedTypes = Array.from(this.types).sort(
      (a, b) => strIdxMap.get(a)! - strIdxMap.get(b)!
    );
    const typeIdxMap = new Map<string, number>();
    sortedTypes.forEach((t, i) => typeIdxMap.set(t, i));

    // Protos: encode type_lists into data section later, sort by (returnTypeIdx, params...)
    const sortedProtos = Array.from(this.protos.values()).sort((a, b) => {
      const ra = typeIdxMap.get(a.ret)!;
      const rb = typeIdxMap.get(b.ret)!;
      if (ra !== rb) return ra - rb;
      const len = Math.min(a.params.length, b.params.length);
      for (let i = 0; i < len; i++) {
        const pa = typeIdxMap.get(a.params[i])!;
        const pb = typeIdxMap.get(b.params[i])!;
        if (pa !== pb) return pa - pb;
      }
      return a.params.length - b.params.length;
    });
    const protoIdxMap = new Map<string, number>();
    sortedProtos.forEach((p, i) => protoIdxMap.set(protoKey(p.params, p.ret), i));

    // Fields sorted by (class_idx, name_idx, type_idx)
    const sortedFields = Array.from(this.fields.values()).sort((a, b) => {
      const ca = typeIdxMap.get(a.owner)! - typeIdxMap.get(b.owner)!;
      if (ca !== 0) return ca;
      const na = strIdxMap.get(a.name)! - strIdxMap.get(b.name)!;
      if (na !== 0) return na;
      return typeIdxMap.get(a.type)! - typeIdxMap.get(b.type)!;
    });
    const fieldIdxMap = new Map<string, number>();
    sortedFields.forEach((f, i) => fieldIdxMap.set(fieldKey(f), i));

    // Methods sorted by (class_idx, name_idx, proto_idx)
    const sortedMethods = Array.from(this.methods.values()).sort((a, b) => {
      const ca = typeIdxMap.get(a.owner)! - typeIdxMap.get(b.owner)!;
      if (ca !== 0) return ca;
      const na = strIdxMap.get(a.name)! - strIdxMap.get(b.name)!;
      if (na !== 0) return na;
      return (
        protoIdxMap.get(protoKey(a.params, a.ret))! -
        protoIdxMap.get(protoKey(b.params, b.ret))!
      );
    });
    const methodIdxMap = new Map<string, number>();
    sortedMethods.forEach((m, i) => methodIdxMap.set(methodKey(m), i));

    // Resolve all instruction fixups in all methods
    for (const cls of this.classes) {
      for (const m of [...cls.directMethods, ...cls.virtualMethods]) {
        const asm = m.asm;
        for (const f of asm.fixups) {
          if (f.kind === 'string') {
            asm.words[f.wordIndex] = strIdxMap.get(f.target as string)!;
          } else if (f.kind === 'type') {
            asm.words[f.wordIndex] = typeIdxMap.get(f.target as string)!;
          } else if (f.kind === 'field') {
            asm.words[f.wordIndex] = fieldIdxMap.get(fieldKey(f.target as FieldRefSpec))!;
          } else if (f.kind === 'method') {
            asm.words[f.wordIndex] = methodIdxMap.get(methodKey(f.target as MethodRefSpec))!;
          } else if (f.kind === 'branch16') {
            const targetWord = asm.labels.get(f.target as string);
            if (targetWord === undefined) {
              throw new Error(
                `Missing branch label "${f.target}" in ${cls.descriptor}.${m.spec.name}`
              );
            }
            const rel = targetWord - f.instrWordOffset!;
            asm.words[f.wordIndex] = rel & 0xffff;
          }
        }
      }
    }

    // 2. Compute fixed header & ID table sizes
    const headerSize = 0x70;
    const stringIdsOff = headerSize;
    const typeIdsOff = stringIdsOff + sortedStrings.length * 4;
    const protoIdsOff = typeIdsOff + sortedTypes.length * 4;
    const fieldIdsOff = protoIdsOff + sortedProtos.length * 12;
    const methodIdsOff = fieldIdsOff + sortedFields.length * 8;
    const classDefsOff = methodIdsOff + sortedMethods.length * 8;
    const dataOff = (classDefsOff + this.classes.length * 32 + 3) & ~3;

    const dataBytes: number[] = [];
    const dataCursor = () => dataOff + dataBytes.length;
    const alignData4 = () => {
      while ((dataOff + dataBytes.length) % 4 !== 0) dataBytes.push(0);
    };

    // Track sections for map_list
    // type_list items (for protos with params AND class interfaces)
    alignData4();
    const typeListStartOff = dataCursor();
    let typeListCount = 0;

    const protoParamsOff = new Map<number, number>();
    sortedProtos.forEach((p, idx) => {
      if (p.params.length === 0) {
        protoParamsOff.set(idx, 0);
        return;
      }
      alignData4();
      const off = dataCursor();
      protoParamsOff.set(idx, off);
      typeListCount++;
      const buf = new Uint8Array(4 + p.params.length * 2);
      const dv = new DataView(buf.buffer);
      dv.setUint32(0, p.params.length, true);
      for (let i = 0; i < p.params.length; i++) {
        dv.setUint16(4 + i * 2, typeIdxMap.get(p.params[i])!, true);
      }
      for (const b of buf) dataBytes.push(b);
    });

    const classInterfacesOff = new Map<string, number>();
    for (const cls of this.classes) {
      if (cls.interfaces.length === 0) {
        classInterfacesOff.set(cls.descriptor, 0);
        continue;
      }
      alignData4();
      const off = dataCursor();
      classInterfacesOff.set(cls.descriptor, off);
      typeListCount++;
      const buf = new Uint8Array(4 + cls.interfaces.length * 2);
      const dv = new DataView(buf.buffer);
      dv.setUint32(0, cls.interfaces.length, true);
      for (let i = 0; i < cls.interfaces.length; i++) {
        dv.setUint16(4 + i * 2, typeIdxMap.get(cls.interfaces[i])!, true);
      }
      for (const b of buf) dataBytes.push(b);
    }

    // code_items (4-byte aligned)
    alignData4();
    const codeItemsStartOff = dataCursor();
    let codeItemsCount = 0;
    const methodCodeOff = new Map<CompiledClassMethod, number>();

    for (const cls of this.classes) {
      for (const m of [...cls.directMethods, ...cls.virtualMethods]) {
        alignData4();
        const off = dataCursor();
        methodCodeOff.set(m, off);
        codeItemsCount++;

        const asm = m.asm;
        const header = new Uint8Array(16);
        const hv = new DataView(header.buffer);
        hv.setUint16(0, asm.registersSize, true);
        hv.setUint16(2, asm.insSize, true);
        hv.setUint16(4, asm.maxOuts, true);
        hv.setUint16(6, asm.tryCatches.length, true);
        hv.setUint32(8, 0, true); // debug_info_off
        hv.setUint32(12, asm.words.length, true);
        for (const b of header) dataBytes.push(b);

        for (const w of asm.words) {
          dataBytes.push(w & 0xff, (w >>> 8) & 0xff);
        }

        if (asm.tryCatches.length > 0) {
          // tries array MUST be 4-byte aligned (if insns_size is odd, pad 2 bytes)
          if (asm.words.length % 2 !== 0) {
            dataBytes.push(0, 0);
          }

          // Encode catch handlers right after tries array
          const handlersBytes: number[] = [];
          writeUleb128(handlersBytes, asm.tryCatches.length);
          const tryToHandlerOffset: number[] = [];

          for (const tc of asm.tryCatches) {
            tryToHandlerOffset.push(handlersBytes.length);
            const hAddr = asm.labels.get(tc.handlerLabel);
            if (hAddr === undefined) {
              throw new Error(`Missing catch label "${tc.handlerLabel}" in ${m.spec.name}`);
            }
            if (tc.exceptionType === null) {
              writeSleb128(handlersBytes, 0);
              writeUleb128(handlersBytes, hAddr);
            } else {
              writeSleb128(handlersBytes, 1);
              writeUleb128(handlersBytes, typeIdxMap.get(tc.exceptionType)!);
              writeUleb128(handlersBytes, hAddr);
            }
          }

          for (let i = 0; i < asm.tryCatches.length; i++) {
            const tc = asm.tryCatches[i];
            const startW = asm.labels.get(tc.startLabel);
            const endW = asm.labels.get(tc.endLabel);
            if (startW === undefined || endW === undefined || endW <= startW) {
              throw new Error(`Invalid try range in ${m.spec.name}: ${tc.startLabel}..${tc.endLabel}`);
            }
            const tryEntry = new Uint8Array(8);
            const tv = new DataView(tryEntry.buffer);
            tv.setUint32(0, startW, true);
            tv.setUint16(4, endW - startW, true);
            tv.setUint16(6, tryToHandlerOffset[i], true);
            for (const b of tryEntry) dataBytes.push(b);
          }
          for (const b of handlersBytes) dataBytes.push(b);
        }
      }
    }

    // class_data_item (unaligned byte stream, sorted field/method diffs!)
    const classDataStartOff = dataCursor();
    const classDataOff = new Map<string, number>();

    for (const cls of this.classes) {
      const off = dataCursor();
      classDataOff.set(cls.descriptor, off);

      const sFields = [...cls.staticFields].sort(
        (a, b) => fieldIdxMap.get(fieldKey(a.spec))! - fieldIdxMap.get(fieldKey(b.spec))!
      );
      const iFields = [...cls.instanceFields].sort(
        (a, b) => fieldIdxMap.get(fieldKey(a.spec))! - fieldIdxMap.get(fieldKey(b.spec))!
      );
      const dMethods = [...cls.directMethods].sort(
        (a, b) => methodIdxMap.get(methodKey(a.spec))! - methodIdxMap.get(methodKey(b.spec))!
      );
      const vMethods = [...cls.virtualMethods].sort(
        (a, b) => methodIdxMap.get(methodKey(a.spec))! - methodIdxMap.get(methodKey(b.spec))!
      );

      writeUleb128(dataBytes, sFields.length);
      writeUleb128(dataBytes, iFields.length);
      writeUleb128(dataBytes, dMethods.length);
      writeUleb128(dataBytes, vMethods.length);

      let prevField = 0;
      for (const f of sFields) {
        const idx = fieldIdxMap.get(fieldKey(f.spec))!;
        writeUleb128(dataBytes, idx - prevField);
        writeUleb128(dataBytes, f.accessFlags);
        prevField = idx;
      }

      prevField = 0;
      for (const f of iFields) {
        const idx = fieldIdxMap.get(fieldKey(f.spec))!;
        writeUleb128(dataBytes, idx - prevField);
        writeUleb128(dataBytes, f.accessFlags);
        prevField = idx;
      }

      let prevMethod = 0;
      for (const m of dMethods) {
        const idx = methodIdxMap.get(methodKey(m.spec))!;
        writeUleb128(dataBytes, idx - prevMethod);
        writeUleb128(dataBytes, m.accessFlags);
        writeUleb128(dataBytes, methodCodeOff.get(m)!);
        prevMethod = idx;
      }

      prevMethod = 0;
      for (const m of vMethods) {
        const idx = methodIdxMap.get(methodKey(m.spec))!;
        writeUleb128(dataBytes, idx - prevMethod);
        writeUleb128(dataBytes, m.accessFlags);
        writeUleb128(dataBytes, methodCodeOff.get(m)!);
        prevMethod = idx;
      }
    }

    // string_data_item entries (MUTF-8 encoded, ULEB128 utf16_size)
    const stringDataStartOff = dataCursor();
    const stringDataOffsets: number[] = [];
    for (const s of sortedStrings) {
      stringDataOffsets.push(dataCursor());
      const mutf8 = mutf8Cache.get(s)!;
      writeUleb128(dataBytes, s.length);
      for (const b of mutf8) dataBytes.push(b);
      dataBytes.push(0);
    }

    // map_list (4-byte aligned)
    alignData4();
    const mapOff = dataCursor();
    const mapItems: Array<{ type: number; size: number; offset: number }> = [
      { type: 0x0000, size: 1, offset: 0 }, // TYPE_HEADER_ITEM
      { type: 0x0001, size: sortedStrings.length, offset: stringIdsOff },
      { type: 0x0002, size: sortedTypes.length, offset: typeIdsOff },
      { type: 0x0003, size: sortedProtos.length, offset: protoIdsOff },
    ];
    if (sortedFields.length > 0) {
      mapItems.push({ type: 0x0004, size: sortedFields.length, offset: fieldIdsOff });
    }
    mapItems.push(
      { type: 0x0005, size: sortedMethods.length, offset: methodIdsOff },
      { type: 0x0006, size: this.classes.length, offset: classDefsOff }
    );
    if (typeListCount > 0) {
      mapItems.push({ type: 0x1001, size: typeListCount, offset: typeListStartOff });
    }
    mapItems.push(
      { type: 0x2001, size: codeItemsCount, offset: codeItemsStartOff },
      { type: 0x2000, size: this.classes.length, offset: classDataStartOff },
      { type: 0x2002, size: sortedStrings.length, offset: stringDataStartOff },
      { type: 0x1000, size: 1, offset: mapOff }
    );

    const mapBuf = new Uint8Array(4 + mapItems.length * 12);
    const mv = new DataView(mapBuf.buffer);
    mv.setUint32(0, mapItems.length, true);
    for (let i = 0; i < mapItems.length; i++) {
      const base = 4 + i * 12;
      mv.setUint16(base, mapItems[i].type, true);
      mv.setUint16(base + 2, 0, true);
      mv.setUint32(base + 4, mapItems[i].size, true);
      mv.setUint32(base + 8, mapItems[i].offset, true);
    }
    for (const b of mapBuf) dataBytes.push(b);

    // 3. Assemble final DEX buffer
    const fileSize = dataOff + dataBytes.length;
    const dex = new Uint8Array(fileSize);
    const dv = new DataView(dex.buffer);

    dex.set(enc.encode('dex\n035\0'), 0);
    dv.setUint32(32, fileSize, true);
    dv.setUint32(36, headerSize, true);
    dv.setUint32(40, 0x12345678, true);
    dv.setUint32(44, 0, true);
    dv.setUint32(48, 0, true);
    dv.setUint32(52, mapOff, true);
    dv.setUint32(56, sortedStrings.length, true);
    dv.setUint32(60, stringIdsOff, true);
    dv.setUint32(64, sortedTypes.length, true);
    dv.setUint32(68, typeIdsOff, true);
    dv.setUint32(72, sortedProtos.length, true);
    dv.setUint32(76, protoIdsOff, true);
    dv.setUint32(80, sortedFields.length, true);
    dv.setUint32(84, sortedFields.length > 0 ? fieldIdsOff : 0, true);
    dv.setUint32(88, sortedMethods.length, true);
    dv.setUint32(92, methodIdsOff, true);
    dv.setUint32(96, this.classes.length, true);
    dv.setUint32(100, classDefsOff, true);
    dv.setUint32(104, dataBytes.length, true);
    dv.setUint32(108, dataOff, true);

    for (let i = 0; i < stringDataOffsets.length; i++) {
      dv.setUint32(stringIdsOff + i * 4, stringDataOffsets[i], true);
    }
    for (let i = 0; i < sortedTypes.length; i++) {
      dv.setUint32(typeIdsOff + i * 4, strIdxMap.get(sortedTypes[i])!, true);
    }
    for (let i = 0; i < sortedProtos.length; i++) {
      const base = protoIdsOff + i * 12;
      dv.setUint32(base, strIdxMap.get(sortedProtos[i].shorty)!, true);
      dv.setUint32(base + 4, typeIdxMap.get(sortedProtos[i].ret)!, true);
      dv.setUint32(base + 8, protoParamsOff.get(i)!, true);
    }
    for (let i = 0; i < sortedFields.length; i++) {
      const base = fieldIdsOff + i * 8;
      dv.setUint16(base, typeIdxMap.get(sortedFields[i].owner)!, true);
      dv.setUint16(base + 2, typeIdxMap.get(sortedFields[i].type)!, true);
      dv.setUint32(base + 4, strIdxMap.get(sortedFields[i].name)!, true);
    }
    for (let i = 0; i < sortedMethods.length; i++) {
      const base = methodIdsOff + i * 8;
      dv.setUint16(base, typeIdxMap.get(sortedMethods[i].owner)!, true);
      dv.setUint16(
        base + 2,
        protoIdxMap.get(protoKey(sortedMethods[i].params, sortedMethods[i].ret))!,
        true
      );
      dv.setUint32(base + 4, strIdxMap.get(sortedMethods[i].name)!, true);
    }
    for (let i = 0; i < this.classes.length; i++) {
      const cls = this.classes[i];
      const base = classDefsOff + i * 32;
      dv.setUint32(base, typeIdxMap.get(cls.descriptor)!, true);
      dv.setUint32(base + 4, cls.accessFlags, true);
      dv.setUint32(base + 8, typeIdxMap.get(cls.superDescriptor)!, true);
      dv.setUint32(base + 12, classInterfacesOff.get(cls.descriptor)!, true);
      dv.setUint32(base + 16, 0xffffffff, true);
      dv.setUint32(base + 20, 0, true);
      dv.setUint32(base + 24, classDataOff.get(cls.descriptor)!, true);
      dv.setUint32(base + 28, 0, true);
    }

    dex.set(dataBytes, dataOff);

    const sha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
    dex.set(sha1, 12);
    dv.setUint32(8, adler32(dex.subarray(12)), true);

    return dex;
  }
}

export class ClassBuilder {
  private readonly dex: DexBuilder;
  private readonly def: CompiledClassDef;

  constructor(dex: DexBuilder, def: CompiledClassDef) {
    this.dex = dex;
    this.def = def;
  }

  addField(name: string, type: string, accessFlags: number) {
    const spec: FieldRefSpec = { owner: this.def.descriptor, name, type };
    this.dex.internField(spec);
    if ((accessFlags & 0x0008) !== 0) {
      this.def.staticFields.push({ spec, accessFlags });
    } else {
      this.def.instanceFields.push({ spec, accessFlags });
    }
  }

  addMethod(opts: {
    name: string;
    params: string[];
    ret: string;
    accessFlags: number;
    locals: number;
    build: (asm: MethodAssembler) => void;
  }) {
    const isStatic = (opts.accessFlags & 0x0008) !== 0;
    const isDirect =
      isStatic ||
      (opts.accessFlags & 0x0002) !== 0 || // ACC_PRIVATE
      (opts.accessFlags & 0x10000) !== 0; // ACC_CONSTRUCTOR
    const spec: MethodRefSpec = {
      owner: this.def.descriptor,
      name: opts.name,
      params: opts.params,
      ret: opts.ret,
    };
    this.dex.internMethod(spec);
    const asm = new MethodAssembler(this.dex, opts.locals, isStatic, opts.params);
    opts.build(asm);

    const compiled: CompiledClassMethod = {
      spec,
      accessFlags: opts.accessFlags,
      isStatic,
      asm,
    };
    if (isDirect) {
      this.def.directMethods.push(compiled);
    } else {
      this.def.virtualMethods.push(compiled);
    }
  }
}
