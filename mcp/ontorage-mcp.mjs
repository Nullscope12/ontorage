#!/usr/bin/env node
// Built-in stdio JSON-RPC 2.0 MCP Server for Ontorage (shares core with HTTP/SSE port 3046).
import readline from 'node:readline';
import { handleMcpRequest } from '../server/mcpCore.mjs';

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
  const res = await handleMcpRequest(req);
  if (res) {
    process.stdout.write(`${JSON.stringify(res)}\n`);
  }
});
