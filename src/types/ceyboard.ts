export type TargetAppId = 'messages' | 'whatsapp' | 'signal' | 'notes';

export type WorkspaceTab = 'keys' | 'settings';

export type KeyboardLayoutMode = 'qwerty' | 'symbols1' | 'symbols2' | 'emoji';

export type KeyboardPanelMode = 'none' | 'translate' | 'voice' | 'clipboard';

export interface ChatMessage {
  id: string;
  appId: TargetAppId;
  sender: 'me' | 'peer';
  senderLabel: string;
  text: string;
  encrypted: boolean;
  timestamp: string;
}

export interface KeyboardPreferences {
  darkMode: boolean;
  showNumberRow: boolean;
  autoClearClipboard: boolean;
  keypressSound: boolean;
  autoUpdateApk: boolean;
  updateChannel: 'stable' | 'beta';
}

export interface ApkDownloadProgress {
  status: 'idle' | 'compiling' | 'downloading' | 'verifying' | 'complete' | 'error';
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  filename: string;
  sha256: string;
  stageLabel?: string;
  downloadUrl?: string;
  keystoreUrl?: string;
  keystoreFilename?: string;
  error?: string;
}

