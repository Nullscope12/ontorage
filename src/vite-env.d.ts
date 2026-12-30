/// <reference types="vite/client" />

export interface DesktopUpdateState {
  status: 'idle' | 'checking' | 'downloading' | 'ready' | 'up-to-date' | 'error';
  version: string;
  availableVersion: string | null;
  progress: number;
  message: string;
}

export interface OntorageDesktopBridge {
  isDesktop: boolean;
  getInfo: () => Promise<{
    isDesktop: boolean;
    isPackaged: boolean;
    version: string;
    dataDir: string;
    updateState: DesktopUpdateState;
  }>;
  checkForUpdates: () => Promise<DesktopUpdateState>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (cb: (state: DesktopUpdateState) => void) => () => void;
  onToggleOntAi?: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    ontorageDesktop?: OntorageDesktopBridge;
  }
}
