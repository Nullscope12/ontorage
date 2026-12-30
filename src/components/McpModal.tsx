import React, { useEffect, useState } from 'react';
import { X, Plug, Copy, Check, RefreshCw, Terminal, Radio, Globe } from 'lucide-react';
import { api } from '../lib/api';

type ClientId = 'claude_desktop' | 'claude_code' | 'codex' | 'antigravity' | 'qoder' | 'opencode' | 'deepseek';
type TransportId = 'http' | 'sse' | 'stdio';

interface McpInfoState {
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
}

export function McpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [info, setInfo] = useState<McpInfoState | null>(null);
  const [loading, setLoading] = useState(false);
  const [transport, setTransport] = useState<TransportId>('http');
  const [client, setClient] = useState<ClientId>('claude_desktop');
  const [copied, setCopied] = useState<string | null>(null);

  const loadInfo = () => {
    setLoading(true);
    api
      .getMcpInfo()
      .then((res) => setInfo(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open) loadInfo();
  }, [open]);

  if (!open) return null;

  const port = info?.port || 3046;
  const httpUrl = info?.httpUrl || `http://127.0.0.1:${port}/mcp`;
  const sseUrl = info?.sseUrl || `http://127.0.0.1:${port}/sse`;
  const cmd = (info?.nodeCommand || 'node').replace(/\\/g, '/');
  const script = (info?.mcpScript || 'mcp/ontorage-mcp.mjs').replace(/\\/g, '/');
  const dataDir = (info?.dataDir || 'data').replace(/\\/g, '/');

  const snippet = (() => {
    if (transport === 'http') {
      if (client === 'claude_code') {
        return `claude mcp add --transport http ontorage ${httpUrl}`;
      }
      if (client === 'codex') {
        return `[mcp_servers.ontorage]\nurl = "${httpUrl}"`;
      }
      if (client === 'opencode') {
        return JSON.stringify(
          { mcp: { ontorage: { type: 'remote', url: httpUrl } } },
          null,
          2
        );
      }
      return JSON.stringify(
        { mcpServers: { ontorage: { url: httpUrl, type: 'http' } } },
        null,
        2
      );
    }
    if (transport === 'sse') {
      if (client === 'claude_code') {
        return `claude mcp add --transport sse ontorage ${sseUrl}`;
      }
      if (client === 'codex') {
        return `[mcp_servers.ontorage]\nurl = "${sseUrl}"`;
      }
      return JSON.stringify(
        { mcpServers: { ontorage: { url: sseUrl, type: 'sse' } } },
        null,
        2
      );
    }
    // stdio
    if (client === 'claude_code') {
      return `claude mcp add ontorage -e ONTORAGE_DATA_DIR="${dataDir}" -- "${cmd}" "${script}"`;
    }
    if (client === 'codex') {
      return `[mcp_servers.ontorage]\ncommand = "${cmd}"\nargs = ["${script}"]\n\n[mcp_servers.ontorage.env]\nONTORAGE_DATA_DIR = "${dataDir}"`;
    }
    if (client === 'opencode') {
      return JSON.stringify(
        {
          mcp: {
            ontorage: {
              type: 'local',
              command: [cmd, script],
              environment: { ONTORAGE_DATA_DIR: dataDir },
            },
          },
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        mcpServers: {
          ontorage: {
            command: cmd,
            args: [script],
            env: { ONTORAGE_DATA_DIR: dataDir },
          },
        },
      },
      null,
      2
    );
  })();

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div
      className="print-hide fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[660px] max-h-[88vh] rounded-2xl surface-elevated flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold m-0 text-[var(--ink)]">Ontorage MCP Server</h2>
              <div className="text-[11.5px] text-[var(--ink-muted)] flex items-center gap-2 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 font-mono-ui ${
                    info?.running ? 'text-[var(--success)]' : 'text-[var(--accent)]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      info?.running ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'
                    }`}
                  />
                  {info?.running ? `Listening on port ${port}` : info?.error || 'Standby / stdio ready'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadInfo}
              title="Refresh MCP server status"
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg btn-ghost cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* Quick URL Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                  Streamable HTTP URL
                </div>
                <code className="text-[12px] font-mono-ui text-[var(--accent)] truncate block mt-0.5">
                  {httpUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText('httpUrl', httpUrl)}
                className="p-1.5 rounded-lg border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                title="Copy HTTP MCP URL"
              >
                {copied === 'httpUrl' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                  Legacy SSE URL
                </div>
                <code className="text-[12px] font-mono-ui text-[var(--ink)] truncate block mt-0.5">
                  {sseUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText('sseUrl', sseUrl)}
                className="p-1.5 rounded-lg border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer shrink-0"
                title="Copy SSE MCP URL"
              >
                {copied === 'sseUrl' ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Transport selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
              {(
                [
                  ['http', Globe, 'HTTP (Port 3046)'],
                  ['sse', Radio, 'SSE'],
                  ['stdio', Terminal, 'Local stdio'],
                ] as const
              ).map(([id, Icon, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTransport(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] cursor-pointer ${
                    transport === id
                      ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="w-3 h-3" /> {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]">
              {(info?.tools?.length || 12)} tools · page resources
            </span>
          </div>

          {/* Harness tabs */}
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
                onClick={() => setClient(id)}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] border cursor-pointer ${
                  client === id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Copyable config */}
          <div className="relative rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] p-3.5">
            <pre className="m-0 text-[11.5px] font-mono-ui text-[var(--ink-secondary)] overflow-x-auto whitespace-pre-wrap break-all pr-16">
              {snippet}
            </pre>
            <button
              type="button"
              onClick={() => copyText('snippet', snippet)}
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[11px] text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]"
            >
              {copied === 'snippet' ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
              {copied === 'snippet' ? 'Copied' : 'Copy'}
            </button>
          </div>

          {/* Available Tools */}
          {info?.tools && info.tools.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                Available MCP Tools ({info.tools.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[180px] overflow-y-auto pr-1">
                {info.tools.map((t) => (
                  <div
                    key={t.name}
                    className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <div className="text-[11px] font-mono-ui font-medium text-[var(--accent)] truncate">
                      {t.name}
                    </div>
                    <div className="text-[10.5px] text-[var(--ink-muted)] line-clamp-2 mt-0.5">
                      {t.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
