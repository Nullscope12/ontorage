import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  Check,
  RefreshCw,
  KeyRound,
  Eye,
  EyeOff,
  Trash2,
  ExternalLink,
  Loader2,
  AlertCircle,
  Copy,
  Plug,
  Palette,
} from 'lucide-react';
import type { DesktopUpdateState } from '../vite-env';
import type { AiKeyStatus, AiProvider, PageFontStyle, ThemeId, WorkspaceSettings } from '../types';
import { api } from '../lib/api';
import {
  addGoogleFont,
  addLocalFontFile,
  getAllFontOptions,
  getFontCssFamily,
  loadCustomFonts,
  removeCustomFont,
  type CustomFontRecord,
} from '../lib/fonts';
import { THEMES, applyThemeWithRipple, isLightTheme } from '../lib/themes';

const AI_PROVIDERS: Array<{
  id: AiProvider;
  label: string;
  placeholder: string;
  docsUrl: string;
}> = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    placeholder: 'AIzaSy…',
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    placeholder: 'sk-or-v1-…',
    docsUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    placeholder: 'nvapi-…',
    docsUrl: 'https://build.nvidia.com/explore/discover',
  },
  {
    id: 'openai',
    label: 'OpenAI-Compatible',
    placeholder: 'sk-… (optional for Ollama/local)',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
];

interface SettingsModalProps {
  open: boolean;
  settings: WorkspaceSettings;
  onClose: () => void;
  onSave: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  onReloadWorkspace: () => Promise<void>;
  onAiKeysChanged?: () => void;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
  onReloadWorkspace,
  onAiKeysChanged,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isDesktop = Boolean(window.ontorageDesktop?.isDesktop);
  const [statusMsg, setStatusMsg] = useState('');
  const [desktopInfo, setDesktopInfo] = useState<{ version: string; dataDir: string; isPackaged: boolean } | null>(null);
  const [updateState, setUpdateState] = useState<DesktopUpdateState | null>(null);

  // Desktop BYO API keys state
  const [aiKeys, setAiKeys] = useState<Record<AiProvider, AiKeyStatus> | null>(null);
  const [keyDrafts, setKeyDrafts] = useState<Record<AiProvider, string>>({
    gemini: '',
    openrouter: '',
    nvidia: '',
    openai: '',
  });
  const [showKey, setShowKey] = useState<Record<AiProvider, boolean>>({
    gemini: false,
    openrouter: false,
    nvidia: false,
    openai: false,
  });
  const [openAiBaseDraft, setOpenAiBaseDraft] = useState(settings.aiOpenAiBaseUrl || '');
  const [openAiModelDraft, setOpenAiModelDraft] = useState(settings.aiOpenAiModel || '');
  const [keyBusy, setKeyBusy] = useState<AiProvider | 'refresh' | null>(null);
  const [keyFeedback, setKeyFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [mcpInfo, setMcpInfo] = useState<{ running?: boolean; port?: number; httpUrl?: string; sseUrl?: string; mcpScript: string; dataDir: string; nodeCommand: string; exists: boolean } | null>(null);
  const [mcpClient, setMcpClient] = useState<'claude_desktop' | 'claude_code' | 'codex' | 'antigravity' | 'qoder' | 'opencode' | 'deepseek'>('claude_desktop');
  const [mcpCopied, setMcpCopied] = useState(false);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>(() => loadCustomFonts());
  const [fontNameDraft, setFontNameDraft] = useState('');
  const [fontMsg, setFontMsg] = useState('');
  const fontFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setOpenAiBaseDraft(settings.aiOpenAiBaseUrl || '');
    setOpenAiModelDraft(settings.aiOpenAiModel || '');
    api
      .getMcpInfo()
      .then((info) => setMcpInfo(info))
      .catch(() => {});
  }, [open, settings.aiOpenAiBaseUrl, settings.aiOpenAiModel]);

  useEffect(() => {
    const bridge = window.ontorageDesktop;
    if (!bridge || !open) return;
    bridge
      .getInfo()
      .then((info) => {
        setDesktopInfo({ version: info.version, dataDir: info.dataDir, isPackaged: info.isPackaged });
        setUpdateState(info.updateState);
      })
      .catch(() => {});
    api
      .getAiStatus()
      .then((st) => setAiKeys(st.keys))
      .catch(() => {});
    setKeyFeedback(null);
    return bridge.onUpdateStatus((st) => setUpdateState(st));
  }, [open]);

  if (!open) return null;

  const handleSaveAiKey = async (provider: AiProvider, rawValue?: string) => {
    const value = (rawValue !== undefined ? rawValue : keyDrafts[provider]).trim();
    const meta = AI_PROVIDERS.find((p) => p.id === provider)!;
    setKeyBusy(provider);
    setKeyFeedback(null);
    try {
      if (provider === 'openai') {
        await onSave({
          aiOpenAiBaseUrl: openAiBaseDraft.trim(),
          aiOpenAiModel: openAiModelDraft.trim(),
        });
      }
      const res = await api.updateAiKeys({ [provider]: value });
      setAiKeys(res.keys);
      setKeyDrafts((prev) => ({ ...prev, [provider]: '' }));
      if (value || (provider === 'openai' && openAiBaseDraft.trim())) {
        const refreshed = await api.refreshAiModels();
        const r = refreshed.results[provider];
        setKeyFeedback(
          r?.ok
            ? { kind: 'ok', text: `${meta.label} saved — ${r.freeChatCount ?? r.count} free models loaded.` }
            : { kind: 'err', text: `${meta.label} saved, but model sync failed: ${r?.error || 'check key'}` }
        );
      } else {
        setKeyFeedback({ kind: 'ok', text: `${meta.label} API key removed.` });
      }
      onAiKeysChanged?.();
    } catch (err) {
      setKeyFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to save key' });
    } finally {
      setKeyBusy(null);
    }
  };

  const handleRefreshAiModels = async () => {
    setKeyBusy('refresh');
    setKeyFeedback(null);
    try {
      const refreshed = await api.refreshAiModels();
      setAiKeys(refreshed.keys);
      const summary = AI_PROVIDERS.map((p) => {
        const r = refreshed.results[p.id];
        return r?.ok ? `${p.label.split(' ').pop()}: ${r.freeChatCount ?? r.count}` : null;
      })
        .filter(Boolean)
        .join(' · ');
      setKeyFeedback(
        summary
          ? { kind: 'ok', text: `Synced free models — ${summary}` }
          : { kind: 'err', text: 'No configured providers responded. Add a valid key above.' }
      );
      onAiKeysChanged?.();
    } catch (err) {
      setKeyFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Refresh failed' });
    } finally {
      setKeyBusy(null);
    }
  };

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
      <div className="w-full max-w-[540px] max-h-[90vh] rounded-2xl surface-elevated overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
          <h2 className="text-[15px] font-semibold m-0 text-[var(--ink)]">Workspace Settings</h2>
          <button type="button" onClick={onClose} className="p-1 rounded-lg btn-ghost cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5 overflow-y-auto">
          {/* Theme Picker (6 themes with circular ripple transition) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-[13.5px] font-medium text-[var(--ink)]">Themes</span>
              </div>
              <span className="text-[11px] text-[var(--ink-muted)]">Click any swatch for ripple transition</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={(e) => {
                      applyThemeWithRipple(
                        t.id,
                        () =>
                          onSave({
                            theme: t.id as ThemeId,
                            xEmbedTheme: isLightTheme(t.id) ? 'light' : 'dark',
                          }),
                        { x: e.clientX, y: e.clientY }
                      );
                    }}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg shrink-0 border border-white/15 relative overflow-hidden"
                      style={{ backgroundColor: t.swatchBg }}
                    >
                      <span
                        className="absolute inset-x-0 bottom-0 h-2.5"
                        style={{ backgroundColor: t.swatchAccent }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-[var(--ink)] truncate">{t.label}</div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate">{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Workspace Font (14 offline-bundled + custom downloaded/uploaded fonts) */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[13.5px] font-medium text-[var(--ink)]">Workspace Font</div>
                <div className="text-[12px] text-[var(--ink-muted)]">
                  14 offline-bundled fonts included — or download any Google Font / upload a local font file.
                </div>
              </div>
              <select
                value={settings.workspaceFont || 'sans'}
                onChange={(e) => {
                  const nextFont = e.target.value as PageFontStyle;
                  document.documentElement.style.setProperty('--font-workspace', getFontCssFamily(nextFont));
                  onSave({ workspaceFont: nextFont });
                }}
                className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px] min-w-[185px]"
              >
                {getAllFontOptions().map((f) => (
                  <option key={f.id} value={f.id} className="bg-[var(--bg-elevated)]">
                    {f.label} ({f.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={fontNameDraft}
                  onChange={(e) => setFontNameDraft(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter' && fontNameDraft.trim()) {
                      e.preventDefault();
                      try {
                        const rec = await addGoogleFont(fontNameDraft);
                        setCustomFonts(loadCustomFonts());
                        setFontNameDraft('');
                        setFontMsg(`Loaded "${rec.label}" from Google Fonts!`);
                      } catch (err) {
                        setFontMsg(err instanceof Error ? err.message : 'Failed to load font');
                      }
                    }
                  }}
                  placeholder="Download Google Font (e.g. Syne, Pacifico, Roboto Slab)…"
                  className="flex-1 min-w-[180px] input-field rounded-lg px-2.5 py-1.5 text-[11.5px]"
                />
                <button
                  type="button"
                  disabled={!fontNameDraft.trim()}
                  onClick={async () => {
                    try {
                      const rec = await addGoogleFont(fontNameDraft);
                      setCustomFonts(loadCustomFonts());
                      setFontNameDraft('');
                      setFontMsg(`Loaded "${rec.label}"!`);
                    } catch (err) {
                      setFontMsg(err instanceof Error ? err.message : 'Failed to load font');
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11.5px] btn-primary cursor-pointer disabled:opacity-45"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => fontFileRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Upload className="w-3 h-3" /> .ttf/.woff2
                </button>
                <input
                  ref={fontFileRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const rec = await addLocalFontFile(f);
                      setCustomFonts(loadCustomFonts());
                      setFontMsg(`Imported local font "${rec.label}"!`);
                    } catch (err) {
                      setFontMsg(err instanceof Error ? err.message : 'Import failed');
                    }
                    e.target.value = '';
                  }}
                />
              </div>
              {fontMsg ? <div className="text-[11px] text-[var(--success)]">{fontMsg}</div> : null}
              {customFonts.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {customFonts.map((cf) => (
                    <span
                      key={cf.id}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px]"
                      style={{ fontFamily: `'${cf.family}', sans-serif` }}
                    >
                      {cf.label}
                      <button
                        type="button"
                        onClick={() => {
                          removeCustomFont(cf.id);
                          setCustomFonts(loadCustomFonts());
                        }}
                        className="text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                        title="Remove custom font"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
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

          {/* Desktop-only Bring-Your-Own API Keys */}
          {isDesktop ? (
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-[13px] font-medium text-[var(--ink)]">
                    Ont Ai API Keys
                  </span>
                </div>
                <span className="text-[10.5px] font-mono-ui px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  Desktop · Local only
                </span>
              </div>
              <p className="text-[12px] text-[var(--ink-muted)] m-0 leading-relaxed">
                Paste your own API keys to use Ont Ai on this PC. Keys are stored locally inside{' '}
                <code className="font-mono-ui text-[11px]">
                  {desktopInfo?.dataDir ? `${desktopInfo.dataDir}\\ontorage.db` : '%APPDATA%\\Ontorage\\data\\ontorage.db'}
                </code>{' '}
                and are never returned in full to the UI.
              </p>

              <div className="flex flex-col gap-2.5">
                {AI_PROVIDERS.map((prov) => {
                  const st = aiKeys?.[prov.id];
                  const draft = keyDrafts[prov.id];
                  const visible = showKey[prov.id];
                  const isBusy = keyBusy === prov.id;
                  return (
                    <div
                      key={prov.id}
                      className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[12.5px] font-medium text-[var(--ink)]">
                            {prov.label}
                          </span>
                          <a
                            href={prov.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)] no-underline"
                          >
                            Get key <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                        <span
                          className={`text-[11px] font-mono-ui shrink-0 ${
                            st?.hasKey ? 'text-[var(--success)]' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {st?.hasKey ? st.maskedKey : 'Not set'}
                        </span>
                      </div>

                      {prov.id === 'openai' ? (
                        <div className="flex flex-col gap-1.5">
                          <input
                            type="text"
                            value={openAiBaseDraft}
                            onChange={(e) => setOpenAiBaseDraft(e.target.value)}
                            placeholder="Base URL (e.g. https://api.groq.com/openai/v1 or http://localhost:11434/v1)"
                            className="w-full input-field rounded-lg px-2.5 py-1.5 text-[11.5px] font-mono-ui"
                          />
                          <input
                            type="text"
                            value={openAiModelDraft}
                            onChange={(e) => setOpenAiModelDraft(e.target.value)}
                            placeholder="Optional Model ID override"
                            className="w-full input-field rounded-lg px-2.5 py-1.5 text-[11.5px] font-mono-ui"
                          />
                        </div>
                      ) : null}

                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1 min-w-0">
                          <input
                            type={visible ? 'text' : 'password'}
                            value={draft}
                            onChange={(e) =>
                              setKeyDrafts((prev) => ({ ...prev, [prov.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && draft.trim()) {
                                e.preventDefault();
                                handleSaveAiKey(prov.id);
                              }
                            }}
                            placeholder={
                              st?.hasKey
                                ? `Paste new ${prov.label} key to replace…`
                                : `Paste ${prov.label} key (${prov.placeholder})`
                            }
                            className="w-full input-field rounded-lg pl-2.5 pr-8 py-1.5 text-[12px] font-mono-ui"
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowKey((prev) => ({ ...prev, [prov.id]: !prev[prov.id] }))
                            }
                            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink)] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                            title={visible ? 'Hide key' : 'Show key'}
                          >
                            {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy || !draft.trim()}
                          onClick={() => handleSaveAiKey(prov.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer disabled:opacity-45 shrink-0"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                          Save
                        </button>

                        {st?.hasKey ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveAiKey(prov.id, '')}
                            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 cursor-pointer shrink-0 disabled:opacity-45"
                            title={`Remove ${prov.label} key`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={keyBusy === 'refresh'}
                  onClick={handleRefreshAiModels}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${keyBusy === 'refresh' ? 'animate-spin' : ''}`} />
                  Sync Free Models
                </button>
                {keyFeedback ? (
                  <div
                    className={`inline-flex items-center gap-1.5 text-[11.5px] ${
                      keyFeedback.kind === 'ok' ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                    }`}
                  >
                    {keyFeedback.kind === 'ok' ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{keyFeedback.text}</span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Built-in MCP Server Integration */}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Plug className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-[13px] font-medium text-[var(--ink)]">Built-in MCP Server</span>
              </div>
              <span className="text-[10.5px] font-mono-ui px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                12 tools · stdio
              </span>
            </div>
            <p className="text-[12px] text-[var(--ink-muted)] m-0 leading-relaxed">
              Connect Claude Desktop, Claude Code, Codex, Antigravity, Qoder, OpenCode, or DeepSeek Harness directly to your local Ontorage workspace database.
            </p>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['claude_desktop', 'Claude Desktop'],
                  ['claude_code', 'Claude Code'],
                  ['codex', 'Codex'],
                  ['antigravity', 'Antigravity'],
                  ['qoder', 'Qoder'],
                  ['opencode', 'OpenCode'],
                  ['deepseek', 'DeepSeek Harness'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMcpClient(id);
                    setMcpCopied(false);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                    mcpClient === id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {(() => {
              const httpUrl = mcpInfo?.httpUrl || `http://127.0.0.1:${mcpInfo?.port || 3046}/mcp`;
              const snippet =
                mcpClient === 'claude_code'
                  ? `claude mcp add --transport http ontorage ${httpUrl}`
                  : mcpClient === 'codex'
                  ? `[mcp_servers.ontorage]\nurl = "${httpUrl}"`
                  : mcpClient === 'opencode'
                  ? JSON.stringify(
                      { mcp: { ontorage: { type: 'remote', url: httpUrl } } },
                      null,
                      2
                    )
                  : JSON.stringify(
                      { mcpServers: { ontorage: { url: httpUrl, type: 'http' } } },
                      null,
                      2
                    );
              return (
                <div className="relative rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3">
                  <pre className="m-0 text-[11px] font-mono-ui text-[var(--ink-secondary)] overflow-x-auto whitespace-pre-wrap break-all pr-14">
                    {snippet}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(snippet).catch(() => {});
                      setMcpCopied(true);
                      setTimeout(() => setMcpCopied(false), 1500);
                    }}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[10.5px] text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]"
                  >
                    {mcpCopied ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
                    {mcpCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Backup */}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2.5">
            <div className="text-[13px] font-medium text-[var(--ink)]">Data & Backup</div>
            <p className="text-[12px] text-[var(--ink-muted)] m-0">
              Everything is stored locally in{' '}
              <code className="font-mono-ui text-[11px]">
                {desktopInfo?.dataDir ? `${desktopInfo.dataDir}\\ontorage.db` : 'data/ontorage.db'}
              </code>
              . Export a full JSON snapshot anytime.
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
          {isDesktop ? (
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--ink)]">
                  Windows App & OTA Updates
                </span>
                <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]">
                  v{desktopInfo?.version || '1.2.0'}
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
