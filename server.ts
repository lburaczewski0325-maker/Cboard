import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  APK_RELEASES,
  buildAndroidProjectZipBytes,
  buildCeyboardApkBytes,
  buildCodeOnTheGoProjectBytes,
  buildKeystoreBytes,
  checkApkUpdate,
  type UpdateChannel,
} from './src/utils/apkBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveServerUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`.replace(/\/+$/, '');
}

type ApkVariant = 'standard' | 'galaxy';

function normalizeVariant(raw: unknown): ApkVariant {
  return raw === 'galaxy' ? 'galaxy' : 'standard';
}

const compiledApkCache = new Map<
  string,
  {
    release: (typeof APK_RELEASES)['stable'];
    variant: ApkVariant;
    packageName: string;
    filename: string;
    bytes: Uint8Array;
    keystoreBytes: Uint8Array;
    sha256: string;
    actualBytes: number;
    buildId: string;
    integrity: ReturnType<typeof import('./src/utils/apkBuilder.ts').verifyApkIntegrity>;
  }
>();

async function getApkPackageInfo(
  channel: UpdateChannel,
  serverUrl: string,
  variant: ApkVariant = 'standard'
) {
  const cacheKey = `${channel}:${variant}:${serverUrl}`;
  const existing = compiledApkCache.get(cacheKey);
  if (existing) return existing;

  const { verifyApkIntegrity } = await import('./src/utils/apkBuilder.ts');
  const release = APK_RELEASES[channel] ?? APK_RELEASES.stable;
  const packageName = variant === 'galaxy' ? 'com.ceyboard.ime.kb' : 'com.ceyboard.ime';
  const filename =
    variant === 'galaxy'
      ? `Ceyboard-Galaxy-v${release.version}-${channel === 'beta' ? 'beta' : 'release'}.apk`
      : release.filename;

  const bytes = buildCeyboardApkBytes(release, serverUrl, packageName);
  const keystoreBytes = buildKeystoreBytes(release);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const integrity = verifyApkIntegrity(bytes);
  const buildId = `${channel}-${variant}-${sha256.slice(0, 12)}`;

  const info = {
    release,
    variant,
    packageName,
    filename,
    bytes,
    keystoreBytes,
    sha256,
    actualBytes: bytes.length,
    buildId,
    integrity,
  };
  compiledApkCache.set(cacheKey, info);
  return info;
}

const NO_WS_VITE_CLIENT = `
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (style) style.remove();
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'Ceyboard' });
  });

  // Real-time English <-> Spanish translation via Gemini
  app.post('/api/translate', async (req, res) => {
    const { text, sourceLang = 'en', targetLang = 'es' } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text to translate is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Translation requires GEMINI_API_KEY to be configured in Settings > Secrets.',
      });
      return;
    }

    const fromName = sourceLang === 'es' ? 'Spanish' : 'English';
    const toName = targetLang === 'es' ? 'Spanish' : 'English';

    try {
      const prompt = `Translate the following ${fromName} message into natural, conversational ${toName}. Preserve tone, punctuation, and emoji. Text:\n${text}`;
      const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      let translatedText = '';
      let lastError: unknown = null;

      for (const model of modelsToTry) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model,
              contents: prompt,
              config: {
                systemInstruction:
                  'You are a precise real-time keyboard translator. Output only the JSON object with the translatedText field.',
                ...(model === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    translatedText: {
                      type: Type.STRING,
                      description: 'The translated message text.',
                    },
                  },
                  required: ['translatedText'],
                },
              },
            });

            const raw = (response.text ?? '{}').trim();
            const parsed = JSON.parse(raw) as { translatedText?: string };
            if (parsed.translatedText) {
              translatedText = parsed.translatedText;
              break;
            }
          } catch (err) {
            lastError = err;
            await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          }
        }
        if (translatedText) break;
      }

      if (!translatedText) {
        let friendlyMessage = 'Translation service is temporarily busy. Please try again.';
        if (lastError instanceof Error) {
          try {
            const parsedErr = JSON.parse(lastError.message) as { error?: { message?: string } };
            if (parsedErr.error?.message) {
              friendlyMessage = parsedErr.error.message;
            }
          } catch {
            friendlyMessage = lastError.message;
          }
        }
        res.status(503).json({ error: friendlyMessage });
        return;
      }

      res.json({
        translatedText,
        sourceLang,
        targetLang,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Translation request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Audio transcription fallback endpoint via Gemini
  app.post('/api/transcribe', async (req, res) => {
    const { audioBase64, mimeType = 'audio/webm' } = req.body ?? {};
    if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Server audio transcription requires GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the spoken words accurately into clean text with punctuation. Output only the transcript.',
            },
          ],
        },
      });

      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      res.status(500).json({ error: message });
    }
  });

  // APK Release Manifest
  app.get('/api/apk/manifest', async (req, res) => {
    const serverUrl = resolveServerUrl(req);
    const stableInfo = await getApkPackageInfo('stable', serverUrl, 'standard');
    const betaInfo = await getApkPackageInfo('beta', serverUrl, 'standard');
    res.json({
      stable: {
        ...stableInfo.release,
        actualBytes: stableInfo.actualBytes,
        sha256: stableInfo.sha256,
        downloadUrl: `/api/apk/download?channel=stable&variant=standard&buildId=${stableInfo.buildId}`,
      },
      beta: {
        ...betaInfo.release,
        actualBytes: betaInfo.actualBytes,
        sha256: betaInfo.sha256,
        downloadUrl: `/api/apk/download?channel=beta&variant=standard&buildId=${betaInfo.buildId}`,
      },
    });
  });

  // Compile & verify native Android 8.0+ APK + release keystore
  app.post('/api/apk/compile', async (req, res) => {
    const channel: UpdateChannel = req.body?.channel === 'beta' ? 'beta' : 'stable';
    const variant = normalizeVariant(req.body?.variant);
    const serverUrl = resolveServerUrl(req);
    const info = await getApkPackageInfo(channel, serverUrl, variant);

    if (
      !info.integrity.validZip ||
      !info.integrity.hasBinaryManifest ||
      !info.integrity.hasResourcesArscAligned ||
      !info.integrity.hasValidDex ||
      !info.integrity.hasV1Signature ||
      !info.integrity.hasV2SignatureValid ||
      !info.integrity.hasV3SignatureValid
    ) {
      res.status(500).json({ error: 'Compiled APK failed integrity verification.' });
      return;
    }

    res.json({
      buildId: info.buildId,
      channel,
      variant,
      packageName: info.packageName,
      version: info.release.version,
      filename: info.filename,
      keystoreFilename: info.release.keystoreFilename,
      actualBytes: info.actualBytes,
      keystoreBytes: info.keystoreBytes.length,
      sha256: info.sha256,
      integrity: info.integrity,
      downloadUrl: `/api/apk/download?channel=${channel}&variant=${variant}&buildId=${encodeURIComponent(info.buildId)}`,
      keystoreDownloadUrl: `/api/apk/download-keystore?channel=${channel}&variant=${variant}&buildId=${encodeURIComponent(info.buildId)}`,
    });
  });

  // Auto-update version check
  app.get('/api/apk/check-update', async (req, res) => {
    const currentVersion = String(req.query.currentVersion || '2.4.0');
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const variant = normalizeVariant(req.query.variant);
    const check = checkApkUpdate(currentVersion, channel);
    const info = await getApkPackageInfo(channel, resolveServerUrl(req), variant);

    res.json({
      hasUpdate: check.hasUpdate,
      currentVersion: check.currentVersion,
      latest: {
        ...info.release,
        filename: info.filename,
        packageName: info.packageName,
        actualBytes: info.actualBytes,
        sha256: info.sha256,
        downloadUrl: `/api/apk/download?channel=${channel}&variant=${variant}&buildId=${encodeURIComponent(info.buildId)}`,
      },
    });
  });

  // Direct HTTP APK binary download (Android DownloadManager & Samsung Package Installer compatible)
  app.get('/api/apk/download', async (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const variant = normalizeVariant(req.query.variant);
    const { release, filename, bytes, sha256 } = await getApkPackageInfo(
      channel,
      resolveServerUrl(req),
      variant
    );

    const total = bytes.length;
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('ETag', `"${sha256}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-APK-SHA256', sha256);
    res.setHeader('X-APK-Version', release.version);

    const rangeHeader = req.headers.range;
    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = startStr ? parseInt(startStr, 10) : 0;
      const end = endStr ? Math.min(parseInt(endStr, 10), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && end < total) {
        const chunk = bytes.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(chunk.length));
        res.end(Buffer.from(chunk));
        return;
      }
    }

    res.setHeader('Content-Length', String(total));
    res.end(Buffer.from(bytes));
  });

  // Secondary download: real PKCS#12 release keystore file (.keystore)
  app.get('/api/apk/download-keystore', async (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const variant = normalizeVariant(req.query.variant);
    const { release, keystoreBytes } = await getApkPackageInfo(
      channel,
      resolveServerUrl(req),
      variant
    );

    res.setHeader('Content-Type', 'application/x-pkcs12');
    res.setHeader('Content-Disposition', `attachment; filename="${release.keystoreFilename}"`);
    res.setHeader('Content-Length', String(keystoreBytes.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(Buffer.from(keystoreBytes));
  });

  // Download complete Android Gradle Studio IME project ZIP
  app.get('/api/apk/download-project', (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const release = APK_RELEASES[channel] ?? APK_RELEASES.stable;
    const bytes = buildAndroidProjectZipBytes(release);
    const filename = `Ceyboard-Android-IME-v${release.version}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(Buffer.from(bytes));
  });

  // Backup option: Download ready-to-build Code on the Go (AndroidIDE) APK project ZIP
  app.get('/api/apk/download-cogo', (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const variant = normalizeVariant(req.query.variant);
    const packageName = variant === 'galaxy' ? 'com.ceyboard.ime.kb' : 'com.ceyboard.ime';
    const release = APK_RELEASES[channel] ?? APK_RELEASES.stable;
    const bytes = buildCodeOnTheGoProjectBytes(release, resolveServerUrl(req), packageName);
    const filename = `Ceyboard-CodeOnTheGo-v${release.version}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(Buffer.from(bytes));
  });

  if (!isProduction) {
    // Serve a WebSocket-free Vite client shim so Cloud Run / iFrame previews never throw
    // "[vite] Error: WebSocket closed without opened." when HMR is disabled.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(NO_WS_VITE_CLIENT);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ceyboard server running on http://localhost:${PORT}`);
  });
}

startServer();
