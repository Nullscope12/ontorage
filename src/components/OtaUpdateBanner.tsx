import React from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import type { DesktopUpdateState } from '../vite-env';

export function OtaUpdateBanner({
  state,
  onInstall,
  onDismiss,
}: {
  state: DesktopUpdateState | null;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  if (!state || (state.status !== 'downloading' && state.status !== 'ready')) return null;

  return (
    <div className="print-hide fixed bottom-5 right-5 z-[75] max-w-[340px] px-4 py-3 rounded-xl surface-elevated border border-[var(--accent)]/50 flex items-center gap-3 animate-in">
      {state.status === 'downloading' ? (
        <RefreshCw className="w-4 h-4 text-[var(--accent)] animate-spin shrink-0" />
      ) : (
        <Download className="w-4 h-4 text-[var(--success)] shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[12.5px] font-semibold text-[var(--ink)]">
          {state.status === 'ready'
            ? `Update v${state.availableVersion || ''} ready`
            : `Downloading v${state.availableVersion || ''}…`}
        </div>
        <div className="text-[11px] text-[var(--ink-muted)] truncate">
          {state.status === 'downloading'
            ? `${state.progress}% complete`
            : 'Restart Ontorage to apply OTA update.'}
        </div>
        {state.status === 'downloading' ? (
          <div className="w-full h-1 rounded-full bg-[var(--bg-input)] mt-1.5 overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all"
              style={{ width: `${Math.max(4, state.progress)}%` }}
            />
          </div>
        ) : null}
      </div>
      {state.status === 'ready' ? (
        <button
          type="button"
          onClick={onInstall}
          className="px-2.5 py-1.5 rounded-lg btn-primary text-[11.5px] shrink-0 cursor-pointer"
        >
          Restart
        </button>
      ) : null}
      <button
        type="button"
        onClick={onDismiss}
        className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
