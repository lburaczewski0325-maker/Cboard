import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FolderArchive,
  Keyboard,
  QrCode,
  RefreshCw,
  Share2,
  Shield,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ApkDownloadProgress, KeyboardPreferences } from '../types/ceyboard';

interface UpdateCheckState {
  checking: boolean;
  hasUpdate: boolean;
  latestVersion: string | null;
  releaseNotes: string | null;
  sha256: string | null;
  checkedAt: string | null;
  error: string | null;
}

interface SettingsApkPanelProps {
  installedVersion: string;
  preferences: KeyboardPreferences;
  onUpdatePreferences: (patch: Partial<KeyboardPreferences>) => void;
  downloadProgress: ApkDownloadProgress;
  onDownloadApk: (
    channel?: 'stable' | 'beta',
    variant?: 'standard' | 'galaxy'
  ) => Promise<void>;
  onDownloadCogoZip: (channel?: 'stable' | 'beta') => Promise<void>;
  onDownloadProjectZip: (channel?: 'stable' | 'beta') => Promise<void>;
  updateCheck: UpdateCheckState;
  onCheckForUpdates: (simulateOlderVersion?: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsApkPanel({
  installedVersion,
  preferences,
  onUpdatePreferences,
  downloadProgress,
  onDownloadApk,
  onDownloadCogoZip,
  onDownloadProjectZip,
  updateCheck,
  onCheckForUpdates,
}: SettingsApkPanelProps) {
  const isBusy =
    downloadProgress.status === 'compiling' ||
    downloadProgress.status === 'downloading' ||
    downloadProgress.status === 'verifying';

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAdb, setCopiedAdb] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const transferUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?tab=settings`
      : 'https://ceyboard.app/?tab=settings';

  const adbCommand =
    downloadProgress.filename && downloadProgress.filename.endsWith('.apk')
      ? `adb install -r ${downloadProgress.filename}`
      : `adb install -r Ceyboard-v${preferences.updateChannel === 'beta' ? '2.6.0-rc2-beta' : '2.5.1-release'}.apk`;

  useEffect(() => {
    let active = true;
    QRCode.toString(transferUrl, {
      type: 'svg',
      margin: 1,
      width: 136,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [transferUrl]);

  const handleCopyTransferLink = async () => {
    try {
      await navigator.clipboard?.writeText(transferUrl);
    } catch {
      // Ignore clipboard restrictions
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyAdbCommand = async () => {
    try {
      await navigator.clipboard?.writeText(adbCommand);
    } catch {
      // Ignore clipboard restrictions
    }
    setCopiedAdb(true);
    setTimeout(() => setCopiedAdb(false), 1800);
  };

  const handleShareToPhone = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Ceyboard — Encrypted Android Keyboard APK',
          text: 'Open Ceyboard on your Android phone to download and install the native keyboard APK.',
          url: transferUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await handleCopyTransferLink();
  };

  return (
    <div data-testid="settings-apk-panel" className="space-y-6">
      {/* Primary Section: Native Android Keyboard APK & Auto-Update (First so mobile users never mistake Chrome WebAPK for the IME) */}
      <section
        data-testid="native-apk-section"
        className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                Native Android Keyboard APK &amp; Auto-Update
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                Installed version v{installedVersion} · Android 8.0–16 (API 26–34) · Samsung Galaxy &amp; Standard · v1/v2/v3 Signed
              </p>
            </div>
          </div>

          {/* Update Channel Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-800 rounded-lg">
            {(['stable', 'beta'] as const).map((channel) => (
              <button
                key={channel}
                type="button"
                onClick={() => onUpdatePreferences({ updateChannel: channel })}
                className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  preferences.updateChannel === channel
                    ? 'bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {channel}
              </button>
            ))}
          </div>
        </div>

        {/* Primary APK Download, Conflict-Free Galaxy APK, Native Gradle Project & Update Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onDownloadApk(preferences.updateChannel, 'standard')}
            disabled={isBusy}
            className="w-full sm:w-auto px-4 sm:px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-400 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 text-center cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {isBusy
                ? 'Compiling Native APK & Keystore…'
                : 'Compile & Download Native APK & Keystore (Android 8.0+)'}
            </span>
          </button>

          <button
            type="button"
            data-testid="download-galaxy-apk-btn"
            onClick={() => void onDownloadApk(preferences.updateChannel, 'galaxy')}
            disabled={isBusy}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 text-center cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Download Conflict-Free Galaxy APK (com.ceyboard.ime.kb)</span>
          </button>

          <button
            type="button"
            data-testid="download-cogo-btn"
            onClick={() => void onDownloadCogoZip(preferences.updateChannel)}
            disabled={isBusy}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 text-center cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span>Code on the Go APK Project (.zip)</span>
          </button>

          <button
            type="button"
            onClick={() => void onDownloadProjectZip(preferences.updateChannel)}
            disabled={isBusy}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <FolderArchive className="w-3.5 h-3.5 shrink-0" />
            <span>Android Studio Project (.zip)</span>
          </button>

          <button
            type="button"
            onClick={() => void onCheckForUpdates()}
            disabled={updateCheck.checking || isBusy}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${updateCheck.checking ? 'animate-spin' : ''}`} />
            <span>{updateCheck.checking ? 'Checking…' : 'Check for Updates'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onCheckForUpdates('2.4.0')}
            disabled={updateCheck.checking || isBusy}
            className="px-3 py-2.5 rounded-xl text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
          >
            Simulate Older v2.4.0
          </button>
        </div>

        <p className="mt-2.5 text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
          Compiles a persistent v1 + v2 + v3 signed <code className="font-mono">.apk</code> (4KB aligned, API 26–34) with a real Android <code className="font-mono">InputMethodService</code>, and automatically starts the secondary PKCS#12 <code className="font-mono">.keystore</code> download alongside it.
        </p>

        {/* Download / Install Progress Bar */}
        {downloadProgress.status !== 'idle' && (
          <div
            data-testid="apk-progress-container"
            className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {downloadProgress.status === 'complete'
                  ? `Ready to install: ${downloadProgress.filename}`
                  : downloadProgress.stageLabel
                  ? downloadProgress.stageLabel
                  : downloadProgress.status === 'verifying'
                  ? 'Verifying APK v1/v2/v3 signature…'
                  : downloadProgress.status === 'error'
                  ? 'Compile or download failed'
                  : `Downloading ${downloadProgress.filename}…`}
              </span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400 shrink-0">
                {downloadProgress.percent}%
                {downloadProgress.totalBytes > 0
                  ? ` · ${formatBytes(downloadProgress.loadedBytes)} / ${formatBytes(downloadProgress.totalBytes)}`
                  : ''}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={downloadProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="APK download progress"
              className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden"
            >
              <div
                className={`h-full transition-[width] duration-75 ${
                  downloadProgress.status === 'error'
                    ? 'bg-red-600'
                    : downloadProgress.status === 'complete'
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-blue-700 dark:bg-blue-400'
                }`}
                style={{ width: `${downloadProgress.status === 'complete' ? 100 : downloadProgress.percent}%` }}
              />
            </div>

            {downloadProgress.status === 'complete' && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {downloadProgress.stageLabel ||
                      'APK & release keystore downloaded to device storage'}
                  </span>
                  {downloadProgress.sha256 && (
                    <span className="font-mono text-slate-500 dark:text-zinc-500 truncate max-w-[180px]">
                      SHA256 {downloadProgress.sha256.slice(0, 12)}…
                    </span>
                  )}
                </div>

                {(downloadProgress.downloadUrl || downloadProgress.keystoreUrl) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {downloadProgress.downloadUrl && (
                      <a
                        href={downloadProgress.downloadUrl}
                        download={downloadProgress.filename}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3 h-3" />
                        <span>Save {downloadProgress.filename}</span>
                      </a>
                    )}
                    {downloadProgress.keystoreUrl && (
                      <a
                        href={downloadProgress.keystoreUrl}
                        download={downloadProgress.keystoreFilename || 'ceyboard-release.keystore'}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3 h-3" />
                        <span>Save {downloadProgress.keystoreFilename || 'ceyboard-release.keystore'}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {downloadProgress.error && (
              <p className="text-xs text-red-600 dark:text-red-400">{downloadProgress.error}</p>
            )}
          </div>
        )}

        {/* Samsung Galaxy A16 & One UI 6/7 Easy Sideload + Keyboard Activation Guide */}
        <div
          data-testid="galaxy-a16-workaround-card"
          className="mt-4 p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 space-y-2.5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Samsung Galaxy A16 &amp; One UI 6/7 Install + Keyboard Activation
              </p>
              <p className="text-[11px] text-slate-700 dark:text-zinc-300 leading-relaxed">
                <strong>Important:</strong> Chrome&apos;s <em>Add to Home screen → Install</em> only creates a browser shortcut (WebAPK) — Android will never show a browser shortcut inside Keyboard Settings. Install the downloaded <code className="font-mono">.apk</code> file instead:
              </p>
            </div>
          </div>

          <ol className="list-decimal pl-5 space-y-1 text-[11px] text-slate-700 dark:text-zinc-300 leading-relaxed">
            <li>
              <strong>Turn off Samsung Auto Blocker temporarily:</strong> Open{' '}
              <strong>Settings → Security and privacy → Auto Blocker</strong> and switch it{' '}
              <strong>Off</strong> (Galaxy A16 enables Auto Blocker by default and blocks APK installs).
            </li>
            <li>
              <strong>Install via Samsung My Files (not Chrome&apos;s banner):</strong> Open{' '}
              <strong>My Files → Downloads</strong>, tap{' '}
              <code className="font-mono">Ceyboard-v2.5.1-release.apk</code>, and allow{' '}
              <em>Install unknown apps</em> for My Files if asked.
            </li>
            <li>
              <strong>If your phone says &ldquo;App not installed / conflicts with an existing package&rdquo;:</strong>{' '}
              tap the green <strong>Download Conflict-Free Galaxy APK (com.ceyboard.ime.kb)</strong> button above and install that file via My Files — it installs cleanly side-by-side without signature conflicts.
            </li>
            <li>
              <strong>Enable Ceyboard as your main keyboard:</strong> Tap <strong>Open</strong> on the installed <strong>Ceyboard</strong> app (or open{' '}
              <strong>Settings → General management → Keyboard list and default</strong>), toggle{' '}
              <strong>Ceyboard ON</strong>, then set <strong>Default keyboard → Ceyboard</strong>.
            </li>
          </ol>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 dark:border-amber-900/50">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300 min-w-0">
              <Terminal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <code className="font-mono truncate">{adbCommand}</code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyAdbCommand()}
              className="px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 hover:bg-amber-100/60 dark:hover:bg-zinc-800 text-[11px] font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedAdb ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedAdb ? 'Copied ADB' : 'Copy PC ADB Command'}</span>
            </button>
          </div>
        </div>

        {/* Backup Option: Code on the Go (On-Device APK Builder) */}
        <div
          data-testid="code-on-the-go-card"
          className="mt-3 p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/60 space-y-2"
        >
          <div className="flex items-start gap-2">
            <Code2 className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Backup Option: Build Directly on Your Phone with Code on the Go
              </p>
              <p className="text-[11px] text-slate-700 dark:text-zinc-300 leading-relaxed">
                Pre-configured for <strong>Code on the Go</strong> (Gradle 8.2, AGP 8.2.2, Kotlin 1.9.22, JDK 17, <code className="font-mono">compileSdk 34</code>) with <strong>zero external library dependencies</strong> so it builds an installable keyboard APK cleanly on your device.
              </p>
            </div>
          </div>
          <ol className="list-decimal pl-5 space-y-1 text-[11px] text-slate-700 dark:text-zinc-300 leading-relaxed">
            <li>
              Tap <strong>Code on the Go APK Project (.zip)</strong> above and extract the{' '}
              <code className="font-mono">Ceyboard</code> folder into{' '}
              <code className="font-mono">AndroidIDEProjects/</code>.
            </li>
            <li>
              Open <strong>Code on the Go → Open Project</strong>, choose <code className="font-mono">Ceyboard</code>, wait for sync, and tap <strong>Run (▶)</strong> to compile and install natively.
            </li>
          </ol>
        </div>

        {/* Auto-Update Check Result */}
        {updateCheck.checkedAt && (
          <div
            data-testid="update-check-result"
            className="mt-3 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/70 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                {updateCheck.hasUpdate
                  ? `Update available: v${updateCheck.latestVersion}`
                  : `Up to date (v${installedVersion})`}
              </p>
              {updateCheck.releaseNotes && (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                  {updateCheck.releaseNotes}
                </p>
              )}
            </div>

            {updateCheck.hasUpdate && (
              <button
                type="button"
                onClick={() => void onDownloadApk(preferences.updateChannel, 'standard')}
                disabled={isBusy}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:text-zinc-950 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Update Now
              </button>
            )}
          </div>
        )}

        {/* Auto-Update Toggle */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              Auto-update new APK versions
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Automatically download new {preferences.updateChannel} builds in the background when released.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoUpdateApk}
            aria-label="Toggle auto-update APK"
            onClick={() => onUpdatePreferences({ autoUpdateApk: !preferences.autoUpdateApk })}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              preferences.autoUpdateApk
                ? 'bg-blue-700 dark:bg-blue-500'
                : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.autoUpdateApk ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Wireless Phone Transfer QR (Opens this APK download page on phone) */}
      <section
        data-testid="android-transfer-card"
        className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                Open on Your Android Phone to Download the APK
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Scan this QR code with your Samsung Galaxy camera to open this exact Settings &amp; APK page on your phone, download the <code className="font-mono">.apk</code> into <strong>My Files → Downloads</strong>, and install the real keyboard.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleShareToPhone()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Send Link to Phone</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyTransferLink()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedLink ? 'Link Copied' : 'Copy APK Page Link'}</span>
              </button>

              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      void install();
                    } else {
                      setShowInstallGuide((prev) => !prev);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-400 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>
                    {isIOS ? 'iPhone Companion Shortcut' : 'Web Companion Shortcut (Non-IME)'}
                  </span>
                </button>
              )}

              {isInstalled && (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Web companion active
                </span>
              )}
            </div>

            {showInstallGuide && !isInstallable && (
              <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 space-y-1">
                {isIOS ? (
                  <p>
                    In Safari, tap <strong>Share</strong> and choose{' '}
                    <strong>Add to Home Screen</strong> for the key vault companion app.
                  </p>
                ) : (
                  <p>
                    For a system-wide Android keyboard, always tap{' '}
                    <strong>Compile &amp; Download Native APK</strong> above and open it from{' '}
                    <strong>My Files → Downloads</strong>. Chrome&apos;s home-screen shortcut only saves the web vault companion.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Scannable QR Code Container */}
          <div className="flex flex-col items-center shrink-0">
            <div
              aria-label="QR code to open Ceyboard APK downloader on Android"
              data-testid="android-transfer-qr"
              className="w-[144px] h-[144px] p-1.5 rounded-xl bg-white border border-slate-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden"
              dangerouslySetInnerHTML={qrSvg ? { __html: qrSvg } : undefined}
            />
            <span className="mt-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
              Scan with phone camera
            </span>
          </div>
        </div>
      </section>

      {/* Keyboard Display & Clipboard Security Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 divide-y divide-slate-100 dark:divide-zinc-800">
        <div className="pb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
            Keyboard &amp; Privacy Settings
          </h2>
        </div>

        {/* Dark Mode */}
        <div className="py-3.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">Dark Mode</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Reduces eye strain across Ceyboard keys and settings.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.darkMode}
            aria-label="Toggle dark mode"
            onClick={() => onUpdatePreferences({ darkMode: !preferences.darkMode })}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              preferences.darkMode
                ? 'bg-blue-700 dark:bg-blue-500'
                : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.darkMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Auto-clear Clipboard */}
        <div className="py-3.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              Auto-clear clipboard after Lock/Unlock
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Wipes clipboard data immediately after every successful encryption or decryption.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoClearClipboard}
            aria-label="Toggle auto-clear clipboard"
            onClick={() =>
              onUpdatePreferences({ autoClearClipboard: !preferences.autoClearClipboard })
            }
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              preferences.autoClearClipboard
                ? 'bg-emerald-700 dark:bg-emerald-500'
                : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.autoClearClipboard ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Number Row */}
        <div className="py-3.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">Number Row</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Show dedicated 1–0 row above the QWERTY layout.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showNumberRow}
            aria-label="Toggle number row"
            onClick={() => onUpdatePreferences({ showNumberRow: !preferences.showNumberRow })}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              preferences.showNumberRow
                ? 'bg-blue-700 dark:bg-blue-500'
                : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.showNumberRow ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Keypress Sound */}
        <div className="pt-3.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">Keypress Sound</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Soft tactile click feedback on Gboard keycaps.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.keypressSound}
            aria-label="Toggle keypress sound"
            onClick={() => onUpdatePreferences({ keypressSound: !preferences.keypressSound })}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              preferences.keypressSound
                ? 'bg-blue-700 dark:bg-blue-500'
                : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.keypressSound ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>
    </div>
  );
}
