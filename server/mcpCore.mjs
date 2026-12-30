// Shared MCP JSON-RPC 2.0 core used by BOTH:
//   - HTTP/SSE server on port 3046 (server/mcpHttp.mjs)
//   - stdio server (mcp/ontorage-mcp.mjs)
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
} from './db.mjs';
import { resolveEmbedUrl } from './embedResolver.mjs';

export const MCP_PROTOCOL_VERSION = '2024-11-05';
export const MCP_SERVER_NAME = 'ontorage-mcp';
export const MCP_SERVER_VERSION = '1.2.0';

export const MCP_TOOLS = [
  {
    name: 'ontorage_search',
    description: 'Search across Ontorage pages, blocks, tasks, saved Media Vault posts/videos, and comments.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Search keywords' } },
      required: ['query'],
    },
  },
  {
    name: 'ontorage_list_pages',
    description: 'List all pages in the Ontorage workspace with hierarchy and metadata.',
    inputSchema: {
      type: 'object',
      properties: { includeTrashed: { type: 'boolean', description: 'Include trashed pages' } },
    },
  },
  {
    name: 'ontorage_get_page',
    description: 'Read a single Ontorage page with all its blocks and comments.',
    inputSchema: {
      type: 'object',
      properties: { pageId: { type: 'string', description: 'Page ID' } },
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
        blocks: { type: 'array', description: 'Optional list of { type, content, props } blocks', items: { type: 'object' } },
      },
      required: ['title'],
    },
  },
  {
    name: 'ontorage_append_blocks',
    description: 'Append blocks (paragraph, h1, h2, h3, todo, bullet, table, html, form, code, callout) to an existing page.',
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
      properties: { pageId: { type: 'string' } },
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

/**
 * Handles a single JSON-RPC 2.0 MCP message.
 * Returns null for notifications (messages without an id).
 */
export async function handleMcpRequest(req) {
  if (!req || typeof req !== 'object') return null;
  const { id, method, params } = req;
  if (id === undefined || id === null) return null;

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
          instructions: `Connected to Ontorage workspace SQLite database at ${DATA_DIR}`,
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
    }

    if (method === 'tools/call') {
      const out = await callTool(params?.name, params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] },
      };
    }

    if (method === 'resources/list') {
      const pages = listPages(false);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: pages.map((p) => ({
            uri: `ontorage://page/${p.id}`,
            name: p.title || 'Untitled',
            mimeType: 'application/json',
          })),
        },
      };
    }

    if (method === 'resources/read') {
      const uri = String(params?.uri || '');
      const m = uri.match(/^ontorage:\/\/page\/(.+)$/);
      if (!m) throw new Error(`Unsupported resource URI: ${uri}`);
      const page = getPageWithBlocks(m[1]);
      if (!page) throw new Error(`Page not found: ${m[1]}`);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(page, null, 2) }],
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
    };
  }
}
