import crypto from 'node:crypto';
import zlib from 'node:zlib';

// ============================================================================
// 1. CRC-32 & ZIP Alignment Builder (Android zipalign -p 4 compliant)
// ============================================================================

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function adler32(data: Uint8Array): number {
  const MOD_ADLER = 65521;
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  return ((b << 16) | a) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  content: Uint8Array;
  /** If true, compress with raw DEFLATE (method 8). resources.arsc MUST remain stored (false). */
  compress?: boolean;
  /** Byte alignment for uncompressed local file data (e.g. 4 for Android zipalign). */
  align?: number;
}

export interface ZipBuildResult {
  archive: Uint8Array;
  entriesMeta: Array<{
    name: string;
    method: number;
    crc: number;
    compressedSize: number;
    uncompressedSize: number;
    localHeaderOffset: number;
    dataOffset: number;
  }>;
  centralDirectoryOffset: number;
  centralDirectorySize: number;
  eocdOffset: number;
}

export function buildZipArchiveDetailed(entries: ZipEntryInput[]): ZipBuildResult {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  const entriesMeta: ZipBuildResult['entriesMeta'] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const rawData = entry.content;
    const crc = crc32(rawData);

    let method = 0; // STORED
    let storedData = rawData;
    if (entry.compress && rawData.length > 64) {
      const deflated = new Uint8Array(zlib.deflateRawSync(rawData, { level: 6 }));
      if (deflated.length < rawData.length) {
        method = 8; // DEFLATED
        storedData = deflated;
      }
    }

    // Android zipalign: pad extra field in local header so uncompressed dataOffset % align === 0
    const align = method === 0 ? (entry.align ?? 4) : 1;
    const baseDataOffset = offset + 30 + nameBytes.length;
    const padLen = align > 1 ? (align - (baseDataOffset % align)) % align : 0;

    const localHeader = new Uint8Array(30 + nameBytes.length + padLen);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, method, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, storedData.length, true);
    lv.setUint32(22, rawData.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, padLen, true);
    localHeader.set(nameBytes, 30);
    // Extra padding bytes stay 0x00

    const dataOffset = offset + localHeader.length;
    localParts.push(localHeader, storedData);

    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, storedData.length, true);
    cv.setUint32(24, rawData.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdHeader.set(nameBytes, 46);

    centralParts.push(cdHeader);
    entriesMeta.push({
      name: entry.name,
      method,
      crc,
      compressedSize: storedData.length,
      uncompressedSize: rawData.length,
      localHeaderOffset: offset,
      dataOffset,
    });

    offset += localHeader.length + storedData.length;
  }

  const centralDirectoryOffset = offset;
  const centralDirectorySize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocdOffset = centralDirectoryOffset + centralDirectorySize;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirectorySize, true);
  ev.setUint32(16, centralDirectoryOffset, true);
  ev.setUint16(20, 0, true);

  const totalLen = eocdOffset + eocd.length;
  const archive = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  archive.set(eocd, pos);

  return {
    archive,
    entriesMeta,
    centralDirectoryOffset,
    centralDirectorySize,
    eocdOffset,
  };
}

export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  return buildZipArchiveDetailed(entries).archive;
}

// ============================================================================
// 2. Android Binary XML (AXML) Encoder
// ============================================================================

export type BinaryXmlAttrValue =
  | { type: 'string'; value: string }
  | { type: 'int'; value: number }
  | { type: 'bool'; value: boolean }
  | { type: 'ref'; value: number };

export interface BinaryXmlAttribute {
  ns?: string; // e.g. 'http://schemas.android.com/apk/res/android'
  name: string;
  resId?: number; // Android R.attr.* ID when ns is android
  value: BinaryXmlAttrValue;
}

export interface BinaryXmlElement {
  name: string;
  ns?: string;
  lineNumber?: number;
  attributes?: BinaryXmlAttribute[];
  children?: BinaryXmlElement[];
}

export interface BinaryXmlNamespace {
  prefix: string;
  uri: string;
}

const RES_STRING_POOL_TYPE = 0x0001;
const RES_TABLE_TYPE = 0x0002;
const RES_XML_TYPE = 0x0003;
const RES_XML_START_NAMESPACE_TYPE = 0x0100;
const RES_XML_END_NAMESPACE_TYPE = 0x0101;
const RES_XML_START_ELEMENT_TYPE = 0x0102;
const RES_XML_END_ELEMENT_TYPE = 0x0103;
const RES_XML_RESOURCE_MAP_TYPE = 0x0180;

const RES_TABLE_PACKAGE_TYPE = 0x0200;
const RES_TABLE_TYPE_TYPE = 0x0201;
const RES_TABLE_TYPE_SPEC_TYPE = 0x0202;

const TYPE_REFERENCE = 0x01;
const TYPE_STRING = 0x03;
const TYPE_INT_DEC = 0x10;
const TYPE_INT_BOOLEAN = 0x12;

function encodeStringPoolUtf16(strings: string[]): Uint8Array {
  const encodedStrings: Uint8Array[] = [];
  const offsets: number[] = [];
  let dataOffset = 0;

  for (const str of strings) {
    offsets.push(dataOffset);
    const len = str.length;
    const entry = new Uint8Array(2 + len * 2 + 2);
    const dv = new DataView(entry.buffer);
    dv.setUint16(0, len, true);
    for (let i = 0; i < len; i++) {
      dv.setUint16(2 + i * 2, str.charCodeAt(i), true);
    }
    dv.setUint16(2 + len * 2, 0, true);
    encodedStrings.push(entry);
    dataOffset += entry.length;
  }

  const paddedDataLen = (dataOffset + 3) & ~3;
  const headerSize = 28;
  const stringsStart = headerSize + strings.length * 4;
  const totalSize = stringsStart + paddedDataLen;

  const out = new Uint8Array(totalSize);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, RES_STRING_POOL_TYPE, true);
  dv.setUint16(2, headerSize, true);
  dv.setUint32(4, totalSize, true);
  dv.setUint32(8, strings.length, true);
  dv.setUint32(12, 0, true); // styleCount
  dv.setUint32(16, 0, true); // UTF-16LE flags
  dv.setUint32(20, stringsStart, true);
  dv.setUint32(24, 0, true); // stylesStart

  for (let i = 0; i < offsets.length; i++) {
    dv.setUint32(headerSize + i * 4, offsets[i], true);
  }

  let cursor = stringsStart;
  for (const s of encodedStrings) {
    out.set(s, cursor);
    cursor += s.length;
  }

  return out;
}

export function encodeBinaryXml(
  root: BinaryXmlElement,
  namespaces: BinaryXmlNamespace[] = [
    { prefix: 'android', uri: 'http://schemas.android.com/apk/res/android' },
  ]
): Uint8Array {
  // Android requires resource-mapped attribute names to appear FIRST in the string pool
  // in exact index correspondence with RES_XML_RESOURCE_MAP_TYPE entries.
  const resAttrMap = new Map<string, number>();
  const otherStrings: string[] = [];

  function collectNode(el: BinaryXmlElement) {
    for (const attr of el.attributes ?? []) {
      if (attr.resId !== undefined) {
        if (!resAttrMap.has(attr.name)) {
          resAttrMap.set(attr.name, attr.resId);
        }
      }
    }
    for (const child of el.children ?? []) {
      collectNode(child);
    }
  }
  collectNode(root);

  const poolStrings: string[] = [];
  const resIds: number[] = [];
  const stringIndex = new Map<string, number>();

  const sortedResAttrs = [...resAttrMap.entries()].sort((a, b) => a[1] - b[1]);
  for (const [name, resId] of sortedResAttrs) {
    stringIndex.set(name, poolStrings.length);
    poolStrings.push(name);
    resIds.push(resId);
  }

  function addOther(str: string | undefined) {
    if (str === undefined) return;
    if (!stringIndex.has(str)) {
      stringIndex.set(str, poolStrings.length);
      poolStrings.push(str);
      otherStrings.push(str);
    }
  }

  for (const ns of namespaces) {
    addOther(ns.prefix);
    addOther(ns.uri);
  }

  function collectStrings(el: BinaryXmlElement) {
    addOther(el.ns);
    addOther(el.name);
    for (const attr of el.attributes ?? []) {
      addOther(attr.ns);
      addOther(attr.name);
      if (attr.value.type === 'string') {
        addOther(attr.value.value);
      }
    }
    for (const child of el.children ?? []) {
      collectStrings(child);
    }
  }
  collectStrings(root);

  const idxOf = (str?: string): number => {
    if (str === undefined) return 0xffffffff;
    const idx = stringIndex.get(str);
    return idx === undefined ? 0xffffffff : idx;
  };

  const chunks: Uint8Array[] = [];
  chunks.push(encodeStringPoolUtf16(poolStrings));

  if (resIds.length > 0) {
    const mapBuf = new Uint8Array(8 + resIds.length * 4);
    const mv = new DataView(mapBuf.buffer);
    mv.setUint16(0, RES_XML_RESOURCE_MAP_TYPE, true);
    mv.setUint16(2, 8, true);
    mv.setUint32(4, mapBuf.length, true);
    for (let i = 0; i < resIds.length; i++) {
      mv.setUint32(8 + i * 4, resIds[i], true);
    }
    chunks.push(mapBuf);
  }

  for (const ns of namespaces) {
    const buf = new Uint8Array(24);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, RES_XML_START_NAMESPACE_TYPE, true);
    dv.setUint16(2, 16, true);
    dv.setUint32(4, 24, true);
    dv.setUint32(8, 1, true);
    dv.setUint32(12, 0xffffffff, true);
    dv.setUint32(16, idxOf(ns.prefix), true);
    dv.setUint32(20, idxOf(ns.uri), true);
    chunks.push(buf);
  }

  let autoLine = 2;
  function emitElement(el: BinaryXmlElement) {
    const line = el.lineNumber ?? autoLine++;
    const attrs = [...(el.attributes ?? [])].sort((a, b) => {
      const aHas = a.resId !== undefined ? 0 : 1;
      const bHas = b.resId !== undefined ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      if (a.resId !== undefined && b.resId !== undefined && a.resId !== b.resId) {
        return a.resId - b.resId;
      }
      return a.name.localeCompare(b.name);
    });
    const size = 36 + attrs.length * 20;
    const startBuf = new Uint8Array(size);
    const dv = new DataView(startBuf.buffer);
    dv.setUint16(0, RES_XML_START_ELEMENT_TYPE, true);
    dv.setUint16(2, 16, true);
    dv.setUint32(4, size, true);
    dv.setUint32(8, line, true);
    dv.setUint32(12, 0xffffffff, true);
    dv.setUint32(16, idxOf(el.ns), true);
    dv.setUint32(20, idxOf(el.name), true);
    dv.setUint16(24, 20, true); // attributeStart
    dv.setUint16(26, 20, true); // attributeSize
    dv.setUint16(28, attrs.length, true);
    dv.setUint16(30, 0, true);
    dv.setUint16(32, 0, true);
    dv.setUint16(34, 0, true);

    for (let i = 0; i < attrs.length; i++) {
      const a = attrs[i];
      const base = 36 + i * 20;
      dv.setUint32(base, idxOf(a.ns), true);
      dv.setUint32(base + 4, idxOf(a.name), true);

      let rawValue = 0xffffffff;
      let dataType = TYPE_INT_DEC;
      let data = 0;

      if (a.value.type === 'string') {
        const strIdx = idxOf(a.value.value);
        rawValue = strIdx;
        dataType = TYPE_STRING;
        data = strIdx;
      } else if (a.value.type === 'int') {
        dataType = TYPE_INT_DEC;
        data = a.value.value >>> 0;
      } else if (a.value.type === 'bool') {
        dataType = TYPE_INT_BOOLEAN;
        data = a.value.value ? 0xffffffff : 0;
      } else if (a.value.type === 'ref') {
        dataType = TYPE_REFERENCE;
        data = a.value.value >>> 0;
      }

      dv.setUint32(base + 8, rawValue, true);
      dv.setUint16(base + 12, 8, true); // Res_value.size
      dv.setUint8(base + 14, 0); // Res_value.res0
      dv.setUint8(base + 15, dataType);
      dv.setUint32(base + 16, data, true);
    }
    chunks.push(startBuf);

    for (const child of el.children ?? []) {
      emitElement(child);
    }

    const endBuf = new Uint8Array(24);
    const ev = new DataView(endBuf.buffer);
    ev.setUint16(0, RES_XML_END_ELEMENT_TYPE, true);
    ev.setUint16(2, 16, true);
    ev.setUint32(4, 24, true);
    ev.setUint32(8, line, true);
    ev.setUint32(12, 0xffffffff, true);
    ev.setUint32(16, idxOf(el.ns), true);
    ev.setUint32(20, idxOf(el.name), true);
    chunks.push(endBuf);
  }

  emitElement(root);

  for (let i = namespaces.length - 1; i >= 0; i--) {
    const ns = namespaces[i];
    const buf = new Uint8Array(24);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, RES_XML_END_NAMESPACE_TYPE, true);
    dv.setUint16(2, 16, true);
    dv.setUint32(4, 24, true);
    dv.setUint32(8, autoLine, true);
    dv.setUint32(12, 0xffffffff, true);
    dv.setUint32(16, idxOf(ns.prefix), true);
    dv.setUint32(20, idxOf(ns.uri), true);
    chunks.push(buf);
  }

  const bodyLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const totalLen = 8 + bodyLen;
  const out = new Uint8Array(totalLen);
  const headerDv = new DataView(out.buffer);
  headerDv.setUint16(0, RES_XML_TYPE, true);
  headerDv.setUint16(2, 8, true);
  headerDv.setUint32(4, totalLen, true);

  let pos = 8;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

// ============================================================================
// 3. Android resources.arsc Binary Resource Table Encoder
// ============================================================================

export function encodeResourcesArsc(opts: {
  packageName: string;
  appName: string;
  iconResPath: string;
  methodXmlPath: string;
}): Uint8Array {
  // Global string pool values referenced by resource entries:
  // 0: appName ("Ceyboard")
  // 1: iconResPath ("res/mipmap-mdpi/ic_launcher.png")
  // 2: methodXmlPath ("res/xml/method.xml")
  const globalPool = encodeStringPoolUtf16([
    opts.appName,
    opts.iconResPath,
    opts.methodXmlPath,
  ]);

  // Package type strings (1-based IDs in resource IDs: 0x7f01..., 0x7f02..., 0x7f03...)
  const typePool = encodeStringPoolUtf16(['string', 'mipmap', 'xml']);
  // Key names
  const keyPool = encodeStringPoolUtf16(['app_name', 'ic_launcher', 'method']);

  const typeChunks: Uint8Array[] = [];
  for (let i = 0; i < 3; i++) {
    const typeId = i + 1;
    // ResTable_typeSpec (16-byte header + 4-byte config flags)
    const typeSpec = new Uint8Array(20);
    const tsv = new DataView(typeSpec.buffer);
    tsv.setUint16(0, RES_TABLE_TYPE_SPEC_TYPE, true);
    tsv.setUint16(2, 16, true);
    tsv.setUint32(4, 20, true);
    tsv.setUint8(8, typeId);
    tsv.setUint8(9, 0);
    tsv.setUint16(10, 0);
    tsv.setUint32(12, 1, true); // entryCount = 1
    tsv.setUint32(16, 0, true); // flags = 0

    // ResTable_type (84-byte header incl. 64-byte ResTable_config + 4-byte offset + 16-byte entry)
    const typeHeaderSize = 84;
    const entriesStart = typeHeaderSize + 4;
    const typeSize = entriesStart + 16;
    const typeChunk = new Uint8Array(typeSize);
    const tv = new DataView(typeChunk.buffer);
    tv.setUint16(0, RES_TABLE_TYPE_TYPE, true);
    tv.setUint16(2, typeHeaderSize, true);
    tv.setUint32(4, typeSize, true);
    tv.setUint8(8, typeId);
    tv.setUint8(9, 0);
    tv.setUint16(10, 0);
    tv.setUint32(12, 1, true); // entryCount = 1
    tv.setUint32(16, entriesStart, true);
    // ResTable_config at offset 20 (64 bytes): uint32 size = 64
    tv.setUint32(20, 64, true);
    // entryOffsets[0] at offset 84 = 0
    tv.setUint32(84, 0, true);
    // ResTable_entry (8 bytes) at offset 88
    tv.setUint16(88, 8, true); // entry.size
    tv.setUint16(90, 0, true); // entry.flags
    tv.setUint32(92, i, true); // key index in keyPool
    // Res_value (8 bytes) at offset 96
    tv.setUint16(96, 8, true);
    tv.setUint8(98, 0);
    tv.setUint8(99, TYPE_STRING);
    tv.setUint32(100, i, true); // global string pool index

    typeChunks.push(typeSpec, typeChunk);
  }

  const pkgHeaderSize = 288;
  const typeChunksLen = typeChunks.reduce((acc, c) => acc + c.length, 0);
  const pkgSize = pkgHeaderSize + typePool.length + keyPool.length + typeChunksLen;

  const pkgBuf = new Uint8Array(pkgSize);
  const pv = new DataView(pkgBuf.buffer);
  pv.setUint16(0, RES_TABLE_PACKAGE_TYPE, true);
  pv.setUint16(2, pkgHeaderSize, true);
  pv.setUint32(4, pkgSize, true);
  pv.setUint32(8, 0x7f, true); // package id 0x7f
  for (let i = 0; i < opts.packageName.length && i < 127; i++) {
    pv.setUint16(12 + i * 2, opts.packageName.charCodeAt(i), true);
  }
  pv.setUint32(268, pkgHeaderSize, true); // typeStrings
  pv.setUint32(272, 3, true); // lastPublicType
  pv.setUint32(276, pkgHeaderSize + typePool.length, true); // keyStrings
  pv.setUint32(280, 3, true); // lastPublicKey
  pv.setUint32(284, 0, true); // typeIdOffset

  let pCursor = pkgHeaderSize;
  pkgBuf.set(typePool, pCursor);
  pCursor += typePool.length;
  pkgBuf.set(keyPool, pCursor);
  pCursor += keyPool.length;
  for (const tc of typeChunks) {
    pkgBuf.set(tc, pCursor);
    pCursor += tc.length;
  }

  const totalSize = 12 + globalPool.length + pkgBuf.length;
  const out = new Uint8Array(totalSize);
  const tv = new DataView(out.buffer);
  tv.setUint16(0, RES_TABLE_TYPE, true);
  tv.setUint16(2, 12, true);
  tv.setUint32(4, totalSize, true);
  tv.setUint32(8, 1, true); // packageCount = 1
  out.set(globalPool, 12);
  out.set(pkgBuf, 12 + globalPool.length);

  return out;
}

// ============================================================================
// 4. Minimal Valid Dalvik DEX Compiler (dex\n035\0, ART dex2oat verifiable)
// ============================================================================

function writeUleb128(out: number[], value: number) {
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
}

export function buildMinimalDex(): Uint8Array {
  const enc = new TextEncoder();

  // Strings MUST be strictly sorted in UTF-8 lexicographical order
  const strings = [
    '<init>',
    'Landroid/app/Activity;',
    'Landroid/inputmethodservice/InputMethodService;',
    'Lcom/ceyboard/ime/CeyboardInputMethodService;',
    'Lcom/ceyboard/ime/MainActivity;',
    'V',
  ].sort();

  const strIdx = (s: string) => strings.indexOf(s);

  // Types sorted by descriptor_idx
  const typeDescriptors = [
    'Landroid/app/Activity;',
    'Landroid/inputmethodservice/InputMethodService;',
    'Lcom/ceyboard/ime/CeyboardInputMethodService;',
    'Lcom/ceyboard/ime/MainActivity;',
    'V',
  ];
  const typeIdx = (s: string) => typeDescriptors.indexOf(s);

  // Protos: only one ()V
  const protoCount = 1;

  // Methods sorted by (class_idx, name_idx, proto_idx)
  // class_idx:
  // 0: android.app.Activity.<init>()V
  // 1: android.inputmethodservice.InputMethodService.<init>()V
  // 2: com.ceyboard.ime.CeyboardInputMethodService.<init>()V
  // 3: com.ceyboard.ime.MainActivity.<init>()V
  const methods = [
    { classIdx: typeIdx('Landroid/app/Activity;'), protoIdx: 0, nameIdx: strIdx('<init>') },
    {
      classIdx: typeIdx('Landroid/inputmethodservice/InputMethodService;'),
      protoIdx: 0,
      nameIdx: strIdx('<init>'),
    },
    {
      classIdx: typeIdx('Lcom/ceyboard/ime/CeyboardInputMethodService;'),
      protoIdx: 0,
      nameIdx: strIdx('<init>'),
    },
    { classIdx: typeIdx('Lcom/ceyboard/ime/MainActivity;'), protoIdx: 0, nameIdx: strIdx('<init>') },
  ];

  // Fixed header & ID tables layout
  const headerSize = 0x70; // 112 bytes
  const stringIdsOff = headerSize;
  const typeIdsOff = stringIdsOff + strings.length * 4;
  const protoIdsOff = typeIdsOff + typeDescriptors.length * 4;
  const methodIdsOff = protoIdsOff + protoCount * 12;
  const classDefsOff = methodIdsOff + methods.length * 8;
  const classDefCount = 2;
  const dataOff = (classDefsOff + classDefCount * 32 + 3) & ~3;

  const dataBytes: number[] = [];
  const dataCursor = () => dataOff + dataBytes.length;
  const alignData4 = () => {
    while ((dataOff + dataBytes.length) % 4 !== 0) {
      dataBytes.push(0);
    }
  };

  // 1) Encode code_item for CeyboardInputMethodService.<init>() -> calls method 1 (InputMethodService.<init>)
  // 2) Encode code_item for MainActivity.<init>() -> calls method 0 (Activity.<init>)
  const emitInitCodeItem = (superMethodIdx: number): number => {
    alignData4();
    const off = dataCursor();
    const buf = new Uint8Array(16 + 8);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, 1, true); // registers_size = 1
    dv.setUint16(2, 1, true); // ins_size = 1 (this)
    dv.setUint16(4, 1, true); // outs_size = 1
    dv.setUint16(6, 0, true); // tries_size = 0
    dv.setUint32(8, 0, true); // debug_info_off = 0
    dv.setUint32(12, 4, true); // insns_size = 4 u16 units
    // invoke-direct {v0}, method@superMethodIdx  (format 35c: op=0x70, nArg=1 -> 0x1070, methodIdx, argReg=0)
    dv.setUint16(16, 0x1070, true);
    dv.setUint16(18, superMethodIdx, true);
    dv.setUint16(20, 0x0000, true);
    // return-void (0x000e)
    dv.setUint16(22, 0x000e, true);
    for (const b of buf) dataBytes.push(b);
    return off;
  };

  const imeCodeOff = emitInitCodeItem(1);
  const mainCodeOff = emitInitCodeItem(0);

  // Encode class_data_item for each class
  const emitClassData = (methodIdx: number, codeOff: number): number => {
    const off = dataCursor();
    writeUleb128(dataBytes, 0); // static_fields_size
    writeUleb128(dataBytes, 0); // instance_fields_size
    writeUleb128(dataBytes, 1); // direct_methods_size
    writeUleb128(dataBytes, 0); // virtual_methods_size
    writeUleb128(dataBytes, methodIdx); // method_idx_diff
    writeUleb128(dataBytes, 0x10001); // ACC_PUBLIC | ACC_CONSTRUCTOR
    writeUleb128(dataBytes, codeOff);
    return off;
  };

  const imeClassDataOff = emitClassData(2, imeCodeOff);
  const mainClassDataOff = emitClassData(3, mainCodeOff);

  // Encode string_data_item entries
  const stringDataOffsets: number[] = [];
  for (const s of strings) {
    stringDataOffsets.push(dataCursor());
    const utf8 = enc.encode(s);
    writeUleb128(dataBytes, s.length);
    for (const b of utf8) dataBytes.push(b);
    dataBytes.push(0); // null terminator
  }

  // Encode map_list (4-byte aligned)
  alignData4();
  const mapOff = dataCursor();
  const mapItems: Array<{ type: number; size: number; offset: number }> = [
    { type: 0x0000, size: 1, offset: 0 }, // TYPE_HEADER_ITEM
    { type: 0x0001, size: strings.length, offset: stringIdsOff }, // TYPE_STRING_ID_ITEM
    { type: 0x0002, size: typeDescriptors.length, offset: typeIdsOff }, // TYPE_TYPE_ID_ITEM
    { type: 0x0003, size: protoCount, offset: protoIdsOff }, // TYPE_PROTO_ID_ITEM
    { type: 0x0005, size: methods.length, offset: methodIdsOff }, // TYPE_METHOD_ID_ITEM
    { type: 0x0006, size: classDefCount, offset: classDefsOff }, // TYPE_CLASS_DEF_ITEM
    { type: 0x2001, size: 2, offset: imeCodeOff }, // TYPE_CODE_ITEM
    { type: 0x2000, size: 2, offset: imeClassDataOff }, // TYPE_CLASS_DATA_ITEM
    { type: 0x2002, size: strings.length, offset: stringDataOffsets[0] }, // TYPE_STRING_DATA_ITEM
    { type: 0x1000, size: 1, offset: mapOff }, // TYPE_MAP_LIST
  ];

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

  const fileSize = dataOff + dataBytes.length;
  const dex = new Uint8Array(fileSize);
  const dv = new DataView(dex.buffer);

  // Header
  dex.set(enc.encode('dex\n035\0'), 0);
  dv.setUint32(32, fileSize, true);
  dv.setUint32(36, headerSize, true);
  dv.setUint32(40, 0x12345678, true); // ENDIAN_CONSTANT
  dv.setUint32(44, 0, true); // link_size
  dv.setUint32(48, 0, true); // link_off
  dv.setUint32(52, mapOff, true);
  dv.setUint32(56, strings.length, true);
  dv.setUint32(60, stringIdsOff, true);
  dv.setUint32(64, typeDescriptors.length, true);
  dv.setUint32(68, typeIdsOff, true);
  dv.setUint32(72, protoCount, true);
  dv.setUint32(76, protoIdsOff, true);
  dv.setUint32(80, 0, true); // field_ids_size
  dv.setUint32(84, 0, true); // field_ids_off
  dv.setUint32(88, methods.length, true);
  dv.setUint32(92, methodIdsOff, true);
  dv.setUint32(96, classDefCount, true);
  dv.setUint32(100, classDefsOff, true);
  dv.setUint32(104, dataBytes.length, true);
  dv.setUint32(108, dataOff, true);

  // string_ids
  for (let i = 0; i < stringDataOffsets.length; i++) {
    dv.setUint32(stringIdsOff + i * 4, stringDataOffsets[i], true);
  }

  // type_ids
  for (let i = 0; i < typeDescriptors.length; i++) {
    dv.setUint32(typeIdsOff + i * 4, strIdx(typeDescriptors[i]), true);
  }

  // proto_ids: ()V -> shortyIdx = 'V', returnTypeIdx = typeIdx('V'), paramsOff = 0
  dv.setUint32(protoIdsOff, strIdx('V'), true);
  dv.setUint32(protoIdsOff + 4, typeIdx('V'), true);
  dv.setUint32(protoIdsOff + 8, 0, true);

  // method_ids
  for (let i = 0; i < methods.length; i++) {
    const base = methodIdsOff + i * 8;
    dv.setUint16(base, methods[i].classIdx, true);
    dv.setUint16(base + 2, methods[i].protoIdx, true);
    dv.setUint32(base + 4, methods[i].nameIdx, true);
  }

  // class_defs
  const classDefs = [
    {
      classIdx: typeIdx('Lcom/ceyboard/ime/CeyboardInputMethodService;'),
      superIdx: typeIdx('Landroid/inputmethodservice/InputMethodService;'),
      classDataOff: imeClassDataOff,
    },
    {
      classIdx: typeIdx('Lcom/ceyboard/ime/MainActivity;'),
      superIdx: typeIdx('Landroid/app/Activity;'),
      classDataOff: mainClassDataOff,
    },
  ];
  for (let i = 0; i < classDefs.length; i++) {
    const base = classDefsOff + i * 32;
    dv.setUint32(base, classDefs[i].classIdx, true);
    dv.setUint32(base + 4, 0x0001, true); // ACC_PUBLIC
    dv.setUint32(base + 8, classDefs[i].superIdx, true);
    dv.setUint32(base + 12, 0, true); // interfaces_off
    dv.setUint32(base + 16, 0xffffffff, true); // source_file_idx = NO_INDEX
    dv.setUint32(base + 20, 0, true); // annotations_off
    dv.setUint32(base + 24, classDefs[i].classDataOff, true);
    dv.setUint32(base + 28, 0, true); // static_values_off
  }

  // data section
  dex.set(dataBytes, dataOff);

  // Compute SHA-1 signature (bytes 32..end) -> stored at bytes 12..31
  const sha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
  dex.set(sha1, 12);

  // Compute Adler-32 checksum (bytes 12..end) -> stored at bytes 8..11
  const chk = adler32(dex.subarray(12));
  dv.setUint32(8, chk, true);

  return dex;
}
