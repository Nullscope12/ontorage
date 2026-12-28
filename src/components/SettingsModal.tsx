import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Upload, Sun, Moon, Check, RefreshCw } from 'lucide-react';
import type { DesktopUpdateState } from '../vite-env';
import type { PageFontStyle, WorkspaceSettings } from '../types';
import { api } from '../lib/api';
import { FONT_OPTIONS } from '../lib/fonts';

interface SettingsModalProps {
  open: boolean;
  settings: WorkspaceSettings;
  onClose: () => void;
  onSave: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  onReloadWorkspace: () => Promise<void>;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
  onReloadWorkspace,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [desktopInfo, setDesktopInfo] = useState<{ version: string; dataDir: string; isPackaged: boolean } | null>(null);
  const [updateState, setUpdateState] = useState<DesktopUpdateState | null>(null);

  useEffect(() => {
    const bridge = window.ontorageDesktop;
    if (!bridge || !open) return;
    bridge.getInfo().then((info) => {
      setDesktopInfo({ version: info.version, dataDir: info.dataDir, isPackaged: info.isPackaged });
      setUpdateState(info.updateState);
    }).catch(() => {});
    return bridge.onUpdateStatus((st) => setUpdateState(st));
  }, [open]);

  if (!open) return null;

  const handleExport = async () => {
    const data = await api.exportWorkspace();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ontorage-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup downloaded.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await api.importWorkspace(json);
      await onReloadWorkspace();
      setStatusMsg(
        `Restored ${res.counts.pages} pages, ${res.counts.tasks} tasks, ${res.counts.mediaItems} media items.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Import failed');
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[520px] rounded-2xl surface-elevated overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold m-0 text-[var(--ink)]">Workspace Settings</h2>
          <button type="button" onClick={onClose} className="p-1 rounded-lg btn-ghost cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* Theme */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13.5px] font-medium text-[var(--ink)]">Appearance</div>
              <div className="text-[12px] text-[var(--ink-muted)]">
                Switch between studio dark and warm paper light.
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
              <button
                type="button"
                onClick={() => onSave({ theme: 'dark', xEmbedTheme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] cursor-pointer ${
                  settings.theme === 'dark' ? 'bg-[var(--bg-active)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => onSave({ theme: 'light', xEmbedTheme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] cursor-pointer ${
                  settings.theme === 'light' ? 'bg-[var(--bg-active)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Light
              </button>
            </div>
          </div>

          {/* Workspace Font */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13.5px] font-medium text-[var(--ink)]">Workspace Font</div>
              <div className="text-[12px] text-[var(--ink-muted)]">
                Choose the typography across Ontorage. Pages can also pick their own font.
              </div>
            </div>
            <select
              value={settings.workspaceFont || 'sans'}
              onChange={(e) => onSave({ workspaceFont: e.target.value as PageFontStyle })}
              className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px] min-w-[165px]"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id} className="bg-[var(--bg-elevated)]">
                  {f.label} ({f.desc})
                </option>
              ))}
            </select>
          </div>

          {/* Toggles */}
          <ToggleRow
            title="Play X.com videos natively first"
            description="Extract direct MP4 streams via FxTwitter/VxTwitter before falling back to official X iframe."
            checked={settings.xPreferDirect}
            onChange={(v) => onSave({ xPreferDirect: v })}
          />
          <ToggleRow
            title="Enable safe local media proxy fallback"
            description="Automatically routes blocked social CDN video streams through localhost with range seeking."
            checked={settings.useMediaProxy}
            onChange={(v) => onSave({ useMediaProxy: v })}
          />
          <ToggleRow
            title="Auto-embed pasted URLs without /link"
            description="Off by default for a clean Notion feel — type /link in any page to insert an inline embed block."
            checked={settings.autoConvertPaste}
            onChange={(v) => onSave({ autoConvertPaste: v })}
          />
          <ToggleRow
            title="Show floating Ont Ai bubble"
            description="Draggable bubble anywhere on screen. When off, open Ont Ai from the sidebar or press Ctrl+J."
            checked={settings.aiBubbleEnabled !== false}
            onChange={(v) => onSave({ aiBubbleEnabled: v })}
          />
          <ToggleRow
            title="Ont Ai auto-select free models only"
            description="Automatically routes chats across available free models on Gemini, OpenRouter, and NVIDIA NIM."
            checked={settings.aiAutoFreeOnly !== false}
            onChange={(v) => onSave({ aiAutoFreeOnly: v })}
          />

          {/* Backup */}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
            <div className="text-[13px] font-medium text-[var(--ink)]">Data & Backup</div>
            <p className="text-[12px] text-[var(--ink-muted)] m-0">
              Everything is stored locally in <code className="font-mono-ui text-[11px]">data/ontorage.db</code>. Export a full JSON snapshot anytime.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import JSON
              </button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
            </div>
            {statusMsg ? (
              <div className="inline-flex items-center gap-1.5 text-[12px] text-[var(--success)]">
                <Check className="w-3.5 h-3.5" /> {statusMsg}
              </div>
            ) : null}
          </div>

          {/* Desktop & OTA Updates (shown in Windows Electron app) */}
          {window.ontorageDesktop?.isDesktop ? (
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--ink)]">
                  Windows App & OTA Updates
                </span>
                <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]">
                  v{desktopInfo?.version || '1.0.0'}
                </span>
              </div>
              {updateState?.message ? (
                <div className="text-[12px] text-[var(--ink-secondary)]">
                  {updateState.message}
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.ontorageDesktop?.checkForUpdates()}
                  disabled={updateState?.status === 'checking' || updateState?.status === 'downloading'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${updateState?.status === 'checking' ? 'animate-spin' : ''}`} />
                  Check for Updates
                </button>
                {updateState?.status === 'ready' ? (
                  <button
                    type="button"
                    onClick={() => window.ontorageDesktop?.installUpdate()}
                    className="px-3 py-1.5 rounded-lg text-[12.5px] btn-primary cursor-pointer"
                  >
                    Restart & Install
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-[13.5px] font-medium text-[var(--ink)]">{title}</div>
        <div className="text-[12px] text-[var(--ink-muted)] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer mt-0.5 ${
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-active)]'
        }`}
      >
        <span
          className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
