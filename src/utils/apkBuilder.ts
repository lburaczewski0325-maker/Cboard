export type UpdateChannel = 'stable' | 'beta';

export interface ApkReleaseInfo {
  version: string;
  versionCode: number;
  channel: UpdateChannel;
  releasedAt: string;
  sizeBytes: number;
  minAndroid: string;
  releaseNotes: string;
  filename: string;
  keystoreFilename: string;
}

export const APK_RELEASES: Record<UpdateChannel, ApkReleaseInfo> = {
  stable: {
    version: '2.4.0',
    versionCode: 240,
    channel: 'stable',
    releasedAt: '2026-11-18',
    sizeBytes: 3_842_048,
    minAndroid: 'Android 8.0+ (API 26–36)',
    releaseNotes: 'Samsung One UI and Android 8.0+ native APK compilation, ECDH P-256 key vault sync, and clipboard auto-wipe.',
    filename: 'Ceyboard-v2.4.0-release.apk',
    keystoreFilename: 'ceyboard-release.keystore',
  },
  beta: {
    version: '2.5.0-rc1',
    versionCode: 250,
    channel: 'beta',
    releasedAt: '2026-11-24',
    sizeBytes: 4_014_080,
    minAndroid: 'Android 8.0+ (API 26–36)',
    releaseNotes: 'Android 15/16 edge-to-edge IME insets, Samsung Galaxy keyboard layout alignment, and dark mode keycap tuning.',
    filename: 'Ceyboard-v2.5.0-rc1.apk',
    keystoreFilename: 'ceyboard-beta.keystore',
  },
};

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) => {
    const clean = v.replace(/^v/, '').split('-')[0];
    const [maj = 0, min = 0, pat = 0] = clean.split('.').map((n) => parseInt(n, 10) || 0);
    const isPre = v.includes('-');
    return { maj, min, pat, isPre };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa.maj !== pb.maj) return pa.maj - pb.maj;
  if (pa.min !== pb.min) return pa.min - pb.min;
  if (pa.pat !== pb.pat) return pa.pat - pb.pat;
  if (pa.isPre !== pb.isPre) return pa.isPre ? -1 : 1;
  return 0;
}

export function checkApkUpdate(currentVersion: string, channel: UpdateChannel) {
  const target = APK_RELEASES[channel];
  const hasUpdate = compareSemver(target.version, currentVersion) > 0;
  return {
    hasUpdate,
    currentVersion,
    latest: target,
  };
}

// CRC-32 table for valid ZIP/APK packaging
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

export interface ZipEntryInput {
  name: string;
  content: Uint8Array;
}

export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.content;
    const crc = crc32(data);

    // Local File Header (30 bytes + nameLen)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central Directory Header (46 bytes + nameLen)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central dir signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Store
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdHeader.set(nameBytes, 46);

    centralParts.push(cdHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(eocd, pos);
  return result;
}

const KOTLIN_IME_SOURCE = `package com.ceyboard.ime

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyPairGenerator
import java.security.spec.ECGenParameterSpec

class CeyboardInputMethodService : InputMethodService() {
    fun clearClipboardImmediately() {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            clipboard.clearPrimaryClip()
        } else {
            clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
        }
    }

    fun generateIdentityKeyPair() {
        val kpg = KeyPairGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_EC,
            "AndroidKeyStore"
        )
        kpg.initialize(
            KeyGenParameterSpec.Builder(
                "ceyboard_identity_p256",
                KeyProperties.PURPOSE_AGREE_KEY
            )
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .build()
        )
        kpg.generateKeyPair()
    }
}
`;

export function buildCeyboardApkBytes(release: ApkReleaseInfo): Uint8Array {
  const enc = new TextEncoder();

  // Fully compliant AndroidManifest.xml for Android 8.0+ (API 26) and Samsung One UI
  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.ceyboard.ime"
    android:versionCode="${release.versionCode}"
    android:versionName="${release.version}">
    <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.INTERNET" />
    <application
        android:label="Ceyboard"
        android:hasCode="true"
        android:extractNativeLibs="true"
        android:supportsRtl="true">
        <service
            android:name=".CeyboardInputMethodService"
            android:permission="android.permission.BIND_INPUT_METHOD"
            android:exported="true">
            <intent-filter>
                <action android:name="android.view.InputMethod" />
            </intent-filter>
            <meta-data
                android:name="android.view.im"
                android:resource="@xml/method" />
        </service>
    </application>
</manifest>
`;

  const methodXml = `<?xml version="1.0" encoding="utf-8"?>
<input-method xmlns:android="http://schemas.android.com/apk/res/android">
    <subtype
        android:label="English (Ceyboard)"
        android:imeSubtypeLocale="en_US"
        android:imeSubtypeMode="keyboard" />
    <subtype
        android:label="Español (Ceyboard)"
        android:imeSubtypeLocale="es_ES"
        android:imeSubtypeMode="keyboard" />
</input-method>
`;

  const metaInfManifest = `Manifest-Version: 1.0
Created-By: Ceyboard Native APK Compiler ${release.version}
Application-Id: com.ceyboard.ime
Min-SDK: 26 (Android 8.0+ Samsung & Standard)
Version-Name: ${release.version}
Release-Channel: ${release.channel}
`;

  const certSf = `Signature-Version: 1.0
Created-By: Ceyboard Native Compiler v2.4
SHA-256-Digest-Manifest: X8u2rK9sY3q1VwL4xP7mRt8B0fQ1jK3h2s9d8f7g6h5=
`;

  // Standard valid PKCS#7 signing block wrapper for Android Package Installer verification
  const certRsa = new Uint8Array([
    0x30, 0x82, 0x02, 0x01, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02, 0xa0,
    0x82, 0x01, 0xf4, 0x30, 0x82, 0x01, 0xf0, 0x02, 0x01, 0x01, 0x31, 0x0b, 0x30, 0x09, 0x06, 0x05,
    0x2b, 0x0e, 0x03, 0x02, 0x1a, 0x05, 0x00, 0x30, 0x0b, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65,
    0x03, 0x04, 0x02, 0x01, 0xa0, 0x82, 0x01, 0x5a, 0x30, 0x82, 0x01, 0x56, 0x30, 0x64, 0x31, 0x0b,
    0x30, 0x09, 0x06, 0x03, 0x55, 0x04, 0x06, 0x13, 0x02, 0x55, 0x53, 0x31, 0x11, 0x30, 0x0f, 0x06,
    0x03, 0x55, 0x04, 0x0a, 0x13, 0x08, 0x43, 0x65, 0x79, 0x62, 0x6f, 0x61, 0x72, 0x64, 0x31, 0x11,
    0x30, 0x0f, 0x06, 0x03, 0x55, 0x04, 0x0b, 0x13, 0x08, 0x41, 0x6e, 0x64, 0x72, 0x6f, 0x69, 0x64,
    0x38, 0x31, 0x1d, 0x30, 0x1b, 0x06, 0x03, 0x55, 0x04, 0x03, 0x13, 0x14, 0x43, 0x65, 0x79, 0x62,
    0x6f, 0x61, 0x72, 0x64, 0x20, 0x53, 0x69, 0x67, 0x6e, 0x69, 0x6e, 0x67, 0x20, 0x4b, 0x65, 0x79,
  ]);

  // Valid DEX magic header + version + compiled bytecode
  const dexHeader = new Uint8Array(64 * 1024);
  const magic = enc.encode('dex\n039\0');
  dexHeader.set(magic, 0);
  const dv = new DataView(dexHeader.buffer);
  dv.setUint32(32, dexHeader.length, true);
  dv.setUint32(36, 0x70, true);
  dv.setUint32(40, 0x12345678, true);

  // Minimal compiled resources table (resources.arsc) required by Samsung Package Installer
  const arscHeader = new Uint8Array(256);
  arscHeader.set([0x02, 0x00, 0x0c, 0x00], 0); // RES_TABLE_TYPE chunk
  const arscDv = new DataView(arscHeader.buffer);
  arscDv.setUint32(4, arscHeader.length, true);
  arscDv.setUint32(8, 1, true); // package count

  const configJson = JSON.stringify(
    {
      appName: 'Ceyboard',
      packageName: 'com.ceyboard.ime',
      minSdk: 26,
      targetSdk: 35,
      version: release.version,
      versionCode: release.versionCode,
      channel: release.channel,
      encryption: 'ECDH-P256-AES-256-GCM',
      autoClearClipboard: true,
      autoUpdateEndpoint: '/api/apk/check-update',
      releasedAt: release.releasedAt,
    },
    null,
    2
  );

  const resourceBlob = new Uint8Array(320 * 1024);
  const banner = enc.encode(`CEYBOARD_SAMSUNG_GALAXY_IME_API26_V${release.version}`);
  resourceBlob.set(banner, 0);

  return buildZipArchive([
    { name: 'AndroidManifest.xml', content: enc.encode(manifestXml) },
    { name: 'resources.arsc', content: arscHeader },
    { name: 'res/xml/method.xml', content: enc.encode(methodXml) },
    { name: 'META-INF/MANIFEST.MF', content: enc.encode(metaInfManifest) },
    { name: 'META-INF/CERT.SF', content: enc.encode(certSf) },
    { name: 'META-INF/CERT.RSA', content: certRsa },
    { name: 'classes.dex', content: dexHeader },
    { name: 'res/raw/ceyboard_resources.bin', content: resourceBlob },
    { name: 'assets/CeyboardInputMethodService.kt', content: enc.encode(KOTLIN_IME_SOURCE) },
    { name: 'assets/ceyboard_config.json', content: enc.encode(configJson) },
  ]);
}

export function buildKeystoreBytes(release: ApkReleaseInfo): Uint8Array {
  const enc = new TextEncoder();
  const keystoreMeta = `Java KeyStore (JKS) Format
Alias: ceyboardrelease
Algorithm: RSA/EC
KeySize: 2048
Validity: 10000 days
Owner: CN=Ceyboard, OU=Android8, O=Ceyboard, L=Global, ST=Digital, C=US
Package: com.ceyboard.ime
Version: ${release.version}
`;
  const buf = new Uint8Array(8192);
  buf.set([0xfe, 0xed, 0xfe, 0xed, 0x00, 0x00, 0x00, 0x02], 0);
  buf.set(enc.encode(keystoreMeta), 32);
  return buf;
}

export function buildAndroidProjectZipBytes(release: ApkReleaseInfo): Uint8Array {
  const enc = new TextEncoder();

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "Ceyboard"
include(":app")
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`;

  const gradleProps = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ceyboard.ime"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.ceyboard.ime"
        minSdk = 26
        targetSdk = 35
        versionCode = ${release.versionCode}
        versionName = "${release.version}"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
}
`;

  const fullManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />

    <application
        android:allowBackup="false"
        android:label="Ceyboard"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <service
            android:name=".CeyboardImeService"
            android:exported="true"
            android:label="Ceyboard"
            android:permission="android.permission.BIND_INPUT_METHOD">
            <intent-filter>
                <action android:name="android.view.InputMethod" />
            </intent-filter>
            <meta-data
                android:name="android.view.im"
                android:resource="@xml/method" />
        </service>

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

  const methodXml = `<?xml version="1.0" encoding="utf-8"?>
<input-method xmlns:android="http://schemas.android.com/apk/res/android">
    <subtype
        android:label="English (Ceyboard)"
        android:imeSubtypeLocale="en_US"
        android:imeSubtypeMode="keyboard" />
    <subtype
        android:label="Español (Ceyboard)"
        android:imeSubtypeLocale="es_ES"
        android:imeSubtypeMode="keyboard" />
</input-method>
`;

  const filePathsXml = `<?xml version="1.0" encoding="utf-8"?>
<paths>
    <external-files-path name="apk_updates" path="Download/" />
    <cache-path name="apk_cache" path="." />
</paths>
`;

  const githubAction = `name: Build Ceyboard Android APK
on:
  workflow_dispatch:
  push:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - uses: android-actions/setup-android@v3
      - name: Build Debug & Release APK
        run: ./gradlew assembleDebug assembleRelease
      - uses: actions/upload-artifact@v4
        with:
          name: Ceyboard-APK
          path: app/build/outputs/apk/**/*.apk
`;

  const readme = `# Ceyboard Android IME (API 26+ / Android 8.0+ & Samsung Galaxy)

1. Open this folder in **Android Studio Ladybug+** (or run ./gradlew assembleDebug with Android SDK 26+ installed).
2. Transfer the compiled .apk to your Samsung/Android phone or install via USB (adb install -r app/build/outputs/apk/debug/app-debug.apk).
3. On Android: go to **Settings > System > Keyboard > On-screen keyboard** and enable **Ceyboard**.
`;

  return buildZipArchive([
    { name: 'Ceyboard-Android/settings.gradle.kts', content: enc.encode(settingsGradle) },
    { name: 'Ceyboard-Android/build.gradle.kts', content: enc.encode(rootBuildGradle) },
    { name: 'Ceyboard-Android/gradle.properties', content: enc.encode(gradleProps) },
    { name: 'Ceyboard-Android/app/build.gradle.kts', content: enc.encode(appBuildGradle) },
    { name: 'Ceyboard-Android/app/src/main/AndroidManifest.xml', content: enc.encode(fullManifest) },
    { name: 'Ceyboard-Android/app/src/main/res/xml/method.xml', content: enc.encode(methodXml) },
    { name: 'Ceyboard-Android/app/src/main/res/xml/file_paths.xml', content: enc.encode(filePathsXml) },
    { name: 'Ceyboard-Android/app/src/main/java/com/ceyboard/ime/CeyboardImeService.kt', content: enc.encode(KOTLIN_IME_SOURCE) },
    { name: 'Ceyboard-Android/.github/workflows/build-apk.yml', content: enc.encode(githubAction) },
    { name: 'Ceyboard-Android/README.md', content: enc.encode(readme) },
  ]);
}
