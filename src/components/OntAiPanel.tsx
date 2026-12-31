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
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  Maximize2,
  Minimize2,
  Presentation,
  BarChart3,
  HelpCircle,
  Paperclip,
  File as FileIcon,
} from 'lucide-react';
import type {
  AiAttachment,
  AiChatSummary,
  AiKeyStatus,
  AiMessage,
  AiModelInfo,
  AiProvider,
  AiWorkspaceAction,
  DeckSpec,
  MediaItem,
  PageDetail,
  TaskItem,
  VisualSpec,
  WorkspaceSettings,
} from '../types';
import { api } from '../lib/api';
import { stripHtml } from '../lib/richTextHtml';
import { RichPostText } from './RichPostText';
import { VisualCanvasBlock } from './VisualCanvasBlock';
import { DeckBlockView } from './DeckBlockView';
import { OntSelect } from './OntSelect';

const PROVIDER_LABELS: Record<AiProvider, { label: string; color: string; bg: string; placeholder: string; docsUrl?: string }> = {
  gemini: { label: 'Gemini', color: '#60A5FA', bg: 'rgba(96,165,250,0.14)', placeholder: 'AIzaSy…', docsUrl: 'https://aistudio.google.com/apikey' },
  openrouter: { label: 'OpenRouter', color: '#E8A84B', bg: 'rgba(232,168,75,0.14)', placeholder: 'sk-or-v1-…', docsUrl: 'https://openrouter.ai/keys' },
  nvidia: { label: 'NVIDIA NIM', color: '#4CC38A', bg: 'rgba(76,195,138,0.14)', placeholder: 'nvapi-…', docsUrl: 'https://build.nvidia.com/explore/discover' },
  openai: { label: 'OpenAI-Compat', color: '#A78BFA', bg: 'rgba(167,139,250,0.14)', placeholder: 'sk-… (optional for Ollama/local)' },
};

interface OntAiPanelProps {
  open: boolean;
  settings: WorkspaceSettings;
  activePage: PageDetail | null;
  tasks: TaskItem[];
  media: MediaItem[];
  keysRevision?: number;
  studioSeed?: {
    mode: 'visual' | 'deck' | 'chat';
    prompt?: string;
    contextText?: string;
    nonce: number;
  } | null;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  onInsertMarkdownIntoPage: (markdown: string) => Promise<void>;
  onInsertArtifactIntoPage?: (kind: 'visual' | 'deck', data: VisualSpec | DeckSpec) => Promise<void>;
  onConvertVisualToCanvas?: (spec: VisualSpec) => Promise<void>;
  onExecuteActions?: (actions: AiWorkspaceAction[]) => Promise<void>;
  onOpenSettings?: () => void;
}

export function OntAiPanel({
  open,
  settings,
  activePage,
  tasks,
  media,
  keysRevision = 0,
  studioSeed,
  onClose,
  onUpdateSettings,
  onInsertMarkdownIntoPage,
  onInsertArtifactIntoPage,
  onConvertVisualToCanvas,
  onExecuteActions,
  onOpenSettings,
}: OntAiPanelProps) {
  const [tab, setTab] = useState<'chat' | 'models' | 'keys'>('chat');
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [aiKeys, setAiKeys] = useState<Record<AiProvider, AiKeyStatus> | null>(null);
  const [hasAnyKey, setHasAnyKey] = useState<boolean>(true);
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
  const [keyBusy, setKeyBusy] = useState<AiProvider | null>(null);
  const [keyFeedback, setKeyFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [chats, setChats] = useState<AiChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendingMode, setSendingMode] = useState<'chat' | 'visual' | 'deck'>('chat');
  const [wide, setWide] = useState(false);
  const [panelWidth, setPanelWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('ontorage:ontai-width-v1'));
      return saved >= 340 && saved <= 1400 ? saved : 460;
    } catch {
      return 460;
    }
  });
  const [attachments, setAttachments] = useState<AiAttachment[]>([]);
  const [attBusy, setAttBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const seedContextRef = useRef<string>('');
  const [askBeforeBuild, setAskBeforeBuild] = useState(false);
  const [preAsk, setPreAsk] = useState<{
    mode: 'visual' | 'deck';
    prompt: string;
    selectedData?: string;
    includeFullPage?: boolean;
    diagramType: string;
    palette: string;
    slideCount: number;
    audience: string;
    theme: string;
    detail: string;
    notes: string;
  } | null>(null);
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

  useEffect(() => {
    setOpenAiBaseDraft(settings.aiOpenAiBaseUrl || '');
    setOpenAiModelDraft(settings.aiOpenAiModel || '');
  }, [settings.aiOpenAiBaseUrl, settings.aiOpenAiModel]);

  // Load AI status & chats when opened (and whenever keys change in Settings)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([api.getAiStatus(), api.listAiChats()])
      .then(([status, chatList]) => {
        if (cancelled) return;
        setModels(status.models);
        setAiKeys(status.keys);
        setHasAnyKey(
          Object.values(status.keys || {}).some((k) => Boolean(k?.hasKey)) ||
            Boolean(status.settings?.aiOpenAiBaseUrl)
        );
        setChats(chatList);
        // Start on a clean New Conversation by default so old chats never auto-hijack new tasks!
        // (Users can pick any previous thread from the dropdown above anytime.)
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

  // React to incoming studioSeed from text selection / Table / Form / HTML / Embed blocks
  useEffect(() => {
    if (!studioSeed || !open) return;
    setTab('chat');
    // Start a fresh thread for incoming selection actions so old unrelated history never contaminates the reply
    setActiveChatId(null);
    setMessages([]);
    seedContextRef.current = studioSeed.contextText || '';
    if (studioSeed.mode === 'visual' || studioSeed.mode === 'deck') {
      openPreAsk(studioSeed.mode, studioSeed.prompt || '', studioSeed.contextText || '');
      setTimeout(() => scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } else if (studioSeed.prompt) {
      setInput(studioSeed.prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioSeed?.nonce, open]);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const maxW = Math.max(360, window.innerWidth - 340);
    const startW = wide ? Math.min(maxW, Math.max(820, panelWidth)) : Math.min(maxW, panelWidth);
    let latestW = startW;
    const onMove = (ev: PointerEvent) => {
      latestW = Math.max(320, Math.min(maxW, startW + (startX - ev.clientX)));
      setPanelWidth(latestW);
      setWide(latestW >= 720);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try {
        localStorage.setItem('ontorage:ontai-width-v1', String(latestW));
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const ingestFiles = async (files: File[]) => {
    if (!files.length) return;
    setAttBusy(true);
    setChatErr('');
    try {
      const next: AiAttachment[] = [];
      for (const file of files.slice(0, 6)) {
        try {
          const parsed = await api.parseAiAttachment(file);
          next.push(parsed);
        } catch {
          // Graceful client-side fallback for images or plain text if static hosting
          if (file.type.startsWith('image/')) {
            const dataUrl = await new Promise<string>((res) => {
              const r = new FileReader();
              r.onload = () => res(String(r.result || ''));
              r.readAsDataURL(file);
            });
            next.push({
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              mime: file.type,
              kind: 'image',
              size: file.size,
              dataUrl,
            });
          } else if (file.type.startsWith('text/') || /\.(md|txt|csv|json|xml|html|js|ts|py)$/i.test(file.name)) {
            const textContent = await file.text();
            next.push({
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              mime: file.type || 'text/plain',
              kind: 'text',
              size: file.size,
              textContent: textContent.slice(0, 36000),
            });
          }
        }
      }
      if (next.length) setAttachments((prev) => [...prev, ...next].slice(0, 6));
    } catch (err) {
      setChatErr(err instanceof Error ? err.message : 'Failed to attach file');
    } finally {
      setAttBusy(false);
    }
  };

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

  const buildContextText = (opts?: { selectedData?: string; includePage?: boolean }) => {
    const parts: string[] = [];
    const themeName =
      typeof document !== 'undefined'
        ? document.documentElement.getAttribute('data-theme') || 'dark'
        : 'dark';
    const isLightTheme = ['light', 'paper'].includes(themeName);
    parts.push(
      `ACTIVE THEME: ${themeName} (${
        isLightTheme
          ? 'LIGHT background — when generating HTML/CSS tables or widgets use light card backgrounds like #ffffff/#f7f4ed and dark ink like #18181b'
          : 'DARK background — when generating HTML/CSS tables or widgets use dark card backgrounds like #18181d/#22222a and light ink like #ececef'
      })`
    );

    const selected = (opts?.selectedData !== undefined ? opts.selectedData : seedContextRef.current).trim();
    if (selected) {
      parts.push(`USER SELECTED DATA / ASSET:\n${selected}`);
    }
    const shouldIncludePage = opts?.includePage !== undefined ? opts.includePage : attachPage;
    if (shouldIncludePage && activePage) {
      const blockLines = (activePage.blocks || []).map((b) => {
        if (b.type === 'table') {
          return `[id:${b.id}] TABLE:\n` + (b.props.rows || []).map((r) => `| ${r.join(' | ')} |`).join('\n');
        }
        if (b.type === 'columns') {
          return `[id:${b.id}] COLUMNS:\n` + (b.props.cols || []).map((c) => `[${c.title || 'Col'}] ${c.text || ''}`).join('\n');
        }
        if (b.type === 'html') {
          return `[id:${b.id}] HTML: ${(b.content || '').slice(0, 1200)}`;
        }
        return `[id:${b.id}] ${b.type.toUpperCase()}: ${stripHtml(b.content || '')} ${stripHtml(b.props.body || '')}`.trim();
      });
      parts.push(`ACTIVE PAGE: "${activePage.title}"\n${blockLines.join('\n')}`);
    }
    if (attachTasks && tasks.length > 0 && (!selected || opts?.includePage !== false)) {
      const lines = tasks.slice(0, 25).map(
        (t) => `- [${t.status}] (${t.priority}) ${t.title}${t.dueDate ? ` due ${t.dueDate}` : ''}`
      );
      parts.push(`PLANNER TASKS:\n${lines.join('\n')}`);
    }
    if (attachMedia && media.length > 0 && (!selected || opts?.includePage !== false)) {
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
      setAiKeys(res.keys);
      const summary = (['gemini', 'openrouter', 'nvidia', 'openai'] as AiProvider[])
        .map((p) => {
          const r = res.results[p];
          if (!r) return null;
          return r.ok
            ? `${PROVIDER_LABELS[p].label}: ${r.freeChatCount ?? r.count}`
            : `${PROVIDER_LABELS[p].label}: ${r.error ? r.error.slice(0, 28) : 'err'}`;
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

  const handleSaveKeyInline = async (provider: AiProvider, rawValue?: string) => {
    const val = (rawValue !== undefined ? rawValue : keyDrafts[provider]).trim();
    setKeyBusy(provider);
    setKeyFeedback(null);
    try {
      if (provider === 'openai') {
        await onUpdateSettings({
          aiOpenAiBaseUrl: openAiBaseDraft.trim(),
          aiOpenAiModel: openAiModelDraft.trim(),
        });
      }
      const res = await api.updateAiKeys({ [provider]: val });
      setAiKeys(res.keys);
      setKeyDrafts((prev) => ({ ...prev, [provider]: '' }));
      const refreshed = await api.refreshAiModels();
      setModels(refreshed.models);
      setAiKeys(refreshed.keys);
      setHasAnyKey(
        Object.values(refreshed.keys || {}).some((k) => Boolean(k?.hasKey)) ||
          Boolean(openAiBaseDraft.trim())
      );
      const r = refreshed.results[provider];
      setKeyFeedback(
        r?.ok
          ? { kind: 'ok', text: `${PROVIDER_LABELS[provider].label}: ${r.freeChatCount ?? r.count} models ready.` }
          : val || (provider === 'openai' && openAiBaseDraft.trim())
          ? { kind: 'err', text: r?.error || 'Saved, check endpoint/key.' }
          : { kind: 'ok', text: `${PROVIDER_LABELS[provider].label} key cleared.` }
      );
    } catch (err) {
      setKeyFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setKeyBusy(null);
    }
  };

  const detectStudioIntent = (text: string): 'visual' | 'deck' | null => {
    const low = text.toLowerCase();
    // NEVER hijack direct Free Write canvas shape requests, writing requests, or beautify/polish table requests!
    if (/\b(rectangle|rect|square|circle|oval|ellipse|diamond|triangle|hexagon|cylinder|cloud|sticky\s*note|arrow|connector|canvas|free\s*write|paragraph|heading|todo|task|checklist|beautify|polish|restyle|pretty|format\s+(?:this|the)\s+table|clean\s+up)\b/.test(low)) {
      return null;
    }
    if (/\b(ppt|pptx|powerpoint|google\s*slides?|slides?\s*deck|pitch\s*deck|presentation\s+deck|build\s+slides|make\s+slides|create\s+slides)\b/.test(low)) {
      return 'deck';
    }
    if (/\b(napkin|infographic|bar\s+chart|line\s+chart|donut\s+chart|pie\s+chart|kpi\s+card|data\s+viz|swot\s+visual|radar\s+chart)\b/.test(low)) {
      return 'visual';
    }
    return null;
  };

  const openPreAsk = (mode: 'visual' | 'deck', promptText: string, selectedData?: string) => {
    const resolvedSel = (selectedData !== undefined ? selectedData : seedContextRef.current).trim();
    const cleanedPrompt = promptText.trim();
    setPreAsk({
      mode,
      prompt:
        cleanedPrompt ||
        (resolvedSel
          ? mode === 'deck'
            ? 'Create a presentation deck strictly from the selected data'
            : 'Create a visual directly from the selected data'
          : mode === 'deck'
          ? 'Create an executive presentation from my active page notes'
          : 'Visualize the key concepts and metrics from my active page'),
      selectedData: resolvedSel || undefined,
      includeFullPage: resolvedSel ? false : undefined,
      diagramType: 'flowchart',
      palette: 'amber',
      slideCount: 8,
      audience: 'Executive Team',
      theme: 'dark_studio',
      detail: 'Executive',
      notes: '',
    });
  };

  const runStudioGenerate = async (cfg: NonNullable<typeof preAsk>) => {
    setPreAsk(null);
    setChatErr('');
    setSendingMode(cfg.mode);
    setSending(true);
    if (cfg.mode === 'deck') setWide(true);

    const usedAtts = attachments;
    setAttachments([]);

    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId: activeChatId || 'new',
        role: 'user',
        content: cfg.mode === 'deck' ? `Build ${cfg.slideCount}-slide deck: ${cfg.prompt}` : `Create ${cfg.diagramType} visual: ${cfg.prompt}`,
        meta: usedAtts.length ? { attachments: usedAtts.map(({ id, name, kind, mime, size, dataUrl }) => ({ id, name, kind, mime, size, dataUrl })) } : undefined,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const hasSelected = Boolean(cfg.selectedData?.trim());
      const ctx = buildContextText({
        selectedData: hasSelected ? cfg.selectedData : '',
        includePage: hasSelected ? Boolean(cfg.includeFullPage) : attachPage,
      });
      const payload = {
        chatId: activeChatId,
        prompt: cfg.prompt,
        contextText: ctx,
        attachments: usedAtts,
        options:
          cfg.mode === 'deck'
            ? { slideCount: cfg.slideCount, audience: cfg.audience, theme: cfg.theme, detail: cfg.detail, notes: cfg.notes }
            : { diagramType: cfg.diagramType, palette: cfg.palette, detail: cfg.detail, notes: cfg.notes },
        selectedModel: settings.aiSelectedModel || 'auto',
        autoFreeOnly: settings.aiAutoFreeOnly,
      };
      const res = cfg.mode === 'deck' ? await api.generateAiDeck(payload) : await api.generateAiVisual(payload);
      seedContextRef.current = '';
      setActiveChatId(res.chatId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.userMessage,
        res.assistantMessage,
      ]);
      const updatedChats = await api.listAiChats();
      setChats(updatedChats);
      api.getAiStatus().then((st) => setModels(st.models)).catch(() => {});
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setChatErr(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setSending(false);
      setSendingMode('chat');
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const raw = (overridePrompt ?? input).trim();
    if ((!raw && attachments.length === 0) || sending) return;
    const text = raw || 'Analyze the attached file(s) and highlight key takeaways.';

    const intent = detectStudioIntent(text);
    if (intent && askBeforeBuild && !overridePrompt) {
      setInput('');
      openPreAsk(intent, text);
      return;
    }

    const usedAtts = attachments;
    setAttachments([]);
    setChatErr('');
    if (!overridePrompt) setInput('');
    setSendingMode('chat');
    setSending(true);

    // Optimistic user bubble
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId: activeChatId || 'new',
        role: 'user',
        content: text,
        meta: usedAtts.length ? { attachments: usedAtts.map(({ id, name, kind, mime, size, dataUrl }) => ({ id, name, kind, mime, size, dataUrl })) } : undefined,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const ctx = buildContextText();
      seedContextRef.current = '';
      const res = await api.sendAiChat({
        chatId: activeChatId,
        message: text,
        contextText: ctx,
        attachments: usedAtts,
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
      if (res.assistantMessage.meta?.actions?.length && onExecuteActions) {
        await onExecuteActions(res.assistantMessage.meta.actions);
      }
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
    <aside
      style={{ width: `min(calc(100vw - 260px), ${wide ? Math.max(panelWidth, 760) : panelWidth}px)` }}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        setDragOver(false);
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length) {
          e.preventDefault();
          ingestFiles(files);
        }
      }}
      className={`print-hide fixed inset-y-0 right-0 z-50 sm:relative sm:inset-auto sm:z-20 shrink-0 h-full max-sm:!w-full bg-[var(--bg-sidebar)] border-l ${
        dragOver ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40' : 'border-[var(--border-strong)]'
      } flex flex-col`}
    >
      {/* Left drag-resize handle (resizes BOTH AI side panel and main canvas cleanly!) */}
      <div
        onPointerDown={startResize}
        title="Drag to resize Ont Ai panel & main canvas"
        className="absolute top-0 -left-1.5 bottom-0 w-3 cursor-col-resize z-30 group/res flex items-center justify-center"
      >
        <span className="w-[3px] h-16 rounded-full bg-[var(--border-strong)] group-hover/res:bg-[var(--accent)] group-hover/res:h-full transition-all" />
      </div>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-[var(--ink)] leading-none">Ont Ai Studio</div>
            <div className="text-[10.5px] text-[var(--ink-muted)] mt-0.5 truncate">
              {selectedLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWide((v) => !v)}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer hidden sm:flex"
            title={wide ? 'Compact side panel' : 'Expand studio for decks & diagrams'}
          >
            {wide ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            title="Close Ont Ai"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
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
        <TabBtn
          active={tab === 'keys'}
          onClick={() => setTab('keys')}
          icon={<KeyRound className="w-3.5 h-3.5" />}
          label="Keys"
        />
      </div>

      {/* Body */}
      {tab === 'chat' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Chat switcher bar */}
          <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5">
            <div className="flex-1 min-w-0">
              <OntSelect
                value={activeChatId || ''}
                onChange={(v) => setActiveChatId(v || null)}
                placeholder="New conversation…"
                searchable={chats.length > 5}
                searchPlaceholder="Search chats…"
                triggerClassName="w-full py-1.5"
                options={[
                  { value: '', label: 'New conversation…', icon: <Plus className="w-3.5 h-3.5 text-[var(--accent)]" /> },
                  ...chats.map((c) => ({
                    value: c.id,
                    label: c.title,
                    icon: <MessageSquare className="w-3.5 h-3.5 text-[var(--ink-muted)]" />,
                  })),
                ]}
              />
            </div>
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
            {!hasAnyKey ? (
              <div className="p-3.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] flex flex-col gap-2">
                <div className="text-[12.5px] font-medium text-[var(--ink)]">
                  Add an API key to activate Ont Ai
                </div>
                <div className="text-[11.5px] text-[var(--ink-secondary)] leading-relaxed">
                  Save Gemini, OpenRouter, NVIDIA NIM, or any OpenAI-compatible key locally inside Ontorage.
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('keys')}
                    className="px-3 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer"
                  >
                    Add Keys
                  </button>
                  {onOpenSettings ? (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="px-2.5 py-1.5 rounded-lg text-[12px] border border-[var(--border-strong)] text-[var(--ink)] cursor-pointer"
                    >
                      Settings
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
            {messages.length === 0 ? (
              <div className="flex flex-col gap-3 py-4">
                <div className="text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                  Ask <strong>Ont Ai</strong> anything about your plans, notes, or saved posts. By default it auto-picks the best available free model across Gemini, OpenRouter, and NVIDIA NIM—and falls back automatically if one hits a rate limit.
                </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={() => openPreAsk('visual', activePage ? `Visualize "${activePage.title}" as a clear diagram or chart` : '')}
                      className="text-left px-3 py-2.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 hover:bg-[var(--accent-soft)] text-[12.5px] text-[var(--ink)] cursor-pointer flex items-center gap-2.5"
                    >
                      <BarChart3 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <div>
                        <div className="font-semibold">Create Visuals</div>
                        <div className="text-[11px] text-[var(--ink-secondary)]">Infographic, Flowchart, Timeline, Mind Map, Funnel, 2×2, Bar, Donut, KPI</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openPreAsk('deck', activePage ? `Build a presentation deck based on "${activePage.title}"` : '')}
                      className="text-left px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60 text-[12.5px] text-[var(--ink)] cursor-pointer flex items-center gap-2.5"
                    >
                      <Presentation className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <div>
                        <div className="font-semibold">Build PPT / Google Slides Deck</div>
                        <div className="text-[11px] text-[var(--ink-secondary)]">Editable 16:9 slides, Presenter Mode, speaker notes & real .pptx</div>
                      </div>
                    </button>
                    {[
                      'Summarize the active page into key takeaways',
                      'Turn my current notes into a clean action-item table',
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
                      <div className="flex flex-col gap-1.5">
                        {m.meta?.attachments?.length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {m.meta.attachments.map((att) =>
                              att.kind === 'image' && att.dataUrl ? (
                                <img key={att.id} src={att.dataUrl} alt={att.name} className="w-16 h-16 rounded-lg object-cover border border-black/20" />
                              ) : (
                                <span key={att.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/15 text-[10.5px]">
                                  <FileIcon className="w-3 h-3" /> {att.name}
                                </span>
                              )
                            )}
                          </div>
                        ) : null}
                        <div className="whitespace-pre-wrap">{m.content}</div>
                      </div>
                    ) : (
                      <>
                        <AiMarkdown content={m.content} />
                        {m.meta?.actions?.length ? (
                          <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-medium text-[var(--success)]">
                            <Check className="w-3 h-3" />
                            Applied {m.meta.actions.length} workspace action{m.meta.actions.length > 1 ? 's' : ''}
                          </div>
                        ) : null}
                        {m.meta?.artifact?.kind === 'visual' ? (
                          <div className="mt-2">
                            <VisualCanvasBlock
                              data={m.meta.artifact.data}
                              compact={!wide}
                              onChange={(nextVisual) => {
                                setMessages((prev) =>
                                  prev.map((msg) =>
                                    msg.id === m.id
                                      ? { ...msg, meta: { ...msg.meta, artifact: { kind: 'visual', data: nextVisual } } }
                                      : msg
                                  )
                                );
                              }}
                              onConvertToCanvas={
                                onConvertVisualToCanvas
                                  ? (spec) => {
                                      onConvertVisualToCanvas(spec);
                                    }
                                  : undefined
                              }
                              onInsertIntoPage={
                                onInsertArtifactIntoPage
                                  ? (spec) => {
                                      onInsertArtifactIntoPage('visual', spec);
                                      setInsertedMsgId(m.id);
                                      setTimeout(() => setInsertedMsgId(null), 1600);
                                    }
                                  : undefined
                              }
                            />
                          </div>
                        ) : null}
                        {m.meta?.artifact?.kind === 'deck' ? (
                          <div className="mt-2">
                            <DeckBlockView
                              data={m.meta.artifact.data}
                              onChange={(nextDeck) => {
                                setMessages((prev) =>
                                  prev.map((msg) =>
                                    msg.id === m.id
                                      ? { ...msg, meta: { ...msg.meta, artifact: { kind: 'deck', data: nextDeck } } }
                                      : msg
                                  )
                                );
                              }}
                              onInsertIntoPage={
                                onInsertArtifactIntoPage
                                  ? (spec) => {
                                      onInsertArtifactIntoPage('deck', spec);
                                      setInsertedMsgId(m.id);
                                      setTimeout(() => setInsertedMsgId(null), 1600);
                                    }
                                  : undefined
                              }
                            />
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>

                  {m.role === 'user' ? (
                    <div className="px-1 flex items-center justify-end gap-1 text-[10.5px] text-[var(--ink-muted)]">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.content).catch(() => {});
                          setCopiedMsgId(m.id);
                          setTimeout(() => setCopiedMsgId(null), 1300);
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
                        title="Copy your prompt"
                      >
                        {copiedMsgId === m.id ? (
                          <>
                            <Check className="w-3 h-3 text-[var(--success)]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}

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
            {/* Pre-Ask Clarifying Question Card before generating Visuals or Decks */}
            {preAsk ? (
              <div className="p-3.5 rounded-2xl border border-[var(--accent)]/55 bg-[var(--bg-surface)] flex flex-col gap-3 animate-in">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
                    <HelpCircle className="w-4 h-4 text-[var(--accent)]" />
                    <span>
                      {preAsk.mode === 'deck'
                        ? 'Quick setup before building your slides'
                        : 'Quick setup before generating your visual'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreAsk(null)}
                    className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer text-[14px]"
                  >
                    ×
                  </button>
                </div>

                <input
                  type="text"
                  value={preAsk.prompt}
                  onChange={(e) => setPreAsk({ ...preAsk, prompt: e.target.value })}
                  placeholder="Describe the topic or data…"
                  className="input-field rounded-lg px-2.5 py-1.5 text-[12px]"
                />

                {preAsk.selectedData?.trim() ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)]/55 text-[11px] text-[var(--ink)]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <span className="truncate font-medium">
                        Using your selected data ({preAsk.selectedData.trim().length.toLocaleString()} chars)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-secondary)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(preAsk.includeFullPage)}
                          onChange={(e) => setPreAsk({ ...preAsk, includeFullPage: e.target.checked })}
                          className="accent-[var(--accent)]"
                        />
                        + full page
                      </label>
                      <button
                        type="button"
                        onClick={() => setPreAsk({ ...preAsk, selectedData: undefined, includeFullPage: undefined })}
                        title="Remove selected data attachment"
                        className="p-0.5 rounded hover:bg-black/15 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : activePage && attachPage ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[11px] text-[var(--ink-secondary)]">
                    <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate">
                      Source attached: <strong className="text-[var(--ink)]">{activePage.title || 'Untitled'}</strong> ({(activePage.blocks || []).length} blocks)
                    </span>
                  </div>
                ) : null}

                {preAsk.mode === 'visual' ? (
                  <>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Visual Style</span>
                      <div className="flex flex-wrap gap-1">
                        {(['infographic', 'data_table', 'flowchart', 'process_chevron', 'roadmap', 'timeline', 'mindmap', 'swot', 'quadrant', 'comparison', 'venn', 'pyramid', 'funnel', 'cycle', 'radar', 'scorecard', 'bar', 'horizontal_bar', 'line', 'donut', 'kpi_grid'] as const).map((dt) => (
                          <button
                            key={dt}
                            type="button"
                            onClick={() => setPreAsk({ ...preAsk, diagramType: dt })}
                            className={`px-2 py-0.5 rounded-full text-[10.5px] capitalize border cursor-pointer ${
                              preAsk.diagramType === dt
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                                : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            {dt === 'data_table' ? 'Full Table' : dt.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Palette</span>
                        <div className="flex gap-1">
                          {(['amber', 'midnight', 'emerald', 'sunset', 'ocean', 'crimson', 'mono', 'pastel', 'light'] as const).map((pk) => (
                            <button
                              key={pk}
                              type="button"
                              onClick={() => setPreAsk({ ...preAsk, palette: pk })}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] capitalize border cursor-pointer ${
                                preAsk.palette === pk ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {pk}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Length</span>
                        <div className="flex gap-1">
                          {[5, 8, 12].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setPreAsk({ ...preAsk, slideCount: n })}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] border cursor-pointer ${
                                preAsk.slideCount === n ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {n} slides
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Theme</span>
                        <div className="flex flex-wrap gap-1">
                          {([['dark_studio', 'Dark'], ['warm_editorial', 'Editorial'], ['midnight_pitch', 'Midnight'], ['clean_light', 'Light'], ['emerald_exec', 'Emerald'], ['sunset_creator', 'Sunset']] as const).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setPreAsk({ ...preAsk, theme: id })}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] border cursor-pointer ${
                                preAsk.theme === id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Audience</span>
                      <div className="flex flex-wrap gap-1">
                        {['Executive Team', 'Investors', 'Product Team', 'Students', 'Clients'].map((aud) => (
                          <button
                            key={aud}
                            type="button"
                            onClick={() => setPreAsk({ ...preAsk, audience: aud })}
                            className={`px-2 py-0.5 rounded-full text-[10.5px] border cursor-pointer ${
                              preAsk.audience === aud ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {aud}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <input
                  type="text"
                  value={preAsk.notes}
                  onChange={(e) => setPreAsk({ ...preAsk, notes: e.target.value })}
                  placeholder="Optional extra instructions (e.g. emphasize Q4 metrics, casual tone)…"
                  className="input-field rounded-lg px-2.5 py-1.5 text-[11.5px]"
                />

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => runStudioGenerate({ ...preAsk, notes: '' })}
                    className="px-2.5 py-1.5 rounded-lg text-[11.5px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Skip & Build
                  </button>
                  <button
                    type="button"
                    onClick={() => runStudioGenerate(preAsk)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12px] btn-primary cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {preAsk.mode === 'deck' ? 'Generate Slides' : 'Generate Visual'}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Animated Thinking Bubble */}
            {sending ? <ThinkingBubble mode={sendingMode} /> : null}
            {chatErr ? (
              <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-[12px] text-[var(--danger)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{chatErr}</span>
              </div>
            ) : null}
            <div ref={scrollEndRef} />
          </div>

          {/* Context chips + Studio buttons + Model quick select + Input */}
          <div className="p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => openPreAsk('visual', input)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                  title="Open Create Visuals builder"
                >
                  <BarChart3 className="w-3 h-3" /> Visual
                </button>
                <button
                  type="button"
                  onClick={() => openPreAsk('deck', input)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                  title="Open Slides / PPT deck builder"
                >
                  <Presentation className="w-3 h-3" /> Slides
                </button>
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
                  label={`Tasks`}
                />
                <CtxChip
                  active={attachMedia}
                  onClick={() => setAttachMedia((v) => !v)}
                  icon={<Film className="w-3 h-3" />}
                  label={`Vault`}
                />
                <CtxChip
                  active={askBeforeBuild}
                  onClick={() => setAskBeforeBuild((v) => !v)}
                  icon={<HelpCircle className="w-3 h-3" />}
                  label="Ask first"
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

            {/* Pending Multimodal Attachment Chips (Images, PDFs, Text/CSV/Code) */}
            {attachments.length > 0 || attBusy ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {attachments.map((att) => (
                  <div key={att.id} className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 text-[11px] text-[var(--ink)] max-w-[180px]">
                    {att.kind === 'image' && att.dataUrl ? (
                      <img src={att.dataUrl} alt="" className="w-5 h-5 rounded object-cover shrink-0" />
                    ) : (
                      <FileIcon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    )}
                    <span className="truncate">{att.name}</span>
                    {att.kind === 'pdf' && att.pageCount ? (
                      <span className="text-[9.5px] font-mono-ui text-[var(--ink-muted)] shrink-0">{att.pageCount}p</span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                      className="p-0.5 rounded hover:bg-black/20 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {attBusy ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)]">
                    <Loader2 className="w-3 h-3 animate-spin" /> Parsing file…
                  </span>
                ) : null}
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-end gap-1.5"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach image, PDF, CSV, JSON, Markdown, or code file"
                className="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/50 cursor-pointer shrink-0"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.txt,.md,.csv,.json,.html,.xml,.js,.ts,.tsx,.py"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length) ingestFiles(files);
                  e.target.value = '';
                }}
              />
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={(e) => {
                  const files = Array.from(e.clipboardData?.files || []);
                  if (files.length) {
                    e.preventDefault();
                    ingestFiles(files);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={2}
                placeholder="Ask Ont Ai, or drop/paste images, PDFs & text… (Enter)"
                className="flex-1 input-field rounded-xl px-3 py-2 text-[13px] resize-none"
              />
              <button
                type="submit"
                disabled={sending || (!input.trim() && attachments.length === 0)}
                className="p-2.5 rounded-xl btn-primary cursor-pointer disabled:opacity-45 shrink-0"
                title="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      ) : tab === 'models' ? (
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
              {(['all', 'gemini', 'openrouter', 'nvidia', 'openai'] as const).map((p) => (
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
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
          <div className="text-[12px] text-[var(--ink-muted)] leading-relaxed">
            Keys are saved locally inside your SQLite database (<code className="font-mono-ui text-[10.5px]">data/ontorage.db</code>) and masked in the UI. Add Gemini, OpenRouter, NVIDIA NIM, or any OpenAI-compatible server (Ollama, LM Studio, Groq, DeepSeek, etc.).
          </div>

          {(['gemini', 'openrouter', 'nvidia', 'openai'] as AiProvider[]).map((prov) => {
            const meta = PROVIDER_LABELS[prov];
            const st = aiKeys?.[prov];
            const busy = keyBusy === prov;
            return (
              <div
                key={prov}
                className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[11.5px] font-semibold px-1.5 py-0.5 rounded"
                      style={{ color: meta.color, backgroundColor: meta.bg }}
                    >
                      {meta.label}
                    </span>
                    {meta.docsUrl ? (
                      <a
                        href={meta.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--accent)] no-underline"
                      >
                        Get key <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : null}
                  </div>
                  <span
                    className={`text-[10.5px] font-mono-ui ${
                      st?.hasKey ? 'text-[var(--success)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {st?.hasKey ? st.maskedKey : prov === 'openai' && openAiBaseDraft ? 'URL set' : 'Not set'}
                  </span>
                </div>

                {prov === 'openai' ? (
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
                      placeholder="Optional Model ID override (e.g. llama-3.3-70b-versatile)"
                      className="w-full input-field rounded-lg px-2.5 py-1.5 text-[11.5px] font-mono-ui"
                    />
                  </div>
                ) : null}

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type={showKey[prov] ? 'text' : 'password'}
                      value={keyDrafts[prov]}
                      onChange={(e) => setKeyDrafts((prev) => ({ ...prev, [prov]: e.target.value }))}
                      placeholder={meta.placeholder}
                      className="w-full input-field rounded-lg pl-2.5 pr-7 py-1.5 text-[11.5px] font-mono-ui"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => ({ ...prev, [prov]: !prev[prov] }))}
                      className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showKey[prov] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy || (!keyDrafts[prov].trim() && prov !== 'openai')}
                    onClick={() => handleSaveKeyInline(prov)}
                    className="px-2.5 py-1.5 rounded-lg text-[11.5px] btn-primary cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    {busy ? '…' : 'Save'}
                  </button>
                  {st?.hasKey ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveKeyInline(prov, '')}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer shrink-0"
                      title="Remove key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleRefreshModels}
            disabled={refreshingModels}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-strong)] text-[12px] text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingModels ? 'animate-spin' : ''}`} />
            Auto-Fetch Free Models From All Providers
          </button>

          {keyFeedback ? (
            <div
              className={`px-3 py-2 rounded-xl text-[11.5px] border ${
                keyFeedback.kind === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-[var(--success)]'
                  : 'border-red-500/30 bg-red-500/10 text-[var(--danger)]'
              }`}
            >
              {keyFeedback.text}
            </div>
          ) : null}
          {refreshSummary ? (
            <div className="text-[11px] font-mono-ui text-[var(--ink-muted)] leading-relaxed">
              {refreshSummary}
            </div>
          ) : null}
        </div>
      )}
    </aside>
  );
}

function ThinkingBubble({ mode }: { mode: 'chat' | 'visual' | 'deck' }) {
  const [elapsed, setElapsed] = useState(0);
  const phases =
    mode === 'deck'
      ? ['Outlining narrative arc…', 'Choosing varied slide layouts…', 'Drafting speaker notes…', 'Finalizing PPTX structure…']
      : mode === 'visual'
      ? ['Extracting key concepts & metrics…', 'Designing vector diagram layout…', 'Balancing visual hierarchy…', 'Polishing SVG geometry…']
      : ['Reading workspace context…', 'Reasoning across free models…', 'Structuring crisp response…'];

  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => setElapsed((Date.now() - started) / 1000), 120);
    return () => window.clearInterval(id);
  }, []);

  const phaseIdx = Math.min(phases.length - 1, Math.floor(elapsed / 2.2));

  return (
    <div className="self-start max-w-[90%] rounded-2xl border border-[var(--accent)]/35 px-3.5 py-2.5 ont-think-shimmer flex items-center gap-3 animate-in">
      <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
        <Sparkles className="w-3.5 h-3.5 animate-pulse" />
      </div>
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="ont-think-dot w-2 h-2 rounded-full bg-[var(--accent)]" style={{ animationDelay: '0ms' }} />
          <span className="ont-think-dot w-2 h-2 rounded-full bg-[var(--accent)]" style={{ animationDelay: '160ms' }} />
          <span className="ont-think-dot w-2 h-2 rounded-full bg-[var(--accent)]" style={{ animationDelay: '320ms' }} />
          <span className="text-[10.5px] font-mono-ui text-[var(--accent)] ml-1 tabular-nums">
            {elapsed.toFixed(1)}s
          </span>
        </div>
        <div className="text-[11.5px] text-[var(--ink-secondary)] truncate">{phases[phaseIdx]}</div>
      </div>
    </div>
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
