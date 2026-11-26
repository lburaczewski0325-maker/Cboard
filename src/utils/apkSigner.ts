import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildZipArchiveDetailed, type ZipEntryInput } from './androidBinary.ts';

const APK_SIG_BLOCK_MAGIC = Buffer.from('APK Sig Block 42', 'ascii');
const APK_SIGNATURE_SCHEME_V2_BLOCK_ID = 0x7109871a;
const APK_SIGNATURE_SCHEME_V3_BLOCK_ID = 0xf05368c0;
const VERITY_PADDING_BLOCK_ID = 0x42726577;
const SIGNATURE_RSA_PKCS1_V15_WITH_SHA256 = 0x0103;
const ONE_MB = 1024 * 1024;

export interface SigningMaterial {
  privateKeyPem: string;
  certPem: string;
  certDer: Uint8Array;
  spkiDer: Uint8Array;
  keystoreBytes: Uint8Array;
  fingerprintSha256: string;
}

const cachedMaterial = new Map<string, SigningMaterial>();

function getPersistentKeyDir(channel: string): string {
  const baseDir = process.env.CEYBOARD_KEYSTORE_DIR || path.resolve(process.cwd(), '.ceyboard-keys');
  return path.join(baseDir, channel);
}

export function getOrCreateSigningMaterial(channel: string): SigningMaterial {
  const existing = cachedMaterial.get(channel);
  if (existing) return existing;

  const keyDir = getPersistentKeyDir(channel);
  const keyPath = path.join(keyDir, 'release.key.pem');
  const certPath = path.join(keyDir, 'release.cert.pem');
  const ksPath = path.join(keyDir, 'release.keystore');

  fs.mkdirSync(keyDir, { recursive: true });

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath) || !fs.existsSync(ksPath)) {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        keyPath,
        '-out',
        certPath,
        '-days',
        '3650',
        '-sha256',
        '-subj',
        `/CN=Ceyboard ${channel}/OU=Android/O=Ceyboard/C=US`,
      ],
      { stdio: 'pipe' }
    );

    execFileSync(
      'openssl',
      [
        'pkcs12',
        '-export',
        '-out',
        ksPath,
        '-inkey',
        keyPath,
        '-in',
        certPath,
        '-name',
        channel === 'beta' ? 'ceyboardbeta' : 'ceyboardrelease',
        '-passout',
        'pass:ceyboard2026',
      ],
      { stdio: 'pipe' }
    );
  }

  const privateKeyPem = fs.readFileSync(keyPath, 'utf8');
  const certPem = fs.readFileSync(certPath, 'utf8');
  const keystoreBytes = new Uint8Array(fs.readFileSync(ksPath));

  const x509 = new crypto.X509Certificate(certPem);
  const certDer = new Uint8Array(x509.raw);
  const spkiDer = new Uint8Array(
    crypto.createPublicKey(certPem).export({ type: 'spki', format: 'der' })
  );
  const fingerprintSha256 = crypto.createHash('sha256').update(certDer).digest('hex');

  const material: SigningMaterial = {
    privateKeyPem,
    certPem,
    certDer,
    spkiDer,
    keystoreBytes,
    fingerprintSha256,
  };
  cachedMaterial.set(channel, material);
  return material;
}

function signCmsDetached(content: Uint8Array, material: SigningMaterial): Uint8Array {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceyboard-cms-'));
  try {
    const sfPath = path.join(tmpDir, 'CERT.SF');
    const certPath = path.join(tmpDir, 'cert.pem');
    const keyPath = path.join(tmpDir, 'key.pem');
    const rsaPath = path.join(tmpDir, 'CERT.RSA');

    fs.writeFileSync(sfPath, content);
    fs.writeFileSync(certPath, material.certPem);
    fs.writeFileSync(keyPath, material.privateKeyPem);

    execFileSync(
      'openssl',
      [
        'cms',
        '-sign',
        '-in',
        sfPath,
        '-signer',
        certPath,
        '-inkey',
        keyPath,
        '-outform',
        'DER',
        '-out',
        rsaPath,
        '-binary',
        '-noattr',
        '-md',
        'sha256',
      ],
      { stdio: 'pipe' }
    );

    return new Uint8Array(fs.readFileSync(rsaPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function u32le(val: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, val >>> 0, true);
  return b;
}

function u64le(val: number): Uint8Array {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(val), true);
  return b;
}

function lenPrefixed32(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + data.length);
  new DataView(out.buffer).setUint32(0, data.length >>> 0, true);
  out.set(data, 4);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function computeApkV2Digest(sec1: Uint8Array, sec3: Uint8Array, sec4: Uint8Array): Uint8Array {
  const chunkDigests: Uint8Array[] = [];
  for (const section of [sec1, sec3, sec4]) {
    let pos = 0;
    if (section.length === 0) {
      const h = crypto.createHash('sha256').update(new Uint8Array([0xa5, 0, 0, 0, 0])).digest();
      chunkDigests.push(new Uint8Array(h));
      continue;
    }
    while (pos < section.length) {
      const end = Math.min(pos + ONE_MB, section.length);
      const chunk = section.subarray(pos, end);
      const h = crypto
        .createHash('sha256')
        .update(new Uint8Array([0xa5]))
        .update(u32le(chunk.length))
        .update(chunk)
        .digest();
      chunkDigests.push(new Uint8Array(h));
      pos = end;
    }
  }

  const top = crypto
    .createHash('sha256')
    .update(new Uint8Array([0x5a]))
    .update(u32le(chunkDigests.length))
    .update(concatBytes(chunkDigests))
    .digest();

  return new Uint8Array(top);
}

export function buildSignedApk(
  unsignedEntries: ZipEntryInput[],
  channel: string
): { apkBytes: Uint8Array; material: SigningMaterial } {
  const material = getOrCreateSigningMaterial(channel);
  const enc = new TextEncoder();

  // 1. JAR v1 Signature: META-INF/MANIFEST.MF + META-INF/CERT.SF + META-INF/CERT.RSA
  const manifestHeader = 'Manifest-Version: 1.0\r\nCreated-By: Ceyboard APK Compiler 2.5\r\n\r\n';
  const manifestSections: string[] = [];
  const sfSections: string[] = [];

  for (const entry of unsignedEntries) {
    const digest = crypto.createHash('sha256').update(entry.content).digest('base64');
    const sectionStr = `Name: ${entry.name}\r\nSHA-256-Digest: ${digest}\r\n\r\n`;
    manifestSections.push(sectionStr);

    const sectionDigest = crypto
      .createHash('sha256')
      .update(enc.encode(sectionStr))
      .digest('base64');
    sfSections.push(`Name: ${entry.name}\r\nSHA-256-Digest: ${sectionDigest}\r\n\r\n`);
  }

  const manifestText = manifestHeader + manifestSections.join('');
  const manifestBytes = enc.encode(manifestText);
  const manifestDigest = crypto.createHash('sha256').update(manifestBytes).digest('base64');

  const sfText =
    `Signature-Version: 1.0\r\n` +
    `Created-By: Ceyboard APK Signer 2.5\r\n` +
    `SHA-256-Digest-Manifest: ${manifestDigest}\r\n` +
    `X-Android-APK-Signed: 2, 3\r\n\r\n` +
    sfSections.join('');
  const sfBytes = enc.encode(sfText);
  const rsaBytes = signCmsDetached(sfBytes, material);

  const allEntries: ZipEntryInput[] = [
    ...unsignedEntries,
    { name: 'META-INF/MANIFEST.MF', content: manifestBytes, compress: true },
    { name: 'META-INF/CERT.SF', content: sfBytes, compress: true },
    { name: 'META-INF/CERT.RSA', content: rsaBytes, compress: false },
  ];

  // 2. Build aligned ZIP archive
  const zip = buildZipArchiveDetailed(allEntries);
  const sec1 = zip.archive.subarray(0, zip.centralDirectoryOffset);
  const sec3 = zip.archive.subarray(zip.centralDirectoryOffset, zip.eocdOffset);
  const sec4Original = zip.archive.subarray(zip.eocdOffset);

  // 3. Compute APK Signature Scheme v2 & v3 content digest
  const contentDigest = computeApkV2Digest(sec1, sec3, sec4Original);

  const digestEntry = lenPrefixed32(
    concatBytes([u32le(SIGNATURE_RSA_PKCS1_V15_WITH_SHA256), lenPrefixed32(contentDigest)])
  );
  const digestsSeq = lenPrefixed32(digestEntry);
  const certsSeq = lenPrefixed32(lenPrefixed32(material.certDer));
  const additionalAttrs = lenPrefixed32(new Uint8Array(0));

  // Build APK Signature Scheme v2 block (0x7109871a)
  const v2SignedData = concatBytes([digestsSeq, certsSeq, additionalAttrs]);
  const v2SigBytes = new Uint8Array(
    crypto.sign('sha256', v2SignedData, material.privateKeyPem)
  );
  const v2SigsSeq = lenPrefixed32(
    lenPrefixed32(
      concatBytes([u32le(SIGNATURE_RSA_PKCS1_V15_WITH_SHA256), lenPrefixed32(v2SigBytes)])
    )
  );
  const v2Signer = concatBytes([
    lenPrefixed32(v2SignedData),
    v2SigsSeq,
    lenPrefixed32(material.spkiDer),
  ]);
  const v2BlockValue = lenPrefixed32(lenPrefixed32(v2Signer));
  const v2PairBody = concatBytes([u32le(APK_SIGNATURE_SCHEME_V2_BLOCK_ID), v2BlockValue]);
  const v2Pair = concatBytes([u64le(v2PairBody.length), v2PairBody]);

  // Build APK Signature Scheme v3 block (0xf05368c0, API 28..0x7fffffff per apksigner standard)
  const MIN_SDK = 28;
  const MAX_SDK = 0x7fffffff;
  const v3SignedData = concatBytes([
    digestsSeq,
    certsSeq,
    u32le(MIN_SDK),
    u32le(MAX_SDK),
    additionalAttrs,
  ]);
  const v3SigBytes = new Uint8Array(
    crypto.sign('sha256', v3SignedData, material.privateKeyPem)
  );
  const v3SigsSeq = lenPrefixed32(
    lenPrefixed32(
      concatBytes([u32le(SIGNATURE_RSA_PKCS1_V15_WITH_SHA256), lenPrefixed32(v3SigBytes)])
    )
  );
  const v3Signer = concatBytes([
    lenPrefixed32(v3SignedData),
    u32le(MIN_SDK),
    u32le(MAX_SDK),
    v3SigsSeq,
    lenPrefixed32(material.spkiDer),
  ]);
  const v3BlockValue = lenPrefixed32(lenPrefixed32(v3Signer));
  const v3PairBody = concatBytes([u32le(APK_SIGNATURE_SCHEME_V3_BLOCK_ID), v3BlockValue]);
  const v3Pair = concatBytes([u64le(v3PairBody.length), v3PairBody]);

  // 4. Add Verity Padding Block (0x42726577) so cdOffset is 4096-byte page aligned (apksigner standard)
  const pairsList: Uint8Array[] = [v2Pair, v3Pair];
  const baseBlockLen = 8 + v2Pair.length + v3Pair.length + 8 + 16;
  const rem = (sec1.length + baseBlockLen) % 4096;
  if (rem !== 0) {
    let padTotal = 4096 - rem;
    if (padTotal < 12) padTotal += 4096;
    const zeroLen = padTotal - 12;
    const padPairBody = concatBytes([u32le(VERITY_PADDING_BLOCK_ID), new Uint8Array(zeroLen)]);
    pairsList.push(concatBytes([u64le(padPairBody.length), padPairBody]));
  }

  const allPairs = concatBytes(pairsList);
  const sizeOfBlock = allPairs.length + 8 + 16;
  const signingBlock = concatBytes([
    u64le(sizeOfBlock),
    allPairs,
    u64le(sizeOfBlock),
    APK_SIG_BLOCK_MAGIC,
  ]);

  // Patch EOCD Central Directory offset to account for inserted signingBlock
  const sec4Patched = new Uint8Array(sec4Original);
  new DataView(sec4Patched.buffer).setUint32(
    16,
    zip.centralDirectoryOffset + signingBlock.length,
    true
  );

  const apkBytes = concatBytes([sec1, signingBlock, sec3, sec4Patched]);
  return { apkBytes, material };
}

export interface ApkIntegrityReport {
  validZip: boolean;
  hasBinaryManifest: boolean;
  hasResourcesArscAligned: boolean;
  hasValidDex: boolean;
  hasV1Signature: boolean;
  hasV2SignatureValid: boolean;
  hasV3SignatureValid: boolean;
  cdOffset: number;
  signingBlockOffset: number;
}

export function verifyApkIntegrity(apkBytes: Uint8Array): ApkIntegrityReport {
  const view = new DataView(apkBytes.buffer, apkBytes.byteOffset, apkBytes.byteLength);

  // Locate EOCD (last 22 bytes since comment length = 0)
  const eocdOffset = apkBytes.length - 22;
  const eocdSig = view.getUint32(eocdOffset, true);
  const validZip = eocdSig === 0x06054b50;
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);

  // Check APK Sig Block 42 right before cdOffset
  const magicSlice = apkBytes.subarray(cdOffset - 16, cdOffset);
  const hasMagic = Buffer.from(magicSlice).equals(APK_SIG_BLOCK_MAGIC);
  let hasV2SignatureValid = false;
  let hasV3SignatureValid = false;
  let signingBlockOffset = cdOffset;

  if (hasMagic) {
    const trailingSize = Number(view.getBigUint64(cdOffset - 24, true));
    signingBlockOffset = cdOffset - 8 - trailingSize;
    const leadingSize = Number(view.getBigUint64(signingBlockOffset, true));

    if (leadingSize === trailingSize && signingBlockOffset > 0) {
      // Recompute content digest with EOCD patched to signingBlockOffset
      const sec1 = apkBytes.subarray(0, signingBlockOffset);
      const sec3 = apkBytes.subarray(cdOffset, cdOffset + cdSize);
      const sec4 = new Uint8Array(apkBytes.subarray(eocdOffset));
      new DataView(sec4.buffer).setUint32(16, signingBlockOffset, true);
      const expectedDigest = computeApkV2Digest(sec1, sec3, sec4);

      let cursor = signingBlockOffset + 8;
      const pairsEnd = cdOffset - 24;
      while (cursor + 12 <= pairsEnd) {
        const pairLen = Number(view.getBigUint64(cursor, true));
        const pairId = view.getUint32(cursor + 8, true);

        if (pairId === APK_SIGNATURE_SCHEME_V2_BLOCK_ID || pairId === APK_SIGNATURE_SCHEME_V3_BLOCK_ID) {
          const isV3 = pairId === APK_SIGNATURE_SCHEME_V3_BLOCK_ID;
          const valStart = cursor + 12;
          const firstSignerLen = view.getUint32(valStart + 4, true);
          const signerStart = valStart + 8;
          const signedDataLen = view.getUint32(signerStart, true);
          const signedDataStart = signerStart + 4;
          const signedData = apkBytes.subarray(signedDataStart, signedDataStart + signedDataLen);

          const sdv = new DataView(signedData.buffer, signedData.byteOffset, signedData.byteLength);
          const digestsSeqLen = sdv.getUint32(0, true);
          const firstDigestLen = sdv.getUint32(4, true);
          const digestAlg = sdv.getUint32(8, true);
          const digestLen = sdv.getUint32(12, true);
          const embeddedDigest = signedData.subarray(16, 16 + digestLen);

          const certsOffset = 4 + digestsSeqLen;
          const certsSeqLen = sdv.getUint32(certsOffset, true);
          const certLen = sdv.getUint32(certsOffset + 4, true);
          const certDer = signedData.subarray(certsOffset + 8, certsOffset + 8 + certLen);

          // In v3, signer has extra 8 bytes (minSdk + maxSdk) between signedData and signatures
          let v3SdkOk = true;
          if (isV3) {
            const signedSdkOffset = 4 + digestsSeqLen + 4 + certsSeqLen;
            const signedMinSdk = sdv.getUint32(signedSdkOffset, true);
            const signedMaxSdk = sdv.getUint32(signedSdkOffset + 4, true);
            const outerMinSdk = view.getUint32(signedDataStart + signedDataLen, true);
            const outerMaxSdk = view.getUint32(signedDataStart + signedDataLen + 4, true);
            v3SdkOk =
              signedMinSdk === outerMinSdk &&
              signedMaxSdk === outerMaxSdk &&
              outerMinSdk >= 28 &&
              outerMaxSdk >= outerMinSdk;
          }

          const sigsOffset = signedDataStart + signedDataLen + (isV3 ? 8 : 0);
          const sigsSeqLen = view.getUint32(sigsOffset, true);
          const sigItemLen = view.getUint32(sigsOffset + 4, true);
          const sigAlgId = view.getUint32(sigsOffset + 8, true);
          const sigBytesLen = view.getUint32(sigsOffset + 12, true);
          const sigBytes = apkBytes.subarray(sigsOffset + 16, sigsOffset + 16 + sigBytesLen);

          const pubOffset = sigsOffset + 4 + sigsSeqLen;
          const pubLen = view.getUint32(pubOffset, true);
          const pubDer = apkBytes.subarray(pubOffset + 4, pubOffset + 4 + pubLen);

          const pubKey = crypto.createPublicKey({
            key: Buffer.from(pubDer),
            format: 'der',
            type: 'spki',
          });
          const x509 = new crypto.X509Certificate(Buffer.from(certDer));
          const sigOk = crypto.verify('sha256', signedData, pubKey, sigBytes);
          const certMatchesPub = Buffer.from(
            x509.publicKey.export({ format: 'der', type: 'spki' })
          ).equals(Buffer.from(pubDer));
          const digestMatches = Buffer.from(embeddedDigest).equals(Buffer.from(expectedDigest));

          if (
            firstSignerLen > 0 &&
            firstDigestLen > 0 &&
            sigItemLen > 0 &&
            certsSeqLen > 0 &&
            v3SdkOk &&
            digestAlg === SIGNATURE_RSA_PKCS1_V15_WITH_SHA256 &&
            sigAlgId === SIGNATURE_RSA_PKCS1_V15_WITH_SHA256 &&
            sigOk &&
            certMatchesPub &&
            digestMatches
          ) {
            if (isV3) hasV3SignatureValid = true;
            else hasV2SignatureValid = true;
          }
        }
        cursor += 8 + pairLen;
      }
    }
  }

  // Scan local headers up to signingBlockOffset
  let pos = 0;
  let hasBinaryManifest = false;
  let hasResourcesArscAligned = false;
  let hasValidDex = false;
  let hasManifestMf = false;
  let hasCertSf = false;
  let hasCertRsa = false;
  const dec = new TextDecoder();

  while (pos + 30 <= signingBlockOffset) {
    if (view.getUint32(pos, true) !== 0x04034b50) break;
    const method = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = dec.decode(apkBytes.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    const data = apkBytes.subarray(dataStart, dataStart + compSize);

    if (name === 'AndroidManifest.xml' && method === 0) {
      hasBinaryManifest = data[0] === 0x03 && data[1] === 0x00;
    } else if (name === 'resources.arsc') {
      hasResourcesArscAligned =
        method === 0 && dataStart % 4 === 0 && data[0] === 0x02 && data[1] === 0x00;
    } else if (name === 'classes.dex' && method === 0) {
      hasValidDex = dec.decode(data.subarray(0, 8)) === 'dex\n035\0';
    } else if (name === 'META-INF/MANIFEST.MF') {
      hasManifestMf = compSize > 0;
    } else if (name === 'META-INF/CERT.SF') {
      hasCertSf = compSize > 0;
    } else if (name === 'META-INF/CERT.RSA') {
      hasCertRsa = compSize > 100 && data[0] === 0x30;
    }

    pos = dataStart + compSize;
  }

  return {
    validZip,
    hasBinaryManifest,
    hasResourcesArscAligned,
    hasValidDex,
    hasV1Signature: hasManifestMf && hasCertSf && hasCertRsa,
    hasV2SignatureValid,
    hasV3SignatureValid,
    cdOffset,
    signingBlockOffset,
  };
}
