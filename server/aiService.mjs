import crypto from 'node:crypto';
import { db, getSettings } from './db.mjs';
import {
  formatQuotaLabel,
  isChatSuitableGeminiModel,
  isChatSuitableOpenAiModel,
  isNvidiaPreferred,
  isOpenRouterPreferred,
  isZeroQuota,
  matchGeminiQuota,
} from './aiCatalog.mjs';

export const PROVIDERS = ['gemini', 'openrouter', 'nvidia', 'openai'];

function normalizeOpenAiBaseUrl(raw = '') {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (/\/chat\/completions$/i.test(s)) return s.replace(/\/chat\/completions$/i, '');
  if (/\/models$/i.test(s)) return s.replace(/\/models$/i, '');
  return s;
}

function isLocalEndpoint(url = '') {
  return /^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])(?::\d+)?/i.test(url);
}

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

async function fetchOpenAiCompatModels(baseUrlRaw, apiKey) {
  const baseUrl = normalizeOpenAiBaseUrl(baseUrlRaw);
  if (!baseUrl) {
    throw new Error('Set an OpenAI-compatible Base URL (e.g. https://api.openai.com/v1 or http://localhost:11434/v1)');
  }
  const headers = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(`${baseUrl}/models`, {
    headers,
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`OpenAI-compatible models fetch failed (${res.status})`);
  }
  const json = await res.json();
  const rawModels = Array.isArray(json.data) ? json.data : Array.isArray(json) ? json : [];
  const fetchedAt = nowIso();
  const out = [];

  for (const m of rawModels) {
    const modelId = String(m.id || m.name || '');
    if (!modelId) continue;
    out.push({
      id: `openai::${modelId}`,
      provider: 'openai',
      modelId,
      name: m.name || modelId,
      category: 'OpenAI-Compatible',
      isFree: true,
      isChatCapable: true,
      isPreferred: true,
      contextLength: m.context_length ?? null,
      quota: { label: isLocalEndpoint(baseUrl) ? 'Local' : 'Custom API' },
      meta: { baseUrl },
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
  const settings = getSettings();
  await Promise.all(
    PROVIDERS.map(async (provider) => {
      const key = getProviderKey(provider);
      if (provider === 'gemini' && !key) {
        results[provider] = { ok: false, count: 0, error: 'Add a Gemini API key first' };
        return;
      }
      if (provider === 'nvidia' && !key) {
        results[provider] = { ok: false, count: 0, error: 'Add an NVIDIA NIM API key first' };
        return;
      }
      if (provider === 'openai') {
        const baseUrl = normalizeOpenAiBaseUrl(settings.aiOpenAiBaseUrl || '');
        if (!baseUrl) {
          results[provider] = { ok: false, count: 0, error: 'No OpenAI-compatible Base URL set' };
          return;
        }
        try {
          const list = await fetchOpenAiCompatModels(baseUrl, key);
          if (list.length === 0 && settings.aiOpenAiModel) {
            list.push({
              id: `openai::${settings.aiOpenAiModel}`,
              provider: 'openai',
              modelId: settings.aiOpenAiModel,
              name: settings.aiOpenAiModel,
              category: 'OpenAI-Compatible',
              isFree: true,
              isChatCapable: true,
              isPreferred: true,
              contextLength: null,
              quota: { label: isLocalEndpoint(baseUrl) ? 'Local' : 'Custom API' },
              meta: { baseUrl },
              fetchedAt: nowIso(),
            });
          }
          saveProviderModels('openai', list);
          results[provider] = { ok: true, count: list.length, freeChatCount: list.length };
        } catch (err) {
          // If endpoint doesn't expose /models but user entered a model ID, still save it
          if (settings.aiOpenAiModel) {
            saveProviderModels('openai', [
              {
                id: `openai::${settings.aiOpenAiModel}`,
                provider: 'openai',
                modelId: settings.aiOpenAiModel,
                name: settings.aiOpenAiModel,
                category: 'OpenAI-Compatible',
                isFree: true,
                isChatCapable: true,
                isPreferred: true,
                contextLength: null,
                quota: { label: isLocalEndpoint(baseUrl) ? 'Local' : 'Custom API' },
                meta: { baseUrl },
                fetchedAt: nowIso(),
              },
            ]);
            results[provider] = { ok: true, count: 1, freeChatCount: 1 };
          } else {
            results[provider] = { ok: false, count: 0, error: err instanceof Error ? err.message : 'Fetch failed' };
          }
        }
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

/* ============ ATTACHMENTS HELPER (IMAGES, PDF via unpdf, TEXT/CSV/CODE) ============ */
function splitDataUrl(dataUrl = '') {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

function summarizeAttachmentsForStorage(attachments = []) {
  return (Array.isArray(attachments) ? attachments : [])
    .slice(0, 6)
    .map((a) => ({
      id: a.id || uid('att'),
      name: String(a.name || 'attachment').slice(0, 120),
      kind: a.kind === 'image' || a.kind === 'pdf' ? a.kind : 'text',
      mime: String(a.mime || 'application/octet-stream'),
      size: Number(a.size || 0),
      // Store tiny image thumbnails only to keep SQLite nimble
      ...(a.kind === 'image' && typeof a.dataUrl === 'string' && a.dataUrl.length < 350_000
        ? { dataUrl: a.dataUrl }
        : {}),
    }));
}

function formatAttachmentTextAppendix(attachments = []) {
  const parts = [];
  for (const a of Array.isArray(attachments) ? attachments : []) {
    if (a?.textContent && String(a.textContent).trim()) {
      const tag = a.kind === 'pdf' ? `PDF: ${a.name}` : `FILE: ${a.name}`;
      parts.push(`\n--- ATTACHED ${tag} ---\n${String(a.textContent).slice(0, 18000)}\n--- END ${tag} ---`);
    }
  }
  return parts.join('\n');
}

export async function parseAttachmentBuffer({ buffer, name = 'file', mime = '' }) {
  const lower = String(name || '').toLowerCase();
  const safeMime = mime || 'application/octet-stream';
  if (safeMime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) {
    const imgMime = safeMime.startsWith('image/') ? safeMime : `image/${lower.endsWith('png') ? 'png' : 'jpeg'}`;
    return {
      id: uid('att'),
      name,
      mime: imgMime,
      kind: 'image',
      size: buffer.length,
      dataUrl: `data:${imgMime};base64,${buffer.toString('base64')}`,
    };
  }
  if (safeMime === 'application/pdf' || lower.endsWith('.pdf')) {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const uint8 = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    let textContent = '';
    let pageCount = 0;
    try {
      const pdf = await getDocumentProxy(uint8.slice());
      pageCount = pdf.numPages || 0;
      const extracted = await extractText(pdf, { mergePages: true });
      textContent = String(extracted?.text || '').trim().slice(0, 40000);
    } catch {
      textContent = '';
    }
    const includeBase64 = buffer.length <= 6 * 1024 * 1024;
    return {
      id: uid('att'),
      name,
      mime: 'application/pdf',
      kind: 'pdf',
      size: buffer.length,
      pageCount,
      textContent,
      ...(includeBase64 ? { dataUrl: `data:application/pdf;base64,${buffer.toString('base64')}` } : {}),
    };
  }
  // Treat as UTF-8 text/code/csv/json/md/html
  const textContent = buffer.toString('utf8').slice(0, 40000);
  return {
    id: uid('att'),
    name,
    mime: safeMime.startsWith('text/') ? safeMime : 'text/plain',
    kind: 'text',
    size: buffer.length,
    textContent,
  };
}

/* ============ CHAT CALLERS ============ */
async function callGeminiChat(apiKey, modelId, systemPrompt, messages, attachments = [], jsonMode = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const lastUserIdx = messages.reduce((acc, m, idx) => (m.role !== 'assistant' ? idx : acc), -1);
  const contents = messages.map((m, idx) => {
    const parts = [{ text: m.content }];
    if (idx === lastUserIdx && Array.isArray(attachments) && attachments.length > 0) {
      for (const att of attachments.slice(0, 6)) {
        if ((att.kind === 'image' || att.kind === 'pdf') && att.dataUrl) {
          const parsed = splitDataUrl(att.dataUrl);
          if (parsed && parsed.base64.length < 10_000_000) {
            parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } });
          }
        }
      }
      const appendix = formatAttachmentTextAppendix(attachments.filter((a) => a.kind !== 'pdf' || !a.dataUrl));
      if (appendix) parts[0].text = `${parts[0].text}\n${appendix}`;
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const body = {
    contents,
    generationConfig: {
      temperature: jsonMode ? 0.25 : 0.7,
      maxOutputTokens: jsonMode ? 8192 : 4096,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35_000),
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

async function callOpenAiCompatibleChat(endpoint, apiKey, modelId, systemPrompt, messages, extraHeaders = {}, attachments = [], jsonMode = false) {
  const lastUserIdx = messages.reduce((acc, m, idx) => (m.role !== 'assistant' ? idx : acc), -1);
  const hasImages = Array.isArray(attachments) && attachments.some((a) => a.kind === 'image' && a.dataUrl);
  const chatMessages = [];
  if (systemPrompt) chatMessages.push({ role: 'system', content: systemPrompt });
  messages.forEach((m, idx) => {
    const isTarget = idx === lastUserIdx && Array.isArray(attachments) && attachments.length > 0;
    if (!isTarget) {
      chatMessages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
      return;
    }
    const appendix = formatAttachmentTextAppendix(attachments);
    const fullText = appendix ? `${m.content}\n${appendix}` : m.content;
    if (hasImages) {
      const contentArr = [{ type: 'text', text: fullText }];
      for (const att of attachments.slice(0, 4)) {
        if (att.kind === 'image' && att.dataUrl) {
          contentArr.push({ type: 'image_url', image_url: { url: att.dataUrl } });
        }
      }
      chatMessages.push({ role: 'user', content: contentArr });
    } else {
      chatMessages.push({ role: 'user', content: fullText });
    }
  });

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
      temperature: jsonMode ? 0.25 : 0.7,
      max_tokens: jsonMode ? 8192 : 4096,
    }),
    signal: AbortSignal.timeout(35_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`${endpoint.includes('nvidia') ? 'NVIDIA' : endpoint.includes('openrouter') ? 'OpenRouter' : 'OpenAI-compat'} ${res.status}: ${errText.slice(0, 180)}`);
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

async function invokeModel(candidate, systemPrompt, messages, attachments = [], jsonMode = false) {
  const key = getProviderKey(candidate.provider);
  if (candidate.provider === 'openai') {
    const settings = getSettings();
    const baseUrl = normalizeOpenAiBaseUrl(settings.aiOpenAiBaseUrl || candidate.meta?.baseUrl || '');
    if (!baseUrl) {
      const err = new Error('No OpenAI-compatible Base URL configured');
      err.status = 400;
      throw err;
    }
    if (!key && !isLocalEndpoint(baseUrl)) {
      const err = new Error('No API key configured for OpenAI-compatible provider');
      err.status = 401;
      throw err;
    }
    return callOpenAiCompatibleChat(
      `${baseUrl}/chat/completions`,
      key || 'local',
      candidate.modelId,
      systemPrompt,
      messages,
      {},
      attachments,
      jsonMode
    );
  }
  if (!key) {
    const err = new Error(`No API key configured for ${candidate.provider}`);
    err.status = 401;
    throw err;
  }
  if (candidate.provider === 'gemini') {
    return callGeminiChat(key, candidate.modelId, systemPrompt, messages, attachments, jsonMode);
  }
  if (candidate.provider === 'openrouter') {
    return callOpenAiCompatibleChat(
      'https://openrouter.ai/api/v1/chat/completions',
      key,
      candidate.modelId,
      systemPrompt,
      messages,
      { 'HTTP-Referer': 'http://localhost:3001', 'X-Title': 'Ontorage' },
      attachments,
      jsonMode
    );
  }
  return callOpenAiCompatibleChat(
    'https://integrate.api.nvidia.com/v1/chat/completions',
    key,
    candidate.modelId,
    systemPrompt,
    messages,
    {},
    attachments,
    jsonMode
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

const VALID_ACTION_TYPES = new Set([
  'add_node', 'add_edge', 'clear_canvas', 'add_blocks', 'update_block', 'replace_blocks', 'create_task',
]);

function extractWorkspaceActions(raw = '') {
  const actions = [];
  // Match ```ontorage-actions OR ```json blocks that contain valid Ontorage workspace actions!
  const cleaned = String(raw || '').replace(/```(ontorage-actions|json)\s*([\s\S]*?)```/gi, (full, lang, jsonBody) => {
    try {
      const repaired = String(jsonBody || '').trim().replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(repaired);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.actions) ? parsed.actions : [parsed];
      const matched = list.filter((act) => act && typeof act === 'object' && VALID_ACTION_TYPES.has(act.type));
      if (matched.length > 0) {
        actions.push(...matched);
        return '';
      }
    } catch {
      // keep non-action code block intact unless it explicitly claimed ontorage-actions
    }
    return String(lang).toLowerCase() === 'ontorage-actions' ? '' : full;
  });
  return { cleanedText: cleaned.trim(), actions };
}

function buildSystemPrompt(contextText = '') {
  const base = [
    'You are Ont Ai, the built-in agentic assistant inside Ontorage (a Notion-style workspace with Free Write draw.io canvas, Planner, and playable X.com/social Media Vault).',
    'Give crisp, structured, actionable answers using clean headings (#/##), dash bullets (- ), numbered lists, pipe tables, and clickable links when helpful.',
    'Do NOT use ***, **, or decorative asterisk dividers anywhere in your response. Use plain clean text for emphasis.',
    '',
    'CRITICAL — REAL WORKSPACE EXECUTION:',
    'When the user asks you to ADD, DRAW, PLACE, CREATE, WRITE, INSERT, EDIT, POLISH, or BEAUTIFY something (including tables, paragraphs, headings, callouts, HTML widgets, Free Write shapes, or Planner tasks), DO NOT give instructions telling the user how to do it manually and DO NOT suggest generating charts/visuals unless they explicitly ask for a chart/diagram/slide deck! ACTUALLY execute it by including a fenced ```ontorage-actions JSON array block at the end of your reply (the app executes it automatically right at the user cursor and hides the JSON block).',
    'Supported action schemas:',
    '- Canvas shape/node (omit x/y to drop right at the user cursor!): {"type":"add_node","id":"n1","nodeType":"rect|pill|ellipse|diamond|triangle|parallelogram|hexagon|cylinder|cloud|star_shape|pentagon|callout_bubble|frame|sticky|text|icon","w":180,"h":96,"text":"Label","color":"amber|sky|emerald|rose|violet|ink|#hex","fill":true}',
    '- Canvas arrow/connector: {"type":"add_edge","fromId":"n1","toId":"n2","style":"curved|bendable|straight|elbow","color":"amber|sky|emerald|rose|violet|ink|#hex","label":"optional","arrowEnd":true}',
    '- Clear canvas: {"type":"clear_canvas"}',
    '- Add Notion page blocks (inserted right after the user active block/cursor!): {"type":"add_blocks","blocks":[{"type":"paragraph|h1|h2|h3|todo|bullet|numbered|callout|quote|code|divider","content":"text here"}]}',
    '- Add/Beautify native Table block: {"type":"add_blocks","blocks":[{"type":"table","props":{"hasHeader":true,"rows":[["Col A","Col B"],["Val 1","Val 2"]]}}]}',
    '- Beautify/Upgrade an existing block IN PLACE using its [id:blk_xxx] from WORKSPACE CONTEXT (e.g., turning a messy table into a polished styled table or clean HTML table widget with zebra rows, crisp borders, status badges, balanced padding, dark/glass aesthetic, NO charts!): {"type":"update_block","blockId":"blk_xxx","blockType":"table|html|paragraph|callout|h1|h2|h3|code","content":"HTML or text","props":{"hasHeader":true,"rows":[...],"htmlMode":"preview","htmlHeight":"medium"}}',
    '- Replace all page blocks (only when asked to reorganize/beautify the entire page): {"type":"replace_blocks","blocks":[...]}',
    '- Create Planner task: {"type":"create_task","title":"Task title","description":"details","priority":"low|medium|high|urgent","status":"todo|in_progress|done"}',
    'When asked to "beautify this table" or "make a beautiful table": prefer upgrading the block in place with `update_block` (using clean structured `html` with `htmlMode:"preview"` and crisp CSS status badges, header gradients, hover rows, and tabular-nums — OR a cleanly formatted native `table` if they ask for editable cells).',
    'Example when user says "add a rectangle to the canvas":',
    'Done — I added a rectangle right at your cursor.',
    '```ontorage-actions',
    '[{"type":"add_node","id":"r1","nodeType":"rect","w":190,"h":100,"text":"Rectangle","color":"amber","fill":true}]',
    '```',
  ].join('\n');
  if (!contextText?.trim()) return base;
  return `${base}\n\n--- WORKSPACE CONTEXT ---\n${contextText.slice(0, 12000)}\n--- END CONTEXT ---`;
}

export async function runAiChat({
  chatId,
  message,
  contextText = '',
  attachments = [],
  selectedModel = 'auto',
  autoFreeOnly = true,
}) {
  const safeAtts = Array.isArray(attachments) ? attachments.slice(0, 6) : [];
  const cleanMsg = String(message || '').trim() || (safeAtts.length ? 'Analyze the attached file(s).' : '');
  if (!cleanMsg) throw new Error('Message is required');

  let activeChatId = chatId;
  if (!activeChatId || !db.prepare('SELECT id FROM ai_chats WHERE id = ?').get(activeChatId)) {
    const title = cleanMsg.slice(0, 48) + (cleanMsg.length > 48 ? '…' : '');
    const created = createAiChat(title);
    activeChatId = created.id;
  }

  const ts = nowIso();
  const userMsgId = uid('msg');
  // Do NOT insert user message before LLM responds — only persist cleanly together when successful
  // (prevents failed attempts from leaving orphaned user prompts in SQLite history!)
  const storedAtts = summarizeAttachmentsForStorage(safeAtts);
  const userMeta = storedAtts.length ? { attachments: storedAtts } : {};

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

  // Build candidate list (include local OpenAI-compatible endpoints even without key)
  const settings = getSettings();
  const hasOpenAiBase = Boolean(normalizeOpenAiBaseUrl(settings.aiOpenAiBaseUrl || ''));
  const isProvReady = (prov) => {
    if (prov === 'openai') {
      return hasOpenAiBase && (Boolean(getProviderKey('openai')) || isLocalEndpoint(settings.aiOpenAiBaseUrl || ''));
    }
    return Boolean(getProviderKey(prov));
  };

  const configured = cached.filter((m) => isProvReady(m.provider) && m.isChatCapable);
  let candidates = [];

  if (selectedModel && selectedModel !== 'auto') {
    const exact = configured.find((m) => m.id === selectedModel);
    if (exact) {
      candidates = [exact];
    } else {
      // Allow direct fallback parsing of provider::modelId
      const [provider, ...rest] = selectedModel.split('::');
      const modelId = rest.join('::');
      if (PROVIDERS.includes(provider) && modelId && isProvReady(provider)) {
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

  // Keep clean alternating turns only (skip any legacy orphaned unanswered user rows from old failures!)
  const rawHistory = getAiChatMessages(activeChatId).slice(-14);
  const cleanHistory = [];
  for (let idx = 0; idx < rawHistory.length; idx += 1) {
    const msg = rawHistory[idx];
    if (msg.role === 'user' && (idx === rawHistory.length - 1 || rawHistory[idx + 1].role !== 'assistant')) {
      continue;
    }
    cleanHistory.push(msg);
  }
  const history = [
    ...cleanHistory.slice(-10),
    { id: userMsgId, chatId: activeChatId, role: 'user', content: cleanMsg, meta: userMeta, createdAt: ts },
  ];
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
      reply = await invokeModel(candidate, systemPrompt, history, safeAtts);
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

  const { cleanedText: actionStripped, actions } = extractWorkspaceActions(reply);
  const cleanedReply = sanitizeAiResponse(actionStripped || (actions.length ? 'Done — applied your requested changes directly to Ontorage.' : reply));
  const assistantId = uid('msg');
  const ats = nowIso();
  const meta = { fallbackTrail, ...(actions.length ? { actions } : {}) };
  db.prepare(
    `INSERT INTO ai_messages (id, chat_id, role, content, meta_json, created_at) VALUES (?, ?, 'user', ?, ?, ?)`
  ).run(userMsgId, activeChatId, cleanMsg, JSON.stringify(userMeta), ts);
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
    userMessage: { id: userMsgId, chatId: activeChatId, role: 'user', content: cleanMsg, meta: userMeta, createdAt: ts },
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

/* ============ STRUCTURED JSON EXTRACTION & GENERATORS (VISUALS / NAPKIN AI / PPT DECKS) ============ */
function stripThinkingTags(raw = '') {
  return String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function extractJsonObject(raw = '') {
  const stripped = stripThinkingTags(raw);
  const candidates = [];
  // Gather all fenced code blocks
  const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m;
  while ((m = fenceRe.exec(stripped)) !== null) {
    candidates.push(m[1].trim());
  }
  candidates.push(stripped);

  for (const cand of candidates) {
    const firstBrace = cand.indexOf('{');
    const lastBrace = cand.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const slice = cand.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1');
      try {
        return JSON.parse(slice);
      } catch {
        // try escaping raw control newlines inside string literals
        try {
          const sane = slice.replace(/[\u0000-\u001F]+/g, ' ');
          return JSON.parse(sane);
        } catch {
          // continue
        }
      }
    }
  }
  return null;
}

// Convert raw HTML tables & strip HTML comments so AI visualizers see clean structured rows (never "IDNameAgeSalary"!)
function htmlToReadableText(raw = '') {
  let s = String(raw || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/&lt;!--[\s\S]*?--&gt;/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '');
  if (/<table\b/i.test(s) || /<tr\b/i.test(s)) {
    s = s.replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, (_m, rowInner) => {
      const cells = [];
      rowInner.replace(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi, (_cm, cellInner) => {
        const cleanCell = cellInner
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/gi, ' ')
          .replace(/&amp;/gi, '&')
          .replace(/&lt;/gi, '<')
          .replace(/&gt;/gi, '>')
          .replace(/\s+/g, ' ')
          .trim();
        cells.push(cleanCell);
        return '';
      });
      return cells.length ? `| ${cells.join(' | ')} |\n` : '';
    });
  }
  s = s
    .replace(/<\/(?:td|th)>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:div|p|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s;
}

function detectUnitFromText(text = '') {
  const s = String(text || '');
  if (/₹/.test(s)) return '₹';
  if (/\$/.test(s)) return '$';
  if (/€/.test(s)) return '€';
  if (/£/.test(s)) return '£';
  if (/\d\s*%/.test(s)) return '%';
  return '';
}

// Extract the largest contiguous structured table (Markdown pipe table, un-piped `a | b | c`, or TSV)
// preserving EVERY row (up to 100) and EVERY column (up to 16) so large tables never lose data!
function extractFullTableFromText(text = '') {
  const clean = htmlToReadableText(text);
  if (!clean) return null;
  const rawLines = clean.split(/\r?\n/).map((l) => l.trim());

  const splitPipe = (line) => {
    let t = line;
    if (t.startsWith('|')) t = t.slice(1);
    if (t.endsWith('|')) t = t.slice(0, -1);
    return t.split('|').map((c) => c.trim());
  };

  // Scan contiguous pipe-table blocks (requires >= 1 pipe and >= 2 cells)
  const blocks = [];
  let cur = [];
  for (const line of rawLines) {
    const isMeta = /^(ACTIVE PAGE|ACTIVE THEME|USER SELECTED DATA|PLANNER TASKS|MEDIA VAULT|HTML Widget source|---)/i.test(line);
    if (!isMeta && line.includes('|') && splitPipe(line).length >= 2) {
      cur.push(line);
    } else if (cur.length > 0) {
      blocks.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) blocks.push(cur);

  // Fallback to TSV block if no pipe table with >= 2 rows
  let best = blocks.filter((b) => b.length >= 2).sort((a, b) => b.length - a.length)[0] || null;
  let mode = 'pipe';
  if (!best) {
    const tsvBlocks = [];
    let tCur = [];
    for (const line of rawLines) {
      if (line.includes('\t') && line.split('\t').length >= 2) tCur.push(line);
      else if (tCur.length > 0) {
        tsvBlocks.push(tCur);
        tCur = [];
      }
    }
    if (tCur.length > 0) tsvBlocks.push(tCur);
    best = tsvBlocks.filter((b) => b.length >= 2).sort((a, b) => b.length - a.length)[0] || null;
    mode = 'tsv';
  }
  if (!best) return null;

  const parseRow = (line) => (mode === 'pipe' ? splitPipe(line) : line.split('\t').map((c) => c.trim()));
  const filtered = best.filter((l) => !/^\|?[\s\-:|]+\|?$/.test(l));
  if (filtered.length < 2) return null;

  const parsed = filtered.map(parseRow);
  const colCount = Math.min(16, Math.max(...parsed.map((r) => r.length)));
  if (colCount < 2) return null;

  const headers = Array.from({ length: colCount }, (_, ci) => parsed[0][ci] || `Col ${ci + 1}`);
  const rows = parsed.slice(1, 101).map((r) =>
    Array.from({ length: colCount }, (_, ci) => String(r[ci] ?? '').slice(0, 120))
  ).filter((r) => r.some((c) => c.trim().length > 0));

  if (rows.length === 0) return null;
  return { headers, rows };
}

function findBestTableColumns(table) {
  const { headers, rows } = table;
  const colCount = headers.length;
  const isSeqId = (ci) => {
    const h = String(headers[ci] || '').toLowerCase();
    const vals = rows.map((r) => String(r[ci] || '').trim()).filter(Boolean);
    const allInts = vals.length > 0 && vals.every((v) => /^\d+$/.test(v));
    if (allInts && /^(id|sr\.?\s*no\.?|no\.?|#|index|rank|row)$/i.test(h)) return true;
    return allInts && ci === 0 && vals.length >= 2 && Number(vals[0]) === 1 && Number(vals[1]) === 2;
  };
  const isCurrOrPct = (s) => /^[₹$€£]\s*-?\d[\d,]*(\.\d+)?$/.test(s) || /^-?\d[\d,]*(\.\d+)?\s*%$/.test(s);
  const isNum = (s) => /^-?\d[\d,]*(\.\d+)?$/.test(String(s || '').replace(/[₹$€£,\s%]/g, '')) && /\d/.test(String(s || ''));

  // Pick best numeric column: rightmost currency/percent column first, else rightmost numeric non-ID column
  let numIdx = -1;
  for (let ci = colCount - 1; ci >= 0; ci -= 1) {
    const nonEmpty = rows.map((r) => r[ci]).filter(Boolean);
    if (nonEmpty.length && nonEmpty.filter(isCurrOrPct).length >= Math.max(1, nonEmpty.length * 0.5)) {
      numIdx = ci;
      break;
    }
  }
  if (numIdx === -1) {
    for (let ci = colCount - 1; ci >= 0; ci -= 1) {
      if (isSeqId(ci)) continue;
      const nonEmpty = rows.map((r) => r[ci]).filter(Boolean);
      if (nonEmpty.length && nonEmpty.filter(isNum).length >= Math.max(1, nonEmpty.length * 0.5)) {
        numIdx = ci;
        break;
      }
    }
  }

  // Pick best label column (skip sequential ID column when another text column exists)
  let labelIdx = 0;
  if (isSeqId(0) && colCount >= 2) {
    for (let ci = 1; ci < colCount; ci += 1) {
      if (ci !== numIdx) {
        labelIdx = ci;
        break;
      }
    }
  }
  return { labelIdx, numIdx };
}

// Deterministic fallback parser: extracts ALL real rows & columns directly from selected text/table/bullets
// so users NEVER get truncated 16-row charts or generic "Discover / Plan / Execute / Review" placeholders!
function deriveItemsFromText(contextText = '', prompt = '') {
  const fullTable = extractFullTableFromText(contextText) || extractFullTableFromText(prompt);
  if (fullTable && fullTable.rows.length > 0) {
    const { labelIdx, numIdx } = findBestTableColumns(fullTable);
    return fullTable.rows.slice(0, 50).map((cells, idx) => {
      const rawNum = numIdx >= 0 ? String(cells[numIdx] || '').replace(/[^0-9.-]/g, '') : '';
      const val = rawNum !== '' && Number.isFinite(Number(rawNum)) ? Number(rawNum) : undefined;
      const extraDetails = fullTable.headers
        .map((h, ci) => {
          if (ci === labelIdx || ci === numIdx || !cells[ci]) return null;
          return `${h}: ${cells[ci]}`;
        })
        .filter(Boolean)
        .join(' · ')
        .slice(0, 180);
      return {
        id: `vi_${idx + 1}`,
        label: String(cells[labelIdx] || `Row ${idx + 1}`).slice(0, 52),
        detail: extraDetails,
        value: val,
        quadrant: ['tl', 'tr', 'bl', 'br'][idx % 4],
      };
    });
  }

  const src = htmlToReadableText(contextText).trim();
  const rawLines = (src || htmlToReadableText(prompt))
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(ACTIVE PAGE|ACTIVE THEME|USER SELECTED DATA(?:\s*\/\s*ASSET)?|PLANNER TASKS|MEDIA VAULT|HTML Widget source|Create a visual chart):/i.test(l) && !/^---/.test(l));

  const out = [];
  for (let li = 0; li < rawLines.length; li += 1) {
    const line = rawLines[li];
    if (out.length >= 40) break;
    const clean = line.replace(/^(?:[-*•]+|\d+[.)]|\[[ xX]\])\s*/, '').replace(/^\[id:[^\]]+\]\s*/i, '').replace(/^[A-Z0-9_]+:\s*/i, '').trim();
    if (!clean || clean.length < 2) continue;
    const kv = clean.match(/^([^:—–-]{2,44})\s*[:—–-]\s*(.+)$/);
    if (kv) {
      const numMatch = kv[2].match(/(-?\d[\d,]*(?:\.\d+)?)/);
      out.push({
        id: `vi_${out.length + 1}`,
        label: kv[1].trim().slice(0, 48),
        detail: kv[2].trim().slice(0, 130),
        value: numMatch ? Number(numMatch[1].replace(/,/g, '')) : undefined,
        quadrant: ['tl', 'tr', 'bl', 'br'][out.length % 4],
      });
    } else {
      const numMatch = clean.match(/(-?\d[\d,]*(?:\.\d+)?)/);
      const words = clean.split(/\s+/);
      const label = words.slice(0, Math.min(4, words.length)).join(' ').slice(0, 44);
      out.push({
        id: `vi_${out.length + 1}`,
        label,
        detail: words.length > 4 ? words.slice(4).join(' ').slice(0, 130) : '',
        value: numMatch ? Number(numMatch[1].replace(/,/g, '')) : undefined,
        quadrant: ['tl', 'tr', 'bl', 'br'][out.length % 4],
      });
    }
  }
  return out;
}

function formatStatVal(val, unit = '') {
  if (!Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  const str = abs >= 1_000_000 ? `${(val / 1_000_000).toFixed(1)}M` : abs >= 10_000 ? `${(val / 1_000).toFixed(1)}K` : Number.isInteger(val) ? val.toLocaleString() : val.toFixed(1);
  return unit === '₹' || unit === '$' || unit === '€' || unit === '£' ? `${unit}${str}` : `${str}${unit}`;
}

function deriveDeckFromText(contextText = '', prompt = '', options = {}) {
  const theme = VALID_DECK_THEMES.has(options.theme) ? options.theme : 'dark_studio';
  const cleanCtx = htmlToReadableText(contextText || '');
  const pageTitleMatch = cleanCtx.match(/ACTIVE PAGE:\s*"([^"]+)"/i);
  const firstHeadingMatch = cleanCtx.match(/(?:^|\n)\s*\[id:[^\]]+\]\s*H[1-4]:\s*(.+)/i) || cleanCtx.match(/(?:^|\n)#+\s*(.+)/);
  const cleanedPrompt = htmlToReadableText(prompt).replace(/^(?:build|create|make)\s+(?:a|an)\s+(?:\d+-slide\s+)?(?:presentation|deck|slides?)\s*(?:from|based on|about|for)?\s*/i, '').replace(/["']/g, '').trim();
  const title = (pageTitleMatch?.[1] || firstHeadingMatch?.[1] || cleanedPrompt || 'Presentation Deck').slice(0, 72);

  const tbl = extractFullTableFromText(contextText) || extractFullTableFromText(prompt);
  const unit = detectUnitFromText(cleanCtx || prompt);

  // Parse real sections (headings + paragraphs/bullets) out of the user's page/selection
  const rawLines = cleanCtx
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(ACTIVE THEME|ACTIVE PAGE|USER SELECTED DATA|PLANNER TASKS|MEDIA VAULT|HTML Widget source):/i.test(l) && !/^---/.test(l) && !/^\|?[\s\-:|]+\|?$/.test(l));

  const sections = [];
  let curSec = null;
  for (const line of rawLines) {
    if (line.includes('|') && line.split('|').length >= 3) continue; // handled via tbl
    const blkMatch = line.match(/^\[id:[^\]]+\]\s*([A-Z0-9_]+):\s*(.*)$/i);
    const kind = blkMatch ? blkMatch[1].toUpperCase() : '';
    const body = (blkMatch ? blkMatch[2] : line).replace(/^(?:[-*•]+|\d+[.)]|\[[ xX]\])\s*/, '').trim();
    if (!body || body === 'TABLE:' || body === 'DIVIDER:' || body === 'IMAGE:' || body === 'EMBED:') continue;
    if (/^H[1-4]$/.test(kind) || /^#{1,4}\s/.test(line)) {
      const heading = body.replace(/^#+\s*/, '').slice(0, 72);
      if (heading) {
        curSec = { heading, bullets: [] };
        sections.push(curSec);
      }
    } else {
      if (!curSec) {
        curSec = { heading: 'Key Points', bullets: [] };
        sections.push(curSec);
      }
      curSec.bullets.push(body.slice(0, 175));
    }
  }

  const slides = [];
  slides.push({
    id: 'sl_1',
    layout: 'title',
    kicker: options.audience ? `FOR ${String(options.audience).toUpperCase()}` : 'PRESENTATION',
    title,
    subtitle: [
      sections.length ? `${sections.length} section${sections.length > 1 ? 's' : ''}` : null,
      tbl ? `${tbl.rows.length} records × ${tbl.headers.length} columns` : null,
    ].filter(Boolean).join(' · ') || 'Prepared from your workspace notes',
    speakerNotes: `Introduce "${title}" and outline the key points covered in this deck.`,
  });

  // Real KPI stats slide when a numeric table is present
  if (tbl) {
    const { labelIdx, numIdx } = findBestTableColumns(tbl);
    if (numIdx >= 0) {
      const nums = tbl.rows.map((r) => Number(String(r[numIdx] || '').replace(/[^0-9.-]/g, ''))).filter((v) => Number.isFinite(v));
      if (nums.length > 0) {
        const total = nums.reduce((s, v) => s + v, 0);
        const avg = total / nums.length;
        const max = Math.max(...nums);
        const maxIdx = tbl.rows.findIndex((r) => Number(String(r[numIdx] || '').replace(/[^0-9.-]/g, '')) === max);
        slides.push({
          id: `sl_${slides.length + 1}`,
          layout: 'stats',
          kicker: 'DATA SNAPSHOT',
          title: `${tbl.headers[numIdx]} Overview`,
          subtitle: `Computed from all ${tbl.rows.length} rows`,
          stats: [
            { label: 'Records', value: String(tbl.rows.length) },
            { label: `Total ${tbl.headers[numIdx]}`, value: formatStatVal(total, unit) },
            { label: `Average ${tbl.headers[numIdx]}`, value: formatStatVal(avg, unit) },
            { label: maxIdx >= 0 ? `Top: ${tbl.rows[maxIdx][labelIdx]}` : `Peak ${tbl.headers[numIdx]}`, value: formatStatVal(max, unit) },
          ].slice(0, 4),
          speakerNotes: `Walk through totals and standout values across all ${tbl.rows.length} records.`,
        });
      }
    }

    // Real Table Slide(s) — up to 10 rows per slide × 8 columns so real data is faithfully shown!
    const shownHeaders = tbl.headers.slice(0, 8);
    for (let start = 0; start < Math.min(tbl.rows.length, 30); start += 10) {
      const chunk = tbl.rows.slice(start, start + 10).map((r) => r.slice(0, 8));
      slides.push({
        id: `sl_${slides.length + 1}`,
        layout: 'table',
        kicker: 'SOURCE DATA',
        title: start === 0 ? `${title} — Table Data` : `Table Data (Rows ${start + 1}–${start + chunk.length})`,
        table: [shownHeaders, ...chunk],
        speakerNotes: `Source table rows ${start + 1} to ${start + chunk.length} of ${tbl.rows.length}.`,
      });
      if (slides.length >= 9) break;
    }

    // Embedded Visual Chart Slide grounded directly in real table numbers
    slides.push({
      id: `sl_${slides.length + 1}`,
      layout: 'visual',
      kicker: 'VISUAL BREAKDOWN',
      title: `${title} Chart`,
      visual: normalizeVisualSpec(null, title, {
        diagramType: tbl.rows.length > 8 ? 'horizontal_bar' : 'bar',
        palette: theme === 'clean_light' || theme === 'warm_editorial' ? 'light' : theme === 'emerald_exec' ? 'emerald' : theme === 'sunset_creator' ? 'sunset' : theme === 'midnight_pitch' ? 'midnight' : 'amber',
      }, contextText),
      speakerNotes: 'Highlight the highest and lowest performing rows visually.',
    });
  }

  // Real Content Slides from page sections / headings / bullets
  const nonEmptySections = sections.filter((s) => s.bullets.length > 0);
  if (nonEmptySections.length >= 2) {
    for (let i = 0; i < nonEmptySections.length && slides.length < 11; i += 1) {
      const s = nonEmptySections[i];
      if (s.bullets.length >= 4 && i % 2 === 1) {
        const mid = Math.ceil(s.bullets.length / 2);
        slides.push({
          id: `sl_${slides.length + 1}`,
          layout: 'two_column',
          kicker: `SECTION ${i + 1}`,
          title: s.heading,
          columns: [
            { heading: 'Part 1', items: s.bullets.slice(0, mid).slice(0, 5) },
            { heading: 'Part 2', items: s.bullets.slice(mid).slice(0, 5) },
          ],
          speakerNotes: s.bullets.join(' '),
        });
      } else {
        slides.push({
          id: `sl_${slides.length + 1}`,
          layout: 'bullets',
          kicker: `SECTION ${i + 1}`,
          title: s.heading,
          bullets: s.bullets.slice(0, 6),
          speakerNotes: s.bullets.join(' '),
        });
      }
    }
  } else if (nonEmptySections.length === 1) {
    const allB = nonEmptySections[0].bullets;
    for (let i = 0; i < allB.length && slides.length < 10; i += 5) {
      slides.push({
        id: `sl_${slides.length + 1}`,
        layout: 'bullets',
        kicker: i === 0 ? 'OVERVIEW' : 'DETAILS',
        title: i === 0 ? nonEmptySections[0].heading : `${nonEmptySections[0].heading} (cont.)`,
        bullets: allB.slice(i, i + 5),
        speakerNotes: allB.slice(i, i + 5).join(' '),
      });
    }
  }

  const summaryBullets = [
    tbl ? `Includes full source dataset (${tbl.rows.length} rows × ${tbl.headers.length} columns)` : null,
    ...nonEmptySections.slice(0, 4).map((s) => `${s.heading}: ${s.bullets[0]?.slice(0, 90) || ''}`),
  ].filter(Boolean).slice(0, 5);

  if (summaryBullets.length === 0) {
    summaryBullets.push(cleanedPrompt || `Key highlights for ${title}`);
  }

  slides.push({
    id: `sl_${slides.length + 1}`,
    layout: 'summary',
    kicker: 'TAKEAWAYS',
    title: 'Summary & Next Steps',
    bullets: summaryBullets,
    speakerNotes: 'Recap key points and align on concrete follow-up actions.',
  });

  return {
    id: uid('dck'),
    title,
    subtitle: options.audience ? `Prepared for ${options.audience}` : '',
    theme,
    audience: options.audience || '',
    slides,
  };
}

const VALID_VISUAL_TYPES = new Set([
  'flowchart', 'timeline', 'mindmap', 'comparison', 'pyramid', 'funnel', 'quadrant', 'cycle',
  'bar', 'horizontal_bar', 'line', 'donut', 'kpi_grid', 'infographic',
  'swot', 'roadmap', 'radar', 'venn', 'process_chevron', 'scorecard', 'data_table',
]);
const VALID_PALETTES = new Set(['amber', 'midnight', 'emerald', 'sunset', 'ocean', 'crimson', 'mono', 'pastel', 'light']);
const VALID_SLIDE_LAYOUTS = new Set(['title', 'bullets', 'two_column', 'stats', 'timeline', 'table', 'quote', 'visual', 'summary']);
const VALID_DECK_THEMES = new Set(['dark_studio', 'warm_editorial', 'midnight_pitch', 'clean_light', 'emerald_exec', 'sunset_creator']);

function normalizeVisualSpec(obj, prompt, options = {}, contextText = '') {
  const reqType = VALID_VISUAL_TYPES.has(options.diagramType) ? options.diagramType : null;
  const rawType = VALID_VISUAL_TYPES.has(obj?.type) ? obj.type : null;
  const type = reqType || rawType || 'infographic';
  const palette = VALID_PALETTES.has(options.palette)
    ? options.palette
    : VALID_PALETTES.has(obj?.palette)
    ? obj.palette
    : 'amber';

  const tableData = extractFullTableFromText(contextText) || extractFullTableFromText(prompt);

  // Accept alternate array keys free models sometimes output!
  const rawItems =
    (Array.isArray(obj?.items) && obj.items) ||
    (Array.isArray(obj?.nodes) && obj.nodes) ||
    (Array.isArray(obj?.steps) && obj.steps) ||
    (Array.isArray(obj?.data) && obj.data) ||
    (Array.isArray(obj?.points) && obj.points) ||
    (Array.isArray(obj?.metrics) && obj.metrics) ||
    (Array.isArray(obj?.sections) && obj.sections) ||
    (Array.isArray(obj?.entries) && obj.entries) ||
    (Array.isArray(obj?.cards) && obj.cards) ||
    [];

  let items = rawItems
    .slice(0, 50)
    .map((it, idx) => {
      const cleanedNum = String(it?.value ?? '').replace(/[^0-9.-]/g, '');
      const parsedNum = cleanedNum !== '' && Number.isFinite(Number(cleanedNum)) ? Number(cleanedNum) : undefined;
      return {
        id: it?.id || `vi_${idx + 1}`,
        label: String(it?.label || it?.title || it?.name || it?.heading || `Item ${idx + 1}`).slice(0, 56),
        detail: it?.detail || it?.description || it?.summary || it?.text ? String(it.detail || it.description || it.summary || it.text).slice(0, 180) : '',
        value: typeof it?.value === 'number' && Number.isFinite(it.value) ? it.value : parsedNum,
        delta: it?.delta ? String(it.delta).slice(0, 24) : undefined,
        group: it?.group || it?.phase || it?.category ? String(it.group || it.phase || it.category).slice(0, 32) : undefined,
        quadrant: ['tl', 'tr', 'bl', 'br'].includes(it?.quadrant) ? it.quadrant : ['tl', 'tr', 'bl', 'br'][idx % 4],
        icon: it?.icon ? String(it.icon) : undefined,
      };
    })
    .filter((it) => it.label.trim());

  const derived = deriveItemsFromText(contextText, prompt);
  const derivedWithNums = derived.filter((d) => d.value !== undefined && d.value > 0);
  const llmWithNums = items.filter((d) => d.value !== undefined && d.value > 0);

  // If a real table exists and LLM dropped ANY row, numeric value, or column detail -> use deterministic extraction preserving ALL rows & columns!
  if (tableData && (items.length < tableData.rows.length || llmWithNums.length < derivedWithNums.length)) {
    items = derived;
  } else if (derivedWithNums.length >= 2 && (items.length < derivedWithNums.length || llmWithNums.length < derivedWithNums.length)) {
    items = derived;
  } else if (items.length < 2) {
    if (items.length === 1 && derived.length > 0) {
      const seen = new Set(items.map((it) => it.label.toLowerCase()));
      for (const d of derived) {
        if (!seen.has(d.label.toLowerCase()) && items.length < 50) {
          items.push({ ...d, id: `vi_${items.length + 1}` });
          seen.add(d.label.toLowerCase());
        }
      }
    } else if (derived.length >= 2) {
      items = derived;
    } else if (items.length === 0 && derived.length === 1) {
      items = [derived[0], { id: 'vi_2', label: 'Key Insight', detail: htmlToReadableText(prompt).slice(0, 90), quadrant: 'tr' }];
    }
  }

  const autoUnit = obj?.unit ? String(obj.unit).slice(0, 16) : detectUnitFromText(contextText);

  return {
    id: uid('vis'),
    title: String(obj?.title || prompt.split('\n')[0].replace(/^create a visual (?:summary & chart|chart).*?:\s*/i, '').slice(0, 62) || 'Visual Summary').slice(0, 80),
    subtitle: obj?.subtitle ? String(obj.subtitle).slice(0, 120) : tableData ? `${tableData.rows.length} rows × ${tableData.headers.length} columns` : '',
    type,
    palette,
    axisLabels: obj?.axisLabels || { top: 'High Impact', bottom: 'Low Impact', left: 'Low Effort', right: 'High Effort' },
    unit: autoUnit,
    items,
    ...(tableData ? { tableData } : {}),
  };
}

function normalizeDeckSpec(obj, prompt, options = {}, contextText = '') {
  const theme = VALID_DECK_THEMES.has(options.theme)
    ? options.theme
    : VALID_DECK_THEMES.has(obj?.theme)
    ? obj.theme
    : 'dark_studio';

  const fallbackDeck = deriveDeckFromText(contextText, prompt, options);
  const tbl = extractFullTableFromText(contextText) || extractFullTableFromText(prompt);
  const deckVisPalette =
    theme === 'clean_light' || theme === 'warm_editorial'
      ? 'light'
      : theme === 'emerald_exec'
      ? 'emerald'
      : theme === 'sunset_creator'
      ? 'sunset'
      : theme === 'midnight_pitch'
      ? 'midnight'
      : 'amber';

  const rawSlides = Array.isArray(obj?.slides) ? obj.slides : [];
  let slides = rawSlides.slice(0, 18).map((s, idx) => {
    const layout = VALID_SLIDE_LAYOUTS.has(s?.layout)
      ? s.layout
      : idx === 0
      ? 'title'
      : 'bullets';
    return {
      id: s?.id || `sl_${idx + 1}`,
      layout,
      title: String(s?.title || (idx === 0 ? obj?.title || fallbackDeck.title : `Slide ${idx + 1}`)).slice(0, 90),
      subtitle: s?.subtitle ? String(s.subtitle).slice(0, 160) : '',
      kicker: s?.kicker ? String(s.kicker).slice(0, 40) : '',
      bullets: Array.isArray(s?.bullets) ? s.bullets.map((b) => String(b).slice(0, 200)).slice(0, 8) : undefined,
      columns: Array.isArray(s?.columns)
        ? s.columns.slice(0, 3).map((c) => ({
            heading: String(c?.heading || 'Column').slice(0, 48),
            items: Array.isArray(c?.items) ? c.items.map((x) => String(x).slice(0, 160)).slice(0, 6) : [],
          }))
        : undefined,
      stats: Array.isArray(s?.stats)
        ? s.stats.slice(0, 4).map((st) => ({
            label: String(st?.label || 'Metric').slice(0, 40),
            value: String(st?.value ?? '0').slice(0, 24),
            delta: st?.delta ? String(st.delta).slice(0, 20) : undefined,
          }))
        : undefined,
      table: Array.isArray(s?.table)
        ? s.table.slice(0, 12).map((row) => (Array.isArray(row) ? row.slice(0, 8).map((cell) => String(cell ?? '').slice(0, 80)) : []))
        : undefined,
      quote: s?.quote && typeof s.quote === 'object'
        ? { text: String(s.quote.text || '').slice(0, 260), author: s.quote.author ? String(s.quote.author).slice(0, 60) : '' }
        : undefined,
      visual: s?.visual && typeof s.visual === 'object'
        ? normalizeVisualSpec(s.visual, s?.title || prompt, { palette: deckVisPalette }, contextText)
        : undefined,
      speakerNotes: s?.speakerNotes ? String(s.speakerNotes).slice(0, 500) : '',
    };
  });

  // Never serve an empty/generic/placeholder deck when real context exists!
  const hasRealContent = slides.some(
    (s) =>
      (s.layout !== 'title' && ((s.bullets?.length || 0) > 0 || (s.columns?.length || 0) > 0 || (s.stats?.length || 0) > 0 || (s.table?.length || 0) > 1 || (s.visual?.items?.length || 0) >= 2))
  );
  if (slides.length === 0 || !hasRealContent) {
    return fallbackDeck;
  }

  // If the user's source had a real table and the LLM dropped the table slide or truncated rows, inject real table & visual slides!
  if (tbl && tbl.rows.length > 0) {
    const hasTableSlide = slides.some((s) => s.layout === 'table' && (s.table?.length || 0) >= Math.min(tbl.rows.length + 1, 10));
    if (!hasTableSlide) {
      const realTableSlides = fallbackDeck.slides.filter((s) => s.layout === 'table');
      const insertAt = Math.min(slides.length, 2);
      slides = [...slides.slice(0, insertAt), ...realTableSlides, ...slides.slice(insertAt)].slice(0, 18);
    }
    const hasVisualSlide = slides.some((s) => s.layout === 'visual' && s.visual);
    if (!hasVisualSlide) {
      const realVis = fallbackDeck.slides.find((s) => s.layout === 'visual');
      if (realVis) {
        const insertAt = Math.max(1, slides.length - 1);
        slides = [...slides.slice(0, insertAt), realVis, ...slides.slice(insertAt)].slice(0, 18);
      }
    }
  }

  return {
    id: uid('dck'),
    title: String(obj?.title || fallbackDeck.title || slides[0]?.title || 'Presentation Deck').slice(0, 80),
    subtitle: obj?.subtitle ? String(obj.subtitle).slice(0, 140) : fallbackDeck.subtitle || '',
    theme,
    audience: options.audience || obj?.audience || '',
    slides,
  };
}

async function pickAndCallCandidates({ systemPrompt, userPrompt, selectedModel, autoFreeOnly, attachments = [], jsonMode = false }) {
  let cached = listCachedModels();
  if (cached.length === 0) {
    await refreshAllModels();
    cached = listCachedModels();
  }
  const settings = getSettings();
  const hasOpenAiBase = Boolean(normalizeOpenAiBaseUrl(settings.aiOpenAiBaseUrl || ''));
  const isProvReady = (prov) => {
    if (prov === 'openai') {
      return hasOpenAiBase && (Boolean(getProviderKey('openai')) || isLocalEndpoint(settings.aiOpenAiBaseUrl || ''));
    }
    return Boolean(getProviderKey(prov));
  };
  const configured = cached.filter((m) => isProvReady(m.provider) && m.isChatCapable);
  let candidates = [];
  if (selectedModel && selectedModel !== 'auto') {
    const exact = configured.find((m) => m.id === selectedModel);
    candidates = exact ? [exact] : [];
  } else {
    const eligible = configured.filter((m) => {
      if (autoFreeOnly && !m.isFree) return false;
      if (m.meta?.zeroQuota || m.usageToday?.cooldownUntil) return false;
      return true;
    });
    candidates = eligible.length ? eligible : configured.filter((m) => !m.meta?.zeroQuota);
  }
  if (!candidates.length) {
    throw new Error('No available AI models configured. Open Keys tab to add an API key.');
  }

  const msgs = [{ role: 'user', content: userPrompt }];
  const maxAttempts = selectedModel && selectedModel !== 'auto' ? 1 : Math.min(6, candidates.length);
  const fallbackTrail = [];
  for (let i = 0; i < maxAttempts; i += 1) {
    const c = candidates[i];
    const started = Date.now();
    try {
      const reply = await invokeModel(c, systemPrompt, msgs, attachments, jsonMode);
      const latencyMs = Date.now() - started;
      recordUsageSuccess(c.provider, c.modelId, latencyMs);
      return { winner: c, reply, latencyMs, fallbackTrail };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed';
      recordUsageFailure(c.provider, c.modelId, msg, cooldownForStatus(err?.status || 0, msg));
      fallbackTrail.push({ model: c.id, error: msg.slice(0, 120) });
    }
  }
  throw new Error(`All models failed: ${fallbackTrail.map((f) => `${f.model}: ${f.error}`).join(' | ').slice(0, 260)}`);
}

export async function runAiStructuredArtifact({
  chatId,
  mode,
  prompt,
  contextText = '',
  attachments = [],
  options = {},
  selectedModel = 'auto',
  autoFreeOnly = true,
}) {
  const safeAtts = Array.isArray(attachments) ? attachments.slice(0, 6) : [];
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new Error('Prompt is required');

  let activeChatId = chatId;
  if (!activeChatId || !db.prepare('SELECT id FROM ai_chats WHERE id = ?').get(activeChatId)) {
    activeChatId = createAiChat(`${mode === 'deck' ? 'Deck: ' : 'Visual: '}${cleanPrompt.slice(0, 38)}`).id;
  }

  const userLabel =
    mode === 'deck'
      ? `Create a ${options.slideCount || 8}-slide presentation deck: ${cleanPrompt}`
      : `Create a ${options.diagramType || 'visual'} visual/chart: ${cleanPrompt}`;

  const ts = nowIso();
  const userMsgId = uid('msg');
  const storedAtts = summarizeAttachmentsForStorage(safeAtts);
  const userMeta = storedAtts.length ? { attachments: storedAtts } : {};
  db.prepare(`INSERT INTO ai_messages (id, chat_id, role, content, meta_json, created_at) VALUES (?, ?, 'user', ?, ?, ?)`).run(
    userMsgId,
    activeChatId,
    userLabel,
    JSON.stringify(userMeta),
    ts
  );

  const systemPrompt =
    mode === 'deck'
      ? [
          'You are a world-class presentation designer inside Ontorage (Gamma-grade cards + PowerPoint/Google Slides architecture).',
          'Respond with STRICT VALID JSON ONLY — NO markdown prose, NO code comments, NO explanation.',
          'Schema:',
          '{"title":"Deck Title","subtitle":"Short subtitle","theme":"dark_studio|warm_editorial|midnight_pitch|clean_light|emerald_exec|sunset_creator","audience":"string","slides":[{"layout":"title|bullets|two_column|stats|timeline|table|quote|visual|summary","kicker":"SHORT TAG","title":"Slide Title","subtitle":"optional","bullets":["point 1","point 2"],"columns":[{"heading":"Left","items":["a","b"]},{"heading":"Right","items":["c","d"]}],"stats":[{"label":"Revenue","value":"$1.2M","delta":"+24%"}],"table":[["Header1","Header2"],["Row1","Val1"]],"quote":{"text":"Quote text","author":"Name"},"visual":{"title":"Chart Title","type":"bar|horizontal_bar|line|donut|flowchart|timeline|funnel|pyramid|kpi_grid|infographic","items":[{"label":"Item","detail":"short note","value":42,"delta":"+12%"}]},"speakerNotes":"Concise presenter script"}]}',
          'Include AT LEAST 1 "visual" slide with an embedded chart/diagram spec, start with "title", vary across stats/two_column/timeline/table/quote/bullets, and finish with "summary".',
          'Ground all numbers, tables, and takeaways directly in any provided context or attached files/PDFs/images.',
        ].join('\n')
      : [
          'You are a world-class visual thinking & infographic designer (like Napkin AI + Observable Charts).',
          'Respond with STRICT VALID JSON ONLY — NO markdown prose, NO explanation.',
          'Schema:',
          '{"title":"Crisp Visual Title","subtitle":"1-line executive takeaway","type":"flowchart|timeline|mindmap|comparison|pyramid|funnel|quadrant|cycle|bar|horizontal_bar|line|donut|kpi_grid|infographic|swot|roadmap|radar|venn|process_chevron|scorecard|data_table","palette":"amber|midnight|emerald|sunset|ocean|crimson|mono|pastel|light","unit":"optional like %, $, hrs","axisLabels":{"top":"High Impact","bottom":"Low Impact","left":"Low Effort","right":"High Effort"},"items":[{"label":"2-4 word title","detail":"concise 4-12 word insight","value":42,"delta":"+12%","group":"Option A or B or Now/Next/Later","quadrant":"tl|tr|bl|br","icon":"target|rocket|bolt|users|chart|shield|layers|check|clock|star|lightbulb|trending"}]}',
          'Provide ALL rows from source data (up to 50 items — NEVER drop rows or summarize away records!). When source data is a table/CSV/HTML list with numeric columns (e.g. Salary, Revenue, Budget, Score, Users, Count), you MUST extract EVERY row with its exact numeric `value` (strip commas/currency symbols), pack the remaining columns into `detail`, and set `unit` (e.g. "₹", "$", "%"). NEVER output value 0 when a real number exists!',
          'For comparison, assign group "Option A" or "Option B". For quadrant, spread items across tl, tr, bl, br.',
        ].join('\n');

  const readableCtx = contextText ? htmlToReadableText(contextText) : '';
  const userPrompt = [
    readableCtx ? `PRIMARY SOURCE DATA (MUST extract exact labels, concepts, headings, and ALL rows/columns/numbers directly from this — NEVER invent filler or set real numbers to 0!):\n${readableCtx.slice(0, 24000)}\n` : '',
    `USER REQUEST: ${htmlToReadableText(cleanPrompt)}`,
    mode === 'deck'
      ? `OPTIONS: slideCount=${options.slideCount || 8}, audience=${options.audience || 'General'}, theme=${options.theme || 'dark_studio'}, detail=${options.detail || 'Executive'}`
      : `OPTIONS: preferredType=${options.diagramType || 'auto'}, palette=${options.palette || 'amber'}, detail=${options.detail || 'Executive'}`,
    options.notes ? `EXTRA PREFERENCES: ${options.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const { winner, reply, latencyMs, fallbackTrail } = await pickAndCallCandidates({
    systemPrompt,
    userPrompt,
    selectedModel,
    autoFreeOnly,
    attachments: safeAtts,
    jsonMode: true,
  });

  const parsed = extractJsonObject(reply);
  const artifact =
    mode === 'deck'
      ? { kind: 'deck', data: normalizeDeckSpec(parsed, cleanPrompt, options, contextText) }
      : { kind: 'visual', data: normalizeVisualSpec(parsed, cleanPrompt, options, contextText) };

  const summaryText =
    mode === 'deck'
      ? `Created **${artifact.data.title}** — ${artifact.data.slides.length} editable slides. Preview, edit, insert into your page, or export a real PowerPoint / Google Slides (.pptx) file below.`
      : `Created **${artifact.data.title}** (${artifact.data.type.replace('_', ' ')}). Switch layouts/palettes, edit items, insert into your page, or export crisp SVG / 2x PNG below.`;

  const assistantId = uid('msg');
  const ats = nowIso();
  const meta = { fallbackTrail, artifact };
  db.prepare(
    `INSERT INTO ai_messages (id, chat_id, role, content, provider, model_id, model_name, latency_ms, meta_json, created_at)
     VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    assistantId,
    activeChatId,
    summaryText,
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
    userMessage: { id: userMsgId, chatId: activeChatId, role: 'user', content: userLabel, meta: userMeta, createdAt: ts },
    assistantMessage: {
      id: assistantId,
      chatId: activeChatId,
      role: 'assistant',
      content: summaryText,
      provider: winner.provider,
      modelId: winner.modelId,
      modelName: winner.name || winner.modelId,
      latencyMs,
      meta,
      createdAt: ats,
    },
  };
}

// Fast deterministic refiner for instant sorting, top-N, layout & palette switches, and full-table restore
function tryInstantRefine(mode, currentSpec, instruction) {
  const raw = String(instruction || '').trim();
  const low = raw.toLowerCase();
  if (!currentSpec || typeof currentSpec !== 'object') return null;

  if (mode === 'visual') {
    const next = JSON.parse(JSON.stringify(currentSpec));
    let touched = false;

    // Layout switch
    const layoutMap = [
      ['full table', 'data_table'],
      ['data table', 'data_table'],
      ['horizontal bar', 'horizontal_bar'],
      ['ranked bar', 'horizontal_bar'],
      ['chevron', 'process_chevron'],
      ['mind map', 'mindmap'],
      ['mindmap', 'mindmap'],
      ['flowchart', 'flowchart'],
      ['timeline', 'timeline'],
      ['roadmap', 'roadmap'],
      ['comparison', 'comparison'],
      ['pyramid', 'pyramid'],
      ['funnel', 'funnel'],
      ['quadrant', 'quadrant'],
      ['2x2', 'quadrant'],
      ['cycle', 'cycle'],
      ['swot', 'swot'],
      ['venn', 'venn'],
      ['radar', 'radar'],
      ['scorecard', 'scorecard'],
      ['infographic', 'infographic'],
      ['donut', 'donut'],
      ['pie', 'donut'],
      ['line chart', 'line'],
      ['bar chart', 'bar'],
      ['kpi', 'kpi_grid'],
    ];
    if (/\b(switch|change|make|turn|convert|show\s+as|view\s+as|full\s+table)\b/.test(low) && !/\b(and|then|group|filter|average|dept|department|add|remove)\b/.test(low)) {
      for (const [phrase, vt] of layoutMap) {
        if (low.includes(phrase)) {
          next.type = vt;
          touched = true;
          break;
        }
      }
    }

    // Palette switch
    for (const pk of VALID_PALETTES) {
      if (new RegExp(`\\b(?:palette|theme|color|style)\\s+(?:to\\s+)?${pk}\\b|\\b${pk}\\s+(?:palette|theme)\\b`, 'i').test(low)) {
        next.palette = pk;
        touched = true;
        break;
      }
    }

    // Restore all rows from tableData
    if (/\b(show\s+all|all\s+rows|restore|reset)\b/.test(low) && next.tableData?.rows?.length) {
      const rebuilt = deriveItemsFromText(
        `| ${next.tableData.headers.join(' | ')} |\n| ${next.tableData.headers.map(() => '---').join(' | ')} |\n` +
          next.tableData.rows.map((r) => `| ${r.join(' | ')} |`).join('\n'),
        next.title || ''
      );
      if (rebuilt.length) {
        next.items = rebuilt;
        touched = true;
      }
    }

    // Sorting (only when no other complex grouping instruction)
    if (/\bsort\b/.test(low) && !/\b(group|combine|average|sum\s+by)\b/.test(low) && Array.isArray(next.items)) {
      const isAlpha = /\b(alpha|name|a-z|z-a|label)\b/.test(low);
      const isAsc = /\b(asc|ascending|low(?:est)?\s+to\s+high|a-z|smallest)\b/.test(low);
      const isDesc = /\b(desc|descending|high(?:est)?\s+to\s+low|z-a|largest|biggest)\b/.test(low);
      if (isAlpha) {
        next.items.sort((a, b) => (isDesc ? b.label.localeCompare(a.label) : a.label.localeCompare(b.label)));
        touched = true;
      } else if (isAsc || isDesc || /\bsort\b/.test(low)) {
        const dir = isAsc ? 1 : -1;
        next.items.sort((a, b) => dir * ((Number(a.value) || 0) - (Number(b.value) || 0)));
        touched = true;
      }
    }

    // Top N slice
    const topMatch = low.match(/\btop\s+(\d{1,2})\b/);
    if (topMatch && Array.isArray(next.items)) {
      const n = Math.max(1, Math.min(50, Number(topMatch[1])));
      next.items = [...next.items].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)).slice(0, n);
      next.subtitle = `Top ${n} by value`;
      touched = true;
    }

    if (touched) {
      return { kind: 'visual', data: next };
    }
  }

  if (mode === 'deck') {
    const next = JSON.parse(JSON.stringify(currentSpec));
    let touched = false;
    const themeMap = [
      ['dark', 'dark_studio'],
      ['editorial', 'warm_editorial'],
      ['warm', 'warm_editorial'],
      ['midnight', 'midnight_pitch'],
      ['light', 'clean_light'],
      ['emerald', 'emerald_exec'],
      ['sunset', 'sunset_creator'],
    ];
    if (/\btheme\b/.test(low) && !/\b(and|also|rewrite|add|remove)\b/.test(low)) {
      for (const [k, id] of themeMap) {
        if (low.includes(k)) {
          next.theme = id;
          touched = true;
          break;
        }
      }
    }
    const rmMatch = low.match(/\b(?:remove|delete)\s+slide\s+(\d+)\b/);
    if (rmMatch && Array.isArray(next.slides) && next.slides.length > 1) {
      const idx = Number(rmMatch[1]) - 1;
      if (idx >= 0 && idx < next.slides.length) {
        next.slides.splice(idx, 1);
        touched = true;
      }
    }
    if (touched) {
      return { kind: 'deck', data: next };
    }
  }

  return null;
}

export async function refineAiArtifact({
  mode,
  currentSpec,
  instruction,
  selectedModel = 'auto',
  autoFreeOnly = true,
}) {
  const cleanInst = String(instruction || '').trim();
  if (!cleanInst) throw new Error('Refinement instruction is required');
  if (!currentSpec || typeof currentSpec !== 'object') throw new Error('Current chart or deck is required');

  // Check instant deterministic refiner first for snappy sorting / top-N / layout / theme updates
  const instant = tryInstantRefine(mode, currentSpec, cleanInst);
  if (instant) {
    return {
      artifact: instant,
      modelName: 'Instant Engine',
      latencyMs: 1,
      modeUsed: 'instant',
    };
  }

  const preserveTable = mode === 'visual' && currentSpec.tableData ? currentSpec.tableData : null;
  const specForPrompt = preserveTable
    ? { ...currentSpec, tableData: { headers: preserveTable.headers, rows: preserveTable.rows.slice(0, 60) } }
    : currentSpec;

  const systemPrompt =
    mode === 'deck'
      ? [
          'You are refining an EXISTING presentation deck JSON in place inside Ontorage.',
          'Apply the user instruction precisely while KEEPING all real data, numbers, table rows, and unrelated slides intact.',
          'Respond with STRICT VALID JSON ONLY matching the exact input DeckSpec schema.',
          'Valid slide layouts: title|bullets|two_column|stats|timeline|table|quote|visual|summary.',
          'Valid themes: dark_studio|warm_editorial|midnight_pitch|clean_light|emerald_exec|sunset_creator.',
        ].join('\n')
      : [
          'You are refining an EXISTING data visual / chart JSON in place inside Ontorage.',
          'Apply the user instruction precisely (sorting, filtering, grouping, aggregating, changing type/palette/titles/copy, adding insights) while staying 100% faithful to the real numbers in `items` and `tableData`.',
          'Respond with STRICT VALID JSON ONLY matching the exact input VisualSpec schema (keep `title`, `subtitle`, `type`, `palette`, `unit`, `items` array).',
          'Valid types: flowchart|timeline|mindmap|comparison|pyramid|funnel|quadrant|cycle|bar|horizontal_bar|line|donut|kpi_grid|infographic|swot|roadmap|radar|venn|process_chevron|scorecard|data_table.',
          'Valid palettes: amber|midnight|emerald|sunset|ocean|crimson|mono|pastel|light.',
        ].join('\n');

  const userPrompt = [
    `CURRENT ${mode.toUpperCase()} JSON:\n${JSON.stringify(specForPrompt).slice(0, 22000)}`,
    `REFINEMENT INSTRUCTION: ${cleanInst}`,
  ].join('\n\n');

  const { winner, reply, latencyMs } = await pickAndCallCandidates({
    systemPrompt,
    userPrompt,
    selectedModel,
    autoFreeOnly,
    jsonMode: true,
  });

  const parsed = extractJsonObject(reply);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI did not return valid JSON for this refinement. Try a simpler instruction.');
  }

  let data;
  if (mode === 'deck') {
    data = normalizeDeckSpec(
      { ...currentSpec, ...parsed },
      currentSpec.title || cleanInst,
      { theme: VALID_DECK_THEMES.has(parsed.theme) ? parsed.theme : currentSpec.theme, audience: currentSpec.audience },
      ''
    );
    data.id = currentSpec.id || data.id;
  } else {
    const reqType = VALID_VISUAL_TYPES.has(parsed.type) ? parsed.type : currentSpec.type;
    const reqPal = VALID_PALETTES.has(parsed.palette) ? parsed.palette : currentSpec.palette;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : currentSpec.items || [];
    const safeItems = rawItems
      .slice(0, 50)
      .map((it, idx) => {
        const cleanedNum = String(it?.value ?? '').replace(/[^0-9.-]/g, '');
        const parsedNum = cleanedNum !== '' && Number.isFinite(Number(cleanedNum)) ? Number(cleanedNum) : undefined;
        return {
          id: it?.id || `vi_${idx + 1}`,
          label: String(it?.label || `Item ${idx + 1}`).slice(0, 56),
          detail: it?.detail ? String(it.detail).slice(0, 180) : '',
          value: typeof it?.value === 'number' && Number.isFinite(it.value) ? it.value : parsedNum,
          delta: it?.delta ? String(it.delta).slice(0, 24) : undefined,
          group: it?.group ? String(it.group).slice(0, 32) : undefined,
          quadrant: ['tl', 'tr', 'bl', 'br'].includes(it?.quadrant) ? it.quadrant : ['tl', 'tr', 'bl', 'br'][idx % 4],
          icon: it?.icon ? String(it.icon) : undefined,
        };
      })
      .filter((it) => it.label.trim());
    data = {
      ...currentSpec,
      ...parsed,
      id: currentSpec.id || uid('vis'),
      title: String(parsed.title || currentSpec.title || 'Visual').slice(0, 80),
      subtitle: parsed.subtitle !== undefined ? String(parsed.subtitle || '').slice(0, 120) : currentSpec.subtitle || '',
      type: reqType,
      palette: reqPal,
      unit: parsed.unit !== undefined ? String(parsed.unit || '').slice(0, 16) : currentSpec.unit || '',
      items: safeItems.length ? safeItems : currentSpec.items,
      ...(preserveTable ? { tableData: preserveTable } : {}),
    };
  }

  return {
    artifact: { kind: mode, data },
    modelName: winner.name || winner.modelId,
    latencyMs,
    modeUsed: 'ai',
  };
}

function parseTimestampToSec(raw) {
  const parts = String(raw || '').trim().split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export async function generateVideoChapters({
  item,
  selectedModel = 'auto',
  autoFreeOnly = true,
}) {
  const title = String(item?.title || 'Video').trim();
  const desc = String(item?.textContent || '').trim();
  const dur = Number(item?.durationSec || 0);
  const existingNotes = (item?.notes || []).map((n) => `${n.timestampSec != null ? `${Math.floor(n.timestampSec / 60)}:${String(n.timestampSec % 60).padStart(2, '0')} ` : ''}${n.text}`).join('\n');

  // If the post description already contains explicit timestamps (e.g. YouTube chapters), parse them immediately!
  const explicit = [];
  const lineRe = /(?:^|\n)\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—|•:]?\s*(.{2,110})/g;
  let m;
  while ((m = lineRe.exec(desc)) !== null) {
    const sec = parseTimestampToSec(m[1]);
    if (sec !== null && (dur <= 0 || sec <= dur)) {
      explicit.push({ timestampSec: sec, text: m[2].trim().slice(0, 120) });
    }
  }
  if (explicit.length >= 2) {
    return {
      chapters: explicit.slice(0, 16),
      source: 'description',
    };
  }

  const systemPrompt = [
    'You generate concise timestamped video chapters and study cues.',
    'Respond with STRICT VALID JSON ONLY — NO markdown prose.',
    'Schema: {"chapters":[{"timestampSec":0,"text":"Intro — hook and agenda"}]}',
    'Produce 4 to 8 realistic, ordered chapters spanning 0 up to the video duration (if unknown, span 0 to 300s). Ground titles in the provided title, description, and existing notes.',
  ].join('\n');

  const userPrompt = [
    `TITLE: ${title}`,
    `PLATFORM: ${item?.platform || 'video'}`,
    dur > 0 ? `DURATION: ${Math.floor(dur)} seconds` : 'DURATION: unknown',
    desc ? `POST / DESCRIPTION:\n${desc.slice(0, 3500)}` : '',
    existingNotes ? `EXISTING NOTES:\n${existingNotes.slice(0, 2000)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const { reply } = await pickAndCallCandidates({
      systemPrompt,
      userPrompt,
      selectedModel,
      autoFreeOnly,
      jsonMode: true,
    });
    const parsed = extractJsonObject(reply);
    const list = Array.isArray(parsed?.chapters) ? parsed.chapters : [];
    const normalized = list
      .slice(0, 12)
      .map((c) => ({
        timestampSec: Math.max(0, Math.floor(Number(c?.timestampSec) || 0)),
        text: String(c?.text || c?.label || c?.title || '').trim().slice(0, 140),
      }))
      .filter((c) => c.text && (dur <= 0 || c.timestampSec <= dur))
      .sort((a, b) => a.timestampSec - b.timestampSec);
    if (normalized.length >= 2) {
      return { chapters: normalized, source: 'ai' };
    }
  } catch {
    // Graceful deterministic fallback below
  }

  // Deterministic chapter scaffold based on actual sentences/duration
  const span = dur > 0 ? dur : 240;
  const sentences = desc.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 8);
  const count = Math.min(5, Math.max(3, sentences.length + 1));
  const labels = [
    `Intro: ${title.slice(0, 64)}`,
    ...sentences.slice(0, count - 2).map((s) => s.slice(0, 90)),
    'Key takeaways & wrap-up',
  ].slice(0, count);
  return {
    chapters: labels.map((text, idx) => ({
      timestampSec: Math.floor((idx / Math.max(1, labels.length)) * span),
      text,
    })),
    source: 'auto',
  };
}
