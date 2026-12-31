import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  DATA_DIR,
  UPLOADS_DIR,
  seedIfEmpty,
  listPages,
  getPageWithBlocks,
  createPage,
  updatePage,
  deletePage,
  replacePageBlocks,
  getPageCanvas,
  savePageCanvas,
  listPageComments,
  createPageComment,
  updatePageComment,
  deletePageComment,
  searchWorkspace,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  listMedia,
  getMedia,
  findMediaByUrl,
  createMedia,
  updateMedia,
  deleteMedia,
  getSettings,
  saveSettings,
  exportWorkspace,
  importWorkspace,
} from './db.mjs';
import { resolveEmbedUrl } from './embedResolver.mjs';
import { handleMediaProxy } from './mediaProxy.mjs';
import {
  PROVIDERS,
  createAiChat,
  deleteAiChat,
  getAiChatMessages,
  getProviderKeyStatuses,
  listAiChats,
  listCachedModels,
  parseAttachmentBuffer,
  refreshAllModels,
  refineAiArtifact,
  generateVideoChapters,
  runAiChat,
  runAiStructuredArtifact,
  setProviderKey,
} from './aiService.mjs';
import { getMcpHttpStatus, startMcpHttpServer } from './mcpHttp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = process.env.ONTORAGE_DIST_DIR
  ? path.resolve(process.env.ONTORAGE_DIST_DIR)
  : path.resolve(__dirname, '..', 'dist');
const PORT = process.env.PORT !== undefined ? Number(process.env.PORT) : 3001;
const IS_PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';

seedIfEmpty();

const app = express();
app.use(express.json({ limit: '25mb' }));

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

// File upload storage (videos, audio, images)
const ALLOWED_EXT = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.ogv',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXT.has(ext) ? ext : '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300MB local videos
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const okMime =
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype.startsWith('image/');
    if (okMime || ALLOWED_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload video, audio, or image files.'));
    }
  },
});

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
    },
  })
);

// Health
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Safe Media Proxy (for hotlink/CORS-restricted social videos & thumbnails)
app.get('/api/media-proxy', handleMediaProxy);

// Embed Resolver (X.com, YouTube, TikTok, Instagram, Reddit, Bluesky, Threads, Vimeo, Loom, Twitch, direct media, OG)
app.post('/api/resolve-embed', async (req, res) => {
  try {
    const { url, save = false, collection = 'General', status = 'inbox', tags = [], pageId = null } =
      req.body || {};
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'Please provide a valid URL.' });
      return;
    }
    const resolved = await resolveEmbedUrl(url);
    if (save) {
      const existing = findMediaByUrl(url.trim(), resolved.canonicalUrl);
      if (existing) {
        const merged = updateMedia(existing.id, {
          ...resolved,
          status: existing.status,
          collection: existing.collection,
          tags: existing.tags,
          notes: existing.notes,
          isFavorite: existing.isFavorite,
          pageId: existing.pageId || pageId,
          resolvedAt: new Date().toISOString(),
        });
        res.json({ resolved, mediaItem: merged, reused: true });
        return;
      }
      const saved = createMedia({
        ...resolved,
        collection,
        status,
        tags,
        pageId,
      });
      res.json({ resolved, mediaItem: saved });
      return;
    }
    res.json({ resolved });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not resolve URL' });
  }
});

// Refresh metadata for an existing media item
app.post('/api/media/:id/refresh', async (req, res) => {
  try {
    const existing = getMedia(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }
    if (existing.isLocalUpload) {
      res.json(existing);
      return;
    }
    const resolved = await resolveEmbedUrl(existing.url);
    const updated = updateMedia(existing.id, {
      ...resolved,
      // preserve user fields
      status: existing.status,
      collection: existing.collection,
      tags: existing.tags,
      notes: existing.notes,
      isFavorite: existing.isFavorite,
      pageId: existing.pageId,
      resolvedAt: new Date().toISOString(),
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not refresh media metadata' });
  }
});

// Local file upload
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    const mime = req.file.mimetype || '';
    const isAudio = mime.startsWith('audio/');
    const isImage = mime.startsWith('image/');
    const platform = isImage ? 'direct_image' : isAudio ? 'direct_audio' : 'upload';

    const saveToVault = req.body?.saveToVault !== 'false';
    if (!saveToVault) {
      res.json({ url: fileUrl, filename: req.file.originalname, mime, platform });
      return;
    }

    const mediaItem = createMedia({
      url: fileUrl,
      canonicalUrl: fileUrl,
      platform,
      title: req.body?.title || req.file.originalname.replace(/\.[^.]+$/, ''),
      authorName: 'Local Upload',
      videoUrl: isImage ? '' : fileUrl,
      thumbnailUrl: isImage ? fileUrl : '',
      mediaUrls: isImage ? [{ type: 'image', url: fileUrl }] : [],
      status: req.body?.status || 'inbox',
      collection: req.body?.collection || 'Uploads',
      isLocalUpload: true,
      resolverMode: 'direct',
      pageId: req.body?.pageId || null,
      meta: { mime, size: req.file.size, originalName: req.file.originalname },
    });
    res.json({ url: fileUrl, mediaItem });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Upload failed' });
  }
});

// Pages
app.get('/api/pages', (req, res) => {
  const includeTrashed = req.query.includeTrashed === 'true';
  res.json(listPages(includeTrashed));
});

app.get('/api/pages/:id', (req, res) => {
  const page = getPageWithBlocks(req.params.id);
  if (!page) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  res.json(page);
});

app.post('/api/pages', (req, res) => {
  try {
    const page = createPage(req.body || {});
    res.status(201).json(page);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/pages/:id', (req, res) => {
  const updated = updatePage(req.params.id, req.body || {});
  if (!updated) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  res.json(updated);
});

app.put('/api/pages/:id/blocks', (req, res) => {
  const blocks = Array.isArray(req.body?.blocks) ? req.body.blocks : [];
  const updated = replacePageBlocks(req.params.id, blocks);
  if (!updated) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  res.json(updated);
});

app.get('/api/pages/:id/canvas', (req, res) => {
  res.json(getPageCanvas(req.params.id));
});

app.put('/api/pages/:id/canvas', (req, res) => {
  const saved = savePageCanvas(req.params.id, req.body || {});
  if (!saved) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  res.json(saved);
});

// Page & Block Comments / Notes
app.get('/api/pages/:id/comments', (req, res) => {
  res.json(listPageComments(req.params.id));
});

app.post('/api/pages/:id/comments', (req, res) => {
  const created = createPageComment(req.params.id, req.body || {});
  if (!created) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  res.status(201).json(created);
});

app.patch('/api/comments/:id', (req, res) => {
  const updated = updatePageComment(req.params.id, req.body || {});
  if (!updated) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  res.json(updated);
});

app.delete('/api/comments/:id', (req, res) => {
  res.json(deletePageComment(req.params.id));
});

// Unified Search & MCP Info
app.get('/api/search', (req, res) => {
  res.json(searchWorkspace(String(req.query.q || '')));
});

app.get('/api/mcp-info', (_req, res) => {
  const mcpScript = path.resolve(__dirname, '..', 'mcp', 'ontorage-mcp.mjs');
  const httpStatus = getMcpHttpStatus();
  res.json({
    ...httpStatus,
    mcpScript,
    dataDir: DATA_DIR,
    nodeCommand: 'node',
    exists: fs.existsSync(mcpScript),
  });
});

app.delete('/api/pages/:id', (req, res) => {
  const permanent = req.query.permanent === 'true';
  res.json(deletePage(req.params.id, permanent));
});

// Tasks
app.get('/api/tasks', (_req, res) => {
  res.json(listTasks());
});

app.post('/api/tasks', (req, res) => {
  try {
    const task = createTask(req.body || {});
    res.status(201).json(task);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/tasks/:id', (req, res) => {
  const task = updateTask(req.params.id, req.body || {});
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  res.json(task);
});

app.delete('/api/tasks/:id', (req, res) => {
  res.json(deleteTask(req.params.id));
});

// Media Vault
app.get('/api/media', (_req, res) => {
  res.json(listMedia());
});

app.get('/api/media/:id', (req, res) => {
  const item = getMedia(req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Media item not found' });
    return;
  }
  res.json(item);
});

app.post('/api/media', (req, res) => {
  try {
    const item = createMedia(req.body || {});
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/media/:id', (req, res) => {
  const item = updateMedia(req.params.id, req.body || {});
  if (!item) {
    res.status(404).json({ error: 'Media item not found' });
    return;
  }
  res.json(item);
});

app.delete('/api/media/:id', (req, res) => {
  res.json(deleteMedia(req.params.id));
});

// Settings & Workspace Export/Import
app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.patch('/api/settings', (req, res) => {
  res.json(saveSettings(req.body || {}));
});

// Ont Ai — Keys (masked only), Auto-fetched Models, Chats & Auto-select Router
app.get('/api/ai/status', (_req, res) => {
  res.json({
    keys: getProviderKeyStatuses(),
    models: listCachedModels(),
    settings: getSettings(),
  });
});

app.patch('/api/ai/keys', (req, res) => {
  try {
    const body = req.body || {};
    const updated = {};
    for (const p of PROVIDERS) {
      if (Object.prototype.hasOwnProperty.call(body, p)) {
        updated[p] = setProviderKey(p, body[p]);
      }
    }
    res.json({ ok: true, keys: getProviderKeyStatuses(), updated });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to update API key' });
  }
});

app.post('/api/ai/models/refresh', async (_req, res) => {
  try {
    const result = await refreshAllModels();
    res.json({ ok: true, ...result, keys: getProviderKeyStatuses() });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Model refresh failed' });
  }
});

app.get('/api/ai/chats', (_req, res) => {
  res.json(listAiChats());
});

app.post('/api/ai/chats', (req, res) => {
  res.status(201).json(createAiChat(req.body?.title || 'New chat'));
});

app.get('/api/ai/chats/:id/messages', (req, res) => {
  res.json(getAiChatMessages(req.params.id));
});

app.delete('/api/ai/chats/:id', (req, res) => {
  res.json(deleteAiChat(req.params.id));
});

app.post('/api/ai/parse-attachment', memoryUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No attachment uploaded' });
      return;
    }
    const parsed = await parseAttachmentBuffer({
      buffer: req.file.buffer,
      name: req.file.originalname || 'attachment',
      mime: req.file.mimetype || '',
    });
    res.json(parsed);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not parse attachment' });
  }
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const currentSettings = getSettings();
    const result = await runAiChat({
      chatId: req.body?.chatId || null,
      message: req.body?.message || '',
      contextText: req.body?.contextText || '',
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
      selectedModel: req.body?.selectedModel || currentSettings.aiSelectedModel || 'auto',
      autoFreeOnly:
        req.body?.autoFreeOnly !== undefined
          ? Boolean(req.body.autoFreeOnly)
          : Boolean(currentSettings.aiAutoFreeOnly),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Ont Ai request failed' });
  }
});

app.post('/api/ai/generate-visual', async (req, res) => {
  try {
    const currentSettings = getSettings();
    const result = await runAiStructuredArtifact({
      chatId: req.body?.chatId || null,
      mode: 'visual',
      prompt: req.body?.prompt || '',
      contextText: req.body?.contextText || '',
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
      options: req.body?.options || {},
      selectedModel: req.body?.selectedModel || currentSettings.aiSelectedModel || 'auto',
      autoFreeOnly:
        req.body?.autoFreeOnly !== undefined
          ? Boolean(req.body.autoFreeOnly)
          : Boolean(currentSettings.aiAutoFreeOnly),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Visual generation failed' });
  }
});

app.post('/api/ai/generate-deck', async (req, res) => {
  try {
    const currentSettings = getSettings();
    const result = await runAiStructuredArtifact({
      chatId: req.body?.chatId || null,
      mode: 'deck',
      prompt: req.body?.prompt || '',
      contextText: req.body?.contextText || '',
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
      options: req.body?.options || {},
      selectedModel: req.body?.selectedModel || currentSettings.aiSelectedModel || 'auto',
      autoFreeOnly:
        req.body?.autoFreeOnly !== undefined
          ? Boolean(req.body.autoFreeOnly)
          : Boolean(currentSettings.aiAutoFreeOnly),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Slide deck generation failed' });
  }
});

app.post('/api/ai/refine', async (req, res) => {
  try {
    const currentSettings = getSettings();
    const result = await refineAiArtifact({
      mode: req.body?.mode === 'deck' ? 'deck' : 'visual',
      currentSpec: req.body?.currentSpec,
      instruction: req.body?.instruction || '',
      selectedModel: req.body?.selectedModel || currentSettings.aiSelectedModel || 'auto',
      autoFreeOnly:
        req.body?.autoFreeOnly !== undefined
          ? Boolean(req.body.autoFreeOnly)
          : Boolean(currentSettings.aiAutoFreeOnly),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Refinement failed' });
  }
});

app.post('/api/ai/chapters', async (req, res) => {
  try {
    const currentSettings = getSettings();
    const result = await generateVideoChapters({
      item: req.body?.item || {},
      selectedModel: req.body?.selectedModel || currentSettings.aiSelectedModel || 'auto',
      autoFreeOnly:
        req.body?.autoFreeOnly !== undefined
          ? Boolean(req.body.autoFreeOnly)
          : Boolean(currentSettings.aiAutoFreeOnly),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not generate chapters' });
  }
});

app.get('/api/workspace/export', (_req, res) => {
  const data = exportWorkspace();
  res.setHeader('Content-Disposition', 'attachment; filename="ontorage-backup.json"');
  res.json(data);
});

app.post('/api/workspace/import', (req, res) => {
  try {
    const result = importWorkspace(req.body);
    res.json({ ok: true, counts: { pages: result.pages.length, tasks: result.tasks.length, mediaItems: result.mediaItems.length } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Import failed' });
  }
});

// Error handler for multer etc.
app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err?.message || 'Request failed' });
});

// Production static serving
if (IS_PROD && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = app.listen(PORT, '127.0.0.1', () => {
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : PORT;
  console.log(`[ontorage-api] listening on http://127.0.0.1:${actualPort} (${IS_PROD ? 'prod' : 'dev'})`);
  // Start dedicated MCP HTTP/SSE listener on 127.0.0.1:3046
  startMcpHttpServer();
});
