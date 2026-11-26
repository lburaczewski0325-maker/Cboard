import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateIdentityKeyPair,
  validatePublicKey,
  encryptMessage,
  decryptMessageFromVault,
  buildInitialDemoSavedKeys,
  DEMO_PEER_SEEDS,
  publicKeyFromPrivateJwk,
} from './crypto';
import {
  INITIAL_CLIPBOARD_STATE,
  stageClipboardCopy,
  clearClipboardState,
  unlockFromClipboard,
} from './clipboardState';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  APK_RELEASES,
  checkApkUpdate,
  compareSemver,
  buildCeyboardApkBytes,
  buildKeystoreBytes,
  buildAndroidProjectZipBytes,
  verifyApkIntegrity,
} from './apkBuilder';
import { adler32 } from './androidBinary';

test('ECDH P-256 + AES-256-GCM encrypts and decrypts using only saved peer key', async () => {
  const alice = await generateIdentityKeyPair();
  const bob = await generateIdentityKeyPair();

  const aliceValidation = await validatePublicKey(alice.publicKey);
  assert.equal(aliceValidation.valid, true);

  const bobSavedKeys = [
    {
      id: 'k1',
      label: 'Alice',
      publicKey: alice.publicKey,
      fingerprint: alice.fingerprint,
      addedAt: Date.now(),
    },
  ];

  const ciphertext = await encryptMessage(
    'Meet me at 7pm behind the library',
    alice.privateKeyJwk,
    alice.publicKey,
    bob.publicKey
  );

  assert.equal(ciphertext.startsWith('CEY_MSG[v1:'), true);
  assert.equal(ciphertext.endsWith(']'), true);

  const decrypted = await decryptMessageFromVault(ciphertext, bob, bobSavedKeys);
  assert.equal(decrypted.ok, true);
  if (decrypted.ok) {
    assert.equal(decrypted.plaintext, 'Meet me at 7pm behind the library');
    assert.equal(decrypted.matchedKeyLabel, 'Alice');
  }
});

test('Decryption fails cleanly when sender key is NOT in the vault', async () => {
  const alice = await generateIdentityKeyPair();
  const bob = await generateIdentityKeyPair();

  const ciphertext = await encryptMessage(
    'Secret note',
    alice.privateKeyJwk,
    alice.publicKey,
    bob.publicKey
  );

  const decrypted = await decryptMessageFromVault(ciphertext, bob, []);
  assert.equal(decrypted.ok, false);
});

test('Demo peer seeds decrypt properly with buildInitialDemoSavedKeys', async () => {
  const user = await generateIdentityKeyPair();
  const demoKeys = await buildInitialDemoSavedKeys();
  assert.equal(demoKeys.length, 2);

  const elenaSeed = DEMO_PEER_SEEDS[0];
  const elenaPub = await publicKeyFromPrivateJwk(elenaSeed.privateKeyJwk);
  const cipherFromElena = await encryptMessage(
    'Hola! Did you arrive safely?',
    elenaSeed.privateKeyJwk,
    elenaPub,
    user.publicKey
  );

  const res = await decryptMessageFromVault(cipherFromElena, user, demoKeys);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.plaintext, 'Hola! Did you arrive safely?');
    assert.equal(res.matchedKeyLabel, 'Elena (Madrid)');
  }
});

test('Clipboard state requires copy first and auto-clears after decryption', async () => {
  const alice = await generateIdentityKeyPair();
  const bob = await generateIdentityKeyPair();
  const bobVault = [
    {
      id: 'k-alice',
      label: 'Alice',
      publicKey: alice.publicKey,
      fingerprint: alice.fingerprint,
      addedAt: Date.now(),
    },
  ];

  // Empty clipboard should fail with copy-first guidance
  const emptyAttempt = await unlockFromClipboard(
    INITIAL_CLIPBOARD_STATE,
    '',
    (ct) => decryptMessageFromVault(ct, bob, bobVault),
    true
  );
  assert.equal(emptyAttempt.ok, false);

  const cipher = await encryptMessage(
    'Confidential payload 42',
    alice.privateKeyJwk,
    alice.publicKey,
    bob.publicKey
  );

  const staged = stageClipboardCopy(cipher, 1000);
  assert.equal(staged.stagedText, cipher);

  const unlocked = await unlockFromClipboard(
    staged,
    null,
    (ct) => decryptMessageFromVault(ct, bob, bobVault),
    true,
    2000
  );

  assert.equal(unlocked.ok, true);
  if (unlocked.ok) {
    assert.equal(unlocked.plaintext, 'Confidential payload 42');
    assert.equal(unlocked.nextClipboardState.stagedText, '');
    assert.equal(unlocked.nextClipboardState.lastClearedAt, 2000);
  }

  const wiped = clearClipboardState('Auto-cleared after encryption', 3000);
  assert.equal(wiped.stagedText, '');
  assert.equal(wiped.lastClearReason, 'Auto-cleared after encryption');
});

test('APK compiler produces valid Android 8.0+ binary APK (AXML, ARSC, DEX, v1+v2 signed) and PKCS#12 keystore', () => {
  assert.equal(compareSemver('2.4.0', '2.3.1') > 0, true);
  assert.equal(compareSemver('2.5.0-rc1', '2.4.0') > 0, true);

  const updateCheck = checkApkUpdate('2.3.1', 'stable');
  assert.equal(updateCheck.hasUpdate, true);
  assert.equal(updateCheck.latest.version, '2.4.0');

  const apkBytes = buildCeyboardApkBytes(APK_RELEASES.stable);
  assert.equal(apkBytes[0], 0x50);
  assert.equal(apkBytes[1], 0x4b);
  assert.equal(apkBytes[2], 0x03);
  assert.equal(apkBytes[3], 0x04);

  const integrity = verifyApkIntegrity(apkBytes);
  assert.equal(integrity.validZip, true);
  assert.equal(integrity.hasBinaryManifest, true);
  assert.equal(integrity.hasResourcesArscAligned, true);
  assert.equal(integrity.hasValidDex, true);
  assert.equal(integrity.hasV1Signature, true);
  assert.equal(integrity.hasV2SignatureValid, true);

  // Verify with real unzip, DEX checksum/SHA-1, OpenSSL CMS, and OpenSSL PKCS#12
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceyboard-apk-test-'));
  try {
    const apkPath = path.join(tmpDir, 'ceyboard.apk');
    const ksPath = path.join(tmpDir, 'ceyboard.keystore');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.writeFileSync(apkPath, apkBytes);
    fs.writeFileSync(ksPath, buildKeystoreBytes(APK_RELEASES.stable));

    execFileSync('unzip', ['-q', apkPath, '-d', extractDir], { stdio: 'pipe' });

    // Verify classes.dex SHA-1 signature & Adler-32 checksum
    const dex = new Uint8Array(fs.readFileSync(path.join(extractDir, 'classes.dex')));
    const expectedSha1 = crypto.createHash('sha1').update(dex.subarray(32)).digest();
    assert.equal(Buffer.from(dex.subarray(12, 32)).equals(expectedSha1), true);
    const dexDv = new DataView(dex.buffer, dex.byteOffset, dex.byteLength);
    assert.equal(dexDv.getUint32(8, true), adler32(dex.subarray(12)));

    // Verify JAR v1 CMS detached signature over META-INF/CERT.SF
    execFileSync(
      'openssl',
      [
        'cms',
        '-verify',
        '-inform',
        'DER',
        '-in',
        path.join(extractDir, 'META-INF/CERT.RSA'),
        '-content',
        path.join(extractDir, 'META-INF/CERT.SF'),
        '-noverify',
        '-out',
        '/dev/null',
      ],
      { stdio: 'pipe' }
    );

    // Verify PKCS#12 release keystore
    const ksInfo = execFileSync(
      'openssl',
      ['pkcs12', '-in', ksPath, '-passin', 'pass:ceyboard2026', '-noout', '-info'],
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    assert.equal(typeof ksInfo, 'string');

    const projectZip = buildAndroidProjectZipBytes(APK_RELEASES.stable);
    assert.equal(projectZip[0], 0x50);
    assert.equal(projectZip[1], 0x4b);
    assert.equal(projectZip.length > 2_000, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
