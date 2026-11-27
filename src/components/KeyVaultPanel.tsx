import { useState } from 'react';
import { Camera, Check, Copy, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { validatePublicKey, type IdentityKeyPair, type SavedKeyEntry } from '../utils/crypto';
import { QrScannerModal } from './QrScannerModal';

interface KeyVaultPanelProps {
  myIdentity: IdentityKeyPair | null;
  onRotateIdentity: () => Promise<void>;
  savedKeys: SavedKeyEntry[];
  selectedKeyId: string;
  onSelectKeyId: (id: string) => void;
  onAddKey: (entry: SavedKeyEntry) => void;
  onDeleteKey: (id: string) => void;
}

export function KeyVaultPanel({
  myIdentity,
  onRotateIdentity,
  savedKeys,
  selectedKeyId,
  onSelectKeyId,
  onAddKey,
  onDeleteKey,
}: KeyVaultPanelProps) {
  const [newKeyInput, setNewKeyInput] = useState('');
  const [newLabelInput, setNewLabelInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedOwn, setCopiedOwn] = useState(false);
  const [copiedPeerId, setCopiedPeerId] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);

  const handleCopyOwnKey = async () => {
    if (!myIdentity) return;
    try {
      await navigator.clipboard?.writeText(myIdentity.publicKey);
    } catch {
      // Ignore clipboard write restriction in headless mode
    }
    setCopiedOwn(true);
    setTimeout(() => setCopiedOwn(false), 1800);
  };

  const handleCopyPeerKey = async (entry: SavedKeyEntry) => {
    try {
      await navigator.clipboard?.writeText(entry.publicKey);
    } catch {
      // Ignore
    }
    setCopiedPeerId(entry.id);
    setTimeout(() => setCopiedPeerId(null), 1800);
  };

  const handleSubmitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedKey = newKeyInput.trim();
    if (!trimmedKey) {
      setFormError('Paste a Ceyboard key string (CEY1:...) to add it.');
      return;
    }

    const check = await validatePublicKey(trimmedKey);
    if (!check.valid) {
      setFormError(check.error);
      return;
    }

    if (myIdentity && check.normalized === myIdentity.publicKey) {
      setFormError('That is your own Ceyboard key.');
      return;
    }

    if (savedKeys.some((k) => k.publicKey === check.normalized)) {
      setFormError('This key is already in your Keys tab.');
      return;
    }

    const label = newLabelInput.trim() || `Key ${check.fingerprint}`;
    const entry: SavedKeyEntry = {
      id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      publicKey: check.normalized,
      fingerprint: check.fingerprint,
      addedAt: Date.now(),
    };

    onAddKey(entry);
    onSelectKeyId(entry.id);
    setNewKeyInput('');
    setNewLabelInput('');
  };

  return (
    <div data-testid="key-vault-panel" className="space-y-6">
      {/* Your Own Key */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
              Your Ceyboard Key
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Share this key so anyone using Ceyboard can send you encrypted messages and unlock yours.
            </p>
          </div>
          {myIdentity && (
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-300">
              ID {myIdentity.fingerprint}
            </span>
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-zinc-200 break-all select-all">
          {myIdentity ? myIdentity.publicKey : 'Generating ECDH P-256 identity key…'}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyOwnKey()}
            disabled={!myIdentity}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedOwn ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedOwn ? 'Key Copied' : 'Copy My Key'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onRotateIdentity()}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Generate New Key</span>
          </button>
        </div>
      </section>

      {/* Paste Someone's Key Directly (Zero Contact Ceremony) */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
          Add Someone’s Key
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-4">
          No contact forms or accounts required. Paste as many people’s keys as you want to encrypt and unlock messages.
        </p>

        <form onSubmit={(e) => void handleSubmitKey(e)} className="space-y-3">
          <div>
            <label
              htmlFor="peer-key-input"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1"
            >
              Ceyboard Public Key
            </label>
            <input
              id="peer-key-input"
              type="text"
              value={newKeyInput}
              onChange={(e) => {
                setNewKeyInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="CEY1:BG..."
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-700 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <label
                htmlFor="peer-label-input"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1"
              >
                Label (optional)
              </label>
              <input
                id="peer-label-input"
                type="text"
                value={newLabelInput}
                onChange={(e) => setNewLabelInput(e.target.value)}
                placeholder="e.g. Alex, Work Chat"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                title="Scan QR Code"
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span className="hidden sm:inline">Scan QR</span>
              </button>

              <button
                type="submit"
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-400 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Key</span>
              </button>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Saved Keys List */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
            Saved Keys
          </h2>
          <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            {savedKeys.length} {savedKeys.length === 1 ? 'key' : 'keys'}
          </span>
        </div>

        {savedKeys.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
            <KeyRound className="w-6 h-6 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              No keys saved yet. Paste someone’s Ceyboard key above to start encrypting.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {savedKeys.map((entry) => {
              const isSelected = entry.id === selectedKeyId;
              return (
                <div
                  key={entry.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      <span className="truncate">{entry.label}</span>
                      {isSelected && (
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 whitespace-nowrap">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Active Lock Target
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                      <span>{entry.fingerprint}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[190px] sm:max-w-[280px]">
                        {entry.publicKey}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectKeyId(entry.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Select
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyPeerKey(entry)}
                      aria-label={`Copy key for ${entry.label}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      {copiedPeerId === entry.id ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteKey(entry.id)}
                      aria-label={`Delete key ${entry.label}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showScanner && (
        <QrScannerModal
          onClose={() => setShowScanner(false)}
          onScanSuccess={(scannedText) => {
            setNewKeyInput(scannedText);
            setShowScanner(false);
          }}
        />
      )}
    </div>
  );
}
