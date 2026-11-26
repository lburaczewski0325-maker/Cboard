import { Copy, Lock, MessageSquare, Moon, SendHorizontal, Sun, Wifi, Battery } from 'lucide-react';
import type { ChatMessage, TargetAppId } from '../types/ceyboard';

interface PhoneSimulatorProps {
  activeApp: TargetAppId;
  onSelectApp: (app: TargetAppId) => void;
  messages: ChatMessage[];
  composerText: string;
  onChangeComposerText: (next: string) => void;
  onSendMessage: () => void;
  onCopyMessage: (msg: ChatMessage) => Promise<void>;
  onSimulateIncomingEncrypted: () => Promise<void>;
  copiedMessageId: string | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  keyboardSlot: React.ReactNode;
}

const TARGET_APPS: Array<{ id: TargetAppId; label: string }> = [
  { id: 'messages', label: 'Messages' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'signal', label: 'Signal' },
  { id: 'notes', label: 'Notes' },
];

export function PhoneSimulator({
  activeApp,
  onSelectApp,
  messages,
  composerText,
  onChangeComposerText,
  onSendMessage,
  onCopyMessage,
  onSimulateIncomingEncrypted,
  copiedMessageId,
  darkMode,
  onToggleDarkMode,
  keyboardSlot,
}: PhoneSimulatorProps) {
  const visibleMessages = messages.filter((m) => m.appId === activeApp);

  return (
    <div className="w-full max-w-[440px] mx-auto lg:mx-0 flex flex-col rounded-[32px] border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 shadow-xl overflow-hidden">
      {/* Android Status Bar */}
      <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-900">
        <span className="tabular-nums">9:41</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <Wifi className="w-3.5 h-3.5" />
          <Battery className="w-4 h-4" />
        </div>
      </div>

      {/* App Switcher Tabs (Demonstrates working inside any app) */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 space-y-1.5">
        <div className="grid grid-cols-4 gap-1">
          {TARGET_APPS.map((app) => {
            const active = app.id === activeApp;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApp(app.id)}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors text-center whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                {app.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] px-0.5">
          <span className="text-slate-500 dark:text-zinc-400 font-medium">
            Active app: {TARGET_APPS.find((a) => a.id === activeApp)?.label}
          </span>
          <button
            type="button"
            onClick={() => void onSimulateIncomingEncrypted()}
            className="font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Receive Encrypted
          </button>
        </div>
      </div>

      {/* Chat Thread Viewport */}
      <div
        data-testid="chat-thread"
        className="h-[235px] overflow-y-auto px-3.5 py-3 space-y-2.5 bg-white dark:bg-zinc-950"
      >
        {visibleMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <MessageSquare className="w-6 h-6 text-slate-300 dark:text-zinc-700 mb-2" />
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              No messages in {TARGET_APPS.find((a) => a.id === activeApp)?.label} yet. Type below and tap Lock to send encrypted text.
            </p>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMe = msg.sender === 'me';
            const isCopied = copiedMessageId === msg.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
                  <span>{msg.senderLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{msg.timestamp}</span>
                  {msg.encrypted && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        E2E
                      </span>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed border ${
                    isMe
                      ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-500 rounded-br-sm'
                      : 'bg-slate-100 text-slate-900 border-slate-200 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-800 rounded-bl-sm'
                  }`}
                >
                  <p className={msg.encrypted ? 'font-mono text-[11px] break-all' : 'break-words'}>
                    {msg.text}
                  </p>
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void onCopyMessage(msg)}
                      aria-label={`Copy message from ${msg.senderLabel}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                        isMe
                          ? 'bg-white/15 hover:bg-white/25 text-white'
                          : 'bg-white dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700'
                      }`}
                    >
                      <Copy className="w-2.5 h-2.5" />
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Active App Message Input Box */}
      <div className="px-3 py-2 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center gap-2">
        <input
          type="text"
          value={composerText}
          onChange={(e) => onChangeComposerText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSendMessage();
            }
          }}
          placeholder={`Message in ${TARGET_APPS.find((a) => a.id === activeApp)?.label}…`}
          aria-label="Active app message composer"
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-white dark:bg-zinc-800 text-sm text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        <button
          type="button"
          onClick={onSendMessage}
          disabled={!composerText.trim()}
          aria-label="Send message to chat"
          className="w-10 h-10 rounded-full bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:text-zinc-950 text-white flex items-center justify-center disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
        >
          <SendHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Embedded Gboard-Authentic Ceyboard */}
      {keyboardSlot}
    </div>
  );
}
