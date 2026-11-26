import { buildZipArchive } from './androidBinary.ts';
import type { ApkReleaseInfo } from './apkBuilder.ts';
import { buildDefaultSavedKeysLines } from './ceyboardDexProgram.ts';

export interface CodeOnTheGoOptions {
  release: ApkReleaseInfo;
  serverUrl: string;
  packageName?: string;
  launcherPng: Uint8Array;
}

export function buildCodeOnTheGoProjectZipBytes(opts: CodeOnTheGoOptions): Uint8Array {
  const { release, serverUrl, packageName = 'com.ceyboard.ime', launcherPng } = opts;
  const enc = new TextEncoder();
  const cleanServerUrl = serverUrl.replace(/\/+$/, '');
  const defaultKeysLiteral = buildDefaultSavedKeysLines()
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');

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
    id("com.android.application") version "8.2.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.22" apply false
}
`;

  const gradleProps = `org.gradle.jvmargs=-Xmx1536m -Dfile.encoding=UTF-8
org.gradle.daemon=true
org.gradle.parallel=false
android.useAndroidX=false
android.enableJetifier=false
kotlin.code.style=official
`;

  const gradleWrapperProps = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  const gradlewSh = `#!/bin/sh
# Minimal POSIX Gradle wrapper launcher for Code on the Go / CI
APP_HOME="$(cd "$(dirname "$0")" && pwd)"
exec gradle "$@"
`;

  const gradlewBat = `@rem Minimal Windows Gradle wrapper launcher
@echo off
gradle %*
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ceyboard.ime"
    compileSdk = 34

    defaultConfig {
        applicationId = "${packageName}"
        minSdk = 26
        targetSdk = 34
        versionCode = ${release.versionCode}
        versionName = "${release.version}"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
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
}
`;

  const proguardRules = `-keep class com.ceyboard.ime.** { *; }
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />

    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.Light.NoActionBar"
        android:usesCleartextTraffic="true">

        <activity
            android:name="com.ceyboard.ime.MainActivity"
            android:exported="true"
            android:label="@string/app_name">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name="com.ceyboard.ime.CeyboardInputMethodService"
            android:exported="true"
            android:icon="@mipmap/ic_launcher"
            android:label="@string/app_name"
            android:permission="android.permission.BIND_INPUT_METHOD">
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

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Ceyboard</string>
</resources>
`;

  const methodXml = `<?xml version="1.0" encoding="utf-8"?>
<input-method xmlns:android="http://schemas.android.com/apk/res/android"
    android:settingsActivity="com.ceyboard.ime.MainActivity">
    <subtype
        android:label="@string/app_name"
        android:imeSubtypeLocale="en_US"
        android:imeSubtypeMode="keyboard" />
    <subtype
        android:label="@string/app_name"
        android:imeSubtypeLocale="es_ES"
        android:imeSubtypeMode="keyboard" />
</input-method>
`;

  const vaultKt = `package com.ceyboard.ime

import android.content.Context
import android.content.SharedPreferences

object CeyboardVault {
    private const val PREFS_NAME = "ceyboard_vault"
    private const val KEY_MY_PRIV = "my_priv_pkcs8"
    private const val KEY_MY_PUB = "my_pub_cey1"
    private const val KEY_CONTACTS = "contacts_lines"
    private const val KEY_SELECTED_IDX = "selected_contact_idx"
    private const val KEY_DARK_MODE = "dark_mode"
    private const val KEY_AUTO_CLEAR = "auto_clear_clipboard"
    private const val KEY_SERVER_URL = "server_url"
    private const val KEY_VERSION = "app_version"

    const val DEFAULT_SERVER_URL = "${cleanServerUrl}"
    const val APP_VERSION = "${release.version}"
    private const val DEFAULT_CONTACTS = "${defaultKeysLiteral}"

    private fun prefs(ctx: Context): SharedPreferences =
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun ensureIdentity(ctx: Context): Pair<String, String> {
        val p = prefs(ctx)
        val priv = p.getString(KEY_MY_PRIV, "") ?: ""
        val pub = p.getString(KEY_MY_PUB, "") ?: ""
        if (priv.isNotEmpty() && pub.startsWith("CEY1:")) {
            return priv to pub
        }
        val generated = CeyboardCrypto.generateIdentityKeyPair()
        p.edit()
            .putString(KEY_MY_PRIV, generated.first)
            .putString(KEY_MY_PUB, generated.second)
            .apply()
        return generated
    }

    fun rotateIdentity(ctx: Context): Pair<String, String> {
        val generated = CeyboardCrypto.generateIdentityKeyPair()
        prefs(ctx).edit()
            .putString(KEY_MY_PRIV, generated.first)
            .putString(KEY_MY_PUB, generated.second)
            .apply()
        return generated
    }

    fun getMyPublicKey(ctx: Context): String = ensureIdentity(ctx).second

    fun getMyPrivatePkcs8(ctx: Context): String = ensureIdentity(ctx).first

    fun getContactLines(ctx: Context): MutableList<Pair<String, String>> {
        val p = prefs(ctx)
        var raw = p.getString(KEY_CONTACTS, "") ?: ""
        if (raw.isBlank()) {
            raw = DEFAULT_CONTACTS
            p.edit().putString(KEY_CONTACTS, raw).apply()
        }
        val list = mutableListOf<Pair<String, String>>()
        for (line in raw.split("\\n")) {
            val trimmed = line.trim()
            if (trimmed.isEmpty()) continue
            val parts = trimmed.split("\\t", limit = 2)
            if (parts.size == 2 && parts[1].startsWith("CEY1:")) {
                list.add(parts[0].trim() to parts[1].trim())
            }
        }
        return list
    }

    fun addContact(ctx: Context, label: String, cey1Key: String): Boolean {
        val normKey = cey1Key.trim()
        if (!normKey.startsWith("CEY1:") || normKey.length < 20) return false
        val cleanLabel = label.trim().ifEmpty { "Contact" }.replace("\\t", " ").replace("\\n", " ")
        val list = getContactLines(ctx)
        list.add(cleanLabel to normKey)
        val encoded = list.joinToString("\\n") { "\${it.first}\\t\${it.second}" }
        prefs(ctx).edit()
            .putString(KEY_CONTACTS, encoded)
            .putInt(KEY_SELECTED_IDX, list.lastIndex)
            .apply()
        return true
    }

    fun getSelectedIndex(ctx: Context): Int {
        val list = getContactLines(ctx)
        if (list.isEmpty()) return 0
        val idx = prefs(ctx).getInt(KEY_SELECTED_IDX, 0)
        return idx.coerceIn(0, list.lastIndex)
    }

    fun setSelectedIndex(ctx: Context, idx: Int) {
        prefs(ctx).edit().putInt(KEY_SELECTED_IDX, idx).apply()
    }

    fun cycleSelectedIndex(ctx: Context): Int {
        val list = getContactLines(ctx)
        if (list.isEmpty()) return 0
        val next = (getSelectedIndex(ctx) + 1) % list.size
        setSelectedIndex(ctx, next)
        return next
    }

    fun getSelectedContact(ctx: Context): Pair<String, String>? {
        val list = getContactLines(ctx)
        if (list.isEmpty()) return null
        return list[getSelectedIndex(ctx)]
    }

    fun isDarkMode(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_DARK_MODE, true)

    fun setDarkMode(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_DARK_MODE, enabled).apply()
    }

    fun isAutoClearClipboard(ctx: Context): Boolean = prefs(ctx).getBoolean(KEY_AUTO_CLEAR, true)

    fun setAutoClearClipboard(ctx: Context, enabled: Boolean) {
        prefs(ctx).edit().putBoolean(KEY_AUTO_CLEAR, enabled).apply()
    }

    fun getServerUrl(ctx: Context): String {
        val saved = prefs(ctx).getString(KEY_SERVER_URL, "") ?: ""
        return saved.ifBlank { DEFAULT_SERVER_URL }
    }

    fun getVersion(ctx: Context): String {
        val saved = prefs(ctx).getString(KEY_VERSION, "") ?: ""
        return saved.ifBlank { APP_VERSION }
    }
}
`;

  const cryptoKt = `package com.ceyboard.ime

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.util.Base64
import java.math.BigInteger
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.X509EncodedKeySpec
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

object CeyboardCrypto {
    private const val KEY_PREFIX = "CEY1:"
    private const val MSG_PREFIX = "CEY_MSG[v1:"
    private const val MSG_SUFFIX = "]"
    private val P256_SPKI_HEADER = byteArrayOf(
        0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86.toByte(), 0x48, 0xce.toByte(),
        0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86.toByte(), 0x48, 0xce.toByte(), 0x3d,
        0x03, 0x01, 0x07, 0x03, 0x42, 0x00
    )

    private fun b64UrlEncode(data: ByteArray): String =
        Base64.encodeToString(data, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)

    private fun b64UrlDecode(str: String): ByteArray =
        Base64.decode(str.trim(), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)

    private fun copyFixed32(bi: BigInteger, dest: ByteArray, offset: Int) {
        val raw = bi.toByteArray()
        var srcOffset = 0
        var len = raw.size
        while (len > 32 && srcOffset < raw.size && raw[srcOffset] == 0.toByte()) {
            srcOffset++
            len--
        }
        val copyLen = len.coerceAtMost(32)
        val pad = 32 - copyLen
        System.arraycopy(raw, srcOffset, dest, offset + pad, copyLen)
    }

    fun generateIdentityKeyPair(): Pair<String, String> {
        val kpg = KeyPairGenerator.getInstance("EC")
        kpg.initialize(ECGenParameterSpec("secp256r1"))
        val kp = kpg.generateKeyPair()
        val ecPub = kp.public as ECPublicKey
        val point = ecPub.w
        val raw65 = ByteArray(65)
        raw65[0] = 0x04
        copyFixed32(point.affineX, raw65, 1)
        copyFixed32(point.affineY, raw65, 33)
        val privB64 = Base64.encodeToString(kp.private.encoded, Base64.NO_WRAP)
        val pubCey1 = KEY_PREFIX + b64UrlEncode(raw65)
        return privB64 to pubCey1
    }

    fun fingerprint(publicKey: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(publicKey.trim().toByteArray(Charsets.UTF_8))
        val hex = StringBuilder()
        for (i in 0 until 4) {
            if (i == 2) hex.append('-')
            val b = digest[i].toInt() and 0xff
            hex.append(String.format("%02X", b))
        }
        return hex.toString()
    }

    private fun deriveSharedAesKey(myPrivPkcs8B64: String, peerCey1: String): ByteArray {
        val trimmed = peerCey1.trim()
        require(trimmed.startsWith(KEY_PREFIX)) { "Invalid CEY1 key" }
        val raw65 = b64UrlDecode(trimmed.removePrefix(KEY_PREFIX))
        require(raw65.size == 65 && raw65[0] == 0x04.toByte()) { "Invalid P-256 point" }

        val spki = ByteArray(P256_SPKI_HEADER.size + 65)
        System.arraycopy(P256_SPKI_HEADER, 0, spki, 0, P256_SPKI_HEADER.size)
        System.arraycopy(raw65, 0, spki, P256_SPKI_HEADER.size, 65)

        val kf = KeyFactory.getInstance("EC")
        val privKey = kf.generatePrivate(PKCS8EncodedKeySpec(Base64.decode(myPrivPkcs8B64, Base64.NO_WRAP)))
        val pubKey = kf.generatePublic(X509EncodedKeySpec(spki))

        val ka = KeyAgreement.getInstance("ECDH")
        ka.init(privKey)
        ka.doPhase(pubKey, true)
        val shared = ka.generateSecret()

        val md = MessageDigest.getInstance("SHA-256")
        md.update(shared)
        md.update("Ceyboard-E2E-v1".toByteArray(Charsets.UTF_8))
        return md.digest()
    }

    fun encryptMessage(
        plaintext: String,
        myPrivPkcs8B64: String,
        myPubCey1: String,
        recipientCey1: String
    ): String {
        val aesKeyBytes = deriveSharedAesKey(myPrivPkcs8B64, recipientCey1)
        val iv = ByteArray(12)
        SecureRandom().nextBytes(iv)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(aesKeyBytes, "AES"), GCMParameterSpec(128, iv))
        val ct = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
        val fp = fingerprint(myPubCey1)
        return "\$MSG_PREFIX\$fp:\${b64UrlEncode(iv)}:\${b64UrlEncode(ct)}\$MSG_SUFFIX"
    }

    fun isEncryptedPayload(text: String): Boolean {
        val t = text.trim()
        return t.startsWith(MSG_PREFIX) && t.endsWith(MSG_SUFFIX)
    }

    fun decryptFromVault(
        ciphertext: String,
        myPrivPkcs8B64: String,
        contacts: List<Pair<String, String>>
    ): Pair<String, String>? {
        val t = ciphertext.trim()
        if (!isEncryptedPayload(t)) return null
        val inner = t.removePrefix(MSG_PREFIX).removeSuffix(MSG_SUFFIX)
        val parts = inner.split(':')
        if (parts.size != 3) return null
        val iv = b64UrlDecode(parts[1])
        val ct = b64UrlDecode(parts[2])

        for ((label, pubKey) in contacts) {
            try {
                val aesKeyBytes = deriveSharedAesKey(myPrivPkcs8B64, pubKey)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(aesKeyBytes, "AES"), GCMParameterSpec(128, iv))
                val pt = cipher.doFinal(ct)
                return label to String(pt, Charsets.UTF_8)
            } catch (_: Exception) {
                // Try next contact key automatically
            }
        }
        return null
    }

    fun clearClipboardNow(ctx: Context) {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            cm.clearPrimaryClip()
        } else {
            cm.setPrimaryClip(ClipData.newPlainText("", ""))
        }
    }

    fun readClipboardText(ctx: Context): String {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return ""
        val clip = cm.primaryClip ?: return ""
        if (clip.itemCount == 0) return ""
        return clip.getItemAt(0).coerceToText(ctx)?.toString() ?: ""
    }
}
`;

  const translatorKt = `package com.ceyboard.ime

import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL

object CeyboardTranslator {
    private val mainHandler = Handler(Looper.getMainLooper())

    fun translateAsync(
        serverUrl: String,
        text: String,
        sourceLang: String,
        targetLang: String,
        onResult: (String?, String?) -> Unit
    ) {
        Thread {
            var conn: HttpURLConnection? = null
            try {
                val url = URL("\${serverUrl.trimEnd('/')}/api/translate")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 8000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                }
                val body = JSONObject().apply {
                    put("text", text)
                    put("sourceLang", sourceLang)
                    put("targetLang", targetLang)
                }.toString()
                conn.outputStream.use { os ->
                    os.write(body.toByteArray(Charsets.UTF_8))
                    os.flush()
                }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val raw = ByteArrayOutputStream().use { out ->
                    val buf = ByteArray(2048)
                    while (true) {
                        val n = stream.read(buf)
                        if (n <= 0) break
                        out.write(buf, 0, n)
                    }
                    String(out.toByteArray(), Charsets.UTF_8)
                }
                val json = JSONObject(raw)
                if (code in 200..299) {
                    val translated = json.optString("translatedText", "")
                    mainHandler.post { onResult(translated.ifEmpty { null }, null) }
                } else {
                    val err = json.optString("error", "Translation error (\$code)")
                    mainHandler.post { onResult(null, err) }
                }
            } catch (e: Exception) {
                mainHandler.post { onResult(null, e.message ?: "Network error") }
            } finally {
                conn?.disconnect()
            }
        }.start()
    }

    fun checkUpdateAsync(
        serverUrl: String,
        currentVersion: String,
        onResult: (Boolean, String, String?) -> Unit
    ) {
        Thread {
            var conn: HttpURLConnection? = null
            try {
                val url = URL("\${serverUrl.trimEnd('/')}/api/apk/check-update?currentVersion=\$currentVersion&channel=stable")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 10000
                }
                val raw = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                val json = JSONObject(raw)
                val hasUpdate = json.optBoolean("hasUpdate", false)
                val latest = json.optJSONObject("latest")
                val ver = latest?.optString("version", currentVersion) ?: currentVersion
                val dl = latest?.optString("downloadUrl", "") ?: ""
                val fullUrl = if (dl.startsWith("/")) "\${serverUrl.trimEnd('/')}\$dl" else dl
                mainHandler.post { onResult(hasUpdate, ver, fullUrl.ifEmpty { null }) }
            } catch (_: Exception) {
                mainHandler.post { onResult(false, currentVersion, null) }
            } finally {
                conn?.disconnect()
            }
        }.start()
    }
}
`;

  const imeServiceKt = `package com.ceyboard.ime

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.net.Uri
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class CeyboardInputMethodService : InputMethodService() {
    private var rootLayout: LinearLayout? = null
    private var statusBanner: TextView? = null
    private var contactBtn: TextView? = null
    private var keysContainer: LinearLayout? = null
    private var shiftActive = false
    private var layerMode = 0 // 0=QWERTY, 1=Symbols, 2=Emoji
    private var spanishToEnglish = false
    private var speechRecognizer: SpeechRecognizer? = null

    private fun dp(v: Int): Int =
        (v * resources.displayMetrics.density).toInt().coerceAtLeast(1)

    private fun roundedBg(fill: Int, radiusDp: Int, strokeColor: Int = 0): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radiusDp).toFloat()
            if (strokeColor != 0) setStroke(1, strokeColor)
        }

    override fun onCreate() {
        super.onCreate()
        CeyboardVault.ensureIdentity(this)
    }

    override fun onCreateInputView(): View {
        val ctx = this
        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }
        rootLayout = root

        // Top Toolbar
        val scroll = HorizontalScrollView(ctx).apply {
            isHorizontalScrollBarEnabled = false
        }
        val toolbar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(2), dp(2), dp(2), dp(6))
        }

        val btnContact = makeChip("Key: ...", 0xFF1E293B.toInt()) {
            CeyboardVault.cycleSelectedIndex(ctx)
            refreshToolbar()
        }
        contactBtn = btnContact
        toolbar.addView(btnContact)

        toolbar.addView(makeChip("Lock", 0xFF0B57D0.toInt()) { handleLock() })
        toolbar.addView(makeChip("Unlock", 0xFF0F766E.toInt()) { handleUnlock() })
        toolbar.addView(makeChip("EN->ES", 0xFF334155.toInt()) { handleTranslate() })
        toolbar.addView(makeChip("Mic", 0xFF334155.toInt()) { handleVoice() })
        toolbar.addView(makeChip("Update", 0xFF1D4ED8.toInt()) { handleOneTapUpdate() })
        toolbar.addView(makeChip("Keys", 0xFF334155.toInt()) {
            val intent = Intent(ctx, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        })
        toolbar.addView(makeChip("Theme", 0xFF334155.toInt()) {
            CeyboardVault.setDarkMode(ctx, !CeyboardVault.isDarkMode(ctx))
            rebuildKeyboard()
        })

        scroll.addView(toolbar)
        root.addView(scroll)

        val banner = TextView(ctx).apply {
            textSize = 11f
            setPadding(dp(8), dp(4), dp(8), dp(4))
            visibility = View.GONE
        }
        statusBanner = banner
        root.addView(banner)

        val keys = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
        }
        keysContainer = keys
        root.addView(keys)

        rebuildKeyboard()
        return root
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        rebuildKeyboard()
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        speechRecognizer = null
        super.onDestroy()
    }

    private fun makeChip(label: String, bgColor: Int, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            textSize = 12f
            setTextColor(0xFFFFFFFF.toInt())
            gravity = Gravity.CENTER
            background = roundedBg(bgColor, 10)
            setPadding(dp(10), dp(6), dp(10), dp(6))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(dp(3), 0, dp(3), 0) }
            setOnClickListener { onClick() }
        }

    private fun showNotice(msg: String) {
        statusBanner?.apply {
            text = msg
            visibility = View.VISIBLE
            setTextColor(if (CeyboardVault.isDarkMode(this@CeyboardInputMethodService)) 0xFF93C5FD.toInt() else 0xFF1E3A8A.toInt())
        }
    }

    private fun refreshToolbar() {
        val selected = CeyboardVault.getSelectedContact(this)
        val label = selected?.first ?: "No Key"
        contactBtn?.text = "Key: \$label"
    }

    private fun rebuildKeyboard() {
        val dark = CeyboardVault.isDarkMode(this)
        rootLayout?.setBackgroundColor(if (dark) 0xFF111827.toInt() else 0xFFE2E8F0.toInt())
        refreshToolbar()

        val container = keysContainer ?: return
        container.removeAllViews()

        val keyBg = if (dark) 0xFF27303F.toInt() else 0xFFFFFFFF.toInt()
        val actionBg = if (dark) 0xFF1F2937.toInt() else 0xFFCBD5E1.toInt()
        val keyText = if (dark) 0xFFF8FAFC.toInt() else 0xFF0F172A.toInt()

        val numRow = listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
        container.addView(buildRow(numRow, keyBg, keyText))

        when (layerMode) {
            0 -> {
                val r1 = listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")
                val r2 = listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")
                val r3 = listOf("z", "x", "c", "v", "b", "n", "m")
                container.addView(buildRow(r1.map { if (shiftActive) it.uppercase() else it }, keyBg, keyText))
                container.addView(buildRow(r2.map { if (shiftActive) it.uppercase() else it }, keyBg, keyText))

                val row3 = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    )
                }
                row3.addView(makeSpecialKey(if (shiftActive) "SHIFT" else "Shift", 1.5f, actionBg, keyText) {
                    shiftActive = !shiftActive
                    rebuildKeyboard()
                })
                for (ch in r3) {
                    val out = if (shiftActive) ch.uppercase() else ch
                    row3.addView(makeCharKey(out, keyBg, keyText))
                }
                row3.addView(makeSpecialKey("DEL", 1.5f, actionBg, keyText) {
                    currentInputConnection?.deleteSurroundingText(1, 0)
                })
                container.addView(row3)
            }
            1 -> {
                container.addView(buildRow(listOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/"), keyBg, keyText))
                container.addView(buildRow(listOf("*", "\\"", "'", ":", ";", "!", "?", "~", "="), keyBg, keyText))
                val row3 = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    )
                }
                row3.addView(makeSpecialKey("ABC", 1.5f, actionBg, keyText) {
                    layerMode = 0; rebuildKeyboard()
                })
                for (s in listOf("[", "]", "{", "}", "%", "^", "\\\\")) {
                    row3.addView(makeCharKey(s, keyBg, keyText))
                }
                row3.addView(makeSpecialKey("DEL", 1.5f, actionBg, keyText) {
                    currentInputConnection?.deleteSurroundingText(1, 0)
                })
                container.addView(row3)
            }
            else -> {
                container.addView(buildRow(listOf("😀", "😂", "🔐", "🔑", "🛡️", "✅", "❤️", "👍"), keyBg, keyText))
                container.addView(buildRow(listOf("🙏", "🔥", "🎉", "✨", "⚡", "🌍", "📱", "💬"), keyBg, keyText))
            }
        }

        // Bottom Row
        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        bottom.addView(makeSpecialKey(if (layerMode == 1) "ABC" else "?123", 1.4f, actionBg, keyText) {
            layerMode = if (layerMode == 1) 0 else 1
            rebuildKeyboard()
        })
        bottom.addView(makeSpecialKey("😀", 1.0f, actionBg, keyText) {
            layerMode = if (layerMode == 2) 0 else 2
            rebuildKeyboard()
        })
        bottom.addView(makeSpecialKey("🌐", 1.0f, actionBg, keyText) {
            val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showInputMethodPicker()
        })
        bottom.addView(makeSpecialKey("Ceyboard", 3.6f, keyBg, keyText) {
            currentInputConnection?.commitText(" ", 1)
        })
        bottom.addView(makeCharKey(".", keyBg, keyText))
        bottom.addView(makeSpecialKey("Enter", 1.6f, 0xFF0B57D0.toInt(), 0xFFFFFFFF.toInt()) {
            currentInputConnection?.commitText("\\n", 1)
        })
        container.addView(bottom)
    }

    private fun buildRow(keys: List<String>, bg: Int, fg: Int): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        for (k in keys) row.addView(makeCharKey(k, bg, fg))
        return row
    }

    private fun makeCharKey(label: String, bg: Int, fg: Int): TextView =
        makeSpecialKey(label, 1f, bg, fg) {
            currentInputConnection?.commitText(label, 1)
            if (shiftActive && layerMode == 0) {
                shiftActive = false
                rebuildKeyboard()
            }
        }

    private fun makeSpecialKey(
        label: String,
        weight: Float,
        bg: Int,
        fg: Int,
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        textSize = 15f
        setTextColor(fg)
        gravity = Gravity.CENTER
        background = roundedBg(bg, 6)
        setPadding(dp(2), dp(10), dp(2), dp(10))
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight).apply {
            setMargins(dp(2), dp(3), dp(2), dp(3))
        }
        setOnClickListener { onClick() }
    }

    private fun handleLock() {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(4000, 0)?.toString() ?: ""
        if (before.isBlank()) {
            showNotice("Type a message first, then tap Lock.")
            return
        }
        val selected = CeyboardVault.getSelectedContact(this)
        if (selected == null) {
            showNotice("Add a contact key in Ceyboard first.")
            return
        }
        val (priv, pub) = CeyboardVault.ensureIdentity(this)
        try {
            val encrypted = CeyboardCrypto.encryptMessage(before, priv, pub, selected.second)
            ic.deleteSurroundingText(before.length, 0)
            ic.commitText(encrypted, 1)
            if (CeyboardVault.isAutoClearClipboard(this)) {
                CeyboardCrypto.clearClipboardNow(this)
            }
            showNotice("Locked for \${selected.first} · Clipboard cleared")
        } catch (e: Exception) {
            showNotice("Lock failed: \${e.message}")
        }
    }

    private fun handleUnlock() {
        val copied = CeyboardCrypto.readClipboardText(this)
        if (!CeyboardCrypto.isEncryptedPayload(copied)) {
            showNotice("Copy a CEY_MSG[...] first, then tap Unlock.")
            return
        }
        val priv = CeyboardVault.getMyPrivatePkcs8(this)
        val contacts = CeyboardVault.getContactLines(this)
        val result = CeyboardCrypto.decryptFromVault(copied, priv, contacts)
        if (result == null) {
            showNotice("No matching key in Vault for this message.")
            return
        }
        if (CeyboardVault.isAutoClearClipboard(this)) {
            CeyboardCrypto.clearClipboardNow(this)
        }
        showNotice("From \${result.first}: \${result.second}")
    }

    private fun handleTranslate() {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(2000, 0)?.toString() ?: ""
        if (before.isBlank()) {
            spanishToEnglish = !spanishToEnglish
            showNotice(if (spanishToEnglish) "Translator: ES -> EN" else "Translator: EN -> ES")
            return
        }
        val src = if (spanishToEnglish) "es" else "en"
        val dst = if (spanishToEnglish) "en" else "es"
        showNotice("Translating...")
        CeyboardTranslator.translateAsync(CeyboardVault.getServerUrl(this), before, src, dst) { res, err ->
            if (res != null) {
                ic.deleteSurroundingText(before.length, 0)
                ic.commitText(res, 1)
                showNotice("Translated (\${src.uppercase()}->\${dst.uppercase()})")
            } else {
                showNotice(err ?: "Translation failed")
            }
        }
    }

    private fun handleVoice() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, "Open Ceyboard app to allow Microphone access.", Toast.LENGTH_SHORT).show()
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            showNotice("Speech recognition unavailable on this device.")
            return
        }
        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) { showNotice("Listening...") }
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onError(error: Int) { showNotice("Voice error (\$error)") }
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
                override fun onResults(results: Bundle?) {
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val text = matches?.firstOrNull()
                    if (!text.isNullOrBlank()) {
                        currentInputConnection?.commitText("\$text ", 1)
                        showNotice("Voice inserted")
                    }
                }
            })
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            }
            startListening(intent)
        }
    }

    private fun handleOneTapUpdate() {
        val current = CeyboardVault.getVersion(this)
        val server = CeyboardVault.getServerUrl(this)
        showNotice("Checking for Ceyboard updates...")
        CeyboardTranslator.checkUpdateAsync(server, current) { hasUpdate, latestVer, dlUrl ->
            if (dlUrl != null) {
                showNotice(if (hasUpdate) "Downloading v\$latestVer..." else "Latest v\$latestVer ready")
                val i = Intent(Intent.ACTION_VIEW, Uri.parse(dlUrl)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(i)
            } else {
                showNotice("Ceyboard v\$current is up to date")
            }
        }
    }
}
`;

  const mainActivityKt = `package com.ceyboard.ime

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {
    private lateinit var identityView: TextView
    private lateinit var contactsView: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        CeyboardVault.ensureIdentity(this)

        val scroll = ScrollView(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(40, 48, 40, 64)
        }
        scroll.addView(root)

        val title = TextView(this).apply {
            text = "Ceyboard Encrypted Keyboard"
            textSize = 22f
            setTextColor(0xFF0F172A.toInt())
        }
        root.addView(title)

        val subtitle = TextView(this).apply {
            text = "Version \${CeyboardVault.getVersion(this@MainActivity)} · Built with Code on the Go"
            textSize = 13f
            setTextColor(0xFF475569.toInt())
            setPadding(0, 8, 0, 24)
        }
        root.addView(subtitle)

        root.addView(makeActionButton("1. Enable Ceyboard in Keyboard Settings") {
            startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        })

        root.addView(makeActionButton("2. Select Ceyboard as Active Keyboard") {
            val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showInputMethodPicker()
        })

        root.addView(makeActionButton("3. Allow Voice Typing Microphone") {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 101)
            } else {
                Toast.makeText(this, "Microphone already enabled.", Toast.LENGTH_SHORT).show()
            }
        })

        root.addView(makeActionButton("4. One-Tap Check & Download Update") {
            val current = CeyboardVault.getVersion(this)
            val server = CeyboardVault.getServerUrl(this)
            CeyboardTranslator.checkUpdateAsync(server, current) { _, ver, dlUrl ->
                if (dlUrl != null) {
                    Toast.makeText(this, "Opening APK v\$ver...", Toast.LENGTH_SHORT).show()
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(dlUrl)))
                } else {
                    Toast.makeText(this, "Up to date (v\$current)", Toast.LENGTH_SHORT).show()
                }
            }
        })

        identityView = TextView(this).apply {
            textSize = 12f
            setTextColor(0xFF1E293B.toInt())
            setPadding(0, 28, 0, 12)
        }
        root.addView(identityView)

        root.addView(makeActionButton("Rotate My P-256 Identity Key") {
            CeyboardVault.rotateIdentity(this)
            refreshVaultViews()
            Toast.makeText(this, "New P-256 identity key generated.", Toast.LENGTH_SHORT).show()
        })

        val labelInput = EditText(this).apply {
            hint = "Contact label (e.g. Alex)"
        }
        val keyInput = EditText(this).apply {
            hint = "Paste CEY1:... public key"
        }
        root.addView(labelInput)
        root.addView(keyInput)

        root.addView(makeActionButton("Save Contact Public Key") {
            val ok = CeyboardVault.addContact(
                this,
                labelInput.text.toString(),
                keyInput.text.toString()
            )
            if (ok) {
                labelInput.setText("")
                keyInput.setText("")
                refreshVaultViews()
                Toast.makeText(this, "Contact saved to vault.", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(this, "Key must start with CEY1:", Toast.LENGTH_SHORT).show()
            }
        })

        contactsView = TextView(this).apply {
            textSize = 13f
            setTextColor(0xFF334155.toInt())
            setPadding(0, 20, 0, 20)
        }
        root.addView(contactsView)

        refreshVaultViews()
        setContentView(scroll)
    }

    private fun makeActionButton(label: String, onClick: () -> Unit): Button =
        Button(this).apply {
            text = label
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 8, 0, 8) }
            setOnClickListener { onClick() }
        }

    private fun refreshVaultViews() {
        val pub = CeyboardVault.getMyPublicKey(this)
        val fp = CeyboardCrypto.fingerprint(pub)
        identityView.text = "My Key Fingerprint: \$fp\\nMy Public Key: \$pub"

        val contacts = CeyboardVault.getContactLines(this)
        contactsView.text = "Saved Contact Keys (\${contacts.size}):\\n" +
            contacts.joinToString("\\n") { (name, key) ->
                "• \$name (\${CeyboardCrypto.fingerprint(key)})"
            }
    }
}
`;

  const readmeCoGo = `# Ceyboard — Code on the Go (AndroidIDE) Build Guide

This project is pre-configured specifically for **Code on the Go** (AndroidIDE) on Android 8.0–16 devices (including Samsung Galaxy A16):
- Gradle 8.2 + Android Gradle Plugin 8.2.2 + Kotlin 1.9.22 + JDK 17
- compileSdk 34 · minSdk 26 · targetSdk 34
- **Zero external Maven AAR dependencies** (uses pure Android SDK APIs so it builds reliably on-device without AndroidX/Material download errors)

## Steps to Build & Install in Code on the Go
1. Extract this ZIP file into your phone's **AndroidIDEProjects** folder (e.g., \`/storage/emulated/0/AndroidIDEProjects/Ceyboard\`).
2. Open **Code on the Go** → tap **Open Project** → select the \`Ceyboard\` folder.
3. Wait for Gradle sync to finish, then tap **Run (▶)** or **Build → Build APK(s)**.
4. When prompted, allow **Install unknown apps** for Code on the Go and tap **Install**.
5. Open the installed **Ceyboard** app → tap **1. Enable Ceyboard in Keyboard Settings** → toggle **Ceyboard ON** → tap **2. Select Ceyboard as Active Keyboard**.
`;

  const root = 'Ceyboard';
  return buildZipArchive([
    { name: `${root}/settings.gradle.kts`, content: enc.encode(settingsGradle), compress: true },
    { name: `${root}/build.gradle.kts`, content: enc.encode(rootBuildGradle), compress: true },
    { name: `${root}/gradle.properties`, content: enc.encode(gradleProps), compress: true },
    { name: `${root}/gradle/wrapper/gradle-wrapper.properties`, content: enc.encode(gradleWrapperProps), compress: true },
    { name: `${root}/gradlew`, content: enc.encode(gradlewSh), compress: true },
    { name: `${root}/gradlew.bat`, content: enc.encode(gradlewBat), compress: true },
    { name: `${root}/app/build.gradle.kts`, content: enc.encode(appBuildGradle), compress: true },
    { name: `${root}/app/proguard-rules.pro`, content: enc.encode(proguardRules), compress: true },
    { name: `${root}/app/src/main/AndroidManifest.xml`, content: enc.encode(manifestXml), compress: true },
    { name: `${root}/app/src/main/res/values/strings.xml`, content: enc.encode(stringsXml), compress: true },
    { name: `${root}/app/src/main/res/xml/method.xml`, content: enc.encode(methodXml), compress: true },
    { name: `${root}/app/src/main/res/mipmap-mdpi/ic_launcher.png`, content: launcherPng, compress: false },
    { name: `${root}/app/src/main/res/mipmap-xxhdpi/ic_launcher.png`, content: launcherPng, compress: false },
    { name: `${root}/app/src/main/java/com/ceyboard/ime/CeyboardVault.kt`, content: enc.encode(vaultKt), compress: true },
    { name: `${root}/app/src/main/java/com/ceyboard/ime/CeyboardCrypto.kt`, content: enc.encode(cryptoKt), compress: true },
    { name: `${root}/app/src/main/java/com/ceyboard/ime/CeyboardTranslator.kt`, content: enc.encode(translatorKt), compress: true },
    { name: `${root}/app/src/main/java/com/ceyboard/ime/CeyboardInputMethodService.kt`, content: enc.encode(imeServiceKt), compress: true },
    { name: `${root}/app/src/main/java/com/ceyboard/ime/MainActivity.kt`, content: enc.encode(mainActivityKt), compress: true },
    { name: `${root}/README_CODE_ON_THE_GO.md`, content: enc.encode(readmeCoGo), compress: true },
  ]);
}
