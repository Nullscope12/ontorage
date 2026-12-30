import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  Send,
  RefreshCw,
  Loader2,
  Plus,
  Trash2,
  Copy,
  Check,
  FilePlus2,
  Cpu,
  MessageSquare,
  FileText,
  CheckSquare,
  Film,
  Zap,
  AlertCircle,
  Search,
} from 'lucide-react';
import type {
  AiChatSummary,
  AiMessage,
  AiModelInfo,
  AiProvider,
  MediaItem,
  PageDetail,
  TaskItem,
  WorkspaceSettings,
} from '../types';
import { api } from '../lib/api';
import { RichPostText } from './RichPostText';

const PROVIDER_LABELS: Record<AiProvider, { label: string; color: string; bg: string }> = {
  gemini: { label: 'Gemini', color: '#60A5FA', bg: 'rgba(96,165,250,0.14)' },
  openrouter: { label: 'OpenRouter', color: '#E8A84B', bg: 'rgba(232,168,75,0.14)' },
  nvidia: { label: 'NVIDIA NIM', color: '#4CC38A', bg: 'rgba(76,195,138,0.14)' },
};

interface OntAiPanelProps {
  open: boolean;
  settings: WorkspaceSettings;
  activePage: PageDetail | null;
  tasks: TaskItem[];
  media: MediaItem[];
  keysRevision?: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  onInsertMarkdownIntoPage: (markdown: string) => Promise<void>;
  onOpenSettings?: () => void;
}

export function OntAiPanel({
  open,
  settings,
  activePage,
  tasks,
  media,
  keysRevision = 0,
  onClose,
  onUpdateSettings,
  onInsertMarkdownIntoPage,
  onOpenSettings,
}: OntAiPanelProps) {
  const [tab, setTab] = useState<'chat' | 'models'>('chat');
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [hasAnyKey, setHasAnyKey] = useState<boolean>(true);
  const [chats, setChats] = useState<AiChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatErr, setChatErr] = useState('');
  const [refreshingModels, setRefreshingModels] = useState(false);
  const [refreshSummary, setRefreshSummary] = useState('');

  const [attachPage, setAttachPage] = useState(true);
  const [attachTasks, setAttachTasks] = useState(false);
  const [attachMedia, setAttachMedia] = useState(false);

  const [modelFilter, setModelFilter] = useState<AiProvider | 'all'>('all');
  const [modelSearch, setModelSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [insertedMsgId, setInsertedMsgId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  // Load AI status & chats when opened (and whenever keys change in Settings)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([api.getAiStatus(), api.listAiChats()])
      .then(([status, chatList]) => {
        if (cancelled) return;
        setModels(status.models);
        setHasAnyKey(
          Object.values(status.keys || {}).some((k) => Boolean(k?.hasKey))
        );
        setChats(chatList);
        if (!activeChatId && chatList[0]) {
          setActiveChatId(chatList[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) setChatErr(err.message || 'Could not load Ont Ai');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, keysRevision]);

  // Load messages when active chat changes
  useEffect(() => {
    if (!open || !activeChatId) {
      if (!activeChatId) setMessages([]);
      return;
    }
    let cancelled = false;
    api
      .getAiMessages(activeChatId)
      .then((msgs) => {
        if (!cancelled) setMessages(msgs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, activeChatId]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const chatReadyFreeModels = useMemo(
    () => models.filter((m) => m.isFree && m.isChatCapable && !m.meta?.zeroQuota),
    [models]
  );

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return models.filter((m) => {
      if (modelFilter !== 'all' && m.provider !== modelFilter) return false;
      if (onlyAvailable && (!m.isFree || !m.isChatCapable || m.meta?.zeroQuota)) return false;
      if (!q) return true;
      return `${m.name} ${m.modelId} ${m.category} ${m.provider}`.toLowerCase().includes(q);
    });
  }, [models, modelFilter, onlyAvailable, modelSearch]);

  const buildContextText = () => {
    const parts: string[] = [];
    if (attachPage && activePage) {
      const blockLines = (activePage.blocks || []).map((b) => {
        if (b.type === 'table') {
          return (b.props.rows || []).map((r) => `| ${r.join(' | ')} |`).join('\n');
        }
        if (b.type === 'columns') {
          return (b.props.cols || []).map((c) => `[${c.title || 'Col'}] ${c.text || ''}`).join('\n');
        }
        return `${b.type.toUpperCase()}: ${b.content || ''} ${b.props.body || ''}`.trim();
      });
      parts.push(`ACTIVE PAGE: "${activePage.title}"\n${blockLines.join('\n')}`);
    }
    if (attachTasks && tasks.length > 0) {
      const lines = tasks.slice(0, 25).map(
        (t) => `- [${t.status}] (${t.priority}) ${t.title}${t.dueDate ? ` due ${t.dueDate}` : ''}`
      );
      parts.push(`PLANNER TASKS:\n${lines.join('\n')}`);
    }
    if (attachMedia && media.length > 0) {
      const lines = media.slice(0, 15).map(
        (m) =>
          `- [${m.platform}] ${m.title || m.url}${m.textContent ? ` — ${m.textContent.slice(0, 140)}` : ''}${
            m.notes?.length ? ` (notes: ${m.notes.map((n) => n.text).join('; ')})` : ''
          }`
      );
      parts.push(`MEDIA VAULT:\n${lines.join('\n')}`);
    }
    return parts.join('\n\n');
  };

  const handleRefreshModels = async () => {
    setRefreshingModels(true);
    setRefreshSummary('');
    try {
      const res = await api.refreshAiModels();
      setModels(res.models);
      const summary = (['gemini', 'openrouter', 'nvidia'] as AiProvider[])
        .map((p) => {
          const r = res.results[p];
          if (!r) return null;
          return r.ok
            ? `${PROVIDER_LABELS[p].label}: ${r.freeChatCount ?? r.count}`
            : `${PROVIDER_LABELS[p].label}: err`;
        })
        .filter(Boolean)
        .join(' · ');
      setRefreshSummary(summary);
    } catch (err) {
      setRefreshSummary(err instanceof Error ? err.message : 'Refresh failed');
    } finally {
      setRefreshingModels(false);
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if (!text || sending) return;
    setChatErr('');
    if (!overridePrompt) setInput('');
    setSending(true);

    // Optimistic user bubble
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, chatId: activeChatId || 'new', role: 'user', content: text, createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await api.sendAiChat({
        chatId: activeChatId,
        message: text,
        contextText: buildContextText(),
        selectedModel: settings.aiSelectedModel || 'auto',
        autoFreeOnly: settings.aiAutoFreeOnly,
      });
      setActiveChatId(res.chatId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.userMessage,
        res.assistantMessage,
      ]);
      const updatedChats = await api.listAiChats();
      setChats(updatedChats);
      // Update cached model usage silently
      api.getAiStatus().then((st) => setModels(st.models)).catch(() => {});
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setChatErr(err instanceof Error ? err.message : 'Failed to reach AI providers');
    } finally {
      setSending(false);
    }
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setChatErr('');
  };

  const handleDeleteChat = async (id: string) => {
    await api.deleteAiChat(id);
    const next = chats.filter((c) => c.id !== id);
    setChats(next);
    if (activeChatId === id) {
      setActiveChatId(next[0]?.id || null);
      if (!next[0]) setMessages([]);
    }
  };

  if (!open) return null;

  const selectedLabel =
    !settings.aiSelectedModel || settings.aiSelectedModel === 'auto'
      ? `Auto (${chatReadyFreeModels.length} free)`
      : models.find((m) => m.id === settings.aiSelectedModel)?.name || settings.aiSelectedModel.split('::')[1] || 'Model';

  return (
    <aside className="print-hide fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[430px] bg-[var(--bg-sidebar)] border-l border-[var(--border-strong)] shadow-[0_0_50px_rgba(0,0,0,0.55)] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-[var(--ink)] leading-none">Ont Ai</div>
            <div className="text-[10.5px] text-[var(--ink-muted)] mt-0.5 truncate">
              {selectedLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg btn-ghost cursor-pointer"
          title="Close Ont Ai"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 pt-2 flex items-center gap-1 border-b border-[var(--border-subtle)]">
        <TabBtn active={tab === 'chat'} onClick={() => setTab('chat')} icon={<MessageSquare className="w-3.5 h-3.5" />} label="Chat" />
        <TabBtn
          active={tab === 'models'}
          onClick={() => setTab('models')}
          icon={<Cpu className="w-3.5 h-3.5" />}
          label={`Models (${chatReadyFreeModels.length})`}
        />
      </div>

      {/* Body */}
      {tab === 'chat' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Chat switcher bar */}
          <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5">
            <select
              value={activeChatId || ''}
              onChange={(e) => setActiveChatId(e.target.value || null)}
              className="flex-1 min-w-0 input-field rounded-lg px-2 py-1 text-[12px]"
            >
              <option value="" className="bg-[var(--bg-elevated)]">New conversation…</option>
              {chats.map((c) => (
                <option key={c.id} value={c.id} className="bg-[var(--bg-elevated)]">
                  {c.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNewChat}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer shrink-0"
              title="New chat"
            >
              <Plus className="w-4 h-4" />
            </button>
            {activeChatId ? (
              <button
                type="button"
                onClick={() => handleDeleteChat(activeChatId)}
                className="p-1.5 rounded-lg btn-ghost hover:text-[var(--danger)] cursor-pointer shrink-0"
                title="Delete chat"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
            {window.ontorageDesktop?.isDesktop && !hasAnyKey ? (
              <div className="p-3.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] flex flex-col gap-2">
                <div className="text-[12.5px] font-medium text-[var(--ink)]">
                  Add your own API key to activate Ont Ai
                </div>
                <div className="text-[11.5px] text-[var(--ink-secondary)] leading-relaxed">
                  Paste a free Gemini, OpenRouter, or NVIDIA NIM key in Settings — it stays private on this PC.
                </div>
                {onOpenSettings ? (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="self-start px-3 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer"
                  >
                    Open API Key Settings
                  </button>
                ) : null}
              </div>
            ) : null}
            {messages.length === 0 ? (
              <div className="flex flex-col gap-3 py-4">
                <div className="text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                  Ask <strong>Ont Ai</strong> anything about your plans, notes, or saved posts. By default it auto-picks the best available free model across Gemini, OpenRouter, and NVIDIA NIM—and falls back automatically if one hits a rate limit.
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    'Summarize the active page into key takeaways',
                    'Turn my current notes into a clean action-item table',
                    'Help me prioritize my open Planner tasks for today',
                    'Suggest 3 content ideas from my saved Media Vault clips',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="text-left px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50 text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed max-w-[95%] ${
                      m.role === 'user'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-medium'
                        : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink)] w-full'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    ) : (
                      <AiMarkdown content={m.content} />
                    )}
                  </div>

                  {m.role === 'assistant' ? (
                    <div className="w-full px-1 flex items-center justify-between gap-2 text-[10.5px] text-[var(--ink-muted)]">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        {m.provider ? (
                          <span
                            className="px-1.5 py-0.5 rounded font-medium shrink-0"
                            style={{
                              color: PROVIDER_LABELS[m.provider].color,
                              backgroundColor: PROVIDER_LABELS[m.provider].bg,
                            }}
                          >
                            {PROVIDER_LABELS[m.provider].label}
                          </span>
                        ) : null}
                        <span className="truncate font-mono-ui">{m.modelName || m.modelId}</span>
                        {m.latencyMs ? (
                          <span className="font-mono-ui shrink-0">
                            · {(m.latencyMs / 1000).toFixed(1)}s
                          </span>
                        ) : null}
                        {m.meta?.fallbackTrail?.length ? (
                          <span className="text-[var(--accent)] shrink-0" title="Auto-fallback switched from a busy model">
                            · +{m.meta.fallbackTrail.length} retry
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(m.content).catch(() => {});
                            setCopiedMsgId(m.id);
                            setTimeout(() => setCopiedMsgId(null), 1300);
                          }}
                          className="p-1 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
                          title="Copy reply"
                        >
                          {copiedMsgId === m.id ? (
                            <Check className="w-3 h-3 text-[var(--success)]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        {activePage ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onInsertMarkdownIntoPage(m.content);
                              setInsertedMsgId(m.id);
                              setTimeout(() => setInsertedMsgId(null), 1600);
                            }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer"
                            title="Insert into active page"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            {insertedMsgId === m.id ? 'Added!' : 'Insert'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ))
            )}
            {sending ? (
              <div className="flex items-center gap-2 text-[12.5px] text-[var(--ink-muted)] px-1 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                <span>Thinking across available models…</span>
              </div>
            ) : null}
            {chatErr ? (
              <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-[12px] text-[var(--danger)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{chatErr}</span>
              </div>
            ) : null}
            <div ref={scrollEndRef} />
          </div>

          {/* Context chips + Model quick select + Input */}
          <div className="p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {activePage ? (
                  <CtxChip
                    active={attachPage}
                    onClick={() => setAttachPage((v) => !v)}
                    icon={<FileText className="w-3 h-3" />}
                    label="Page"
                  />
                ) : null}
                <CtxChip
                  active={attachTasks}
                  onClick={() => setAttachTasks((v) => !v)}
                  icon={<CheckSquare className="w-3 h-3" />}
                  label={`Tasks (${tasks.length})`}
                />
                <CtxChip
                  active={attachMedia}
                  onClick={() => setAttachMedia((v) => !v)}
                  icon={<Film className="w-3 h-3" />}
                  label={`Vault (${media.length})`}
                />
              </div>

              <button
                type="button"
                onClick={() => setTab('models')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[var(--accent)] cursor-pointer max-w-[140px] truncate"
                title="Change or auto-select model"
              >
                <Zap className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
                <span className="truncate">{settings.aiSelectedModel === 'auto' ? 'Auto' : selectedLabel}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={2}
                placeholder="Ask Ont Ai anything… (Enter to send)"
                className="flex-1 input-field rounded-xl px-3 py-2 text-[13px] resize-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="p-2.5 rounded-xl btn-primary cursor-pointer disabled:opacity-45 shrink-0"
                title="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-3 border-b border-[var(--border-subtle)] flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ aiSelectedModel: 'auto' })}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer border ${
                  settings.aiSelectedModel === 'auto'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--border-strong)] hover:border-[var(--accent)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" /> Auto Select (Free)
              </button>
              <button
                type="button"
                onClick={handleRefreshModels}
                disabled={refreshingModels}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingModels ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {refreshSummary ? (
              <div className="text-[11px] font-mono-ui text-[var(--ink-secondary)]">
                {refreshSummary}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'gemini', 'openrouter', 'nvidia'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setModelFilter(p)}
                  className={`px-2 py-0.5 rounded-full text-[11px] cursor-pointer border ${
                    modelFilter === p
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border-subtle)]'
                  }`}
                >
                  {p === 'all' ? 'All' : PROVIDER_LABELS[p].label}
                </button>
              ))}
              <label className="ml-auto inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                Free ready only
              </label>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder="Search models…"
                className="w-full input-field rounded-lg pl-8 pr-3 py-1.5 text-[12px]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1.5">
            {filteredModels.length === 0 ? (
              <div className="py-10 text-center text-[12.5px] text-[var(--ink-muted)]">
                No models match. Click <strong>Refresh</strong> to fetch live models from all providers.
              </div>
            ) : (
              filteredModels.map((m) => {
                const pMeta = PROVIDER_LABELS[m.provider];
                const isPinned = settings.aiSelectedModel === m.id;
                const cooling = Boolean(m.usageToday?.cooldownUntil);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ aiSelectedModel: m.id })}
                    className={`w-full text-left p-2.5 rounded-xl border cursor-pointer flex flex-col gap-1 ${
                      isPinned
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-medium text-[var(--ink)] truncate">
                        {m.name}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0"
                        style={{ color: pMeta.color, backgroundColor: pMeta.bg }}
                      >
                        {pMeta.label}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono-ui text-[var(--ink-muted)] truncate">
                      {m.modelId}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] mt-0.5">
                      {m.meta?.zeroQuota ? (
                        <span className="px-1.5 py-0.5 rounded bg-red-500/12 text-[var(--danger)]">
                          0 quota
                        </span>
                      ) : m.isFree ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-[var(--success)]">
                          {m.quota?.label || 'Free'}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/12 text-[var(--accent)]">
                          Paid / check tier
                        </span>
                      )}
                      {m.usageToday?.requests > 0 ? (
                        <span className="font-mono-ui text-[var(--ink-muted)]">
                          {m.usageToday.requests} used today
                        </span>
                      ) : null}
                      {m.usageToday?.lastLatencyMs ? (
                        <span className="font-mono-ui text-[var(--ink-muted)]">
                          {(m.usageToday.lastLatencyMs / 1000).toFixed(1)}s
                        </span>
                      ) : null}
                      {cooling ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[var(--accent)]">
                          Cooldown
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium border-b-2 -mb-px cursor-pointer ${
        active
          ? 'border-[var(--accent)] text-[var(--ink)]'
          : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function CtxChip({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border cursor-pointer ${
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40'
          : 'bg-[var(--bg-input)] text-[var(--ink-muted)] border-[var(--border-subtle)] hover:text-[var(--ink-secondary)]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function stripAsterisks(s: string): string {
  return s
    .replace(/\*{3}([^*\n]+)\*{3}/g, '$1')
    .replace(/\*{2}([^*\n]+)\*{2}/g, '$1')
    .replace(/\*{2,}/g, '');
}

function AiMarkdown({ content }: { content: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = content.replace(/\r/g, '').split('\n');
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    if (/^\s*\*{3,}\s*$/.test(rawLine)) {
      i += 1;
      continue;
    }
    const line = rawLine.trim().startsWith('```') ? rawLine : stripAsterisks(rawLine);

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3);
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-2 p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-x-auto text-[11.5px] font-mono-ui text-[var(--ink)]"
        >
          {lang ? <div className="text-[10px] text-[var(--ink-muted)] mb-1">{lang}</div> : null}
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Pipe table
    if (line.trim().startsWith('|') && line.trim().endsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const parseRow = (l: string) =>
        l
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const dataRows = tableLines.slice(2).map(parseRow);
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[var(--bg-input)] border-b border-[var(--border-subtle)]">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-1.5 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataRows.map((row, ri) => (
                <tr key={ri} className="border-b last:border-b-0 border-[var(--border-subtle)]">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5">
                      <RichPostText text={cell} allowMarkdown />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(<h4 key={i} className="text-[13.5px] font-semibold mt-2 mb-1">{line.slice(4)}</h4>);
    } else if (line.startsWith('## ')) {
      blocks.push(<h3 key={i} className="text-[14.5px] font-semibold mt-2.5 mb-1">{line.slice(3)}</h3>);
    } else if (line.startsWith('# ')) {
      blocks.push(<h3 key={i} className="text-[15.5px] font-bold mt-2.5 mb-1">{line.slice(2)}</h3>);
    } else if (/^[-*]\s+/.test(line.trim())) {
      blocks.push(
        <div key={i} className="flex items-start gap-2 my-0.5 pl-1">
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
          <div className="flex-1"><RichPostText text={line.trim().replace(/^[-*]\s+/, '')} allowMarkdown /></div>
        </div>
      );
    } else if (/^\d+\.\s+/.test(line.trim())) {
      const m = line.trim().match(/^(\d+\.)\s+(.*)$/);
      blocks.push(
        <div key={i} className="flex items-start gap-1.5 my-0.5 pl-0.5">
          <span className="font-mono-ui text-[11.5px] text-[var(--ink-muted)] mt-0.5">{m?.[1]}</span>
          <div className="flex-1"><RichPostText text={m?.[2] || ''} allowMarkdown /></div>
        </div>
      );
    } else if (line.trim() === '') {
      blocks.push(<div key={i} className="h-1.5" />);
    } else {
      blocks.push(
        <p key={i} className="my-0.5">
          <RichPostText text={line} allowMarkdown />
        </p>
      );
    }
    i += 1;
  }

  return <div className="flex flex-col">{blocks}</div>;
}
