import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.ONTORAGE_DATA_DIR
  ? path.resolve(process.env.ONTORAGE_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'ontorage.db');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function nowIso() {
  return new Date().toISOString();
}

function dateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS pages (
    id TEXT PRIMARY KEY,
    parent_id TEXT NULL,
    title TEXT NOT NULL DEFAULT 'Untitled',
    icon TEXT NOT NULL DEFAULT 'file',
    cover TEXT NULL,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_trashed INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    font_style TEXT NOT NULL DEFAULT 'sans',
    full_width INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS blocks (
    id TEXT PRIMARY KEY,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'paragraph',
    content TEXT NOT NULL DEFAULT '',
    props_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_blocks_page ON blocks(page_id, sort_order);

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'todo',
    priority TEXT NOT NULL DEFAULT 'medium',
    tags_json TEXT NOT NULL DEFAULT '[]',
    due_date TEXT NULL,
    page_id TEXT NULL,
    media_id TEXT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status, sort_order);

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    canonical_url TEXT NULL,
    platform TEXT NOT NULL DEFAULT 'web',
    title TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL DEFAULT '',
    author_handle TEXT NOT NULL DEFAULT '',
    author_avatar TEXT NOT NULL DEFAULT '',
    text_content TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL DEFAULT '',
    media_urls_json TEXT NOT NULL DEFAULT '[]',
    embed_url TEXT NOT NULL DEFAULT '',
    embed_id TEXT NOT NULL DEFAULT '',
    aspect_ratio TEXT NOT NULL DEFAULT '16:9',
    duration_sec REAL NULL,
    stats_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'inbox',
    collection TEXT NOT NULL DEFAULT 'General',
    tags_json TEXT NOT NULL DEFAULT '[]',
    notes_json TEXT NOT NULL DEFAULT '[]',
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_local_upload INTEGER NOT NULL DEFAULT 0,
    page_id TEXT NULL,
    resolved_at TEXT NULL,
    resolver_mode TEXT NOT NULL DEFAULT 'auto',
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_media_platform ON media_items(platform, created_at);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_secrets (
    provider TEXT PRIMARY KEY,
    api_key TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_models_cache (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    model_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Chat',
    is_free INTEGER NOT NULL DEFAULT 1,
    is_chat_capable INTEGER NOT NULL DEFAULT 1,
    is_preferred INTEGER NOT NULL DEFAULT 0,
    context_length INTEGER NULL,
    quota_json TEXT NULL,
    meta_json TEXT NOT NULL DEFAULT '{}',
    fetched_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_models_provider ON ai_models_cache(provider);

  CREATE TABLE IF NOT EXISTS ai_usage (
    provider TEXT NOT NULL,
    model_id TEXT NOT NULL,
    day TEXT NOT NULL,
    requests INTEGER NOT NULL DEFAULT 0,
    failures INTEGER NOT NULL DEFAULT 0,
    cooldown_until TEXT NULL,
    last_latency_ms INTEGER NULL,
    last_error TEXT NULL,
    PRIMARY KEY (provider, model_id, day)
  );

  CREATE TABLE IF NOT EXISTS ai_chats (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'New chat',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL REFERENCES ai_chats(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    provider TEXT NULL,
    model_id TEXT NULL,
    model_name TEXT NULL,
    latency_ms INTEGER NULL,
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS page_canvas (
    page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
    data_json TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[],"strokes":[]}',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS page_comments (
    id TEXT PRIMARY KEY,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    block_id TEXT NULL,
    author TEXT NOT NULL DEFAULT 'You',
    content TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    replies_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_comments_page ON page_comments(page_id, created_at);

  CREATE INDEX IF NOT EXISTS idx_ai_messages_chat ON ai_messages(chat_id, created_at);
`);

function formatPage(row) {
  if (!row) return null;
  return {
    id: row.id,
    parentId: row.parent_id || null,
    title: row.title,
    icon: row.icon,
    cover: row.cover || null,
    isFavorite: Boolean(row.is_favorite),
    isTrashed: Boolean(row.is_trashed),
    sortOrder: row.sort_order,
    fontStyle: row.font_style || 'sans',
    fullWidth: Boolean(row.full_width),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatBlock(row) {
  return {
    id: row.id,
    pageId: row.page_id,
    type: row.type,
    content: row.content,
    props: parseJson(row.props_json, {}),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatTask(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    tags: parseJson(row.tags_json, []),
    dueDate: row.due_date || null,
    pageId: row.page_id || null,
    mediaId: row.media_id || null,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatMedia(row) {
  if (!row) return null;
  return {
    id: row.id,
    url: row.url,
    canonicalUrl: row.canonical_url || row.url,
    platform: row.platform,
    title: row.title,
    authorName: row.author_name,
    authorHandle: row.author_handle,
    authorAvatar: row.author_avatar,
    textContent: row.text_content,
    thumbnailUrl: row.thumbnail_url,
    videoUrl: row.video_url,
    mediaUrls: parseJson(row.media_urls_json, []),
    embedUrl: row.embed_url,
    embedId: row.embed_id,
    aspectRatio: row.aspect_ratio || '16:9',
    durationSec: row.duration_sec ?? null,
    stats: parseJson(row.stats_json, {}),
    status: row.status,
    collection: row.collection || 'General',
    tags: parseJson(row.tags_json, []),
    notes: parseJson(row.notes_json, []),
    isFavorite: Boolean(row.is_favorite),
    isLocalUpload: Boolean(row.is_local_upload),
    pageId: row.page_id || null,
    resolvedAt: row.resolved_at || null,
    resolverMode: row.resolver_mode || 'auto',
    meta: parseJson(row.meta_json, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  xPreferDirect: true,
  useMediaProxy: true,
  xEmbedTheme: 'dark',
  autoConvertPaste: false,
  aiBubbleEnabled: true,
  aiSelectedModel: 'auto',
  aiAutoFreeOnly: true,
  aiOpenAiBaseUrl: '',
  aiOpenAiModel: '',
  workspaceFont: 'sans',
};

export function getSettings() {
  const rows = db.prepare('SELECT key, value_json FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    out[r.key] = parseJson(r.value_json, out[r.key]);
  }
  return out;
}

export function saveSettings(patch = {}) {
  const stmt = db.prepare(
    'INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json'
  );
  for (const [k, v] of Object.entries(patch)) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, k)) {
      stmt.run(k, JSON.stringify(v));
    }
  }
  return getSettings();
}

export function listPages(includeTrashed = false) {
  const rows = includeTrashed
    ? db.prepare('SELECT * FROM pages ORDER BY sort_order ASC, updated_at DESC').all()
    : db
        .prepare('SELECT * FROM pages WHERE is_trashed = 0 ORDER BY sort_order ASC, updated_at DESC')
        .all();
  return rows.map(formatPage);
}

export function getPageWithBlocks(pageId) {
  const pageRow = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId);
  if (!pageRow) return null;
  const blockRows = db
    .prepare('SELECT * FROM blocks WHERE page_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(pageId);
  return {
    ...formatPage(pageRow),
    blocks: blockRows.map(formatBlock),
  };
}

export function createPage(input = {}) {
  const id = input.id || uid('pg');
  const ts = nowIso();
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM pages').get();
  const sortOrder = input.sortOrder ?? maxOrderRow.m + 1;

  db.prepare(
    `INSERT INTO pages (id, parent_id, title, icon, cover, is_favorite, is_trashed, sort_order, font_style, full_width, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.parentId || null,
    input.title || 'Untitled',
    input.icon || 'file',
    input.cover || null,
    input.isFavorite ? 1 : 0,
    sortOrder,
    input.fontStyle || 'sans',
    input.fullWidth ? 1 : 0,
    ts,
    ts
  );

  const initialBlocks =
    Array.isArray(input.blocks) && input.blocks.length > 0
      ? input.blocks
      : [{ id: uid('blk'), type: 'paragraph', content: '', props: {} }];
  replacePageBlocks(id, initialBlocks);
  return getPageWithBlocks(id);
}

export function updatePage(pageId, patch = {}) {
  const existing = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId);
  if (!existing) return null;
  const ts = nowIso();
  db.prepare(
    `UPDATE pages SET
      parent_id = ?,
      title = ?,
      icon = ?,
      cover = ?,
      is_favorite = ?,
      is_trashed = ?,
      sort_order = ?,
      font_style = ?,
      full_width = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.parentId !== undefined ? patch.parentId || null : existing.parent_id,
    patch.title !== undefined ? String(patch.title) : existing.title,
    patch.icon !== undefined ? String(patch.icon) : existing.icon,
    patch.cover !== undefined ? patch.cover || null : existing.cover,
    patch.isFavorite !== undefined ? (patch.isFavorite ? 1 : 0) : existing.is_favorite,
    patch.isTrashed !== undefined ? (patch.isTrashed ? 1 : 0) : existing.is_trashed,
    patch.sortOrder !== undefined ? Number(patch.sortOrder) : existing.sort_order,
    patch.fontStyle !== undefined ? String(patch.fontStyle) : existing.font_style,
    patch.fullWidth !== undefined ? (patch.fullWidth ? 1 : 0) : existing.full_width,
    ts,
    pageId
  );
  return formatPage(db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId));
}

export function deletePage(pageId, permanent = false) {
  if (!permanent) {
    // Also trash descendants
    const ts = nowIso();
    db.prepare('UPDATE pages SET is_trashed = 1, updated_at = ? WHERE id = ? OR parent_id = ?').run(
      ts,
      pageId,
      pageId
    );
    return { ok: true, permanent: false };
  }
  db.prepare('UPDATE pages SET parent_id = NULL WHERE parent_id = ?').run(pageId);
  db.prepare('DELETE FROM pages WHERE id = ?').run(pageId);
  return { ok: true, permanent: true };
}

export function getPageCanvas(pageId) {
  const row = db.prepare('SELECT data_json, updated_at FROM page_canvas WHERE page_id = ?').get(pageId);
  if (!row) {
    return { nodes: [], edges: [], strokes: [], paths: [], showDotGrid: true, updatedAt: null };
  }
  const parsed = parseJson(row.data_json, {});
  return {
    nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
    edges: Array.isArray(parsed.edges) ? parsed.edges : [],
    strokes: Array.isArray(parsed.strokes) ? parsed.strokes : [],
    paths: Array.isArray(parsed.paths) ? parsed.paths : [],
    showDotGrid: parsed.showDotGrid !== undefined ? Boolean(parsed.showDotGrid) : true,
    updatedAt: row.updated_at,
  };
}

export function savePageCanvas(pageId, data = {}) {
  const exists = db.prepare('SELECT id FROM pages WHERE id = ?').get(pageId);
  if (!exists) return null;
  const ts = nowIso();
  const payload = {
    nodes: Array.isArray(data.nodes) ? data.nodes : [],
    edges: Array.isArray(data.edges) ? data.edges : [],
    strokes: Array.isArray(data.strokes) ? data.strokes : [],
    paths: Array.isArray(data.paths) ? data.paths : [],
    showDotGrid: data.showDotGrid !== undefined ? Boolean(data.showDotGrid) : true,
  };
  db.prepare(
    `INSERT INTO page_canvas (page_id, data_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(page_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
  ).run(pageId, JSON.stringify(payload), ts);
  return { ...payload, updatedAt: ts };
}

function formatComment(row) {
  return {
    id: row.id,
    pageId: row.page_id,
    blockId: row.block_id || null,
    author: row.author || 'You',
    content: row.content,
    resolved: Boolean(row.resolved),
    replies: parseJson(row.replies_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPageComments(pageId) {
  return db
    .prepare('SELECT * FROM page_comments WHERE page_id = ? ORDER BY created_at ASC')
    .all(pageId)
    .map(formatComment);
}

export function createPageComment(pageId, input = {}) {
  const exists = db.prepare('SELECT id FROM pages WHERE id = ?').get(pageId);
  if (!exists) return null;
  const id = uid('cmt');
  const ts = nowIso();
  db.prepare(
    `INSERT INTO page_comments (id, page_id, block_id, author, content, resolved, replies_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, '[]', ?, ?)`
  ).run(
    id,
    pageId,
    input.blockId || null,
    String(input.author || 'You').slice(0, 60),
    String(input.content || '').trim(),
    ts,
    ts
  );
  return formatComment(db.prepare('SELECT * FROM page_comments WHERE id = ?').get(id));
}

export function updatePageComment(commentId, patch = {}) {
  const existing = db.prepare('SELECT * FROM page_comments WHERE id = ?').get(commentId);
  if (!existing) return null;
  const ts = nowIso();
  const nextReplies = Array.isArray(patch.replies)
    ? patch.replies
    : parseJson(existing.replies_json, []);
  db.prepare(
    `UPDATE page_comments SET content = ?, resolved = ?, replies_json = ?, updated_at = ? WHERE id = ?`
  ).run(
    patch.content !== undefined ? String(patch.content) : existing.content,
    patch.resolved !== undefined ? (patch.resolved ? 1 : 0) : existing.resolved,
    JSON.stringify(nextReplies),
    ts,
    commentId
  );
  return formatComment(db.prepare('SELECT * FROM page_comments WHERE id = ?').get(commentId));
}

export function deletePageComment(commentId) {
  db.prepare('DELETE FROM page_comments WHERE id = ?').run(commentId);
  return { ok: true };
}

export function searchWorkspace(rawQuery = '') {
  const q = String(rawQuery || '').trim().toLowerCase();
  const pages = listPages(false);
  const tasks = listTasks();
  const media = listMedia();
  if (!q) {
    return { pages: pages.slice(0, 10), tasks: tasks.slice(0, 10), media: media.slice(0, 10), blockMatches: [] };
  }
  const blockRows = db
    .prepare(
      `SELECT b.id, b.page_id, b.type, b.content, p.title AS page_title
       FROM blocks b JOIN pages p ON p.id = b.page_id
       WHERE p.is_trashed = 0 AND LOWER(b.content) LIKE ? LIMIT 25`
    )
    .all(`%${q}%`);
  return {
    pages: pages.filter((p) => p.title.toLowerCase().includes(q)),
    tasks: tasks.filter((t) => `${t.title} ${t.description} ${t.tags.join(' ')}`.toLowerCase().includes(q)),
    media: media.filter((m) => `${m.title} ${m.authorName} ${m.textContent} ${m.url}`.toLowerCase().includes(q)),
    blockMatches: blockRows.map((b) => ({
      blockId: b.id,
      pageId: b.page_id,
      pageTitle: b.page_title,
      type: b.type,
      snippet: b.content.slice(0, 140),
    })),
  };
}

export function replacePageBlocks(pageId, blocks = []) {
  const existing = db.prepare('SELECT id FROM pages WHERE id = ?').get(pageId);
  if (!existing) return null;
  const ts = nowIso();
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM blocks WHERE page_id = ?').run(pageId);
    const stmt = db.prepare(
      `INSERT INTO blocks (id, page_id, type, content, props_json, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    blocks.forEach((b, idx) => {
      stmt.run(
        b.id || uid('blk'),
        pageId,
        b.type || 'paragraph',
        b.content ?? '',
        JSON.stringify(b.props || {}),
        idx,
        b.createdAt || ts,
        ts
      );
    });
    db.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').run(ts, pageId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getPageWithBlocks(pageId);
}

export function listTasks() {
  return db
    .prepare('SELECT * FROM tasks ORDER BY sort_order ASC, updated_at DESC')
    .all()
    .map(formatTask);
}

export function createTask(input = {}) {
  const id = input.id || uid('tsk');
  const ts = nowIso();
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM tasks').get();
  db.prepare(
    `INSERT INTO tasks (id, title, description, status, priority, tags_json, due_date, page_id, media_id, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(input.title || 'New task').trim() || 'New task',
    String(input.description || ''),
    input.status || 'todo',
    input.priority || 'medium',
    JSON.stringify(Array.isArray(input.tags) ? input.tags : []),
    input.dueDate || null,
    input.pageId || null,
    input.mediaId || null,
    input.sortOrder ?? maxOrderRow.m + 1,
    ts,
    ts
  );
  return formatTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));
}

export function updateTask(taskId, patch = {}) {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) return null;
  const ts = nowIso();
  db.prepare(
    `UPDATE tasks SET
      title = ?,
      description = ?,
      status = ?,
      priority = ?,
      tags_json = ?,
      due_date = ?,
      page_id = ?,
      media_id = ?,
      sort_order = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.title !== undefined ? String(patch.title) : existing.title,
    patch.description !== undefined ? String(patch.description) : existing.description,
    patch.status !== undefined ? String(patch.status) : existing.status,
    patch.priority !== undefined ? String(patch.priority) : existing.priority,
    patch.tags !== undefined ? JSON.stringify(patch.tags) : existing.tags_json,
    patch.dueDate !== undefined ? patch.dueDate || null : existing.due_date,
    patch.pageId !== undefined ? patch.pageId || null : existing.page_id,
    patch.mediaId !== undefined ? patch.mediaId || null : existing.media_id,
    patch.sortOrder !== undefined ? Number(patch.sortOrder) : existing.sort_order,
    ts,
    taskId
  );
  return formatTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId));
}

export function deleteTask(taskId) {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
  return { ok: true };
}

export function listMedia() {
  return db
    .prepare('SELECT * FROM media_items ORDER BY is_favorite DESC, created_at DESC')
    .all()
    .map(formatMedia);
}

export function getMedia(mediaId) {
  return formatMedia(db.prepare('SELECT * FROM media_items WHERE id = ?').get(mediaId));
}

export function findMediaByUrl(rawUrl, canonicalUrl) {
  const candidates = [rawUrl, canonicalUrl].filter(Boolean);
  for (const u of candidates) {
    const row = db
      .prepare('SELECT * FROM media_items WHERE canonical_url = ? OR url = ? LIMIT 1')
      .get(u, u);
    if (row) return formatMedia(row);
  }
  return null;
}

export function createMedia(input = {}) {
  const id = input.id || uid('med');
  const ts = nowIso();
  db.prepare(
    `INSERT INTO media_items (
      id, url, canonical_url, platform, title, author_name, author_handle, author_avatar,
      text_content, thumbnail_url, video_url, media_urls_json, embed_url, embed_id,
      aspect_ratio, duration_sec, stats_json, status, collection, tags_json, notes_json,
      is_favorite, is_local_upload, page_id, resolved_at, resolver_mode, meta_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(input.url || ''),
    input.canonicalUrl || input.url || '',
    input.platform || 'web',
    String(input.title || ''),
    String(input.authorName || ''),
    String(input.authorHandle || ''),
    String(input.authorAvatar || ''),
    String(input.textContent || ''),
    String(input.thumbnailUrl || ''),
    String(input.videoUrl || ''),
    JSON.stringify(Array.isArray(input.mediaUrls) ? input.mediaUrls : []),
    String(input.embedUrl || ''),
    String(input.embedId || ''),
    input.aspectRatio || '16:9',
    input.durationSec ?? null,
    JSON.stringify(input.stats || {}),
    input.status || 'inbox',
    input.collection || 'General',
    JSON.stringify(Array.isArray(input.tags) ? input.tags : []),
    JSON.stringify(Array.isArray(input.notes) ? input.notes : []),
    input.isFavorite ? 1 : 0,
    input.isLocalUpload ? 1 : 0,
    input.pageId || null,
    input.resolvedAt || ts,
    input.resolverMode || 'auto',
    JSON.stringify(input.meta || {}),
    ts,
    ts
  );
  return getMedia(id);
}

export function updateMedia(mediaId, patch = {}) {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(mediaId);
  if (!existing) return null;
  const ts = nowIso();
  db.prepare(
    `UPDATE media_items SET
      url = ?,
      canonical_url = ?,
      platform = ?,
      title = ?,
      author_name = ?,
      author_handle = ?,
      author_avatar = ?,
      text_content = ?,
      thumbnail_url = ?,
      video_url = ?,
      media_urls_json = ?,
      embed_url = ?,
      embed_id = ?,
      aspect_ratio = ?,
      duration_sec = ?,
      stats_json = ?,
      status = ?,
      collection = ?,
      tags_json = ?,
      notes_json = ?,
      is_favorite = ?,
      page_id = ?,
      resolved_at = ?,
      resolver_mode = ?,
      meta_json = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.url !== undefined ? String(patch.url) : existing.url,
    patch.canonicalUrl !== undefined ? String(patch.canonicalUrl) : existing.canonical_url,
    patch.platform !== undefined ? String(patch.platform) : existing.platform,
    patch.title !== undefined ? String(patch.title) : existing.title,
    patch.authorName !== undefined ? String(patch.authorName) : existing.author_name,
    patch.authorHandle !== undefined ? String(patch.authorHandle) : existing.author_handle,
    patch.authorAvatar !== undefined ? String(patch.authorAvatar) : existing.author_avatar,
    patch.textContent !== undefined ? String(patch.textContent) : existing.text_content,
    patch.thumbnailUrl !== undefined ? String(patch.thumbnailUrl) : existing.thumbnail_url,
    patch.videoUrl !== undefined ? String(patch.videoUrl) : existing.video_url,
    patch.mediaUrls !== undefined ? JSON.stringify(patch.mediaUrls) : existing.media_urls_json,
    patch.embedUrl !== undefined ? String(patch.embedUrl) : existing.embed_url,
    patch.embedId !== undefined ? String(patch.embedId) : existing.embed_id,
    patch.aspectRatio !== undefined ? String(patch.aspectRatio) : existing.aspect_ratio,
    patch.durationSec !== undefined ? patch.durationSec : existing.duration_sec,
    patch.stats !== undefined ? JSON.stringify(patch.stats) : existing.stats_json,
    patch.status !== undefined ? String(patch.status) : existing.status,
    patch.collection !== undefined ? String(patch.collection) : existing.collection,
    patch.tags !== undefined ? JSON.stringify(patch.tags) : existing.tags_json,
    patch.notes !== undefined ? JSON.stringify(patch.notes) : existing.notes_json,
    patch.isFavorite !== undefined ? (patch.isFavorite ? 1 : 0) : existing.is_favorite,
    patch.pageId !== undefined ? patch.pageId || null : existing.page_id,
    patch.resolvedAt !== undefined ? patch.resolvedAt : existing.resolved_at,
    patch.resolverMode !== undefined ? String(patch.resolverMode) : existing.resolver_mode,
    patch.meta !== undefined ? JSON.stringify(patch.meta) : existing.meta_json,
    ts,
    mediaId
  );
  return getMedia(mediaId);
}

export function deleteMedia(mediaId) {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(mediaId);
  if (existing?.is_local_upload && existing.video_url?.startsWith('/uploads/')) {
    const safeName = path.basename(existing.video_url);
    const fullPath = path.join(UPLOADS_DIR, safeName);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore
      }
    }
  }
  db.prepare('DELETE FROM media_items WHERE id = ?').run(mediaId);
  return { ok: true };
}

export function exportWorkspace() {
  const pages = db.prepare('SELECT * FROM pages ORDER BY sort_order ASC').all().map(formatPage);
  const blocks = db.prepare('SELECT * FROM blocks ORDER BY page_id, sort_order ASC').all().map(formatBlock);
  const tasks = listTasks();
  const mediaItems = listMedia();
  const settings = getSettings();
  return {
    version: 1,
    exportedAt: nowIso(),
    pages,
    blocks,
    tasks,
    mediaItems,
    settings,
  };
}

export function importWorkspace(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid workspace backup payload');
  }
  const pages = Array.isArray(payload.pages) ? payload.pages : [];
  const blocks = Array.isArray(payload.blocks) ? payload.blocks : [];
  const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
  const mediaItems = Array.isArray(payload.mediaItems) ? payload.mediaItems : [];

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM blocks; DELETE FROM pages; DELETE FROM tasks; DELETE FROM media_items;');
    const ts = nowIso();

    const pStmt = db.prepare(
      `INSERT INTO pages (id, parent_id, title, icon, cover, is_favorite, is_trashed, sort_order, font_style, full_width, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of pages) {
      pStmt.run(
        p.id || uid('pg'),
        p.parentId || null,
        p.title || 'Untitled',
        p.icon || 'file',
        p.cover || null,
        p.isFavorite ? 1 : 0,
        p.isTrashed ? 1 : 0,
        p.sortOrder ?? 0,
        p.fontStyle || 'sans',
        p.fullWidth ? 1 : 0,
        p.createdAt || ts,
        p.updatedAt || ts
      );
    }

    const bStmt = db.prepare(
      `INSERT INTO blocks (id, page_id, type, content, props_json, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of blocks) {
      bStmt.run(
        b.id || uid('blk'),
        b.pageId,
        b.type || 'paragraph',
        b.content ?? '',
        JSON.stringify(b.props || {}),
        b.sortOrder ?? 0,
        b.createdAt || ts,
        b.updatedAt || ts
      );
    }

    const tStmt = db.prepare(
      `INSERT INTO tasks (id, title, description, status, priority, tags_json, due_date, page_id, media_id, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of tasks) {
      tStmt.run(
        t.id || uid('tsk'),
        t.title || 'Task',
        t.description || '',
        t.status || 'todo',
        t.priority || 'medium',
        JSON.stringify(Array.isArray(t.tags) ? t.tags : []),
        t.dueDate || null,
        t.pageId || null,
        t.mediaId || null,
        t.sortOrder ?? 0,
        t.createdAt || ts,
        t.updatedAt || ts
      );
    }

    const mStmt = db.prepare(
      `INSERT INTO media_items (
        id, url, canonical_url, platform, title, author_name, author_handle, author_avatar,
        text_content, thumbnail_url, video_url, media_urls_json, embed_url, embed_id,
        aspect_ratio, duration_sec, stats_json, status, collection, tags_json, notes_json,
        is_favorite, is_local_upload, page_id, resolved_at, resolver_mode, meta_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const m of mediaItems) {
      mStmt.run(
        m.id || uid('med'),
        m.url || '',
        m.canonicalUrl || m.url || '',
        m.platform || 'web',
        m.title || '',
        m.authorName || '',
        m.authorHandle || '',
        m.authorAvatar || '',
        m.textContent || '',
        m.thumbnailUrl || '',
        m.videoUrl || '',
        JSON.stringify(Array.isArray(m.mediaUrls) ? m.mediaUrls : []),
        m.embedUrl || '',
        m.embedId || '',
        m.aspectRatio || '16:9',
        m.durationSec ?? null,
        JSON.stringify(m.stats || {}),
        m.status || 'inbox',
        m.collection || 'General',
        JSON.stringify(Array.isArray(m.tags) ? m.tags : []),
        JSON.stringify(Array.isArray(m.notes) ? m.notes : []),
        m.isFavorite ? 1 : 0,
        m.isLocalUpload ? 1 : 0,
        m.pageId || null,
        m.resolvedAt || ts,
        m.resolverMode || 'auto',
        JSON.stringify(m.meta || {}),
        m.createdAt || ts,
        m.updatedAt || ts
      );
    }

    if (payload.settings) saveSettings(payload.settings);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return exportWorkspace();
}

export function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM pages').get().c;
  if (count > 0) return;

  const ts = nowIso();
  const sampleYtId = 'med_seed_yt';
  const sampleMp4Id = 'med_seed_mp4';
  const sampleXId = 'med_seed_x_nasa';

  const nasaXVideo = 'https://video.twimg.com/amplify_video/2118378610973106176/vid/avc1/1280x720/HD5PQIpE4yxfbfpT.mp4?tag=29';
  const nasaXThumb = 'https://pbs.twimg.com/amplify_video_thumb/2118378610973106176/img/smLI91UQn7dGeeog.jpg';

  createMedia({
    id: sampleXId,
    url: 'https://x.com/NASA/status/2118378879052120359',
    canonicalUrl: 'https://x.com/NASA/status/2118378879052120359',
    platform: 'x',
    title: 'NASA Spacewalk — Live X.com Video Stream Demo',
    authorName: 'NASA',
    authorHandle: '@NASA',
    authorAvatar: 'https://pbs.twimg.com/profile_images/1321163587679784960/0ZxKlEKB_200x200.jpg',
    textContent: 'Today’s spacewalk is:\n\n-The 286th spacewalk supporting the @Space_Station’s assembly and maintenance\n-The 9th spacewalk of 2026\n-The second in one week (!) to support the installation of a solar array',
    thumbnailUrl: nasaXThumb,
    videoUrl: nasaXVideo,
    mediaUrls: [
      {
        type: 'video',
        url: nasaXVideo,
        proxyUrl: '/api/media-proxy?url=' + encodeURIComponent(nasaXVideo),
        thumbnailUrl: nasaXThumb,
        width: 1280,
        height: 720,
        durationSec: 78.14,
      },
    ],
    embedUrl: 'https://platform.twitter.com/embed/Tweet.html?id=2118378879052120359&dnt=true&lang=en',
    embedId: '2118378879052120359',
    aspectRatio: '16:9',
    durationSec: 78.14,
    stats: {
      likes: 186,
      retweets: 22,
      replies: 7,
      views: 66918,
      publishedAt: 'Thu Nov 05 16:24:16 +0000 2026',
    },
    status: 'watching',
    collection: 'Space & Science',
    tags: ['x-video', 'demo'],
    notes: [
      { id: uid('note'), timestampSec: 6, text: 'Notice you can toggle between Direct MP4 and Official X Embed in the header.', createdAt: ts },
      { id: uid('note'), timestampSec: 28, text: 'Click any timestamp chip to jump directly to that frame.', createdAt: ts },
    ],
    isFavorite: true,
    resolverMode: 'direct',
    meta: {
      source: 'fxtwitter',
      hasVideo: true,
      proxyVideoUrl: '/api/media-proxy?url=' + encodeURIComponent(nasaXVideo),
      proxyThumbUrl: '/api/media-proxy?url=' + encodeURIComponent(nasaXThumb),
    },
  });

  createMedia({
    id: sampleYtId,
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    canonicalUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    platform: 'youtube',
    title: 'Big Buck Bunny 60fps 4K — Official Blender Foundation Short Film',
    authorName: 'Blender',
    authorHandle: '@BlenderOfficial',
    textContent: 'Open-source 4K reference film to test inline playback, theatre mode, and timestamped study notes.',
    thumbnailUrl: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    embedUrl: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?rel=0&modestbranding=1',
    embedId: 'aqz-KE-bpKQ',
    aspectRatio: '16:9',
    status: 'reference',
    collection: 'Inspiration',
    tags: ['demo', 'video'],
    notes: [
      { id: uid('note'), timestampSec: 12, text: 'Great lighting transition at the opening pan.', createdAt: ts },
      { id: uid('note'), timestampSec: 45, text: 'Pacing reference for product demo intro.', createdAt: ts },
    ],
    isFavorite: true,
    resolverMode: 'iframe',
    meta: { source: 'seed' },
  });

  const mdnVideo = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
  createMedia({
    id: sampleMp4Id,
    url: mdnVideo,
    canonicalUrl: mdnVideo,
    platform: 'direct_video',
    title: 'CC0 Flower Clip — Native HTML5 Stream Demo',
    authorName: 'MDN CC0 Sample',
    authorHandle: '',
    textContent: 'Verified direct MP4 stream with scrubbing, speed controls, picture-in-picture, and clickable timestamps.',
    thumbnailUrl: '',
    videoUrl: mdnVideo,
    aspectRatio: '16:9',
    status: 'reference',
    collection: 'Product',
    tags: ['native-player', 'demo'],
    notes: [
      { id: uid('note'), timestampSec: 2, text: 'Click any timestamp chip to seek the native player instantly.', createdAt: ts },
    ],
    isFavorite: false,
    resolverMode: 'direct',
    meta: { source: 'seed', proxyVideoUrl: '/api/media-proxy?url=' + encodeURIComponent(mdnVideo) },
  });

  const welcomePage = createPage({
    id: 'pg_welcome',
    title: 'Welcome to Ontorage',
    icon: 'sparkles',
    cover: 'cover-aurora',
    isFavorite: true,
    blocks: [
      {
        id: uid('blk'),
        type: 'callout',
        content:
          'Paste any X.com (Twitter), YouTube, TikTok, Instagram Reel, Reddit, Bluesky, Vimeo, Loom, or direct .mp4 link anywhere in a page — or press Ctrl+Shift+V — and it turns into an inline playable card automatically.',
        props: { icon: 'sparkles', color: 'amber' },
      },
      { id: uid('blk'), type: 'h2', content: 'Quick start checklist', props: {} },
      {
        id: uid('blk'),
        type: 'todo',
        content: 'Paste a video post link from X.com right onto this page to try native playback',
        props: { checked: false },
      },
      {
        id: uid('blk'),
        type: 'todo',
        content: 'Press / on any empty line to insert headings, callouts, toggles, boards, or embeds',
        props: { checked: false },
      },
      {
        id: uid('blk'),
        type: 'todo',
        content: 'Open Planner to drag tasks across Backlog → To Do → In Progress → Done',
        props: { checked: false },
      },
      {
        id: uid('blk'),
        type: 'todo',
        content: 'Press Ctrl+K to jump between pages, tasks, and saved clips',
        props: { checked: false },
      },
      { id: uid('blk'), type: 'divider', content: '', props: {} },
      { id: uid('blk'), type: 'h2', content: 'Inline playable media demo', props: {} },
      {
        id: uid('blk'),
        type: 'embed',
        content: 'Real X.com video playing directly inside Ontorage — toggle Direct / Embed in the header or click Maximize for timestamp notes.',
        props: { mediaId: sampleXId, width: 'wide' },
      },
      {
        id: uid('blk'),
        type: 'toggle',
        content: 'How X.com videos play directly without leaving Ontorage',
        props: {
          open: false,
          body: 'When you paste an X.com / Twitter URL, the local backend extracts tweet metadata and direct MP4 streams via FxTwitter (with VxTwitter and official oEmbed fallbacks). You can switch any X card between Direct Video Player, Official X Embed, and Snapshot Card right from the card header.',
        },
      },
    ],
  });

  createPage({
    id: 'pg_weekly',
    title: 'Weekly Planning Hub',
    icon: 'calendar',
    cover: 'cover-graphite',
    isFavorite: true,
    blocks: [
      {
        id: uid('blk'),
        type: 'callout',
        content: 'Keep this week focused: 3 top outcomes, daily capture of interesting posts into Media Vault, and a Friday review.',
        props: { icon: 'target', color: 'sky' },
      },
      { id: uid('blk'), type: 'h2', content: 'Top 3 priorities', props: {} },
      { id: uid('blk'), type: 'numbered', content: 'Capture and tag 10 key product / design posts from X.com', props: {} },
      { id: uid('blk'), type: 'numbered', content: 'Turn best clips into actionable sprint tasks with due dates', props: {} },
      { id: uid('blk'), type: 'numbered', content: 'Ship prototype and collect async feedback', props: {} },
      { id: uid('blk'), type: 'divider', content: '', props: {} },
      { id: uid('blk'), type: 'h2', content: 'Live Planner Board', props: {} },
      {
        id: uid('blk'),
        type: 'board_ref',
        content: 'Tasks linked to this workspace',
        props: { view: 'kanban' },
      },
    ],
  });

  createPage({
    id: 'pg_vault_notes',
    title: 'Research & Video Notes',
    icon: 'film',
    cover: 'cover-amber',
    isFavorite: false,
    blocks: [
      {
        id: uid('blk'),
        type: 'paragraph',
        content: 'Use this page to break down talks, demos, and X video threads side by side with structured notes.',
        props: {},
      },
      {
        id: uid('blk'),
        type: 'embed',
        content: 'YouTube reference film embedded inline with timestamp notes.',
        props: { mediaId: sampleYtId, width: 'wide' },
      },
    ],
  });

  createPage({
    id: 'pg_sub_breakdowns',
    parentId: 'pg_vault_notes',
    title: 'Thread & Clip Breakdowns',
    icon: 'layers',
    blocks: [
      {
        id: uid('blk'),
        type: 'h2',
        content: 'Template: Breaking down a post',
        props: {},
      },
      { id: uid('blk'), type: 'bullet', content: 'Core insight / hook (why did this stop the scroll?)', props: {} },
      { id: uid('blk'), type: 'bullet', content: 'Key timestamps and visuals worth referencing', props: {} },
      { id: uid('blk'), type: 'bullet', content: 'Action item to test in my own work', props: {} },
      { id: uid('blk'), type: 'quote', content: 'Great planning connects ideas you collect directly to actions you ship.', props: {} },
    ],
  });

  const seedTasks = [
    {
      title: 'Paste 3 X.com demo posts into Media Vault',
      description: 'Test direct MP4 playback, carousel images, and switching to official X embed mode.',
      status: 'todo',
      priority: 'high',
      tags: ['research', 'media'],
      dueDate: dateOffset(0),
      pageId: welcomePage.id,
      mediaId: sampleMp4Id,
    },
    {
      title: 'Outline Q1 launch roadmap',
      description: 'Map milestones, content drops, and creator outreach dates.',
      status: 'in_progress',
      priority: 'urgent',
      tags: ['planning', 'strategy'],
      dueDate: dateOffset(1),
      pageId: 'pg_weekly',
    },
    {
      title: 'Review pacing notes from Blender clip',
      description: 'Pull opening 15-second transition ideas for product teaser.',
      status: 'review',
      priority: 'medium',
      tags: ['creative', 'video'],
      dueDate: dateOffset(2),
      pageId: 'pg_vault_notes',
      mediaId: sampleYtId,
    },
    {
      title: 'Organize saved references into collections',
      description: 'Group inspiration into Product, Design, AI, and Marketing.',
      status: 'backlog',
      priority: 'low',
      tags: ['cleanup'],
      dueDate: dateOffset(5),
    },
    {
      title: 'Draft weekly thread from bookmarked posts',
      description: 'Synthesize best saved clips into one cohesive post.',
      status: 'todo',
      priority: 'medium',
      tags: ['content'],
      dueDate: dateOffset(3),
    },
    {
      title: 'Set up workspace backup export cadence',
      description: 'Export JSON snapshot from Settings every Friday.',
      status: 'backlog',
      priority: 'low',
      tags: ['ops'],
      dueDate: dateOffset(7),
    },
    {
      title: 'Design initial Ontorage workspace structure',
      description: 'Created core pages, Media Vault collections, and Planner views.',
      status: 'done',
      priority: 'high',
      tags: ['setup'],
      dueDate: dateOffset(-1),
      pageId: welcomePage.id,
    },
  ];

  seedTasks.forEach((t, idx) => createTask({ ...t, sortOrder: idx }));
}
