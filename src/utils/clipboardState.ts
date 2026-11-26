import { isEncryptedPayload, type DecryptResult } from './crypto';

export interface SecureClipboardState {
  stagedText: string;
  copiedAt: number | null;
  lastClearedAt: number | null;
  lastClearReason: string | null;
}

export const INITIAL_CLIPBOARD_STATE: SecureClipboardState = {
  stagedText: '',
  copiedAt: null,
  lastClearedAt: null,
  lastClearReason: null,
};

export function stageClipboardCopy(
  text: string,
  now = Date.now()
): SecureClipboardState {
  return {
    stagedText: text,
    copiedAt: now,
    lastClearedAt: null,
    lastClearReason: null,
  };
}

export function clearClipboardState(
  reason: string,
  now = Date.now()
): SecureClipboardState {
  return {
    stagedText: '',
    copiedAt: null,
    lastClearedAt: now,
    lastClearReason: reason,
  };
}

export type UnlockClipboardOutcome =
  | {
      ok: true;
      plaintext: string;
      matchedKeyLabel: string;
      senderFingerprint: string;
      nextClipboardState: SecureClipboardState;
    }
  | {
      ok: false;
      error: string;
      nextClipboardState: SecureClipboardState;
    };

export async function unlockFromClipboard(
  state: SecureClipboardState,
  systemClipboardText: string | null,
  decryptFn: (ciphertext: string) => Promise<DecryptResult>,
  autoClearEnabled = true,
  now = Date.now()
): Promise<UnlockClipboardOutcome> {
  // Prefer actual browser clipboard if populated, otherwise use staged copy buffer
  const candidate = (systemClipboardText && systemClipboardText.trim().length > 0)
    ? systemClipboardText.trim()
    : state.stagedText.trim();

  if (!candidate) {
    return {
      ok: false,
      error: 'Copy an encrypted message first before tapping Unlock.',
      nextClipboardState: state,
    };
  }

  if (!isEncryptedPayload(candidate)) {
    return {
      ok: false,
      error: 'Clipboard text is not a Ceyboard encrypted message (CEY_MSG[v1:...]).',
      nextClipboardState: state,
    };
  }

  const result = await decryptFn(candidate);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      nextClipboardState: state,
    };
  }

  const nextClipboardState = autoClearEnabled
    ? clearClipboardState('Auto-cleared after decryption', now)
    : state;

  return {
    ok: true,
    plaintext: result.plaintext,
    matchedKeyLabel: result.matchedKeyLabel,
    senderFingerprint: result.senderFingerprint,
    nextClipboardState,
  };
}
