import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  buildZipArchive,
  crc32,
  encodeBinaryXml,
  encodeResourcesArsc,
} from './androidBinary.ts';
import {
  buildSignedApk,
  getOrCreateSigningMaterial,
  verifyApkIntegrity as baseVerifyApkIntegrity,
} from './apkSigner.ts';
import { buildCeyboardDexProgram } from './ceyboardDexProgram.ts';
import { buildCodeOnTheGoProjectZipBytes } from './codeOnTheGoProject.ts';
import { verifyDexBytecode } from './dexVerifier.ts';

export { buildZipArchive, crc32 };

export function verifyApkIntegrity(apkBytes: Uint8Array) {
  const base = baseVerifyApkIntegrity(apkBytes);
  return base;
}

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
    version: '2.5.1',
    versionCode: 251,
    channel: 'stable',
    releasedAt: '2026-11-26',
    sizeBytes: 384_000,
    minAndroid: 'Android 8.0+ (API 26–36)',
    releaseNotes:
      'Galaxy A16 / One UI 6–7 compatibility (v1+v2+v3 persistent keystore signing, 4KB aligned, API 34 target), conflict-free side-by-side package option, and full Android InputMethodService.',
    filename: 'Ceyboard-v2.5.1-release.apk',
    keystoreFilename: 'ceyboard-release.keystore',
  },
  beta: {
    version: '2.6.0-rc2',
    versionCode: 261,
    channel: 'beta',
    releasedAt: '2026-11-26',
    sizeBytes: 392_000,
    minAndroid: 'Android 8.0+ (API 26–36)',
    releaseNotes:
      'Android 15/16 edge-to-edge IME insets, v3 APK signing, one-tap keyboard auto-updater, Samsung Galaxy layout alignment, and dark mode tuning.',
    filename: 'Ceyboard-v2.6.0-rc2.apk',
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

const ANDROID_NS = 'http://schemas.android.com/apk/res/android';

// Resource IDs matching encodeResourcesArsc() in androidBinary.ts (package 0x7f)
const RES_ID_STRING_APP_NAME = 0x7f010000;
const RES_ID_MIPMAP_LAUNCHER = 0x7f020000;
const RES_ID_XML_METHOD = 0x7f030000;

// Official AOSP android.R.attr resource IDs
const ATTR = {
  label: 0x01010001,
  icon: 0x01010002,
  name: 0x01010003,
  permission: 0x01010006,
  hasCode: 0x0101000c,
  exported: 0x01010010,
  resource: 0x01010025,
  minSdkVersion: 0x0101020c,
  versionCode: 0x0101021b,
  versionName: 0x0101021c,
  settingsActivity: 0x01010225,
  targetSdkVersion: 0x01010270,
  allowBackup: 0x01010280,
  imeSubtypeMode: 0x010102ed,
  imeSubtypeLocale: 0x010102ee,
  supportsRtl: 0x010103af,
  extractNativeLibs: 0x010104ea,
  usesCleartextTraffic: 0x010104ec,
} as const;

function buildFallbackLauncherPng(): Uint8Array {
  // Minimal valid 48x48 RGBA PNG icon (#0B57D0 blue rounded square)
  const width = 48;
  const height = 48;
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      raw[px] = 0x0b;
      raw[px + 1] = 0x57;
      raw[px + 2] = 0xd0;
      raw[px + 3] = 0xff;
    }
  }
  const ihdr = new Uint8Array(13);
  const idv = new DataView(ihdr.buffer);
  idv.setUint32(0, width, false);
  idv.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = new Uint8Array(zlib.deflateSync(raw));

  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length, false);
    const typeBytes = new TextEncoder().encode(type);
    out.set(typeBytes, 4);
    out.set(data, 8);
    const crcInput = out.subarray(4, 8 + data.length);
    dv.setUint32(8 + data.length, crc32(crcInput), false);
    return out;
  };

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = chunk('IHDR', ihdr);
  const c2 = chunk('IDAT', idat);
  const c3 = chunk('IEND', new Uint8Array(0));
  const png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let p = 0;
  for (const part of [sig, c1, c2, c3]) {
    png.set(part, p);
    p += part.length;
  }
  return png;
}

function loadLauncherIconPng(): Uint8Array {
  try {
    const pwaIcon = path.resolve(process.cwd(), 'public', 'pwa-192x192.png');
    if (fs.existsSync(pwaIcon)) {
      return new Uint8Array(fs.readFileSync(pwaIcon));
    }
  } catch {
    // Fall back to generated PNG
  }
  return buildFallbackLauncherPng();
}

const KOTLIN_IME_SOURCE = `package com.ceyboard.ime

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.view.inputmethod.InputMethodManager
import java.security.KeyPairGenerator
import java.security.spec.ECGenParameterSpec

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
    }
}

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

export function buildCeyboardApkBytes(
  release: ApkReleaseInfo,
  serverUrl = process.env.APP_URL || 'https://ais-dev-rmevzkoipr5v5xbx4j4mx6-300696030601.us-east1.run.app',
  packageName = 'com.ceyboard.ime'
): Uint8Array {
  const enc = new TextEncoder();

  // 1. Binary AndroidManifest.xml (AXML) compliant with Android 8.0+ (API 26) & Samsung One UI
  const binaryManifest = encodeBinaryXml({
    name: 'manifest',
    attributes: [
      {
        ns: ANDROID_NS,
        name: 'versionCode',
        resId: ATTR.versionCode,
        value: { type: 'int', value: release.versionCode },
      },
      {
        ns: ANDROID_NS,
        name: 'versionName',
        resId: ATTR.versionName,
        value: { type: 'string', value: release.version },
      },
      {
        name: 'package',
        value: { type: 'string', value: packageName },
      },
    ],
    children: [
      {
        name: 'uses-sdk',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'minSdkVersion',
            resId: ATTR.minSdkVersion,
            value: { type: 'int', value: 26 },
          },
          {
            ns: ANDROID_NS,
            name: 'targetSdkVersion',
            resId: ATTR.targetSdkVersion,
            value: { type: 'int', value: 34 },
          },
        ],
      },
      {
        name: 'uses-permission',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'name',
            resId: ATTR.name,
            value: { type: 'string', value: 'android.permission.RECORD_AUDIO' },
          },
        ],
      },
      {
        name: 'uses-permission',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'name',
            resId: ATTR.name,
            value: { type: 'string', value: 'android.permission.INTERNET' },
          },
        ],
      },
      {
        name: 'application',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'label',
            resId: ATTR.label,
            value: { type: 'ref', value: RES_ID_STRING_APP_NAME },
          },
          {
            ns: ANDROID_NS,
            name: 'icon',
            resId: ATTR.icon,
            value: { type: 'ref', value: RES_ID_MIPMAP_LAUNCHER },
          },
          {
            ns: ANDROID_NS,
            name: 'allowBackup',
            resId: ATTR.allowBackup,
            value: { type: 'bool', value: false },
          },
          {
            ns: ANDROID_NS,
            name: 'hasCode',
            resId: ATTR.hasCode,
            value: { type: 'bool', value: true },
          },
          {
            ns: ANDROID_NS,
            name: 'supportsRtl',
            resId: ATTR.supportsRtl,
            value: { type: 'bool', value: true },
          },
          {
            ns: ANDROID_NS,
            name: 'extractNativeLibs',
            resId: ATTR.extractNativeLibs,
            value: { type: 'bool', value: false },
          },
          {
            ns: ANDROID_NS,
            name: 'usesCleartextTraffic',
            resId: ATTR.usesCleartextTraffic,
            value: { type: 'bool', value: true },
          },
        ],
        children: [
          {
            name: 'activity',
            attributes: [
              {
                ns: ANDROID_NS,
                name: 'name',
                resId: ATTR.name,
                value: { type: 'string', value: 'com.ceyboard.ime.MainActivity' },
              },
              {
                ns: ANDROID_NS,
                name: 'label',
                resId: ATTR.label,
                value: { type: 'ref', value: RES_ID_STRING_APP_NAME },
              },
              {
                ns: ANDROID_NS,
                name: 'exported',
                resId: ATTR.exported,
                value: { type: 'bool', value: true },
              },
            ],
            children: [
              {
                name: 'intent-filter',
                children: [
                  {
                    name: 'action',
                    attributes: [
                      {
                        ns: ANDROID_NS,
                        name: 'name',
                        resId: ATTR.name,
                        value: { type: 'string', value: 'android.intent.action.MAIN' },
                      },
                    ],
                  },
                  {
                    name: 'category',
                    attributes: [
                      {
                        ns: ANDROID_NS,
                        name: 'name',
                        resId: ATTR.name,
                        value: { type: 'string', value: 'android.intent.category.LAUNCHER' },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: 'service',
            attributes: [
              {
                ns: ANDROID_NS,
                name: 'name',
                resId: ATTR.name,
                value: { type: 'string', value: 'com.ceyboard.ime.CeyboardInputMethodService' },
              },
              {
                ns: ANDROID_NS,
                name: 'icon',
                resId: ATTR.icon,
                value: { type: 'ref', value: RES_ID_MIPMAP_LAUNCHER },
              },
              {
                ns: ANDROID_NS,
                name: 'label',
                resId: ATTR.label,
                value: { type: 'ref', value: RES_ID_STRING_APP_NAME },
              },
              {
                ns: ANDROID_NS,
                name: 'permission',
                resId: ATTR.permission,
                value: { type: 'string', value: 'android.permission.BIND_INPUT_METHOD' },
              },
              {
                ns: ANDROID_NS,
                name: 'exported',
                resId: ATTR.exported,
                value: { type: 'bool', value: true },
              },
            ],
            children: [
              {
                name: 'intent-filter',
                children: [
                  {
                    name: 'action',
                    attributes: [
                      {
                        ns: ANDROID_NS,
                        name: 'name',
                        resId: ATTR.name,
                        value: { type: 'string', value: 'android.view.InputMethod' },
                      },
                    ],
                  },
                ],
              },
              {
                name: 'meta-data',
                attributes: [
                  {
                    ns: ANDROID_NS,
                    name: 'name',
                    resId: ATTR.name,
                    value: { type: 'string', value: 'android.view.im' },
                  },
                  {
                    ns: ANDROID_NS,
                    name: 'resource',
                    resId: ATTR.resource,
                    value: { type: 'ref', value: RES_ID_XML_METHOD },
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  // 2. Binary res/xml/method.xml (AXML)
  const binaryMethodXml = encodeBinaryXml({
    name: 'input-method',
    attributes: [
      {
        ns: ANDROID_NS,
        name: 'settingsActivity',
        resId: ATTR.settingsActivity,
        value: { type: 'string', value: 'com.ceyboard.ime.MainActivity' },
      },
    ],
    children: [
      {
        name: 'subtype',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'label',
            resId: ATTR.label,
            value: { type: 'ref', value: RES_ID_STRING_APP_NAME },
          },
          {
            ns: ANDROID_NS,
            name: 'imeSubtypeLocale',
            resId: ATTR.imeSubtypeLocale,
            value: { type: 'string', value: 'en_US' },
          },
          {
            ns: ANDROID_NS,
            name: 'imeSubtypeMode',
            resId: ATTR.imeSubtypeMode,
            value: { type: 'string', value: 'keyboard' },
          },
        ],
      },
      {
        name: 'subtype',
        attributes: [
          {
            ns: ANDROID_NS,
            name: 'label',
            resId: ATTR.label,
            value: { type: 'ref', value: RES_ID_STRING_APP_NAME },
          },
          {
            ns: ANDROID_NS,
            name: 'imeSubtypeLocale',
            resId: ATTR.imeSubtypeLocale,
            value: { type: 'string', value: 'es_ES' },
          },
          {
            ns: ANDROID_NS,
            name: 'imeSubtypeMode',
            resId: ATTR.imeSubtypeMode,
            value: { type: 'string', value: 'keyboard' },
          },
        ],
      },
    ],
  });

  // 3. Binary resources.arsc
  const resourcesArsc = encodeResourcesArsc({
    packageName,
    appName: 'Ceyboard',
    iconResPath: 'res/mipmap-mdpi/ic_launcher.png',
    methodXmlPath: 'res/xml/method.xml',
  });

  // 4. Full Native Dalvik classes.dex (InputMethodService + MainActivity + Crypto + Vault + Translator)
  const classesDex = buildCeyboardDexProgram({
    serverUrl,
    version: release.version,
  });
  const dexCheck = verifyDexBytecode(classesDex);
  if (!dexCheck.valid) {
    throw new Error(`Compiled DEX failed verification: ${dexCheck.errors.join('; ')}`);
  }

  // 5. Launcher Icon PNG
  const launcherPng = loadLauncherIconPng();

  const configJson = JSON.stringify(
    {
      appName: 'Ceyboard',
      packageName,
      minSdk: 26,
      targetSdk: 34,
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

  // Build and cryptographically sign with JAR v1 + APK Signature Scheme v2
  const { apkBytes } = buildSignedApk(
    [
      { name: 'AndroidManifest.xml', content: binaryManifest, compress: false, align: 4 },
      { name: 'resources.arsc', content: resourcesArsc, compress: false, align: 4 },
      { name: 'res/xml/method.xml', content: binaryMethodXml, compress: false, align: 4 },
      {
        name: 'res/mipmap-mdpi/ic_launcher.png',
        content: launcherPng,
        compress: false,
        align: 4,
      },
      { name: 'classes.dex', content: classesDex, compress: false, align: 4 },
      { name: 'assets/CeyboardInputMethodService.kt', content: enc.encode(KOTLIN_IME_SOURCE), compress: true },
      { name: 'assets/ceyboard_config.json', content: enc.encode(configJson), compress: true },
    ],
    release.channel
  );

  return apkBytes;
}

export function buildKeystoreBytes(release: ApkReleaseInfo): Uint8Array {
  return getOrCreateSigningMaterial(release.channel).keystoreBytes;
}

export function buildCodeOnTheGoProjectBytes(
  release: ApkReleaseInfo,
  serverUrl = process.env.APP_URL || 'https://ais-dev-rmevzkoipr5v5xbx4j4mx6-300696030601.us-east1.run.app',
  packageName = 'com.ceyboard.ime'
): Uint8Array {
  return buildCodeOnTheGoProjectZipBytes({
    release,
    serverUrl,
    packageName,
    launcherPng: loadLauncherIconPng(),
  });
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

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:label="Ceyboard">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".CeyboardInputMethodService"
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
<input-method xmlns:android="http://schemas.android.com/apk/res/android"
    android:settingsActivity="com.ceyboard.ime.MainActivity">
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
    { name: 'Ceyboard-Android/settings.gradle.kts', content: enc.encode(settingsGradle), compress: true },
    { name: 'Ceyboard-Android/build.gradle.kts', content: enc.encode(rootBuildGradle), compress: true },
    { name: 'Ceyboard-Android/gradle.properties', content: enc.encode(gradleProps), compress: true },
    { name: 'Ceyboard-Android/app/build.gradle.kts', content: enc.encode(appBuildGradle), compress: true },
    { name: 'Ceyboard-Android/app/src/main/AndroidManifest.xml', content: enc.encode(fullManifest), compress: true },
    { name: 'Ceyboard-Android/app/src/main/res/xml/method.xml', content: enc.encode(methodXml), compress: true },
    { name: 'Ceyboard-Android/app/src/main/res/xml/file_paths.xml', content: enc.encode(filePathsXml), compress: true },
    { name: 'Ceyboard-Android/app/src/main/java/com/ceyboard/ime/CeyboardImeService.kt', content: enc.encode(KOTLIN_IME_SOURCE), compress: true },
    { name: 'Ceyboard-Android/.github/workflows/build-apk.yml', content: enc.encode(githubAction), compress: true },
    { name: 'Ceyboard-Android/README.md', content: enc.encode(readme), compress: true },
  ]);
}
