// Dedicated MCP HTTP (Streamable HTTP + legacy SSE) listener on 127.0.0.1:3046.
import http from 'node:http';
import crypto from 'node:crypto';
import { MCP_SERVER_NAME, MCP_SERVER_VERSION, MCP_TOOLS, handleMcpRequest } from './mcpCore.mjs';

export const DEFAULT_MCP_PORT = Number(process.env.ONTORAGE_MCP_PORT || 3046);

let activeServer = null;
let serverRunning = false;
let activePort = DEFAULT_MCP_PORT;
let lastError = null;
const sseSessions = new Map();

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8');
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function getMcpHttpStatus() {
  return {
    running: serverRunning,
    port: activePort,
    httpUrl: `http://127.0.0.1:${activePort}/mcp`,
    sseUrl: `http://127.0.0.1:${activePort}/sse`,
    healthUrl: `http://127.0.0.1:${activePort}/health`,
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    error: lastError,
  };
}

export function startMcpHttpServer(port = DEFAULT_MCP_PORT) {
  if (activeServer) return getMcpHttpStatus();
  activePort = port;

  const server = http.createServer(async (req, res) => {
    setCors(res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const parsed = new URL(req.url || '/', `http://127.0.0.1:${activePort}`);
    const pathname = parsed.pathname;

    // Health / status check
    if (pathname === '/' || pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          server: MCP_SERVER_NAME,
          version: MCP_SERVER_VERSION,
          port: activePort,
          httpUrl: `http://127.0.0.1:${activePort}/mcp`,
          sseUrl: `http://127.0.0.1:${activePort}/sse`,
          toolCount: MCP_TOOLS.length,
        })
      );
      return;
    }

    // Streamable HTTP MCP endpoint: POST /mcp
    if (pathname === '/mcp') {
      if (req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          if (Array.isArray(body)) {
            const out = [];
            for (const msg of body) {
              const r = await handleMcpRequest(msg);
              if (r) out.push(r);
            }
            res.writeHead(out.length ? 200 : 202, { 'Content-Type': 'application/json' });
            res.end(out.length ? JSON.stringify(out) : '');
            return;
          }
          const reply = await handleMcpRequest(body);
          if (!reply) {
            res.writeHead(202);
            res.end();
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(reply));
          return;
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              jsonrpc: '2.0',
              id: null,
              error: { code: -32700, message: err instanceof Error ? err.message : 'Invalid JSON' },
            })
          );
          return;
        }
      }
      if (req.method === 'DELETE') {
        res.writeHead(204);
        res.end();
        return;
      }
      // GET /mcp -> quick descriptor or SSE upgrade hint
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, transport: 'streamable-http', endpoint: `/mcp`, sse: `/sse`, tools: MCP_TOOLS.length }));
      return;
    }

    // Legacy SSE transport: GET /sse + POST /messages?sessionId=...
    if (pathname === '/sse' && req.method === 'GET') {
      const sessionId = crypto.randomBytes(8).toString('hex');
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      sseSessions.set(sessionId, res);
      res.write(`event: endpoint\ndata: /messages?sessionId=${sessionId}\n\n`);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
        }
      }, 20000);
      req.on('close', () => {
        clearInterval(keepAlive);
        sseSessions.delete(sessionId);
      });
      return;
    }

    if (pathname === '/messages' && req.method === 'POST') {
      const sessionId = parsed.searchParams.get('sessionId') || '';
      const sseRes = sseSessions.get(sessionId);
      try {
        const body = await readJsonBody(req);
        const reply = await handleMcpRequest(body);
        if (sseRes && reply) {
          sseRes.write(`event: message\ndata: ${JSON.stringify(reply)}\n\n`);
        }
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(reply ? JSON.stringify(reply) : '{"ok":true}');
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Bad request' }));
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.on('error', (err) => {
    serverRunning = false;
    lastError = err?.code === 'EADDRINUSE' ? `Port ${activePort} already in use` : err?.message || 'MCP HTTP error';
    console.warn(`[ontorage-mcp] could not bind 127.0.0.1:${activePort}: ${lastError}`);
  });

  server.listen(activePort, '127.0.0.1', () => {
    serverRunning = true;
    lastError = null;
    console.log(`[ontorage-mcp] HTTP/SSE listening on http://127.0.0.1:${activePort}/mcp`);
  });

  activeServer = server;
  return getMcpHttpStatus();
}
