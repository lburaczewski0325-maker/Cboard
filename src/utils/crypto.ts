export interface IdentityKeyPair {
  publicKey: string;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
  createdAt: number;
}

export interface SavedKeyEntry {
  id: string;
  label: string;
  publicKey: string;
  fingerprint: string;
  addedAt: number;
}

export type DecryptResult =
  | {
      ok: true;
      plaintext: string;
      senderFingerprint: string;
      matchedKeyLabel: string;
      matchedKeyId: string;
    }
  | {
      ok: false;
      error: string;
    };

const KEY_PREFIX = 'CEY1:';
const MSG_PREFIX = 'CEY_MSG[v1:';
const MSG_SUFFIX = ']';

function getCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is unavailable in this environment.');
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function computeFingerprint(publicKey: string): Promise<string> {
  const subtle = getCrypto().subtle;
  const encoded = new TextEncoder().encode(publicKey.trim());
  const hash = await subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(hash);
  const hex = Array.from(bytes.slice(0, 4))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export async function generateIdentityKeyPair(): Promise<IdentityKeyPair> {
  const subtle = getCrypto().subtle;
  const keyPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const rawPublic = new Uint8Array(await subtle.exportKey('raw', keyPair.publicKey));
  const publicKey = `${KEY_PREFIX}${bytesToBase64Url(rawPublic)}`;
  const privateKeyJwk = await subtle.exportKey('jwk', keyPair.privateKey);
  const fingerprint = await computeFingerprint(publicKey);

  return {
    publicKey,
    privateKeyJwk,
    fingerprint,
    createdAt: Date.now(),
  };
}

export async function publicKeyFromPrivateJwk(privateKeyJwk: JsonWebKey): Promise<string> {
  const publicJwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: privateKeyJwk.x,
    y: privateKeyJwk.y,
    ext: true,
  };
  const subtle = getCrypto().subtle;
  const pubKey = await subtle.importKey(
    'jwk',
    publicJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );
  const raw = new Uint8Array(await subtle.exportKey('raw', pubKey));
  return `${KEY_PREFIX}${bytesToBase64Url(raw)}`;
}

export async function importPublicKey(publicKeyStr: string): Promise<CryptoKey> {
  const trimmed = publicKeyStr.trim();
  if (!trimmed.startsWith(KEY_PREFIX)) {
    throw new Error('Key must start with CEY1:');
  }
  const body = trimmed.slice(KEY_PREFIX.length);
  const rawBytes = base64UrlToBytes(body);
  if (rawBytes.length !== 65 || rawBytes[0] !== 0x04) {
    throw new Error('Invalid Ceyboard P-256 key format.');
  }
  const subtle = getCrypto().subtle;
  return subtle.importKey(
    'raw',
    rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );
}

export async function validatePublicKey(publicKeyStr: string): Promise<{ valid: true; normalized: string; fingerprint: string } | { valid: false; error: string }> {
  try {
    const normalized = publicKeyStr.trim();
    await importPublicKey(normalized);
    const fingerprint = await computeFingerprint(normalized);
    return { valid: true, normalized, fingerprint };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid key format.',
    };
  }
}

async function deriveSharedAesKey(privateKeyJwk: JsonWebKey, peerPublicKeyStr: string): Promise<CryptoKey> {
  const subtle = getCrypto().subtle;
  const privateKey = await subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const peerPublicKey = await importPublicKey(peerPublicKeyStr);
  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    privateKey,
    256
  );
  const domainInfo = new TextEncoder().encode('Ceyboard-E2E-v1');
  const sharedBytes = new Uint8Array(sharedBits);
  const combined = new Uint8Array(sharedBytes.length + domainInfo.length);
  combined.set(sharedBytes, 0);
  combined.set(domainInfo, sharedBytes.length);

  const aesKeyBytes = await subtle.digest('SHA-256', combined);
  return subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedPayload(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith(MSG_PREFIX) && trimmed.endsWith(MSG_SUFFIX);
}

export async function encryptMessage(
  plaintext: string,
  senderPrivateJwk: JsonWebKey,
  senderPublicKey: string,
  recipientPublicKey: string
): Promise<string> {
  if (!plaintext.trim()) {
    throw new Error('Cannot encrypt an empty message.');
  }
  const subtle = getCrypto().subtle;
  const aesKey = await deriveSharedAesKey(senderPrivateJwk, recipientPublicKey);
  const iv = getCrypto().getRandomValues(new Uint8Array(12));
  const payloadBytes = new TextEncoder().encode(plaintext);

  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    payloadBytes
  );

  const senderFp = await computeFingerprint(senderPublicKey);
  const ivB64 = bytesToBase64Url(iv);
  const ctB64 = bytesToBase64Url(new Uint8Array(cipherBuffer));

  return `${MSG_PREFIX}${senderFp}:${ivB64}:${ctB64}${MSG_SUFFIX}`;
}

export async function decryptMessageWithKey(
  ciphertext: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKey: string
): Promise<string> {
  const trimmed = ciphertext.trim();
  if (!isEncryptedPayload(trimmed)) {
    throw new Error('Not a valid Ceyboard encrypted message.');
  }
  const inner = trimmed.slice(MSG_PREFIX.length, -MSG_SUFFIX.length);
  const parts = inner.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload.');
  }
  const [, ivB64, ctB64] = parts;
  const iv = base64UrlToBytes(ivB64);
  const ct = base64UrlToBytes(ctB64);

  const subtle = getCrypto().subtle;
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKey);
  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer },
    aesKey,
    ct.buffer.slice(ct.byteOffset, ct.byteOffset + ct.byteLength) as ArrayBuffer
  );
  return new TextDecoder().decode(plainBuffer);
}

export async function decryptMessageFromVault(
  ciphertext: string,
  myIdentity: IdentityKeyPair,
  savedKeys: SavedKeyEntry[]
): Promise<DecryptResult> {
  const trimmed = ciphertext.trim();
  if (!isEncryptedPayload(trimmed)) {
    return { ok: false, error: 'Copied text is not a Ceyboard encrypted message.' };
  }
  const inner = trimmed.slice(MSG_PREFIX.length, -MSG_SUFFIX.length);
  const parts = inner.split(':');
  if (parts.length !== 3) {
    return { ok: false, error: 'Encrypted payload structure is invalid.' };
  }
  const [senderFp] = parts;

  // Build candidate keys: fingerprint match first, then remaining vault keys, then own key (self-note)
  const matchingFpKeys = savedKeys.filter((k) => k.fingerprint === senderFp);
  const otherKeys = savedKeys.filter((k) => k.fingerprint !== senderFp);
  const candidates: Array<{ id: string; label: string; publicKey: string }> = [
    ...matchingFpKeys,
    ...otherKeys,
    { id: 'self', label: 'My Key (Self)', publicKey: myIdentity.publicKey },
  ];

  for (const candidate of candidates) {
    try {
      const plaintext = await decryptMessageWithKey(trimmed, myIdentity.privateKeyJwk, candidate.publicKey);
      return {
        ok: true,
        plaintext,
        senderFingerprint: senderFp,
        matchedKeyLabel: candidate.label || `Key ${candidate.publicKey.slice(5, 13)}`,
        matchedKeyId: candidate.id,
      };
    } catch {
      // Try next candidate key
    }
  }

  return {
    ok: false,
    error: 'No matching key found in your Keys tab. Paste the sender’s Ceyboard key to unlock.',
  };
}

export interface DemoPeerSeed {
  id: string;
  label: string;
  privateKeyJwk: JsonWebKey;
}

export const DEMO_PEER_SEEDS: DemoPeerSeed[] = [
  {
    id: 'demo-elena',
    label: 'Elena (Madrid)',
    privateKeyJwk: {
      key_ops: ['deriveBits'],
      ext: true,
      kty: 'EC',
      x: 'UwA2oPwc2ab1h0gZ6Pi1dP520EeblQytxBv8Z6GZuBk',
      y: 'C-URhiQy0UX8_deoEoBZSFqWxk9c2ZtzFza1rsK7CvE',
      crv: 'P-256',
      d: 'RS_ukjPrFuiH9aKOLCBTq6xBOXvQkaLg5vmm0WK4ct0',
    },
  },
  {
    id: 'demo-marcus',
    label: 'Marcus',
    privateKeyJwk: {
      key_ops: ['deriveBits'],
      ext: true,
      kty: 'EC',
      x: 'OWyLDdmCgFBzBR0o8jjHkxLaWqA6oyJDfPli1PYRAuE',
      y: 'HaU6q1iDfPOaV39BCHKY05nUHRSZihnAQaWkcVnds1Y',
      crv: 'P-256',
      d: 'iPGifjhs-uuidbz2VwQxS07wE3CpKvUfKsGSu2QaENU',
    },
  },
];

export async function buildInitialDemoSavedKeys(): Promise<SavedKeyEntry[]> {
  const entries: SavedKeyEntry[] = [];
  for (let i = 0; i < DEMO_PEER_SEEDS.length; i++) {
    const seed = DEMO_PEER_SEEDS[i];
    const publicKey = await publicKeyFromPrivateJwk(seed.privateKeyJwk);
    const fingerprint = await computeFingerprint(publicKey);
    entries.push({
      id: seed.id,
      label: seed.label,
      publicKey,
      fingerprint,
      addedAt: Date.now() - (2 - i) * 3600_000,
    });
  }
  return entries;
}
