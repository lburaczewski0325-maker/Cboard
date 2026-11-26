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
  buildCodeOnTheGoProjectBytes,
  buildKeystoreBytes,
  buildAndroidProjectZipBytes,
  verifyApkIntegrity,
} from './apkBuilder';
import { verifyDexBytecode } from './dexVerifier';
import { buildDefaultSavedKeysLines } from './ceyboardDexProgram';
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

test('Demo peer seeds decrypt properly and P-256 SPKI 26-byte header matches Web Crypto', async () => {
  const user = await generateIdentityKeyPair();
  const demoKeys = await buildInitialDemoSavedKeys();
  assert.equal(demoKeys.length, 2);

  // Verify buildDefaultSavedKeysLines produces exact same CEY1: strings as Web Crypto
  const dexLines = buildDefaultSavedKeysLines().split('\n');
  assert.equal(dexLines.length, 2);
  assert.equal(dexLines[0], `${demoKeys[0].label}\t${demoKeys[0].publicKey}`);
  assert.equal(dexLines[1], `${demoKeys[1].label}\t${demoKeys[1].publicKey}`);

  // Verify 26-byte ASN.1 P-256 SPKI prefix + raw 65-byte CEY1 key parses cleanly in Node crypto
  const spkiHeader = Buffer.from([
    0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
    0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
  ]);
  const raw65 = Buffer.from(demoKeys[0].publicKey.slice(5), 'base64url');
  assert.equal(raw65.length, 65);
  assert.equal(raw65[0], 0x04);
  const parsedKey = crypto.createPublicKey({
    key: Buffer.concat([spkiHeader, raw65]),
    format: 'der',
    type: 'spki',
  });
  assert.equal(parsedKey.asymmetricKeyType, 'ec');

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

test('APK compiler compiles full native Android 8.0+ InputMethodService classes.dex, binary XML, v1+v2+v3 4KB-aligned signed APK, conflict-free Galaxy variant, and PKCS#12 keystore', () => {
  assert.equal(compareSemver('2.5.1', '2.4.0') > 0, true);
  assert.equal(compareSemver('2.6.0-rc2', '2.5.1') > 0, true);

  const updateCheck = checkApkUpdate('2.4.0', 'stable');
  assert.equal(updateCheck.hasUpdate, true);
  assert.equal(updateCheck.latest.version, '2.5.1');

  const apkBytes = buildCeyboardApkBytes(APK_RELEASES.stable, 'https://ceyboard.test');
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
  assert.equal(integrity.hasV3SignatureValid, true);
  assert.equal(integrity.cdOffset % 4096, 0);

  // Also test conflict-free Galaxy side-by-side package variant (com.ceyboard.ime.kb)
  const galaxyApkBytes = buildCeyboardApkBytes(
    APK_RELEASES.stable,
    'https://ceyboard.test',
    'com.ceyboard.ime.kb'
  );
  const galaxyIntegrity = verifyApkIntegrity(galaxyApkBytes);
  assert.equal(galaxyIntegrity.validZip, true);
  assert.equal(galaxyIntegrity.hasBinaryManifest, true);
  assert.equal(galaxyIntegrity.hasResourcesArscAligned, true);
  assert.equal(galaxyIntegrity.hasValidDex, true);
  assert.equal(galaxyIntegrity.hasV1Signature, true);
  assert.equal(galaxyIntegrity.hasV2SignatureValid, true);
  assert.equal(galaxyIntegrity.hasV3SignatureValid, true);
  assert.equal(galaxyIntegrity.cdOffset % 4096, 0);

  // Verify with real unzip, strict Dalvik DEX bytecode disassembler, OpenSSL CMS, and OpenSSL PKCS#12
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceyboard-apk-test-'));
  try {
    const apkPath = path.join(tmpDir, 'ceyboard.apk');
    const galaxyApkPath = path.join(tmpDir, 'ceyboard-galaxy.apk');
    const ksPath = path.join(tmpDir, 'ceyboard.keystore');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.writeFileSync(apkPath, apkBytes);
    fs.writeFileSync(galaxyApkPath, galaxyApkBytes);
    fs.writeFileSync(ksPath, buildKeystoreBytes(APK_RELEASES.stable));

    execFileSync('unzip', ['-q', apkPath, '-d', extractDir], { stdio: 'pipe' });

    // Confirm conflict-free package ID is embedded inside AndroidManifest.xml and resources.arsc
    const galaxyExtractDir = path.join(tmpDir, 'extracted-galaxy');
    execFileSync('unzip', ['-q', galaxyApkPath, '-d', galaxyExtractDir], { stdio: 'pipe' });
    const galaxyManifestBuf = fs.readFileSync(path.join(galaxyExtractDir, 'AndroidManifest.xml'));
    assert.equal(
      galaxyManifestBuf.includes(Buffer.from('com.ceyboard.ime.kb', 'utf16le')),
      true
    );

    // Verify classes.dex bytecode & tables strictly
    const dex = new Uint8Array(fs.readFileSync(path.join(extractDir, 'classes.dex')));
    assert.equal(dex.length > 10_000, true);
    const dexReport = verifyDexBytecode(dex);
    assert.deepEqual(dexReport.errors, []);
    assert.equal(dexReport.valid, true);
    assert.equal(dexReport.classNames.includes('Lcom/ceyboard/ime/CeyboardInputMethodService;'), true);
    assert.equal(dexReport.classNames.includes('Lcom/ceyboard/ime/MainActivity;'), true);
    assert.equal(dexReport.classNames.includes('Lcom/ceyboard/ime/CeyboardCrypto;'), true);
    assert.equal(dexReport.classNames.includes('Lcom/ceyboard/ime/CeyboardVault;'), true);
    assert.equal(dexReport.classNames.includes('Lcom/ceyboard/ime/CeyboardTranslator;'), true);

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

    // Verify AndroidManifest.xml and res/xml/method.xml RES_XML_RESOURCE_MAP_TYPE are strictly sorted ascending
    for (const relXml of ['AndroidManifest.xml', 'res/xml/method.xml']) {
      const xmlBuf = fs.readFileSync(path.join(extractDir, relXml));
      const dv = new DataView(xmlBuf.buffer, xmlBuf.byteOffset, xmlBuf.byteLength);
      const stringPoolSize = dv.getUint32(8 + 4, true);
      const resMapOff = 8 + stringPoolSize;
      assert.equal(dv.getUint16(resMapOff, true), 0x0180);
      const resMapSize = dv.getUint32(resMapOff + 4, true);
      const resCount = (resMapSize - 8) / 4;
      for (let i = 1; i < resCount; i++) {
        const prevId = dv.getUint32(resMapOff + 8 + (i - 1) * 4, true);
        const curId = dv.getUint32(resMapOff + 8 + i * 4, true);
        assert.equal(curId > prevId, true, `${relXml} resource map not sorted ascending at ${i}`);
      }
    }

    // Verify APK Signature Scheme v2 & v3 use 0x0103 (RSA-PKCS1-v1.5-SHA256) and v3 minSdk=28
    const apkDv = new DataView(apkBytes.buffer, apkBytes.byteOffset, apkBytes.byteLength);
    const cdOff = integrity.cdOffset;
    const blkSz = Number(apkDv.getBigUint64(cdOff - 24, true));
    let cur = cdOff - 8 - blkSz + 8;
    const pairsEnd = cdOff - 24;
    let foundV2 = false;
    let foundV3 = false;
    while (cur + 12 <= pairsEnd) {
      const pLen = Number(apkDv.getBigUint64(cur, true));
      const pId = apkDv.getUint32(cur + 8, true);
      if (pId === 0x7109871a || pId === 0xf05368c0) {
        const signerStart = cur + 12 + 8;
        const signedLen = apkDv.getUint32(signerStart, true);
        const algId = apkDv.getUint32(signerStart + 4 + 8, true);
        assert.equal(algId, 0x0103);
        if (pId === 0xf05368c0) {
          assert.equal(apkDv.getUint32(signerStart + 4 + signedLen, true), 28);
          foundV3 = true;
        } else {
          foundV2 = true;
        }
      }
      cur += 8 + pLen;
    }
    assert.equal(foundV2 && foundV3, true);

    const projectZip = buildAndroidProjectZipBytes(APK_RELEASES.stable);
    assert.equal(projectZip[0], 0x50);
    assert.equal(projectZip[1], 0x4b);
    assert.equal(projectZip.length > 2_000, true);

    // Verify Code on the Go (AndroidIDE) backup project ZIP contents and error-free Gradle/Kotlin configuration
    const cogoZip = buildCodeOnTheGoProjectBytes(APK_RELEASES.stable, 'https://ceyboard.test');
    const cogoPath = path.join(tmpDir, 'cogo.zip');
    const cogoDir = path.join(tmpDir, 'cogo-extracted');
    fs.writeFileSync(cogoPath, cogoZip);
    execFileSync('unzip', ['-q', cogoPath, '-d', cogoDir], { stdio: 'pipe' });

    const requiredCogoFiles = [
      'Ceyboard/settings.gradle.kts',
      'Ceyboard/build.gradle.kts',
      'Ceyboard/gradle.properties',
      'Ceyboard/gradle/wrapper/gradle-wrapper.properties',
      'Ceyboard/gradlew',
      'Ceyboard/app/build.gradle.kts',
      'Ceyboard/app/src/main/AndroidManifest.xml',
      'Ceyboard/app/src/main/res/values/strings.xml',
      'Ceyboard/app/src/main/res/xml/method.xml',
      'Ceyboard/app/src/main/res/mipmap-mdpi/ic_launcher.png',
      'Ceyboard/app/src/main/java/com/ceyboard/ime/CeyboardVault.kt',
      'Ceyboard/app/src/main/java/com/ceyboard/ime/CeyboardCrypto.kt',
      'Ceyboard/app/src/main/java/com/ceyboard/ime/CeyboardTranslator.kt',
      'Ceyboard/app/src/main/java/com/ceyboard/ime/CeyboardInputMethodService.kt',
      'Ceyboard/app/src/main/java/com/ceyboard/ime/MainActivity.kt',
      'Ceyboard/README_CODE_ON_THE_GO.md',
    ];
    for (const rel of requiredCogoFiles) {
      assert.equal(fs.existsSync(path.join(cogoDir, rel)), true, `Missing CoGo file: ${rel}`);
    }

    const cogoManifest = fs.readFileSync(
      path.join(cogoDir, 'Ceyboard/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    assert.equal(/\bpackage\s*=/.test(cogoManifest), false, 'AGP 8+ manifest must not have package=');
    assert.equal(cogoManifest.includes('android.permission.BIND_INPUT_METHOD'), true);

    const cogoAppGradle = fs.readFileSync(
      path.join(cogoDir, 'Ceyboard/app/build.gradle.kts'),
      'utf8'
    );
    assert.equal(cogoAppGradle.includes('namespace = "com.ceyboard.ime"'), true);
    assert.equal(cogoAppGradle.includes('compileSdk = 34'), true);
    assert.equal(cogoAppGradle.includes('jvmTarget = "17"'), true);
    assert.equal(cogoAppGradle.includes('androidx.'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
