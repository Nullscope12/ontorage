import crypto from 'node:crypto';
import { db } from './db.mjs';
import {
  formatQuotaLabel,
  isChatSuitableGeminiModel,
  isChatSuitableOpenAiModel,
  isNvidiaPreferred,
  isOpenRouterPreferred,
  isZeroQuota,
  matchGeminiQuota,
} from './aiCatalog.mjs';

export const PROVIDERS = ['gemini', 'openrouter', 'nvidia'];

function nowIso() {
  return new Date().toISOString();
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix = 'ai') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function maskSecret(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••••';
  return `${s.slice(0, 6)}••••${s.slice(-4)}`;
}

/* ============ SECRETS ============ */
export function getProviderKey(provider) {
  const row = db.prepare('SELECT api_key FROM ai_secrets WHERE provider = ?').get(provider);
  return row?.api_key?.trim() || '';
}

export function setProviderKey(provider, apiKey) {
  if (!PROVIDERS.includes(provider)) throw new Error('Unknown AI provider');
  const trimmed = String(apiKey || '').trim();
  if (!trimmed) {
    db.prepare('DELETE FROM ai_secrets WHERE provider = ?').run(provider);
    return { provider, hasKey: false, maskedKey: '' };
  }
  db.prepare(
    `INSERT INTO ai_secrets (provider, api_key, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(provider) DO UPDATE SET api_key = excluded.api_key, updated_at = excluded.updated_at`
  ).run(provider, trimmed, nowIso());
  return { provider, hasKey: true, maskedKey: maskSecret(trimmed) };
}

export function getProviderKeyStatuses() {
  const out = {};
  for (const p of PROVIDERS) {
    const k = getProviderKey(p);
    out[p] = {
      provider: p,
      hasKey: Boolean(k),
      maskedKey: maskSecret(k),
    };
  }
  return out;
}

/* ============ USAGE & COOLDOWNS ============ */
function getUsageRow(provider, modelId) {
  return db
    .prepare('SELECT * FROM ai_usage WHERE provider = ? AND model_id = ? AND day = ?')
    .get(provider, modelId, todayKey());
}

function recordUsageSuccess(provider, modelId, latencyMs) {
  const day = todayKey();
  db.prepare(
    `INSERT INTO ai_usage (provider, model_id, day, requests, failures, cooldown_until, last_latency_ms, last_error)
     VALUES (?, ?, ?, 1, 0, NULL, ?, NULL)
     ON CONFLICT(provider, model_id, day) DO UPDATE SET
       requests = requests + 1,
       cooldown_until = NULL,
       last_latency_ms = excluded.last_latency_ms,
       last_error = NULL`
  ).run(provider, modelId, day, latencyMs);
}

function recordUsageFailure(provider, modelId, errorMsg, cooldownMs) {
  const day = todayKey();
  const cooldownUntil = cooldownMs > 0 ? new Date(Date.now() + cooldownMs).toISOString() : null;
  db.prepare(
    `INSERT INTO ai_usage (provider, model_id, day, requests, failures, cooldown_until, last_latency_ms, last_error)
     VALUES (?, ?, ?, 0, 1, ?, NULL, ?)
     ON CONFLICT(provider, model_id, day) DO UPDATE SET
       failures = failures + 1,
       cooldown_until = excluded.cooldown_until,
       last_error = excluded.last_error`
  ).run(provider, modelId, day, cooldownUntil, String(errorMsg || 'Error').slice(0, 240));
}

function isCoolingDown(usageRow) {
  if (!usageRow?.cooldown_until) return false;
  return new Date(usageRow.cooldown_until).getTime() > Date.now();
}

function cooldownForStatus(status, msg = '') {
  const low = msg.toLowerCase();
  if (status === 429 || low.includes('rate limit') || low.includes('quota')) {
    return 90_000; // 90s cooldown on rate limit
  }
  if (status === 404 || status === 402 || status === 403 || low.includes('not found') || low.includes('payment')) {
    return 20 * 60_000; // 20m cooldown on missing/paid/forbidden model
  }
  return 45_000;
}

/* ============ LIVE MODEL FETCHERS ============ */
async function fetchGeminiModels(apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) {
    throw new Error(`Gemini models fetch failed (${res.status})`);
  }
  const json = await res.json();
  const rawModels = Array.isArray(json.models) ? json.models : [];
  const fetchedAt = nowIso();
  const out = [];

  for (const m of rawModels) {
    const modelId = String(m.name || '').replace(/^models\//, '');
    if (!modelId) continue;
    const displayName = m.displayName || modelId;
    const methods = m.supportedGenerationMethods || [];
    const quota = matchGeminiQuota(modelId, displayName);
    const chatCapable = isChatSuitableGeminiModel(modelId, displayName, methods, quota);
    const zeroQuota = isZeroQuota(quota);
    // Keep models that support generateContent AND are not 0/0 quota (mark zero-quota clearly if kept)
    const isFree = !zeroQuota;

    out.push({
      id: `gemini::${modelId}`,
      provider: 'gemini',
      modelId,
      name: displayName,
      category: quota?.category || (chatCapable ? 'Text-out models' : 'Other models'),
      isFree,
      isChatCapable: chatCapable,
      isPreferred: Boolean(quota && !zeroQuota),
      contextLength: m.inputTokenLimit ?? null,
      quota: quota ? { ...quota, label: formatQuotaLabel(quota) } : null,
      meta: {
        methods,
        zeroQuota,
        outputTokenLimit: m.outputTokenLimit ?? null,
      },
      fetchedAt,
    });
  }
  return out;
}

async function fetchOpenRouterModels(apiKey) {
  const headers = {
    Accept: 'application/json',
    'HTTP-Referer': 'http://localhost:3001',
    'X-Title': 'Ontorage',
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch('https://openrouter.ai/api/v1/models', {
    headers,
    signal: AbortSignal.timeout(14_000),
  });
  if (!res.ok) {
    throw new Error(`OpenRouter models fetch failed (${res.status})`);
  }
  const json = await res.json();
  const rawModels = Array.isArray(json.data) ? json.data : [];
  const fetchedAt = nowIso();
  const out = [];

  for (const m of rawModels) {
    const modelId = String(m.id || '');
    if (!modelId) continue;
    const pricing = m.pricing || {};
    const promptZero = pricing.prompt === '0' || Number(pricing.prompt) === 0;
    const compZero = pricing.completion === '0' || Number(pricing.completion) === 0;
    const isFree = modelId.endsWith(':free') || (promptZero && compZero);
    const preferred = isOpenRouterPreferred(modelId);
    // Only cache FREE models from OpenRouter (plus preferred models flagged honestly if non-free)
    if (!isFree && !preferred) continue;
    if (!isChatSuitableOpenAiModel(modelId)) continue;

    out.push({
      id: `openrouter::${modelId}`,
      provider: 'openrouter',
      modelId,
      name: m.name || modelId,
      category: isFree ? 'Free Chat' : 'Preferred (Check Pricing)',
      isFree,
      isChatCapable: true,
      isPreferred: preferred,
      contextLength: m.context_length ?? null,
      quota: isFree ? { label: 'Free tier' } : null,
      meta: {
        promptPrice: pricing.prompt ?? null,
        completionPrice: pricing.completion ?? null,
      },
      fetchedAt,
    });
  }
  return out;
}

async function fetchNvidiaModels(apiKey) {
  const headers = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch('https://integrate.api.nvidia.com/v1/models', {
    headers,
    signal: AbortSignal.timeout(14_000),
  });
  if (!res.ok) {
    throw new Error(`NVIDIA NIM models fetch failed (${res.status})`);
  }
  const json = await res.json();
  const rawModels = Array.isArray(json.data) ? json.data : [];
  const fetchedAt = nowIso();
  const out = [];

  for (const m of rawModels) {
    const modelId = String(m.id || '');
    if (!modelId) continue;
    if (!isChatSuitableOpenAiModel(modelId)) continue;
    const preferred = isNvidiaPreferred(modelId);

    out.push({
      id: `nvidia::${modelId}`,
      provider: 'nvidia',
      modelId,
      name: modelId.split('/').pop() || modelId,
      category: preferred ? 'Preferred NIM Endpoint' : 'NVIDIA NIM Endpoint',
      isFree: true, // Free trial/developer NIM endpoint tier
      isChatCapable: true,
      isPreferred: preferred,
      contextLength: null,
      quota: { label: 'Free endpoint' },
      meta: { ownedBy: m.owned_by || null },
      fetchedAt,
    });
  }
  return out;
}

function saveProviderModels(provider, models) {
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM ai_models_cache WHERE provider = ?').run(provider);
    const stmt = db.prepare(
      `INSERT INTO ai_models_cache
       (id, provider, model_id, name, category, is_free, is_chat_capable, is_preferred, context_length, quota_json, meta_json, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const m of models) {
      stmt.run(
        m.id,
        m.provider,
        m.modelId,
        m.name,
        m.category,
        m.isFree ? 1 : 0,
        m.isChatCapable ? 1 : 0,
        m.isPreferred ? 1 : 0,
        m.contextLength ?? null,
        m.quota ? JSON.stringify(m.quota) : null,
        JSON.stringify(m.meta || {}),
        m.fetchedAt
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export async function refreshAllModels() {
  const results = {};
  await Promise.all(
    PROVIDERS.map(async (provider) => {
      const key = getProviderKey(provider);
      if (provider === 'gemini' && !key) {
        results[provider] = { ok: false, count: 0, error: 'No Gemini API key configured' };
        return;
      }
      if (provider === 'nvidia' && !key) {
        results[provider] = { ok: false, count: 0, error: 'No NVIDIA NIM API key configured' };
        return;
      }
      try {
        const list =
          provider === 'gemini'
            ? await fetchGeminiModels(key)
            : provider === 'openrouter'
            ? await fetchOpenRouterModels(key)
            : await fetchNvidiaModels(key);
        saveProviderModels(provider, list);
        results[provider] = {
          ok: true,
          count: list.length,
          freeChatCount: list.filter((m) => m.isFree && m.isChatCapable).length,
        };
      } catch (err) {
        results[provider] = {
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Fetch failed',
        };
      }
    })
  );
  return {
    results,
    models: listCachedModels(),
  };
}

export function listCachedModels() {
  const rows = db.prepare('SELECT * FROM ai_models_cache').all();
  const day = todayKey();
  const usageRows = db.prepare('SELECT * FROM ai_usage WHERE day = ?').all(day);
  const usageMap = new Map(usageRows.map((u) => [`${u.provider}::${u.model_id}`, u]));

  const models = rows.map((r) => {
    const u = usageMap.get(r.id);
    const quota = r.quota_json ? JSON.parse(r.quota_json) : null;
    const cooling = isCoolingDown(u);
    return {
      id: r.id,
      provider: r.provider,
      modelId: r.model_id,
      name: r.name,
      category: r.category,
      isFree: Boolean(r.is_free),
      isChatCapable: Boolean(r.is_chat_capable),
      isPreferred: Boolean(r.is_preferred),
      contextLength: r.context_length ?? null,
      quota,
      meta: r.meta_json ? JSON.parse(r.meta_json) : {},
      fetchedAt: r.fetched_at,
      usageToday: {
        requests: u?.requests || 0,
        failures: u?.failures || 0,
        lastLatencyMs: u?.last_latency_ms ?? null,
        lastError: u?.last_error || null,
        cooldownUntil: cooling ? u.cooldown_until : null,
      },
    };
  });

  // Sort: preferred + free + chat first, then high RPD, then alphabetical
  return models.sort((a, b) => scoreModel(b) - scoreModel(a));
}

function scoreModel(m) {
  if (!m.isChatCapable) return -1000;
  let score = 0;
  if (m.isFree) score += 200;
  else score -= 300;
  if (m.isPreferred) score += 120;
  if (m.usageToday?.cooldownUntil) score -= 500;

  const idLow = m.modelId.toLowerCase();

  // Prioritize reliable, fast, generous free-tier chat models first
  if (m.provider === 'gemini') {
    score += 45;
    if (m.quota?.rpd >= 10000) score += 50;
    else if (m.quota?.rpd >= 400) score += 75; // 3.5/3.1 Flash Lite — huge RPD & very smart
    else if (m.quota?.rpd >= 15) score += 40;
    if (/flash-lite/i.test(idLow)) score += 30;
    if (/flash(?!-lite)/i.test(idLow)) score += 25;
    if (/gemma-4/i.test(idLow)) score += 22;
    if (/pro|preview/i.test(idLow)) score += 10;
    if (m.meta?.zeroQuota) score -= 600;
  } else if (m.provider === 'openrouter') {
    score += 35;
    if (idLow.endsWith(':free')) score += 30;
    if (/gemini|llama|qwen|gemma|deepseek|nemotron|mistral|ernie|muse/i.test(idLow)) score += 20;
    if (m.contextLength && m.contextLength >= 32000) score += 15;
  } else if (m.provider === 'nvidia') {
    score += 30;
    if (/nemotron|mistral|kimi|glm|minimax|llama|qwen|deepseek/i.test(idLow)) score += 25;
    if (idLow.includes('ultra-550b') || idLow.includes('large')) score += 10;
  }

  // Slight penalty as daily quota gets close to limit
  const rpd = m.quota?.rpd;
  const used = m.usageToday?.requests || 0;
  if (rpd && rpd > 0 && used >= rpd) score -= 800;
  else if (rpd && rpd > 0) score -= Math.round((used / rpd) * 40);

  // Bonus for previously fast successful responses
  if (m.usageToday?.lastLatencyMs && m.usageToday.lastLatencyMs < 2500) score += 15;
  if (m.usageToday?.failures > 0) score -= Math.min(80, m.usageToday.failures * 20);

  return score;
}

/* ============ CHAT CALLERS ============ */
async function callGeminiChat(apiKey, modelId, systemPrompt, messages) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const body = {
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini ${res.status}: ${errText.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }

  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const reply = parts
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!reply) {
    throw new Error('Gemini returned empty response');
  }
  return reply;
}

async function callOpenAiCompatibleChat(endpoint, apiKey, modelId, systemPrompt, messages, extraHeaders = {}) {
  const chatMessages = [];
  if (systemPrompt) chatMessages.push({ role: 'system', content: systemPrompt });
  for (const m of messages) {
    chatMessages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model: modelId,
      messages: chatMessages,
      temperature: 0.7,
      max_tokens: 2048,
    }),
    signal: AbortSignal.timeout(28_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`${endpoint.includes('nvidia') ? 'NVIDIA' : 'OpenRouter'} ${res.status}: ${errText.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  const reply = typeof content === 'string'
    ? content.trim()
    : Array.isArray(content)
    ? content.map((p) => p.text || '').join('').trim()
    : '';
  if (!reply) throw new Error('Provider returned empty response');
  return reply;
}

async function invokeModel(candidate, systemPrompt, messages) {
  const key = getProviderKey(candidate.provider);
  if (!key) {
    const err = new Error(`No API key configured for ${candidate.provider}`);
    err.status = 401;
    throw err;
  }
  if (candidate.provider === 'gemini') {
    return callGeminiChat(key, candidate.modelId, systemPrompt, messages);
  }
  if (candidate.provider === 'openrouter') {
    return callOpenAiCompatibleChat(
      'https://openrouter.ai/api/v1/chat/completions',
      key,
      candidate.modelId,
      systemPrompt,
      messages,
      { 'HTTP-Referer': 'http://localhost:3001', 'X-Title': 'Ontorage' }
    );
  }
  return callOpenAiCompatibleChat(
    'https://integrate.api.nvidia.com/v1/chat/completions',
    key,
    candidate.modelId,
    systemPrompt,
    messages
  );
}

/* ============ CHATS PERSISTENCE ============ */
export function listAiChats() {
  return db.prepare('SELECT * FROM ai_chats ORDER BY updated_at DESC').all().map((c) => ({
    id: c.id,
    title: c.title,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));
}

export function getAiChatMessages(chatId) {
  return db
    .prepare('SELECT * FROM ai_messages WHERE chat_id = ? ORDER BY created_at ASC')
    .all(chatId)
    .map((m) => ({
      id: m.id,
      chatId: m.chat_id,
      role: m.role,
      content: m.content,
      provider: m.provider || null,
      modelId: m.model_id || null,
      modelName: m.model_name || null,
      latencyMs: m.latency_ms ?? null,
      meta: m.meta_json ? JSON.parse(m.meta_json) : {},
      createdAt: m.created_at,
    }));
}

export function createAiChat(title = 'New chat') {
  const id = uid('chat');
  const ts = nowIso();
  db.prepare('INSERT INTO ai_chats (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run(
    id,
    title,
    ts,
    ts
  );
  return { id, title, createdAt: ts, updatedAt: ts };
}

export function deleteAiChat(chatId) {
  db.prepare('DELETE FROM ai_chats WHERE id = ?').run(chatId);
  return { ok: true };
}

function sanitizeAiResponse(text = '') {
  // Preserve fenced code blocks while stripping stray ***, **, and literal divider asterisks
  const segments = String(text || '').split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // keep code blocks intact
      return seg
        // Drop standalone ***, **** lines
        .replace(/^\s*\*{3,}\s*$/gm, '')
        // Unwrap ***bold italic*** and **bold** so raw asterisks never appear
        .replace(/\*{3}([^*\n]+)\*{3}/g, '$1')
        .replace(/\*{2}([^*\n]+)\*{2}/g, '$1')
        // Remove any leftover orphan *** or ** markers
        .replace(/\*{2,}/g, '')
        .replace(/\n{3,}/g, '\n\n');
    })
    .join('')
    .trim();
}

function buildSystemPrompt(contextText = '') {
  const base = [
    'You are Ont Ai, the built-in planning, writing, and research assistant inside Ontorage (a Notion-style workspace with a Planner and playable X.com/social Media Vault).',
    'Give crisp, structured, actionable answers using clean headings (#/##), dash bullets (- ), numbered lists, pipe tables, and clickable links when helpful.',
    'Do NOT use ***, **, or decorative asterisk dividers anywhere in your response. Use plain clean text for emphasis.',
  ].join('\n');
  if (!contextText?.trim()) return base;
  return `${base}\n\n--- WORKSPACE CONTEXT ---\n${contextText.slice(0, 12000)}\n--- END CONTEXT ---`;
}

export async function runAiChat({
  chatId,
  message,
  contextText = '',
  selectedModel = 'auto',
  autoFreeOnly = true,
}) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) throw new Error('Message is required');

  let activeChatId = chatId;
  if (!activeChatId || !db.prepare('SELECT id FROM ai_chats WHERE id = ?').get(activeChatId)) {
    const title = cleanMsg.slice(0, 48) + (cleanMsg.length > 48 ? '…' : '');
    const created = createAiChat(title);
    activeChatId = created.id;
  }

  const ts = nowIso();
  const userMsgId = uid('msg');
  db.prepare(
    `INSERT INTO ai_messages (id, chat_id, role, content, created_at) VALUES (?, ?, 'user', ?, ?)`
  ).run(userMsgId, activeChatId, cleanMsg, ts);

  // Update chat title if it was still "New chat"
  const chatRow = db.prepare('SELECT title FROM ai_chats WHERE id = ?').get(activeChatId);
  if (chatRow?.title === 'New chat') {
    db.prepare('UPDATE ai_chats SET title = ?, updated_at = ? WHERE id = ?').run(
      cleanMsg.slice(0, 48) + (cleanMsg.length > 48 ? '…' : ''),
      ts,
      activeChatId
    );
  } else {
    db.prepare('UPDATE ai_chats SET updated_at = ? WHERE id = ?').run(ts, activeChatId);
  }

  // Ensure model cache is populated
  let cached = listCachedModels();
  if (cached.length === 0) {
    await refreshAllModels();
    cached = listCachedModels();
  }

  // Build candidate list
  const configured = cached.filter((m) => Boolean(getProviderKey(m.provider)) && m.isChatCapable);
  let candidates = [];

  if (selectedModel && selectedModel !== 'auto') {
    const exact = configured.find((m) => m.id === selectedModel);
    if (exact) {
      candidates = [exact];
    } else {
      // Allow direct fallback parsing of provider::modelId
      const [provider, ...rest] = selectedModel.split('::');
      const modelId = rest.join('::');
      if (PROVIDERS.includes(provider) && modelId && getProviderKey(provider)) {
        candidates = [{ id: selectedModel, provider, modelId, name: modelId }];
      }
    }
  } else {
    const eligible = configured.filter((m) => {
      if (autoFreeOnly && !m.isFree) return false;
      if (m.meta?.zeroQuota) return false;
      if (m.usageToday?.cooldownUntil) return false;
      if (m.quota?.rpd && m.quota.rpd > 0 && (m.usageToday?.requests || 0) >= m.quota.rpd) return false;
      return true;
    });
    // Fallback if everything is cooling down: still try non-zero-quota free models
    candidates = eligible.length > 0
      ? eligible
      : configured.filter((m) => (!autoFreeOnly || m.isFree) && !m.meta?.zeroQuota);
  }

  if (candidates.length === 0) {
    throw new Error('No available free AI models found. Check your API keys or click Refresh Models.');
  }

  // Keep last 12 messages for multi-turn context
  const history = getAiChatMessages(activeChatId).slice(-12);
  const systemPrompt = buildSystemPrompt(contextText);
  const fallbackTrail = [];

  // Try up to 8 candidates when auto-selecting for rock-solid resilience
  const maxAttempts = selectedModel && selectedModel !== 'auto' ? 1 : Math.min(8, candidates.length);
  let winner = null;
  let reply = '';
  let latencyMs = 0;

  for (let i = 0; i < maxAttempts; i += 1) {
    const candidate = candidates[i];
    const started = Date.now();
    try {
      reply = await invokeModel(candidate, systemPrompt, history);
      latencyMs = Date.now() - started;
      recordUsageSuccess(candidate.provider, candidate.modelId, latencyMs);
      winner = candidate;
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed';
      const status = err?.status || 0;
      recordUsageFailure(candidate.provider, candidate.modelId, msg, cooldownForStatus(status, msg));
      fallbackTrail.push({ model: candidate.id, error: msg.slice(0, 140) });
    }
  }

  if (!winner || !reply) {
    const summary = fallbackTrail.map((f) => `${f.model}: ${f.error}`).join(' | ');
    throw new Error(`All tried models failed (${summary.slice(0, 320)})`);
  }

  const cleanedReply = sanitizeAiResponse(reply);
  const assistantId = uid('msg');
  const ats = nowIso();
  const meta = { fallbackTrail };
  db.prepare(
    `INSERT INTO ai_messages (id, chat_id, role, content, provider, model_id, model_name, latency_ms, meta_json, created_at)
     VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    assistantId,
    activeChatId,
    cleanedReply,
    winner.provider,
    winner.modelId,
    winner.name || winner.modelId,
    latencyMs,
    JSON.stringify(meta),
    ats
  );
  db.prepare('UPDATE ai_chats SET updated_at = ? WHERE id = ?').run(ats, activeChatId);

  return {
    chatId: activeChatId,
    userMessage: { id: userMsgId, chatId: activeChatId, role: 'user', content: cleanMsg, createdAt: ts },
    assistantMessage: {
      id: assistantId,
      chatId: activeChatId,
      role: 'assistant',
      content: cleanedReply,
      provider: winner.provider,
      modelId: winner.modelId,
      modelName: winner.name || winner.modelId,
      latencyMs,
      meta,
      createdAt: ats,
    },
  };
}
