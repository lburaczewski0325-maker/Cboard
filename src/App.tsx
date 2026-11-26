import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { PhoneSimulator } from './components/PhoneSimulator';
import { GboardKeyboard } from './components/GboardKeyboard';
import { KeyVaultPanel } from './components/KeyVaultPanel';
import { SettingsApkPanel } from './components/SettingsApkPanel';
import {
  buildInitialDemoSavedKeys,
  DEMO_PEER_SEEDS,
  decryptMessageFromVault,
  encryptMessage,
  generateIdentityKeyPair,
  isEncryptedPayload,
  publicKeyFromPrivateJwk,
  type IdentityKeyPair,
  type SavedKeyEntry,
} from './utils/crypto';
import {
  clearClipboardState,
  INITIAL_CLIPBOARD_STATE,
  stageClipboardCopy,
  unlockFromClipboard,
  type SecureClipboardState,
} from './utils/clipboardState';
import type {
  ApkDownloadProgress,
  ChatMessage,
  KeyboardPreferences,
  TargetAppId,
  WorkspaceTab,
} from './types/ceyboard';

const STORAGE_IDENTITY_KEY = 'ceyboard.identity.v1';
const STORAGE_SAVED_KEYS = 'ceyboard.savedKeys.v1';
const STORAGE_PREFS_KEY = 'ceyboard.prefs.v1';
const STORAGE_VERSION_KEY = 'ceyboard.apkVersion.v1';

const DEFAULT_PREFERENCES: KeyboardPreferences = {
  darkMode: false,
  showNumberRow: false,
  autoClearClipboard: true,
  keypressSound: true,
  autoUpdateApk: true,
  updateChannel: 'stable',
};

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [myIdentity, setMyIdentity] = useState<IdentityKeyPair | null>(null);
  const [savedKeys, setSavedKeys] = useState<SavedKeyEntry[]>([]);
  const [selectedKeyId, setSelectedKeyId] = useState<string>('');
  const isOnline = useOnlineStatus();
  const [activeApp, setActiveApp] = useState<TargetAppId>('messages');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'settings') return 'settings';
    }
    return 'keys';
  });
  const [mobileSection, setMobileSection] = useState<'keyboard' | 'keys' | 'settings'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'settings') return 'settings';
    }
    return 'keyboard';
  });

  const [preferences, setPreferences] = useState<KeyboardPreferences>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<KeyboardPreferences>) };
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_PREFERENCES;
  });

  const [installedVersion, setInstalledVersion] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_VERSION_KEY) || '2.5.1';
    } catch {
      return '2.5.1';
    }
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [composerText, setComposerText] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [clipboardState, setClipboardState] = useState<SecureClipboardState>(INITIAL_CLIPBOARD_STATE);
  const [decryptedPreview, setDecryptedPreview] = useState<{
    plaintext: string;
    matchedKeyLabel: string;
    senderFingerprint: string;
    timestamp: number;
  } | null>(null);
  const [keyboardNotice, setKeyboardNotice] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const [downloadProgress, setDownloadProgress] = useState<ApkDownloadProgress>({
    status: 'idle',
    percent: 0,
    loadedBytes: 0,
    totalBytes: 0,
    filename: '',
    sha256: '',
  });

  const [updateCheck, setUpdateCheck] = useState<{
    checking: boolean;
    hasUpdate: boolean;
    latestVersion: string | null;
    releaseNotes: string | null;
    sha256: string | null;
    checkedAt: string | null;
    error: string | null;
  }>({
    checking: false,
    hasUpdate: false,
    latestVersion: null,
    releaseNotes: null,
    sha256: null,
    checkedAt: null,
    error: null,
  });

  const phoneColumnRef = useRef<HTMLDivElement | null>(null);
  const settingsColumnRef = useRef<HTMLDivElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VERSION_KEY, installedVersion);
    } catch {
      // Ignore
    }
  }, [installedVersion]);

  // Bootstrap identity, demo keys, and initial encrypted chat messages
  useEffect(() => {
    let cancelled = false;
    async function init() {
      let identity: IdentityKeyPair | null = null;
      try {
        const storedId = localStorage.getItem(STORAGE_IDENTITY_KEY);
        if (storedId) identity = JSON.parse(storedId) as IdentityKeyPair;
      } catch {
        identity = null;
      }
      if (!identity) {
        identity = await generateIdentityKeyPair();
        try {
          localStorage.setItem(STORAGE_IDENTITY_KEY, JSON.stringify(identity));
        } catch {
          // Ignore
        }
      }

      let keys: SavedKeyEntry[] = [];
      try {
        const storedKeys = localStorage.getItem(STORAGE_SAVED_KEYS);
        if (storedKeys) {
          keys = JSON.parse(storedKeys) as SavedKeyEntry[];
        } else {
          keys = await buildInitialDemoSavedKeys();
          localStorage.setItem(STORAGE_SAVED_KEYS, JSON.stringify(keys));
        }
      } catch {
        keys = await buildInitialDemoSavedKeys();
      }

      // Create genuine ECDH-encrypted welcome message from Elena so user can test Copy -> Unlock immediately
      const elenaSeed = DEMO_PEER_SEEDS[0];
      const elenaPub = await publicKeyFromPrivateJwk(elenaSeed.privateKeyJwk);
      const sampleCipher = await encryptMessage(
        'Hey! Meeting confirmed for 8:00 PM. Gate code is 4921.',
        elenaSeed.privateKeyJwk,
        elenaPub,
        identity.publicKey
      );

      const marcusSeed = DEMO_PEER_SEEDS[1];
      const marcusPub = await publicKeyFromPrivateJwk(marcusSeed.privateKeyJwk);
      const whatsappCipher = await encryptMessage(
        'Flight landed early, sending documents over now.',
        marcusSeed.privateKeyJwk,
        marcusPub,
        identity.publicKey
      );

      if (cancelled) return;
      setMyIdentity(identity);
      setSavedKeys(keys);
      if (keys.length > 0) setSelectedKeyId(keys[0].id);

      setMessages([
        {
          id: 'seed-1',
          appId: 'messages',
          sender: 'peer',
          senderLabel: 'Elena (Madrid)',
          text: 'Copy my encrypted message below, then tap Unlock on Ceyboard.',
          encrypted: false,
          timestamp: '09:38',
        },
        {
          id: 'seed-2',
          appId: 'messages',
          sender: 'peer',
          senderLabel: 'Elena (Madrid)',
          text: sampleCipher,
          encrypted: true,
          timestamp: '09:40',
        },
        {
          id: 'seed-wa-1',
          appId: 'whatsapp',
          sender: 'peer',
          senderLabel: 'Marcus',
          text: whatsappCipher,
          encrypted: true,
          timestamp: '09:35',
        },
      ]);
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistSavedKeys = (next: SavedKeyEntry[]) => {
    setSavedKeys(next);
    try {
      localStorage.setItem(STORAGE_SAVED_KEYS, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const wipeBrowserClipboard = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText('');
      } catch {
        // Ignore browser permission constraints in automated contexts
      }
    }
  }, []);

  const handleUpdatePreferences = (patch: Partial<KeyboardPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleRotateIdentity = async () => {
    const next = await generateIdentityKeyPair();
    setMyIdentity(next);
    try {
      localStorage.setItem(STORAGE_IDENTITY_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    setKeyboardNotice({
      type: 'info',
      text: `Generated new identity key (${next.fingerprint}). Share it with your contacts.`,
    });
  };

  const handleAddKey = (entry: SavedKeyEntry) => {
    persistSavedKeys([entry, ...savedKeys]);
  };

  const handleDeleteKey = (id: string) => {
    const next = savedKeys.filter((k) => k.id !== id);
    persistSavedKeys(next);
    if (selectedKeyId === id) {
      setSelectedKeyId(next[0]?.id || '');
    }
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    setClipboardState(stageClipboardCopy(msg.text));
    setCopiedMessageId(msg.id);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(msg.text);
      } catch {
        // Staged clipboard state still holds the copy reliably
      }
    }
    setKeyboardNotice({
      type: 'info',
      text: msg.encrypted
        ? 'Encrypted message copied. Tap Unlock on Ceyboard to decrypt.'
        : 'Message copied to clipboard.',
    });
    setTimeout(() => {
      setCopiedMessageId((curr) => (curr === msg.id ? null : curr));
    }, 1800);
  };

  const handleLockMessage = async () => {
    if (!myIdentity) return;
    const raw = composerText.trim();
    if (!raw) {
      setKeyboardNotice({ type: 'error', text: 'Type a message first before tapping Lock.' });
      return;
    }
    if (isEncryptedPayload(raw)) {
      setKeyboardNotice({ type: 'info', text: 'Message in composer is already encrypted.' });
      return;
    }
    const targetKey = savedKeys.find((k) => k.id === selectedKeyId) ?? savedKeys[0];
    if (!targetKey) {
      setKeyboardNotice({
        type: 'error',
        text: 'Add at least one person’s key in the Keys tab before locking.',
      });
      return;
    }

    try {
      const cipher = await encryptMessage(
        raw,
        myIdentity.privateKeyJwk,
        myIdentity.publicKey,
        targetKey.publicKey
      );
      setComposerText(cipher);

      if (preferences.autoClearClipboard) {
        await wipeBrowserClipboard();
        setClipboardState(clearClipboardState('Auto-cleared after encryption'));
      }

      setKeyboardNotice({
        type: 'success',
        text: preferences.autoClearClipboard
          ? `Locked for ${targetKey.label} · Clipboard auto-cleared.`
          : `Locked for ${targetKey.label}.`,
      });
    } catch (err) {
      setKeyboardNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Encryption failed.',
      });
    }
  };

  const handleUnlockClipboard = async () => {
    if (!myIdentity) return;

    let systemClip: string | null = null;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      try {
        systemClip = await navigator.clipboard.readText();
      } catch {
        systemClip = null;
      }
    }

    const outcome = await unlockFromClipboard(
      clipboardState,
      systemClip,
      (ct) => decryptMessageFromVault(ct, myIdentity, savedKeys),
      preferences.autoClearClipboard
    );

    if (!outcome.ok) {
      setKeyboardNotice({ type: 'error', text: outcome.error });
      return;
    }

    setDecryptedPreview({
      plaintext: outcome.plaintext,
      matchedKeyLabel: outcome.matchedKeyLabel,
      senderFingerprint: outcome.senderFingerprint,
      timestamp: Date.now(),
    });
    setClipboardState(outcome.nextClipboardState);
    setKeyboardNotice(null);

    if (preferences.autoClearClipboard) {
      await wipeBrowserClipboard();
    }
  };

  const handleClearClipboardManual = async () => {
    await wipeBrowserClipboard();
    setClipboardState(clearClipboardState('Cleared manually'));
  };

  const handleSendMessage = () => {
    const trimmed = composerText.trim();
    if (!trimmed) return;
    const encrypted = isEncryptedPayload(trimmed);
    const nextMsg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      appId: activeApp,
      sender: 'me',
      senderLabel: 'You',
      text: trimmed,
      encrypted,
      timestamp: formatNowTime(),
    };
    setMessages((prev) => [...prev, nextMsg]);
    setComposerText('');
  };

  const handleSimulateIncomingEncrypted = async () => {
    if (!myIdentity) return;
    // Pick a demo peer seed that matches selectedKeyId if possible, else Elena
    const seed =
      DEMO_PEER_SEEDS.find((s) => s.id === selectedKeyId) ?? DEMO_PEER_SEEDS[0];
    const peerPub = await publicKeyFromPrivateJwk(seed.privateKeyJwk);
    const samples = [
      'Confirmed — see you at Terminal 2 at 18:30.',
      '¿Nos vemos en la cafetería en 15 minutos?',
      'Here is the private gate code: 8304#',
      'Documents verified and signed.',
    ];
    const chosen = samples[messages.length % samples.length];
    const cipher = await encryptMessage(
      chosen,
      seed.privateKeyJwk,
      peerPub,
      myIdentity.publicKey
    );

    const incoming: ChatMessage = {
      id: `in-${Date.now()}`,
      appId: activeApp,
      sender: 'peer',
      senderLabel: seed.label,
      text: cipher,
      encrypted: true,
      timestamp: formatNowTime(),
    };
    setMessages((prev) => [...prev, incoming]);
    setKeyboardNotice({
      type: 'info',
      text: `New encrypted message from ${seed.label}. Copy it first, then tap Unlock.`,
    });
  };

  const triggerDirectHttpDownload = (url: string, filename: string, useIframe = false) => {
    if (useIframe) {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = url;
      document.body.appendChild(iframe);
      setTimeout(() => iframe.remove(), 12000);
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadApk = useCallback(
    async (
      channelOverride?: 'stable' | 'beta',
      variant: 'standard' | 'galaxy' = 'standard'
    ) => {
      const channel = channelOverride ?? preferences.updateChannel;
      const versionStr = channel === 'beta' ? '2.6.0-rc2' : '2.5.1';
      const expectedFilename =
        variant === 'galaxy'
          ? `Ceyboard-Galaxy-v${versionStr}-${channel === 'beta' ? 'beta' : 'release'}.apk`
          : channel === 'beta'
          ? 'Ceyboard-v2.6.0-rc2.apk'
          : 'Ceyboard-v2.5.1-release.apk';
      const expectedKeystore =
        channel === 'beta' ? 'ceyboard-beta.keystore' : 'ceyboard-release.keystore';

      setDownloadProgress({
        status: 'compiling',
        percent: 18,
        loadedBytes: 0,
        totalBytes: 0,
        filename: expectedFilename,
        keystoreFilename: expectedKeystore,
        sha256: '',
        stageLabel: 'Compiling AXML AndroidManifest.xml & resources.arsc…',
      });

      try {
        const compileTimer = setTimeout(() => {
          setDownloadProgress((prev) =>
            prev.status === 'compiling'
              ? {
                  ...prev,
                  percent: 48,
                  stageLabel: 'Compiling classes.dex & signing v1 + v2 + v3 APK with keystore…',
                }
              : prev
          );
        }, 160);

        const res = await fetch('/api/apk/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channel, variant }),
        });
        clearTimeout(compileTimer);

        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Server returned ${res.status}`);
        }

        const compiled = (await res.json()) as {
          version: string;
          filename: string;
          keystoreFilename: string;
          actualBytes: number;
          keystoreBytes: number;
          sha256: string;
          downloadUrl: string;
          keystoreDownloadUrl: string;
        };

        setDownloadProgress({
          status: 'verifying',
          percent: 78,
          loadedBytes: compiled.actualBytes,
          totalBytes: compiled.actualBytes,
          filename: compiled.filename,
          keystoreFilename: compiled.keystoreFilename,
          sha256: compiled.sha256,
          stageLabel: 'Verifying APK v1/v2/v3 signature & starting device download…',
          downloadUrl: compiled.downloadUrl,
          keystoreUrl: compiled.keystoreDownloadUrl,
        });

        await new Promise((r) => setTimeout(r, 140));

        setDownloadProgress({
          status: 'downloading',
          percent: 92,
          loadedBytes: compiled.actualBytes,
          totalBytes: compiled.actualBytes,
          filename: compiled.filename,
          keystoreFilename: compiled.keystoreFilename,
          sha256: compiled.sha256,
          stageLabel: 'Downloading signed APK & secondary keystore to storage…',
          downloadUrl: compiled.downloadUrl,
          keystoreUrl: compiled.keystoreDownloadUrl,
        });

        // Trigger primary direct HTTP APK download (Android DownloadManager compatible)
        triggerDirectHttpDownload(compiled.downloadUrl, compiled.filename, false);

        // Automatically start secondary PKCS#12 keystore download after a clean delay
        // so Android Chrome does not drop or collide with the primary APK prompt
        setTimeout(() => {
          triggerDirectHttpDownload(
            compiled.keystoreDownloadUrl,
            compiled.keystoreFilename,
            true
          );
        }, 1400);

        setInstalledVersion(compiled.version);
        setUpdateCheck((prev) => ({ ...prev, hasUpdate: false }));
        setDownloadProgress({
          status: 'complete',
          percent: 100,
          loadedBytes: compiled.actualBytes,
          totalBytes: compiled.actualBytes,
          filename: compiled.filename,
          keystoreFilename: compiled.keystoreFilename,
          sha256: compiled.sha256,
          downloadUrl: compiled.downloadUrl,
          keystoreUrl: compiled.keystoreDownloadUrl,
        });
      } catch (err) {
        setDownloadProgress({
          status: 'error',
          percent: 0,
          loadedBytes: 0,
          totalBytes: 0,
          filename: expectedFilename,
          keystoreFilename: expectedKeystore,
          sha256: '',
          error: err instanceof Error ? err.message : 'APK compilation/download failed.',
        });
      }
    },
    [preferences.updateChannel]
  );

  const handleDownloadCogoZip = useCallback(
    async (channelOverride?: 'stable' | 'beta') => {
      const channel = channelOverride ?? preferences.updateChannel;
      const version = channel === 'beta' ? '2.6.0-rc2' : '2.5.1';
      const filename = `Ceyboard-CodeOnTheGo-v${version}.zip`;

      setDownloadProgress({
        status: 'downloading',
        percent: 30,
        loadedBytes: 0,
        totalBytes: 0,
        filename,
        sha256: '',
        stageLabel: 'Preparing Code on the Go Gradle 8.2 / Kotlin APK project…',
      });

      try {
        const res = await fetch(`/api/apk/download-cogo?channel=${channel}`);
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setDownloadProgress({
          status: 'complete',
          percent: 100,
          loadedBytes: blob.size,
          totalBytes: blob.size,
          filename,
          sha256: '',
          stageLabel: 'Code on the Go project ZIP ready — extract and open in Code on the Go',
        });
      } catch (err) {
        setDownloadProgress({
          status: 'error',
          percent: 0,
          loadedBytes: 0,
          totalBytes: 0,
          filename,
          sha256: '',
          error: err instanceof Error ? err.message : 'Code on the Go project download failed.',
        });
      }
    },
    [preferences.updateChannel]
  );

  const handleDownloadProjectZip = useCallback(
    async (channelOverride?: 'stable' | 'beta') => {
      const channel = channelOverride ?? preferences.updateChannel;
      const version = channel === 'beta' ? '2.6.0-rc2' : '2.5.1';
      const filename = `Ceyboard-Android-IME-v${version}.zip`;

      setDownloadProgress({
        status: 'downloading',
        percent: 25,
        loadedBytes: 0,
        totalBytes: 0,
        filename,
        sha256: '',
      });

      try {
        const res = await fetch(`/api/apk/download-project?channel=${channel}`);
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setDownloadProgress({
          status: 'complete',
          percent: 100,
          loadedBytes: blob.size,
          totalBytes: blob.size,
          filename,
          sha256: '',
        });
      } catch (err) {
        setDownloadProgress({
          status: 'error',
          percent: 0,
          loadedBytes: 0,
          totalBytes: 0,
          filename,
          sha256: '',
          error: err instanceof Error ? err.message : 'Project download failed.',
        });
      }
    },
    [preferences.updateChannel]
  );

  const handleCheckForUpdates = async (simulateOlderVersion?: string) => {
    const versionToCheck = simulateOlderVersion || installedVersion;
    if (simulateOlderVersion) {
      setInstalledVersion(simulateOlderVersion);
    }
    setUpdateCheck((prev) => ({ ...prev, checking: true, error: null }));
    try {
      const res = await fetch(
        `/api/apk/check-update?currentVersion=${encodeURIComponent(versionToCheck)}&channel=${preferences.updateChannel}`
      );
      const data = (await res.json()) as {
        hasUpdate: boolean;
        latest: {
          version: string;
          releaseNotes: string;
          sha256: string;
        };
      };
      setUpdateCheck({
        checking: false,
        hasUpdate: data.hasUpdate,
        latestVersion: data.latest.version,
        releaseNotes: data.latest.releaseNotes,
        sha256: data.latest.sha256,
        checkedAt: formatNowTime(),
        error: null,
      });

      if (data.hasUpdate && preferences.autoUpdateApk) {
        void handleDownloadApk(preferences.updateChannel);
      }
    } catch {
      setUpdateCheck((prev) => ({
        ...prev,
        checking: false,
        error: 'Failed to check for updates.',
      }));
    }
  };

  const openKeysTab = () => {
    setActiveTab('keys');
    setMobileSection('keys');
    settingsColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const openSettingsTab = () => {
    setActiveTab('settings');
    setMobileSection('settings');
    settingsColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const focusKeyboard = () => {
    setMobileSection('keyboard');
    phoneColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const triggerTopBarApkDownload = () => {
    setActiveTab('settings');
    setMobileSection('settings');
    void handleDownloadApk(preferences.updateChannel);
  };

  const handleOneTapKeyboardAutoUpdate = async () => {
    setKeyboardNotice({
      type: 'info',
      text: 'Checking latest Ceyboard Android release & compiling update…',
    });
    try {
      const res = await fetch(
        `/api/apk/check-update?currentVersion=${encodeURIComponent(installedVersion)}&channel=${preferences.updateChannel}`
      );
      const data = (await res.json()) as {
        hasUpdate: boolean;
        latest: { version: string; releaseNotes: string; sha256: string };
      };
      setUpdateCheck({
        checking: false,
        hasUpdate: data.hasUpdate,
        latestVersion: data.latest.version,
        releaseNotes: data.latest.releaseNotes,
        sha256: data.latest.sha256,
        checkedAt: formatNowTime(),
        error: null,
      });
      await handleDownloadApk(preferences.updateChannel);
      setKeyboardNotice({
        type: 'success',
        text: `Latest Ceyboard v${data.latest.version} APK & keystore downloading now.`,
      });
    } catch {
      setKeyboardNotice({
        type: 'error',
        text: 'Auto-update check failed. Verify network connection.',
      });
    }
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setMobileSection(tab);
        }}
        onFocusKeyboard={focusKeyboard}
        onTriggerApkDownload={triggerTopBarApkDownload}
        isDownloadingApk={
          downloadProgress.status === 'compiling' ||
          downloadProgress.status === 'downloading' ||
          downloadProgress.status === 'verifying'
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {/* Compact Workspace Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 text-balance">
              End-to-End Encrypted Keyboard
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1 max-w-2xl">
              Type in any app, tap Lock to encrypt with a saved key, or copy an encrypted message and tap Unlock to decrypt with automatic clipboard wipe.
            </p>
          </div>

          {/* Mobile Section Switcher (clean thumb navigation under 15% cap) */}
          <div className="flex lg:hidden items-center gap-1 p-1 bg-slate-200/70 dark:bg-zinc-900 rounded-xl self-start">
            {(['keyboard', 'keys', 'settings'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setMobileSection(sec);
                  if (sec === 'keys' || sec === 'settings') setActiveTab(sec);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  mobileSection === sec
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {sec === 'settings' ? 'Settings & APK' : sec}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Focal Anchor: Android Phone + Gboard-Authentic Ceyboard */}
          <div
            ref={phoneColumnRef}
            className={`lg:col-span-5 ${
              mobileSection === 'keyboard' ? 'block' : 'hidden lg:block'
            }`}
          >
            <PhoneSimulator
              activeApp={activeApp}
              onSelectApp={setActiveApp}
              messages={messages}
              composerText={composerText}
              onChangeComposerText={setComposerText}
              onSendMessage={handleSendMessage}
              onCopyMessage={handleCopyMessage}
              onSimulateIncomingEncrypted={handleSimulateIncomingEncrypted}
              copiedMessageId={copiedMessageId}
              darkMode={preferences.darkMode}
              onToggleDarkMode={() =>
                handleUpdatePreferences({ darkMode: !preferences.darkMode })
              }
              keyboardSlot={
                <GboardKeyboard
                  composerText={composerText}
                  onChangeComposerText={setComposerText}
                  onSendMessage={handleSendMessage}
                  onLockMessage={handleLockMessage}
                  onUnlockClipboard={handleUnlockClipboard}
                  savedKeys={savedKeys}
                  selectedKeyId={selectedKeyId}
                  onSelectKeyId={setSelectedKeyId}
                  clipboardState={clipboardState}
                  onClearClipboardManual={() => void handleClearClipboardManual()}
                  decryptedPreview={decryptedPreview}
                  onDismissDecrypted={() => setDecryptedPreview(null)}
                  keyboardNotice={keyboardNotice}
                  onDismissNotice={() => setKeyboardNotice(null)}
                  showNumberRow={preferences.showNumberRow}
                  keypressSound={preferences.keypressSound}
                  darkMode={preferences.darkMode}
                  onOpenKeysTab={openKeysTab}
                  onOpenSettingsTab={openSettingsTab}
                  onOneTapAutoUpdate={handleOneTapKeyboardAutoUpdate}
                  isUpdatingApk={
                    downloadProgress.status === 'compiling' ||
                    downloadProgress.status === 'downloading' ||
                    downloadProgress.status === 'verifying'
                  }
                />
              }
            />
          </div>

          {/* Right Column: Dedicated Keys Vault & Settings / APK Installer */}
          <div
            ref={settingsColumnRef}
            className={`lg:col-span-7 ${
              mobileSection !== 'keyboard' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Segmented Tab Switcher */}
            <div
              role="tablist"
              aria-label="Ceyboard settings sections"
              className="hidden lg:inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-zinc-900 rounded-xl mb-5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'keys'}
                onClick={() => setActiveTab('keys')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'keys'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                Keys ({savedKeys.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'settings'}
                onClick={() => setActiveTab('settings')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                Settings &amp; APK
              </button>
            </div>

            {activeTab === 'keys' ? (
              <KeyVaultPanel
                myIdentity={myIdentity}
                onRotateIdentity={handleRotateIdentity}
                savedKeys={savedKeys}
                selectedKeyId={selectedKeyId}
                onSelectKeyId={setSelectedKeyId}
                onAddKey={handleAddKey}
                onDeleteKey={handleDeleteKey}
              />
            ) : (
              <SettingsApkPanel
                installedVersion={installedVersion}
                preferences={preferences}
                onUpdatePreferences={handleUpdatePreferences}
                downloadProgress={downloadProgress}
                onDownloadApk={handleDownloadApk}
                onDownloadCogoZip={handleDownloadCogoZip}
                onDownloadProjectZip={handleDownloadProjectZip}
                updateCheck={updateCheck}
                onCheckForUpdates={handleCheckForUpdates}
              />
            )}
          </div>
        </div>
      </main>

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode — Encryption &amp; saved keys work locally.</span>
        </div>
      )}
    </div>
  );
}
