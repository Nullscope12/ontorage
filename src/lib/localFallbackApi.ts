import type {
  AiChatSummary,
  AiKeyStatus,
  AiMessage,
  AiModelInfo,
  AiProvider,
  MediaItem,
  MediaStatus,
  PageBlock,
  PageCanvasData,
  PageComment,
  PageDetail,
  PageMeta,
  TaskItem,
  WorkspaceSettings,
} from '../types';
import { makeId } from './platforms';

const KEY_PAGES = 'ontorage:web:pages';
const KEY_BLOCKS = 'ontorage:web:blocks';
const KEY_CANVAS = 'ontorage:web:canvas';
const KEY_TASKS = 'ontorage:web:tasks';
const KEY_MEDIA = 'ontorage:web:media';
const KEY_SETTINGS = 'ontorage:web:settings';

const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  xPreferDirect: true,
  useMediaProxy: false,
  xEmbedTheme: 'dark',
  autoConvertPaste: false,
  aiBubbleEnabled: true,
  aiSelectedModel: 'auto',
  aiAutoFreeOnly: true,
  workspaceFont: 'sans',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

function seedLocalIfNeeded() {
  if (localStorage.getItem(KEY_PAGES)) return;
  const now = new Date().toISOString();
  const sampleYt: MediaItem = {
    id: 'med_web_yt',
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    canonicalUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    platform: 'youtube',
    title: 'Big Buck Bunny 60fps 4K — Blender Open Movie',
    authorName: 'Blender',
    authorHandle: '@BlenderOfficial',
    authorAvatar: '',
    textContent: 'Inline YouTube playback inside the hosted web edition of Ontorage.',
    thumbnailUrl: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    videoUrl: '',
    mediaUrls: [],
    embedUrl: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0&modestbranding=1',
    embedId: 'aqz-KE-bpKQ',
    aspectRatio: '16:9',
    durationSec: null,
    stats: {},
    status: 'reference',
    collection: 'Inspiration',
    tags: ['demo'],
    notes: [],
    isFavorite: true,
    isLocalUpload: false,
    pageId: 'pg_web_welcome',
    resolvedAt: now,
    resolverMode: 'iframe',
    meta: { source: 'web-seed' },
    createdAt: now,
    updatedAt: now,
  };

  const pages: PageMeta[] = [
    {
      id: 'pg_web_welcome',
      parentId: null,
      title: 'Welcome to Ontorage',
      icon: 'sparkles',
      cover: 'cover-aurora',
      isFavorite: true,
      isTrashed: false,
      sortOrder: 0,
      fontStyle: 'sans',
      fullWidth: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pg_web_weekly',
      parentId: null,
      title: 'Weekly Planning Hub',
      icon: 'calendar',
      cover: 'cover-graphite',
      isFavorite: true,
      isTrashed: false,
      sortOrder: 1,
      fontStyle: 'sans',
      fullWidth: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const blocks: Record<string, PageBlock[]> = {
    pg_web_welcome: [
      {
        id: makeId('blk'),
        pageId: 'pg_web_welcome',
        type: 'callout',
        content:
          'Running in browser-local web mode (Firebase Hosting). Your pages, tables, tasks, and Free Write diagrams save locally in this browser. Install the Windows desktop app for SQLite storage, direct X.com MP4 streaming, local video uploads, and Ont Ai.',
        props: { icon: 'sparkles', color: 'amber' },
        sortOrder: 0,
      },
      {
        id: makeId('blk'),
        pageId: 'pg_web_welcome',
        type: 'paragraph',
        content: "Type '/' for tables, columns, headings, /link embeds, TOC, or toggle Free Write beside the page title!",
        props: {},
        sortOrder: 1,
      },
      {
        id: makeId('blk'),
        pageId: 'pg_web_welcome',
        type: 'embed',
        content: 'Inline playable YouTube embed demo.',
        props: { mediaId: 'med_web_yt', width: 'wide' },
        sortOrder: 2,
      },
    ],
    pg_web_weekly: [
      {
        id: makeId('blk'),
        pageId: 'pg_web_weekly',
        type: 'board_ref',
        content: '',
        props: { view: 'kanban' },
        sortOrder: 0,
      },
    ],
  };

  const tasks: TaskItem[] = [
    {
      id: makeId('tsk'),
      title: 'Try /table and /columns inside a page',
      description: 'Press / anywhere in the editor to insert Notion blocks.',
      status: 'todo',
      priority: 'high',
      tags: ['demo'],
      dueDate: now.slice(0, 10),
      pageId: 'pg_web_welcome',
      mediaId: null,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: makeId('tsk'),
      title: 'Toggle Free Write dot-grid canvas',
      description: 'Draw flowcharts with bendable arrows and vector shapes.',
      status: 'in_progress',
      priority: 'medium',
      tags: ['canvas'],
      dueDate: now.slice(0, 10),
      pageId: 'pg_web_welcome',
      mediaId: null,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  saveJson(KEY_PAGES, pages);
  saveJson(KEY_BLOCKS, blocks);
  saveJson(KEY_CANVAS, {});
  saveJson(KEY_TASKS, tasks);
  saveJson(KEY_MEDIA, [sampleYt]);
  saveJson(KEY_SETTINGS, DEFAULT_SETTINGS);
}

function resolveClientSideUrl(rawUrl: string): Partial<MediaItem> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return { url: rawUrl, canonicalUrl: rawUrl, platform: 'web', title: rawUrl, resolverMode: 'card' };
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com' || host === 'fxtwitter.com' || host === 'vxtwitter.com') {
    const m = u.pathname.match(/status(?:es)?\/(\d+)/i);
    if (m) {
      return {
        url: rawUrl,
        canonicalUrl: `https://x.com/i/status/${m[1]}`,
        platform: 'x',
        embedId: m[1],
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${m[1]}&dnt=true&lang=en`,
        title: `X Post #${m[1].slice(-6)}`,
        resolverMode: 'iframe',
        aspectRatio: '16:9',
        meta: { source: 'client-iframe' },
      };
    }
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    let vid = '';
    let isShort = false;
    if (host === 'youtu.be') vid = u.pathname.split('/').filter(Boolean)[0] || '';
    else if (u.pathname.startsWith('/shorts/')) { vid = u.pathname.split('/')[2] || ''; isShort = true; }
    else vid = u.searchParams.get('v') || '';
    if (vid) {
      return {
        url: rawUrl,
        canonicalUrl: `https://www.youtube.com/watch?v=${vid}`,
        platform: 'youtube',
        embedId: vid,
        embedUrl: `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1`,
        thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        title: 'YouTube Video',
        aspectRatio: isShort ? '9:16' : '16:9',
        resolverMode: 'iframe',
        meta: { source: 'client-iframe', isShort },
      };
    }
  }

  if (host.endsWith('tiktok.com')) {
    const m = u.pathname.match(/\/video\/(\d+)/);
    if (m) {
      return {
        url: rawUrl,
        canonicalUrl: rawUrl,
        platform: 'tiktok',
        embedId: m[1],
        embedUrl: `https://www.tiktok.com/embed/v2/${m[1]}`,
        title: 'TikTok Video',
        aspectRatio: '9:16',
        resolverMode: 'iframe',
      };
    }
  }

  if (host === 'instagram.com') {
    const m = u.pathname.match(/\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
    if (m) {
      const type = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
      return {
        url: rawUrl,
        canonicalUrl: `https://www.instagram.com/${type}/${m[2]}/`,
        platform: 'instagram',
        embedId: m[2],
        embedUrl: `https://www.instagram.com/${type}/${m[2]}/embed/captioned/`,
        title: type === 'reel' ? 'Instagram Reel' : 'Instagram Post',
        aspectRatio: type === 'reel' ? '9:16' : '4:5',
        resolverMode: 'iframe',
      };
    }
  }

  if (host === 'vimeo.com') {
    const m = u.pathname.match(/\/(\d+)/);
    if (m) {
      return {
        url: rawUrl,
        canonicalUrl: rawUrl,
        platform: 'vimeo',
        embedId: m[1],
        embedUrl: `https://player.vimeo.com/video/${m[1]}`,
        title: 'Vimeo Video',
        aspectRatio: '16:9',
        resolverMode: 'iframe',
      };
    }
  }

  if (/\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(u.pathname)) {
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'direct_video',
      videoUrl: rawUrl,
      title: decodeURIComponent(u.pathname.split('/').pop() || host),
      aspectRatio: '16:9',
      resolverMode: 'direct',
    };
  }

  return {
    url: rawUrl,
    canonicalUrl: rawUrl,
    platform: 'web',
    title: host,
    authorName: host,
    resolverMode: 'card',
    meta: { siteName: host },
  };
}

export const localFallbackApi = {
  listPages: async (includeTrashed = false): Promise<PageMeta[]> => {
    seedLocalIfNeeded();
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    return includeTrashed ? pages : pages.filter((p) => !p.isTrashed);
  },
  getPage: async (id: string): Promise<PageDetail> => {
    seedLocalIfNeeded();
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    const meta = pages.find((p) => p.id === id);
    if (!meta) throw new Error('Page not found');
    const allBlocks = loadJson<Record<string, PageBlock[]>>(KEY_BLOCKS, {});
    return { ...meta, blocks: allBlocks[id] || [] };
  },
  createPage: async (data: Partial<PageMeta> & { blocks?: Partial<PageBlock>[] }): Promise<PageDetail> => {
    seedLocalIfNeeded();
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    const allBlocks = loadJson<Record<string, PageBlock[]>>(KEY_BLOCKS, {});
    const now = new Date().toISOString();
    const id = data.id || makeId('pg');
    const meta: PageMeta = {
      id,
      parentId: data.parentId || null,
      title: data.title || 'Untitled',
      icon: data.icon || 'file',
      cover: data.cover || null,
      isFavorite: Boolean(data.isFavorite),
      isTrashed: false,
      sortOrder: pages.length,
      fontStyle: data.fontStyle || 'sans',
      fullWidth: Boolean(data.fullWidth),
      createdAt: now,
      updatedAt: now,
    };
    const blocks: PageBlock[] = (data.blocks || [{ type: 'paragraph', content: '', props: {} }]).map((b, i) => ({
      id: b.id || makeId('blk'),
      pageId: id,
      type: b.type || 'paragraph',
      content: b.content || '',
      props: b.props || {},
      sortOrder: i,
    }));
    saveJson(KEY_PAGES, [...pages, meta]);
    saveJson(KEY_BLOCKS, { ...allBlocks, [id]: blocks });
    return { ...meta, blocks };
  },
  updatePage: async (id: string, patch: Partial<PageMeta>): Promise<PageMeta> => {
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    const now = new Date().toISOString();
    const next = pages.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p));
    saveJson(KEY_PAGES, next);
    return next.find((p) => p.id === id)!;
  },
  saveBlocks: async (id: string, blocks: PageBlock[]): Promise<PageDetail> => {
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    const allBlocks = loadJson<Record<string, PageBlock[]>>(KEY_BLOCKS, {});
    const now = new Date().toISOString();
    const nextPages = pages.map((p) => (p.id === id ? { ...p, updatedAt: now } : p));
    saveJson(KEY_PAGES, nextPages);
    saveJson(KEY_BLOCKS, { ...allBlocks, [id]: blocks });
    return { ...nextPages.find((p) => p.id === id)!, blocks };
  },
  getPageCanvas: async (id: string): Promise<PageCanvasData> => {
    const map = loadJson<Record<string, PageCanvasData>>(KEY_CANVAS, {});
    return map[id] || { nodes: [], edges: [], strokes: [], showDotGrid: true };
  },
  savePageCanvas: async (id: string, data: PageCanvasData): Promise<PageCanvasData> => {
    const map = loadJson<Record<string, PageCanvasData>>(KEY_CANVAS, {});
    const saved = { ...data, updatedAt: new Date().toISOString() };
    saveJson(KEY_CANVAS, { ...map, [id]: saved });
    return saved;
  },
  listComments: async (pageId: string): Promise<PageComment[]> => {
    const map = loadJson<Record<string, PageComment[]>>('ontorage:web:comments', {});
    return map[pageId] || [];
  },
  createComment: async (pageId: string, data: { blockId?: string | null; author?: string; content: string }): Promise<PageComment> => {
    const map = loadJson<Record<string, PageComment[]>>('ontorage:web:comments', {});
    const now = new Date().toISOString();
    const created: PageComment = {
      id: makeId('cmt'),
      pageId,
      blockId: data.blockId || null,
      author: data.author || 'You',
      content: data.content,
      resolved: false,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    saveJson('ontorage:web:comments', { ...map, [pageId]: [...(map[pageId] || []), created] });
    return created;
  },
  updateComment: async (commentId: string, patch: Partial<PageComment>): Promise<PageComment> => {
    const map = loadJson<Record<string, PageComment[]>>('ontorage:web:comments', {});
    let found: PageComment | null = null;
    for (const pid of Object.keys(map)) {
      map[pid] = map[pid].map((c) => {
        if (c.id === commentId) {
          found = { ...c, ...patch, updatedAt: new Date().toISOString() };
          return found;
        }
        return c;
      });
    }
    saveJson('ontorage:web:comments', map);
    return found!;
  },
  deleteComment: async (commentId: string) => {
    const map = loadJson<Record<string, PageComment[]>>('ontorage:web:comments', {});
    for (const pid of Object.keys(map)) {
      map[pid] = map[pid].filter((c) => c.id !== commentId);
    }
    saveJson('ontorage:web:comments', map);
    return { ok: true };
  },
  getMcpInfo: async () => ({
    mcpScript: 'mcp/ontorage-mcp.mjs',
    dataDir: '%APPDATA%\\Ontorage\\data',
    nodeCommand: 'node',
    exists: false,
  }),
  deletePage: async (id: string, permanent = false) => {
    const pages = loadJson<PageMeta[]>(KEY_PAGES, []);
    if (!permanent) {
      saveJson(
        KEY_PAGES,
        pages.map((p) => (p.id === id || p.parentId === id ? { ...p, isTrashed: true } : p))
      );
      return { ok: true };
    }
    saveJson(KEY_PAGES, pages.filter((p) => p.id !== id));
    const allBlocks = loadJson<Record<string, PageBlock[]>>(KEY_BLOCKS, {});
    delete allBlocks[id];
    saveJson(KEY_BLOCKS, allBlocks);
    return { ok: true };
  },
  listTasks: async (): Promise<TaskItem[]> => {
    seedLocalIfNeeded();
    return loadJson<TaskItem[]>(KEY_TASKS, []);
  },
  createTask: async (data: Partial<TaskItem>): Promise<TaskItem> => {
    const tasks = loadJson<TaskItem[]>(KEY_TASKS, []);
    const now = new Date().toISOString();
    const created: TaskItem = {
      id: makeId('tsk'),
      title: data.title || 'New task',
      description: data.description || '',
      status: data.status || 'todo',
      priority: data.priority || 'medium',
      tags: data.tags || [],
      dueDate: data.dueDate || null,
      pageId: data.pageId || null,
      mediaId: data.mediaId || null,
      sortOrder: tasks.length,
      createdAt: now,
      updatedAt: now,
    };
    saveJson(KEY_TASKS, [...tasks, created]);
    return created;
  },
  updateTask: async (id: string, patch: Partial<TaskItem>): Promise<TaskItem> => {
    const tasks = loadJson<TaskItem[]>(KEY_TASKS, []);
    const next = tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t));
    saveJson(KEY_TASKS, next);
    return next.find((t) => t.id === id)!;
  },
  deleteTask: async (id: string) => {
    saveJson(KEY_TASKS, loadJson<TaskItem[]>(KEY_TASKS, []).filter((t) => t.id !== id));
    return { ok: true };
  },
  listMedia: async (): Promise<MediaItem[]> => {
    seedLocalIfNeeded();
    return loadJson<MediaItem[]>(KEY_MEDIA, []);
  },
  getMedia: async (id: string): Promise<MediaItem> => {
    const m = loadJson<MediaItem[]>(KEY_MEDIA, []).find((x) => x.id === id);
    if (!m) throw new Error('Media not found');
    return m;
  },
  resolveAndSaveMedia: async (payload: {
    url: string;
    collection?: string;
    status?: MediaStatus;
    tags?: string[];
    pageId?: string | null;
  }) => {
    const items = loadJson<MediaItem[]>(KEY_MEDIA, []);
    const existing = items.find((m) => m.url === payload.url || m.canonicalUrl === payload.url);
    if (existing) return { resolved: existing, mediaItem: existing };
    const r = resolveClientSideUrl(payload.url);
    const now = new Date().toISOString();
    const saved: MediaItem = {
      id: makeId('med'),
      url: payload.url,
      canonicalUrl: r.canonicalUrl || payload.url,
      platform: r.platform || 'web',
      title: r.title || payload.url,
      authorName: r.authorName || '',
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: r.thumbnailUrl || '',
      videoUrl: r.videoUrl || '',
      mediaUrls: [],
      embedUrl: r.embedUrl || '',
      embedId: r.embedId || '',
      aspectRatio: r.aspectRatio || '16:9',
      durationSec: null,
      stats: {},
      status: payload.status || 'inbox',
      collection: payload.collection || 'General',
      tags: payload.tags || [],
      notes: [],
      isFavorite: false,
      isLocalUpload: false,
      pageId: payload.pageId || null,
      resolvedAt: now,
      resolverMode: r.resolverMode || 'iframe',
      meta: r.meta || {},
      createdAt: now,
      updatedAt: now,
    };
    saveJson(KEY_MEDIA, [saved, ...items]);
    return { resolved: r, mediaItem: saved };
  },
  updateMedia: async (id: string, patch: Partial<MediaItem>): Promise<MediaItem> => {
    const items = loadJson<MediaItem[]>(KEY_MEDIA, []);
    const next = items.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m));
    saveJson(KEY_MEDIA, next);
    return next.find((m) => m.id === id)!;
  },
  refreshMedia: async (id: string): Promise<MediaItem> => {
    return loadJson<MediaItem[]>(KEY_MEDIA, []).find((m) => m.id === id)!;
  },
  deleteMedia: async (id: string) => {
    saveJson(KEY_MEDIA, loadJson<MediaItem[]>(KEY_MEDIA, []).filter((m) => m.id !== id));
    return { ok: true };
  },
  uploadFile: async (file: File) => {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    const now = new Date().toISOString();
    const isImg = file.type.startsWith('image/');
    const saved: MediaItem = {
      id: makeId('med'),
      url: dataUrl,
      canonicalUrl: dataUrl,
      platform: isImg ? 'direct_image' : 'upload',
      title: file.name,
      authorName: 'Local Browser',
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: isImg ? dataUrl : '',
      videoUrl: isImg ? '' : dataUrl,
      mediaUrls: isImg ? [{ type: 'image', url: dataUrl }] : [],
      embedUrl: '',
      embedId: '',
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      status: 'inbox',
      collection: 'Uploads',
      tags: [],
      notes: [],
      isFavorite: false,
      isLocalUpload: true,
      pageId: null,
      resolvedAt: now,
      resolverMode: 'direct',
      meta: {},
      createdAt: now,
      updatedAt: now,
    };
    const items = loadJson<MediaItem[]>(KEY_MEDIA, []);
    saveJson(KEY_MEDIA, [saved, ...items]);
    return { url: dataUrl, mediaItem: saved };
  },
  getSettings: async (): Promise<WorkspaceSettings> => {
    return { ...DEFAULT_SETTINGS, ...loadJson<Partial<WorkspaceSettings>>(KEY_SETTINGS, {}) };
  },
  saveSettings: async (patch: Partial<WorkspaceSettings>): Promise<WorkspaceSettings> => {
    const next = { ...DEFAULT_SETTINGS, ...loadJson<Partial<WorkspaceSettings>>(KEY_SETTINGS, {}), ...patch };
    saveJson(KEY_SETTINGS, next);
    return next;
  },
  exportWorkspace: async () => ({
    version: 1,
    pages: loadJson(KEY_PAGES, []),
    blocks: loadJson(KEY_BLOCKS, {}),
    tasks: loadJson(KEY_TASKS, []),
    mediaItems: loadJson(KEY_MEDIA, []),
    settings: loadJson(KEY_SETTINGS, DEFAULT_SETTINGS),
  }),
  importWorkspace: async () => ({ ok: true, counts: { pages: 0, tasks: 0, mediaItems: 0 } }),
  getAiStatus: async () => ({
    keys: {
      gemini: { provider: 'gemini', hasKey: false, maskedKey: '' },
      openrouter: { provider: 'openrouter', hasKey: false, maskedKey: '' },
      nvidia: { provider: 'nvidia', hasKey: false, maskedKey: '' },
      openai: { provider: 'openai', hasKey: false, maskedKey: '' },
    } as Record<AiProvider, AiKeyStatus>,
    models: [] as AiModelInfo[],
    settings: { ...DEFAULT_SETTINGS, ...loadJson<Partial<WorkspaceSettings>>(KEY_SETTINGS, {}) },
  }),
  updateAiKeys: async () => ({
    ok: true,
    keys: {
      gemini: { provider: 'gemini', hasKey: false, maskedKey: '' },
      openrouter: { provider: 'openrouter', hasKey: false, maskedKey: '' },
      nvidia: { provider: 'nvidia', hasKey: false, maskedKey: '' },
      openai: { provider: 'openai', hasKey: false, maskedKey: '' },
    } as Record<AiProvider, AiKeyStatus>,
  }),
  refreshAiModels: async () => ({
    ok: true,
    results: {
      gemini: { ok: false, count: 0, error: 'Use Ontorage Windows app for Ont Ai' },
      openrouter: { ok: false, count: 0, error: 'Use Ontorage Windows app for Ont Ai' },
      nvidia: { ok: false, count: 0, error: 'Use Ontorage Windows app for Ont Ai' },
      openai: { ok: false, count: 0, error: 'Use Ontorage Windows app for Ont Ai' },
    } as Record<AiProvider, { ok: boolean; count: number; freeChatCount?: number; error?: string }>,
    models: [] as AiModelInfo[],
    keys: {
      gemini: { provider: 'gemini', hasKey: false, maskedKey: '' },
      openrouter: { provider: 'openrouter', hasKey: false, maskedKey: '' },
      nvidia: { provider: 'nvidia', hasKey: false, maskedKey: '' },
      openai: { provider: 'openai', hasKey: false, maskedKey: '' },
    } as Record<AiProvider, AiKeyStatus>,
  }),
  listAiChats: async (): Promise<AiChatSummary[]> => [],
  createAiChat: async (title = 'New chat'): Promise<AiChatSummary> => ({
    id: makeId('chat'),
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }),
  getAiMessages: async (): Promise<AiMessage[]> => [],
  deleteAiChat: async () => ({ ok: true }),
  parseAiAttachment: async () => {
    throw new Error('Attachment parsing requires the Ontorage desktop app or local server.');
  },
  sendAiChat: async () => {
    throw new Error('Ont Ai requires the Ontorage Windows desktop app or local server (API keys stay private on your PC, not on Firebase Hosting).');
  },
  generateAiVisual: async () => {
    throw new Error('Ont Ai visual generation requires the Ontorage desktop app or local server.');
  },
  generateAiDeck: async () => {
    throw new Error('Ont Ai slide deck generation requires the Ontorage desktop app or local server.');
  },
};
