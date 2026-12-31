import type {
  PageMeta,
  PageDetail,
  PageBlock,
  TaskItem,
  MediaItem,
  WorkspaceSettings,
  MediaStatus,
  AiProvider,
  AiKeyStatus,
  AiModelInfo,
  AiChatSummary,
  AiMessage,
  AiAttachment,
  PageCanvasData,
  PageComment,
} from '../types';

import { localFallbackApi } from './localFallbackApi';

let backendMode: 'unknown' | 'server' | 'local' = 'unknown';

async function detectBackend(): Promise<'server' | 'local'> {
  if (backendMode !== 'unknown') return backendMode;
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(1800) });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      backendMode = 'server';
      return 'server';
    }
  } catch {
    // static hosting fallback
  }
  backendMode = 'local';
  return 'local';
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.error) msg = err.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const serverApi = {
  // Pages
  listPages: (includeTrashed = false) =>
    request<PageMeta[]>(`/api/pages${includeTrashed ? '?includeTrashed=true' : ''}`),
  getPage: (id: string) => request<PageDetail>(`/api/pages/${id}`),
  createPage: (data: Partial<PageMeta> & { blocks?: Partial<PageBlock>[] }) =>
    request<PageDetail>('/api/pages', { method: 'POST', body: JSON.stringify(data) }),
  updatePage: (id: string, patch: Partial<PageMeta>) =>
    request<PageMeta>(`/api/pages/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  saveBlocks: (id: string, blocks: PageBlock[]) =>
    request<PageDetail>(`/api/pages/${id}/blocks`, {
      method: 'PUT',
      body: JSON.stringify({ blocks }),
    }),
  getPageCanvas: (id: string) => request<PageCanvasData>(`/api/pages/${id}/canvas`),
  savePageCanvas: (id: string, data: PageCanvasData) =>
    request<PageCanvasData>(`/api/pages/${id}/canvas`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  listComments: (pageId: string) => request<PageComment[]>(`/api/pages/${pageId}/comments`),
  createComment: (pageId: string, data: { blockId?: string | null; author?: string; content: string }) =>
    request<PageComment>(`/api/pages/${pageId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateComment: (commentId: string, patch: Partial<PageComment>) =>
    request<PageComment>(`/api/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteComment: (commentId: string) =>
    request<{ ok: boolean }>(`/api/comments/${commentId}`, { method: 'DELETE' }),
  getMcpInfo: () =>
    request<{
      running?: boolean;
      port?: number;
      httpUrl?: string;
      sseUrl?: string;
      healthUrl?: string;
      tools?: Array<{ name: string; description: string }>;
      error?: string | null;
      mcpScript: string;
      dataDir: string;
      nodeCommand: string;
      exists: boolean;
    }>('/api/mcp-info'),
  deletePage: (id: string, permanent = false) =>
    request<{ ok: boolean }>(`/api/pages/${id}${permanent ? '?permanent=true' : ''}`, {
      method: 'DELETE',
    }),

  // Tasks
  listTasks: () => request<TaskItem[]>('/api/tasks'),
  createTask: (data: Partial<TaskItem>) =>
    request<TaskItem>('/api/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id: string, patch: Partial<TaskItem>) =>
    request<TaskItem>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteTask: (id: string) =>
    request<{ ok: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Media Vault & Embed Resolver
  listMedia: () => request<MediaItem[]>('/api/media'),
  getMedia: (id: string) => request<MediaItem>(`/api/media/${id}`),
  resolveAndSaveMedia: (payload: {
    url: string;
    collection?: string;
    status?: MediaStatus;
    tags?: string[];
    pageId?: string | null;
  }) =>
    request<{ resolved: Partial<MediaItem>; mediaItem: MediaItem }>('/api/resolve-embed', {
      method: 'POST',
      body: JSON.stringify({ ...payload, save: true }),
    }),
  updateMedia: (id: string, patch: Partial<MediaItem>) =>
    request<MediaItem>(`/api/media/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  refreshMedia: (id: string) =>
    request<MediaItem>(`/api/media/${id}/refresh`, { method: 'POST' }),
  deleteMedia: (id: string) =>
    request<{ ok: boolean }>(`/api/media/${id}`, { method: 'DELETE' }),
  uploadFile: (file: File, opts?: { title?: string; collection?: string; pageId?: string | null }) => {
    const fd = new FormData();
    fd.append('file', file);
    if (opts?.title) fd.append('title', opts.title);
    if (opts?.collection) fd.append('collection', opts.collection);
    if (opts?.pageId) fd.append('pageId', opts.pageId);
    return request<{ url: string; mediaItem: MediaItem }>('/api/upload', {
      method: 'POST',
      body: fd,
    });
  },

  // Settings & Backup
  getSettings: () => request<WorkspaceSettings>('/api/settings'),
  saveSettings: (patch: Partial<WorkspaceSettings>) =>
    request<WorkspaceSettings>('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
  exportWorkspace: () => request<Record<string, unknown>>('/api/workspace/export'),
  importWorkspace: (payload: unknown) =>
    request<{ ok: boolean; counts: { pages: number; tasks: number; mediaItems: number } }>(
      '/api/workspace/import',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Ont Ai
  getAiStatus: () =>
    request<{
      keys: Record<AiProvider, AiKeyStatus>;
      models: AiModelInfo[];
      settings: WorkspaceSettings;
    }>('/api/ai/status'),
  updateAiKeys: (keys: Partial<Record<AiProvider, string>>) =>
    request<{ ok: boolean; keys: Record<AiProvider, AiKeyStatus> }>('/api/ai/keys', {
      method: 'PATCH',
      body: JSON.stringify(keys),
    }),
  refreshAiModels: () =>
    request<{
      ok: boolean;
      results: Record<AiProvider, { ok: boolean; count: number; freeChatCount?: number; error?: string }>;
      models: AiModelInfo[];
      keys: Record<AiProvider, AiKeyStatus>;
    }>('/api/ai/models/refresh', { method: 'POST' }),
  listAiChats: () => request<AiChatSummary[]>('/api/ai/chats'),
  createAiChat: (title?: string) =>
    request<AiChatSummary>('/api/ai/chats', { method: 'POST', body: JSON.stringify({ title }) }),
  getAiMessages: (chatId: string) => request<AiMessage[]>(`/api/ai/chats/${chatId}/messages`),
  deleteAiChat: (chatId: string) =>
    request<{ ok: boolean }>(`/api/ai/chats/${chatId}`, { method: 'DELETE' }),
  parseAiAttachment: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<AiAttachment>('/api/ai/parse-attachment', {
      method: 'POST',
      body: fd,
    });
  },
  sendAiChat: (payload: {
    chatId?: string | null;
    message: string;
    contextText?: string;
    attachments?: AiAttachment[];
    selectedModel?: string;
    autoFreeOnly?: boolean;
  }) =>
    request<{
      chatId: string;
      userMessage: AiMessage;
      assistantMessage: AiMessage;
    }>('/api/ai/chat', { method: 'POST', body: JSON.stringify(payload) }),
  generateAiVisual: (payload: {
    chatId?: string | null;
    prompt: string;
    contextText?: string;
    attachments?: AiAttachment[];
    options?: Record<string, unknown>;
    selectedModel?: string;
    autoFreeOnly?: boolean;
  }) =>
    request<{
      chatId: string;
      userMessage: AiMessage;
      assistantMessage: AiMessage;
    }>('/api/ai/generate-visual', { method: 'POST', body: JSON.stringify(payload) }),
  generateAiDeck: (payload: {
    chatId?: string | null;
    prompt: string;
    contextText?: string;
    attachments?: AiAttachment[];
    options?: Record<string, unknown>;
    selectedModel?: string;
    autoFreeOnly?: boolean;
  }) =>
    request<{
      chatId: string;
      userMessage: AiMessage;
      assistantMessage: AiMessage;
    }>('/api/ai/generate-deck', { method: 'POST', body: JSON.stringify(payload) }),
  refineAiArtifact: (payload: {
    mode: 'visual' | 'deck';
    currentSpec: unknown;
    instruction: string;
    selectedModel?: string;
    autoFreeOnly?: boolean;
  }) =>
    request<{
      artifact: { kind: 'visual' | 'deck'; data: unknown };
      modelName: string;
      latencyMs: number;
      modeUsed: 'ai' | 'instant';
    }>('/api/ai/refine', { method: 'POST', body: JSON.stringify(payload) }),
  generateVideoChapters: (payload: { item: MediaItem }) =>
    request<{
      chapters: Array<{ timestampSec: number; text: string }>;
      source: 'description' | 'ai' | 'auto';
    }>('/api/ai/chapters', { method: 'POST', body: JSON.stringify(payload) }),
};

type ApiShape = typeof serverApi;

// Automatically uses Express+SQLite backend (desktop/local) or browser localStorage fallback (Firebase static Hosting)
export const api: ApiShape = new Proxy(serverApi, {
  get(target, prop: keyof ApiShape) {
    const serverFn = target[prop] as (...args: unknown[]) => Promise<unknown>;
    const localFn = (localFallbackApi as Record<string, unknown>)[prop as string] as
      | ((...args: unknown[]) => Promise<unknown>)
      | undefined;
    return async (...args: unknown[]) => {
      const mode = await detectBackend();
      if (mode === 'local' && typeof localFn === 'function') {
        return localFn(...args);
      }
      return serverFn(...args);
    };
  },
});
