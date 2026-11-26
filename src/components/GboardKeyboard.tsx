import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ClipboardCheck,
  Delete,
  Globe,
  KeyRound,
  Languages,
  Lock,
  Mic,
  MicOff,
  RefreshCw,
  SendHorizontal,
  Settings,
  Smile,
  Unlock,
  X,
  ArrowLeftRight,
} from 'lucide-react';
import type { SavedKeyEntry } from '../utils/crypto';
import type { SecureClipboardState } from '../utils/clipboardState';
import type { KeyboardLayoutMode, KeyboardPanelMode } from '../types/ceyboard';

interface DecryptedPreview {
  plaintext: string;
  matchedKeyLabel: string;
  senderFingerprint: string;
  timestamp: number;
}

interface GboardKeyboardProps {
  composerText: string;
  onChangeComposerText: (next: string) => void;
  onSendMessage: () => void;
  onLockMessage: () => Promise<void>;
  onUnlockClipboard: () => Promise<void>;
  savedKeys: SavedKeyEntry[];
  selectedKeyId: string;
  onSelectKeyId: (id: string) => void;
  clipboardState: SecureClipboardState;
  onClearClipboardManual: () => void;
  decryptedPreview: DecryptedPreview | null;
  onDismissDecrypted: () => void;
  keyboardNotice: { type: 'info' | 'success' | 'error'; text: string } | null;
  onDismissNotice: () => void;
  showNumberRow: boolean;
  keypressSound: boolean;
  darkMode: boolean;
  onOpenKeysTab: () => void;
  onOpenSettingsTab: () => void;
  onOneTapAutoUpdate: () => Promise<void>;
  isUpdatingApk?: boolean;
}

const NUMBER_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const QWERTY_ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const QWERTY_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const QWERTY_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const SYMBOLS_1_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const SYMBOLS_1_ROW_2 = ['@', '#', '$', '_', '&', '-', '+', '(', ')', '/'];
const SYMBOLS_1_ROW_3 = ['*', '"', "'", ':', ';', '!', '?'];

const SYMBOLS_2_ROW_1 = ['~', '`', '|', '•', '√', 'π', '÷', '×', '§', 'Δ'];
const SYMBOLS_2_ROW_2 = ['£', '¢', '€', '¥', '^', '°', '=', '{', '}', '\\'];
const SYMBOLS_2_ROW_3 = ['%', '©', '®', '™', '✓', '[', ']'];

const EMOJIS = [
  '😀', '😂', '🥹', '😊', '😍', '🤔', '😎', '🥳',
  '👍', '🙌', '🙏', '🔥', '✨', '🔒', '🔑', '🛡️',
  '❤️', '💬', '📍', '✈️', '⏰', '✅', '🚀', '🇪🇸',
];

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [alt: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function GboardKeyboard({
  composerText,
  onChangeComposerText,
  onSendMessage,
  onLockMessage,
  onUnlockClipboard,
  savedKeys,
  selectedKeyId,
  onSelectKeyId,
  clipboardState,
  onClearClipboardManual,
  decryptedPreview,
  onDismissDecrypted,
  keyboardNotice,
  onDismissNotice,
  showNumberRow,
  keypressSound,
  darkMode,
  onOpenKeysTab,
  onOpenSettingsTab,
  onOneTapAutoUpdate,
  isUpdatingApk = false,
}: GboardKeyboardProps) {
  const [layout, setLayout] = useState<KeyboardLayoutMode>('qwerty');
  const [panel, setPanel] = useState<KeyboardPanelMode>('none');
  const [shiftMode, setShiftMode] = useState<'off' | 'once' | 'caps'>('once');
  const [keyboardLang, setKeyboardLang] = useState<'EN' | 'ES'>('EN');

  // Translation state
  const [translateDir, setTranslateDir] = useState<'en-es' | 'es-en'>('en-es');
  const [translateInput, setTranslateInput] = useState('');
  const [translatedOutput, setTranslatedOutput] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  // Voice dictation state
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Web Audio click synthesizer
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playKeyClick = () => {
    if (!keypressSound || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.028);
    } catch {
      // Ignore audio restrictions
    }
  };

  useEffect(() => {
    if (panel === 'translate' && composerText.trim() && !translateInput) {
      setTranslateInput(composerText);
    }
  }, [panel, composerText, translateInput]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const handleCharacterTap = (char: string) => {
    playKeyClick();
    const shouldUpper = layout === 'qwerty' && shiftMode !== 'off';
    const out = shouldUpper ? char.toUpperCase() : char;
    onChangeComposerText(composerText + out);
    if (shiftMode === 'once') {
      setShiftMode('off');
    }
  };

  const handleBackspace = () => {
    playKeyClick();
    if (!composerText.length) return;
    // Handle surrogate pairs / emoji properly
    const chars = Array.from(composerText);
    chars.pop();
    const next = chars.join('');
    onChangeComposerText(next);
    if (next.length === 0 && shiftMode === 'off') {
      setShiftMode('once');
    }
  };

  const handleSpace = () => {
    playKeyClick();
    onChangeComposerText(composerText + ' ');
  };

  const handleShiftTap = () => {
    playKeyClick();
    setShiftMode((prev) => (prev === 'off' ? 'once' : prev === 'once' ? 'caps' : 'off'));
  };

  const handleRunTranslate = async (sourceText?: string) => {
    const textToTranslate = (sourceText ?? translateInput).trim();
    if (!textToTranslate) {
      setTranslateError('Type a message to translate.');
      return;
    }
    setIsTranslating(true);
    setTranslateError(null);
    const [sourceLang, targetLang] = translateDir === 'en-es' ? ['en', 'es'] : ['es', 'en'];
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToTranslate, sourceLang, targetLang }),
      });
      const data = (await res.json()) as { translatedText?: string; error?: string };
      if (!res.ok || !data.translatedText) {
        setTranslateError(data.error || 'Translation failed.');
        return;
      }
      setTranslatedOutput(data.translatedText);
    } catch {
      setTranslateError('Network error while contacting translation service.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleInsertTranslation = () => {
    if (!translatedOutput.trim()) return;
    onChangeComposerText(translatedOutput);
    setPanel('none');
  };

  const stopVoiceCapture = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const startVoiceCapture = async () => {
    setVoiceError(null);
    setVoiceTranscript('');

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = keyboardLang === 'ES' ? 'es-ES' : 'en-US';
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
          }
          setVoiceTranscript(combined.trim());
        };
        rec.onerror = (event) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setVoiceError('Microphone permission denied. Allow mic access in your browser to dictate.');
          } else if (event.error === 'audio-capture') {
            setVoiceError('No microphone detected on this device.');
          } else {
            setVoiceError(`Voice recognition stopped (${event.error}).`);
          }
          setIsListening(false);
        };
        rec.onend = () => {
          setIsListening(false);
        };
        recognitionRef.current = rec;
        rec.start();
        setIsListening(true);
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    // Fallback: record audio via MediaRecorder and send to /api/transcribe
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice dictation is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          try {
            const resp = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }),
            });
            const payload = (await resp.json()) as { transcript?: string; error?: string };
            if (!resp.ok || !payload.transcript) {
              setVoiceError(payload.error || 'Could not transcribe audio.');
            } else {
              setVoiceTranscript(payload.transcript);
            }
          } catch {
            setVoiceError('Failed to send audio for transcription.');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch {
      setVoiceError('Microphone access is unavailable or blocked in this environment.');
      setIsListening(false);
    }
  };

  const handleToggleVoicePanel = () => {
    playKeyClick();
    if (panel === 'voice') {
      stopVoiceCapture();
      setPanel('none');
    } else {
      setPanel('voice');
      void startVoiceCapture();
    }
  };

  const handleInsertVoice = () => {
    if (!voiceTranscript.trim()) return;
    const prefix = composerText && !composerText.endsWith(' ') ? ' ' : '';
    onChangeComposerText(composerText + prefix + voiceTranscript.trim());
    stopVoiceCapture();
    setVoiceTranscript('');
    setPanel('none');
  };

  // Authentic Gboard keycap classes
  const trayBg = darkMode ? 'bg-[#1B1C1E] border-zinc-800' : 'bg-[#ECEFF1] border-slate-200';
  const letterKeyClass = darkMode
    ? 'bg-[#303134] hover:bg-[#3C4043] text-[#E8EAED] gboard-key-dark'
    : 'bg-white hover:bg-slate-50 text-[#1F1F1F] gboard-key-light';
  const modKeyClass = darkMode
    ? 'bg-[#3C4043] hover:bg-[#4A4E52] text-[#E8EAED] gboard-key-dark'
    : 'bg-[#D3E3FD] hover:bg-[#C2D7FA] text-[#041E49] gboard-key-light';
  const sendKeyClass = darkMode
    ? 'bg-[#004A77] hover:bg-[#005B94] text-[#D3E3FD] gboard-key-dark'
    : 'bg-[#0B57D0] hover:bg-[#0842A0] text-white gboard-key-light';

  const hasStagedClipboard = clipboardState.stagedText.trim().length > 0;

  return (
    <section
      aria-label="Ceyboard virtual keyboard"
      data-testid="gboard-keyboard"
      className={`border-t select-none transition-colors ${trayBg}`}
    >
      {/* Row 0: Gboard Top Action & Encryption Toolbar */}
      <div className="px-1.5 sm:px-2 pt-2 pb-1.5 flex items-center justify-between gap-0.5 sm:gap-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Toggle emoji picker"
            onClick={() => {
              playKeyClick();
              setLayout((prev) => (prev === 'emoji' ? 'qwerty' : 'emoji'));
            }}
            className={`min-h-[36px] min-w-[32px] sm:min-w-[36px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              layout === 'emoji'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Translate English to Spanish"
            onClick={() => {
              playKeyClick();
              setPanel((prev) => (prev === 'translate' ? 'none' : 'translate'));
            }}
            className={`min-h-[36px] px-1.5 sm:px-2 rounded-full flex items-center gap-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              panel === 'translate'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Languages className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>ES</span>
          </button>
        </div>

        {/* Center Primary Security Actions: Lock (Encrypt) & Unlock (Decrypt) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              playKeyClick();
              void onLockMessage();
            }}
            aria-label="Lock and encrypt message"
            className="min-h-[36px] px-2.5 sm:px-3 rounded-full bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-zinc-950 text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playKeyClick();
              void onUnlockClipboard();
            }}
            aria-label="Unlock and decrypt copied message"
            className="min-h-[36px] px-2.5 sm:px-3 rounded-full bg-blue-700 hover:bg-blue-800 dark:bg-blue-400 dark:hover:bg-blue-300 text-white dark:text-zinc-950 text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Unlock</span>
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Open saved keys tab"
            onClick={() => {
              playKeyClick();
              onOpenKeysTab();
            }}
            className="min-h-[36px] min-w-[32px] sm:min-w-[36px] rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Open keyboard and APK settings"
            onClick={() => {
              playKeyClick();
              onOpenSettingsTab();
            }}
            className="min-h-[36px] min-w-[32px] sm:min-w-[36px] rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="One-tap auto-update keyboard to latest version"
            title="One-tap Auto-Update to Latest APK"
            disabled={isUpdatingApk}
            onClick={() => {
              playKeyClick();
              void onOneTapAutoUpdate();
            }}
            className={`min-h-[36px] min-w-[32px] sm:min-w-[36px] rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 ${
              isUpdatingApk
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isUpdatingApk ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            aria-label="Voice to text dictation"
            onClick={handleToggleVoicePanel}
            className={`min-h-[36px] min-w-[32px] sm:min-w-[36px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              panel === 'voice'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Recipient Key Strip & Clipboard Status */}
      <div className="px-2.5 pb-1.5 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          <span className="text-slate-500 dark:text-zinc-400 font-medium whitespace-nowrap shrink-0">
            Key:
          </span>
          {savedKeys.length === 0 ? (
            <button
              type="button"
              onClick={onOpenKeysTab}
              className="text-blue-700 dark:text-blue-400 font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add key in Settings
            </button>
          ) : (
            savedKeys.map((k) => {
              const active = k.id === selectedKeyId;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => onSelectKeyId(k.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-white/70 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700'
                  }`}
                >
                  {k.label || k.fingerprint}
                </button>
              );
            })
          )}
        </div>

        <div
          data-testid="clipboard-status"
          className="flex items-center gap-1.5 shrink-0 text-[11px]"
        >
          {hasStagedClipboard ? (
            <>
              <span className="text-blue-700 dark:text-blue-400 font-medium flex items-center gap-1 whitespace-nowrap">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Copied
              </span>
              <button
                type="button"
                onClick={onClearClipboardManual}
                aria-label="Clear clipboard now"
                className="text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 underline cursor-pointer"
              >
                Clear
              </button>
            </>
          ) : (
            <span className="text-slate-500 dark:text-zinc-400 whitespace-nowrap">
              {clipboardState.lastClearReason ? 'Clipboard cleared' : 'Clipboard empty'}
            </span>
          )}
        </div>
      </div>

      {/* Inline Feedback Notice (Copy-First Prompt / Encryption Confirmation) */}
      {keyboardNotice && (
        <div
          role="status"
          data-testid="keyboard-notice"
          className={`mx-2 mb-1.5 px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
            keyboardNotice.type === 'error'
              ? 'bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-200 border border-red-200 dark:border-red-900'
              : keyboardNotice.type === 'success'
              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900'
              : 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-200 border border-blue-200 dark:border-blue-900'
          }`}
        >
          <span>{keyboardNotice.text}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss keyboard notice"
            className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Ephemeral Decrypted Message Preview Bar */}
      {decryptedPreview && (
        <div
          data-testid="decrypted-preview"
          className="mx-2 mb-2 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-300 dark:border-emerald-700 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <Unlock className="w-3.5 h-3.5" />
              Unlocked with {decryptedPreview.matchedKeyLabel} · Clipboard auto-cleared
            </span>
            <button
              type="button"
              onClick={onDismissDecrypted}
              aria-label="Close decrypted message"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-sm text-slate-900 dark:text-zinc-100 font-medium break-words">
            {decryptedPreview.plaintext}
          </p>
        </div>
      )}

      {/* Gboard Contextual Panel: English <-> Spanish Translation */}
      {panel === 'translate' && (
        <div
          data-testid="translate-panel"
          className="mx-2 mb-2 p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setTranslateDir((d) => (d === 'en-es' ? 'es-en' : 'en-es'));
                setTranslatedOutput('');
              }}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              <span>{translateDir === 'en-es' ? 'English' : 'Spanish'}</span>
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{translateDir === 'en-es' ? 'Spanish' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPanel('none')}
              aria-label="Close translation bar"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={translateInput}
              onChange={(e) => setTranslateInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleRunTranslate();
                }
              }}
              placeholder={
                translateDir === 'en-es'
                  ? 'Type English text to translate…'
                  : 'Escribe en español para traducir…'
              }
              aria-label="Text to translate"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => void handleRunTranslate()}
              disabled={isTranslating}
              className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:text-zinc-950 text-white text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {isTranslating ? 'Translating…' : 'Translate'}
            </button>
          </div>

          {translateError && (
            <p className="text-[11px] text-red-600 dark:text-red-400">{translateError}</p>
          )}

          {translatedOutput && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
              <p className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">
                {translatedOutput}
              </p>
              <button
                type="button"
                onClick={handleInsertTranslation}
                className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:text-zinc-950 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Text
              </button>
            </div>
          )}
        </div>
      )}

      {/* Gboard Contextual Panel: Hands-Free Voice-to-Text */}
      {panel === 'voice' && (
        <div
          data-testid="voice-panel"
          className="mx-2 mb-2 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => (isListening ? stopVoiceCapture() : void startVoiceCapture())}
                aria-label={isListening ? 'Stop voice listening' : 'Start voice listening'}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-red-600 text-white'
                    : 'bg-blue-700 text-white dark:bg-blue-500 dark:text-zinc-950'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  {isListening ? 'Listening… Speak now' : 'Voice Dictation Ready'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Language: {keyboardLang === 'ES' ? 'Spanish (es-ES)' : 'English (en-US)'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopVoiceCapture();
                setPanel('none');
              }}
              aria-label="Close voice dictation"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {voiceError && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">{voiceError}</p>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={voiceTranscript}
              onChange={(e) => setVoiceTranscript(e.target.value)}
              placeholder="Spoken text appears here…"
              aria-label="Dictated voice transcript"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-zinc-700"
            />
            <button
              type="button"
              onClick={handleInsertVoice}
              disabled={!voiceTranscript.trim()}
              className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:text-zinc-950 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Insert
            </button>
          </div>
        </div>
      )}

      {/* Emoji Layout */}
      {layout === 'emoji' ? (
        <div className="px-2 pb-2.5 pt-1">
          <div className="grid grid-cols-8 gap-1.5 mb-2">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  playKeyClick();
                  onChangeComposerText(composerText + emoji);
                }}
                className={`h-10 rounded-lg text-xl flex items-center justify-center gboard-key transition-transform cursor-pointer ${letterKeyClass}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLayout('qwerty')}
              className={`h-10 px-4 rounded-lg text-xs font-semibold gboard-key cursor-pointer ${modKeyClass}`}
            >
              ABC
            </button>
            <button
              type="button"
              aria-label="Backspace"
              onClick={handleBackspace}
              className={`h-10 px-4 rounded-lg flex items-center justify-center gboard-key cursor-pointer ${modKeyClass}`}
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* QWERTY / Symbols1 / Symbols2 Keycap Grid */
        <div className="px-1.5 pb-2.5 space-y-1.5">
          {/* Optional Number Row */}
          {showNumberRow && layout === 'qwerty' && (
            <div className="grid grid-cols-10 gap-1">
              {NUMBER_ROW.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleCharacterTap(num)}
                  className={`h-9 rounded-[6px] text-sm font-medium flex items-center justify-center gboard-key transition-transform cursor-pointer ${letterKeyClass}`}
                >
                  {num}
                </button>
              ))}
            </div>
          )}

          {/* Row 1 */}
          <div className="grid grid-cols-10 gap-1">
            {(layout === 'qwerty'
              ? QWERTY_ROW_1
              : layout === 'symbols1'
              ? SYMBOLS_1_ROW_1
              : SYMBOLS_2_ROW_1
            ).map((k) => {
              const display = layout === 'qwerty' && shiftMode !== 'off' ? k.toUpperCase() : k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleCharacterTap(k)}
                  className={`h-11 rounded-[6px] text-[17px] font-normal flex items-center justify-center gboard-key transition-transform cursor-pointer ${letterKeyClass}`}
                >
                  {display}
                </button>
              );
            })}
          </div>

          {/* Row 2 */}
          <div
            className={
              layout === 'qwerty'
                ? 'px-[5%] grid grid-cols-9 gap-1'
                : 'grid grid-cols-10 gap-1'
            }
          >
            {(layout === 'qwerty'
              ? QWERTY_ROW_2
              : layout === 'symbols1'
              ? SYMBOLS_1_ROW_2
              : SYMBOLS_2_ROW_2
            ).map((k) => {
              const display = layout === 'qwerty' && shiftMode !== 'off' ? k.toUpperCase() : k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleCharacterTap(k)}
                  className={`h-11 rounded-[6px] text-[17px] font-normal flex items-center justify-center gboard-key transition-transform cursor-pointer ${letterKeyClass}`}
                >
                  {display}
                </button>
              );
            })}
          </div>

          {/* Row 3 */}
          <div className="flex items-center gap-1">
            {layout === 'qwerty' ? (
              <button
                type="button"
                aria-label={`Shift (${shiftMode})`}
                onClick={handleShiftTap}
                className={`h-11 w-[13.5%] rounded-[6px] flex items-center justify-center gboard-key transition-transform cursor-pointer ${
                  shiftMode === 'caps'
                    ? 'bg-blue-700 text-white dark:bg-blue-400 dark:text-zinc-950'
                    : shiftMode === 'once'
                    ? modKeyClass
                    : letterKeyClass
                }`}
              >
                <ArrowUp className={`w-4 h-4 ${shiftMode === 'caps' ? 'stroke-[2.75]' : ''}`} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playKeyClick();
                  setLayout((prev) => (prev === 'symbols1' ? 'symbols2' : 'symbols1'));
                }}
                className={`h-11 w-[13.5%] rounded-[6px] text-xs font-semibold flex items-center justify-center gboard-key cursor-pointer ${modKeyClass}`}
              >
                {layout === 'symbols1' ? '=\\<' : '?123'}
              </button>
            )}

            <div className="flex-1 grid grid-cols-7 gap-1">
              {(layout === 'qwerty'
                ? QWERTY_ROW_3
                : layout === 'symbols1'
                ? SYMBOLS_1_ROW_3
                : SYMBOLS_2_ROW_3
              ).map((k) => {
                const display = layout === 'qwerty' && shiftMode !== 'off' ? k.toUpperCase() : k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleCharacterTap(k)}
                    className={`h-11 rounded-[6px] text-[17px] font-normal flex items-center justify-center gboard-key transition-transform cursor-pointer ${letterKeyClass}`}
                  >
                    {display}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Backspace"
              onClick={handleBackspace}
              className={`h-11 w-[13.5%] rounded-[6px] flex items-center justify-center gboard-key transition-transform cursor-pointer ${modKeyClass}`}
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          {/* Row 4: ?123, Comma, Language, Spacebar, Period, Send */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                playKeyClick();
                setLayout((prev) => (prev === 'qwerty' ? 'symbols1' : 'qwerty'));
              }}
              className={`h-11 w-[14%] rounded-[6px] text-xs font-semibold flex items-center justify-center gboard-key cursor-pointer ${modKeyClass}`}
            >
              {layout === 'qwerty' ? '?123' : 'ABC'}
            </button>

            <button
              type="button"
              aria-label="Comma"
              onClick={() => handleCharacterTap(',')}
              className={`h-11 w-[9%] rounded-[6px] text-base font-medium flex items-center justify-center gboard-key cursor-pointer ${letterKeyClass}`}
            >
              ,
            </button>

            <button
              type="button"
              aria-label="Switch keyboard language"
              onClick={() => {
                playKeyClick();
                setKeyboardLang((l) => (l === 'EN' ? 'ES' : 'EN'));
              }}
              className={`h-11 w-[10%] rounded-[6px] flex items-center justify-center gboard-key cursor-pointer ${modKeyClass}`}
            >
              <Globe className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Spacebar"
              onClick={handleSpace}
              className={`h-11 flex-1 rounded-[6px] text-xs font-medium flex items-center justify-center gap-1.5 gboard-key cursor-pointer ${letterKeyClass}`}
            >
              <span className="opacity-70">Ceyboard · {keyboardLang}</span>
            </button>

            <button
              type="button"
              aria-label="Period"
              onClick={() => handleCharacterTap('.')}
              className={`h-11 w-[9%] rounded-[6px] text-base font-medium flex items-center justify-center gboard-key cursor-pointer ${letterKeyClass}`}
            >
              .
            </button>

            <button
              type="button"
              aria-label="Send message"
              onClick={() => {
                playKeyClick();
                onSendMessage();
              }}
              className={`h-11 w-[15%] rounded-full flex items-center justify-center gboard-key transition-transform cursor-pointer ${sendKeyClass}`}
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
