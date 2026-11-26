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

function getApkPackageInfo(channel: UpdateChannel) {
  const release = APK_RELEASES[channel] ?? APK_RELEASES.stable;
  const bytes = buildCeyboardApkBytes(release);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  return {
    release,
    bytes,
    sha256,
    actualBytes: bytes.length,
  };
}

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
  app.get('/api/apk/manifest', (_req, res) => {
    const stableInfo = getApkPackageInfo('stable');
    const betaInfo = getApkPackageInfo('beta');
    res.json({
      stable: {
        ...stableInfo.release,
        actualBytes: stableInfo.actualBytes,
        sha256: stableInfo.sha256,
        downloadUrl: `/api/apk/download?channel=stable`,
      },
      beta: {
        ...betaInfo.release,
        actualBytes: betaInfo.actualBytes,
        sha256: betaInfo.sha256,
        downloadUrl: `/api/apk/download?channel=beta`,
      },
    });
  });

  // Auto-update version check
  app.get('/api/apk/check-update', (req, res) => {
    const currentVersion = String(req.query.currentVersion || '2.4.0');
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const check = checkApkUpdate(currentVersion, channel);
    const info = getApkPackageInfo(channel);

    res.json({
      hasUpdate: check.hasUpdate,
      currentVersion: check.currentVersion,
      latest: {
        ...info.release,
        actualBytes: info.actualBytes,
        sha256: info.sha256,
        downloadUrl: `/api/apk/download?channel=${channel}`,
      },
    });
  });

  // Stream compiled native APK binary (Android 8.0+) with Content-Length so client progress bar tracks exact bytes
  app.get('/api/apk/download', async (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const { release, bytes, sha256 } = getApkPackageInfo(channel);

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${release.filename}"`);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('X-APK-SHA256', sha256);
    res.setHeader('X-APK-Version', release.version);

    const chunkSize = 24 * 1024;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const slice = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
      res.write(Buffer.from(slice));
      await new Promise((resolve) => setTimeout(resolve, 18));
    }
    res.end();
  });

  // Secondary download: generated release keystore file (.keystore)
  app.get('/api/apk/download-keystore', (req, res) => {
    const channel: UpdateChannel = req.query.channel === 'beta' ? 'beta' : 'stable';
    const release = APK_RELEASES[channel] ?? APK_RELEASES.stable;
    const ksBytes = buildKeystoreBytes(release);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${release.keystoreFilename}"`);
    res.setHeader('Content-Length', String(ksBytes.length));
    res.end(Buffer.from(ksBytes));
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
    res.end(Buffer.from(bytes));
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
