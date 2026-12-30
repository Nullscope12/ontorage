#!/usr/bin/env node
// Built-in stdio JSON-RPC 2.0 MCP Server for Ontorage.
// Compatible with Claude Desktop, Claude Code, Codex CLI, Antigravity, Qoder, OpenCode, DeepSeek Harness, etc.
import readline from 'node:readline';
import {
  DATA_DIR,
  listPages,
  getPageWithBlocks,
  createPage,
  replacePageBlocks,
  listTasks,
  createTask,
  updateTask,
  listMedia,
  createMedia,
  listPageComments,
  createPageComment,
  searchWorkspace,
} from '../server/db.mjs';
import { resolveEmbedUrl } from '../server/embedResolver.mjs';

const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'ontorage_search',
    description: 'Search across Ontorage pages, blocks, tasks, saved Media Vault posts/videos, and comments.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords' },
      },
      required: ['query'],
    },
  },
  {
    name: 'ontorage_list_pages',
    description: 'List all pages in the Ontorage workspace with hierarchy and metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        includeTrashed: { type: 'boolean', description: 'Include trashed pages' },
      },
    },
  },
  {
    name: 'ontorage_get_page',
    description: 'Read a single Ontorage page with all its blocks and comments.',
    inputSchema: {
      type: 'object',
      properties: {
        pageId: { type: 'string', description: 'Page ID (e.g. pg_welcome)' },
      },
      required: ['pageId'],
    },
  },
  {
    name: 'ontorage_create_page',
    description: 'Create a new Notion-style page inside Ontorage.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        parentId: { type: 'string' },
        icon: { type: 'string' },
        blocks: {
          type: 'array',
          description: 'Optional list of { type, content, props } blocks',
          items: { type: 'object' },
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'ontorage_append_blocks',
    description: 'Append blocks (paragraph, h1, h2, h3, todo, bullet, table, html, code, callout) to an existing page.',
    inputSchema: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
        blocks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              content: { type: 'string' },
              props: { type: 'object' },
            },
            required: ['type'],
          },
        },
      },
      required: ['pageId', 'blocks'],
    },
  },
  {
    name: 'ontorage_list_tasks',
    description: 'List Planner database tasks across Backlog, To Do, In Progress, Review, and Done.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ontorage_create_task',
    description: 'Create a new task in the Ontorage Planner.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        status: { type: 'string', enum: ['backlog', 'todo', 'in_progress', 'review', 'done'] },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
        dueDate: { type: 'string', description: 'YYYY-MM-DD' },
        pageId: { type: 'string' },
      },
      required: ['title'],
    },
  },
  {
    name: 'ontorage_update_task',
    description: 'Update status, priority, title, description, or dueDate of an Ontorage task.',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string' },
        title: { type: 'string' },
        status: { type: 'string' },
        priority: { type: 'string' },
        dueDate: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'ontorage_list_media',
    description: 'List saved X.com, YouTube, TikTok, Instagram, Reddit, and uploaded video/post items in Media Vault.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ontorage_save_media_url',
    description: 'Resolve and save a post/video URL (X.com, YouTube, etc.) into Ontorage Media Vault.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string' },
        collection: { type: 'string' },
        pageId: { type: 'string' },
      },
      required: ['url'],
    },
  },
  {
    name: 'ontorage_list_comments',
    description: 'List comments/notes on a specific Ontorage page.',
    inputSchema: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
      },
      required: ['pageId'],
    },
  },
  {
    name: 'ontorage_add_comment',
    description: 'Add a comment/note on a page or specific block inside Ontorage.',
    inputSchema: {
      type: 'object',
      properties: {
        pageId: { type: 'string' },
        blockId: { type: 'string' },
        author: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['pageId', 'content'],
    },
  },
];

function send(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

async function callTool(name, args = {}) {
  switch (name) {
    case 'ontorage_search':
      return searchWorkspace(args.query || '');
    case 'ontorage_list_pages':
      return listPages(Boolean(args.includeTrashed));
    case 'ontorage_get_page': {
      const page = getPageWithBlocks(args.pageId);
      if (!page) throw new Error(`Page not found: ${args.pageId}`);
      return { ...page, comments: listPageComments(args.pageId) };
    }
    case 'ontorage_create_page':
      return createPage(args);
    case 'ontorage_append_blocks': {
      const page = getPageWithBlocks(args.pageId);
      if (!page) throw new Error(`Page not found: ${args.pageId}`);
      const next = [
        ...(page.blocks || []),
        ...(Array.isArray(args.blocks) ? args.blocks : []).map((b) => ({
          type: b.type || 'paragraph',
          content: b.content || '',
          props: b.props || {},
        })),
      ];
      return replacePageBlocks(args.pageId, next);
    }
    case 'ontorage_list_tasks':
      return listTasks();
    case 'ontorage_create_task':
      return createTask(args);
    case 'ontorage_update_task': {
      const { taskId, ...patch } = args;
      const updated = updateTask(taskId, patch);
      if (!updated) throw new Error(`Task not found: ${taskId}`);
      return updated;
    }
    case 'ontorage_list_media':
      return listMedia();
    case 'ontorage_save_media_url': {
      const resolved = await resolveEmbedUrl(args.url);
      return createMedia({
        ...resolved,
        collection: args.collection || 'General',
        pageId: args.pageId || null,
      });
    }
    case 'ontorage_list_comments':
      return listPageComments(args.pageId);
    case 'ontorage_add_comment':
      return createPageComment(args.pageId, {
        blockId: args.blockId || null,
        author: args.author || 'MCP Agent',
        content: args.content,
      });
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }

  const { id, method, params } = req;

  // Notifications have no id
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {} },
          serverInfo: {
            name: 'ontorage-mcp',
            version: '1.1.0',
          },
          instructions: `Connected to Ontorage SQLite database at ${DATA_DIR}`,
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      const out = await callTool(params?.name, params?.arguments || {});
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
        },
      });
      return;
    }

    if (method === 'resources/list') {
      const pages = listPages(false);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: pages.map((p) => ({
            uri: `ontorage://page/${p.id}`,
            name: p.title || 'Untitled',
            mimeType: 'application/json',
          })),
        },
      });
      return;
    }

    if (method === 'resources/read') {
      const uri = String(params?.uri || '');
      const m = uri.match(/^ontorage:\/\/page\/(.+)$/);
      if (!m) throw new Error(`Unsupported resource URI: ${uri}`);
      const page = getPageWithBlocks(m[1]);
      if (!page) throw new Error(`Page not found: ${m[1]}`);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(page, null, 2) }],
        },
      });
      return;
    }

    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
    });
  }
});
