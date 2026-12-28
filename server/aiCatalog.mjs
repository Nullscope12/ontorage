// Reference catalog & free-tier quota metadata supplied by the user.
// Live availability is always verified via each provider's /models endpoint.

export const GEMINI_QUOTA_CATALOG = [
  { name: 'Genie 4', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 4 Neon', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 4 Hydrogen', category: 'Text-out models', rpm: 5, tpm: 250000, rpd: 20 },
  { name: 'Gemini Decision 1', category: 'Decisions API', rpm: 200, tpm: 50000, rpd: 10000 },
  { name: 'Gemini 4 Carbon', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini Omni 1.2 Flash', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 4 Argon', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini Nano Banana 2.1', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.8 Flash Lite TTS', category: 'Multi-modal generative models', rpm: 3, tpm: 10000, rpd: 10 },
  { name: 'Gemini 3.8 Flash TTS', category: 'Multi-modal generative models', rpm: 3, tpm: 10000, rpd: 10 },
  { name: 'Antigravity', category: 'Agents', rpm: 60, tpm: 100000, rpd: 100 },
  { name: 'Lyria 3 Pro', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.8 Flash', category: 'Text-out models', rpm: 5, tpm: 250000, rpd: 20 },
  { name: 'Gemini Omni 1.1 Flash', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.5 Transcribe', category: 'Live API', rpm: 3, tpm: 10000, rpd: 25 },
  { name: 'Gemini Robotics ER 2 Preview', category: 'Other models', rpm: 5, tpm: 250000, rpd: 20 },
  { name: 'Gemini 3.5 Flash Lite', category: 'Text-out models', rpm: 15, tpm: 250000, rpd: 500 },
  { name: 'Gemini 3.6 Flash', category: 'Text-out models', rpm: 5, tpm: 250000, rpd: 20 },
  { name: 'Nano Banana 2 Lite (Gemini 3.1 Flash Lite Image)', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Nano Banana Pro (Gemini 3 Pro Image)', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Nano Banana 2 (Gemini 3.1 Flash Image)', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.1 Flash Lite', category: 'Text-out models', rpm: 15, tpm: 250000, rpd: 500 },
  { name: 'Deep Research Pro Preview', category: 'Agents', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.1 Flash TTS', category: 'Multi-modal generative models', rpm: 3, tpm: 10000, rpd: 10 },
  { name: 'Gemma 4 26B', category: 'Other models', rpm: 30, tpm: 16000, rpd: 14400 },
  { name: 'Gemma 4 31B', category: 'Other models', rpm: 30, tpm: 16000, rpd: 14400 },
  { name: 'Lyria 3 Clip', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3.1 Pro', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 3 Flash', category: 'Text-out models', rpm: 5, tpm: 250000, rpd: 20 },
  { name: 'Nano Banana (Gemini 2.5 Flash Preview Image)', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 2 Flash', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 2 Flash Lite', category: 'Text-out models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Computer Use Preview', category: 'Other models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini 2.5 Flash Lite', category: 'Text-out models', rpm: 10, tpm: 250000, rpd: 20 },
  { name: 'Gemini 2.5 Flash TTS', category: 'Multi-modal generative models', rpm: 3, tpm: 10000, rpd: 10 },
  { name: 'Gemini 2.5 Pro TTS', category: 'Multi-modal generative models', rpm: 0, tpm: 0, rpd: 0 },
  { name: 'Gemini Embedding 1', category: 'Other models', rpm: 100, tpm: 30000, rpd: 1000 },
  { name: 'Gemini Embedding 2', category: 'Other models', rpm: 100, tpm: 30000, rpd: 1000 },
  { name: 'Lyria Realtime', category: 'Multi-modal generative models', rpm: 15, tpm: null, rpd: 1500 },
  { name: 'Gemini 4 Live', category: 'Live API', rpm: -1, tpm: 65000, rpd: -1 },
  { name: 'Gemini 4 Live Translate', category: 'Live API', rpm: -1, tpm: 20000, rpd: -1 },
  { name: 'Gemini 3.8 Live', category: 'Live API', rpm: -1, tpm: 65000, rpd: -1 },
  { name: 'Gemini 3.8 Live Extended Thinking', category: 'Live API', rpm: -1, tpm: 65000, rpd: -1 },
  { name: 'Gemini 3.5 Transcribe Live', category: 'Live API', rpm: -1, tpm: 20000, rpd: -1 },
  { name: 'Gemini 3.5 Live Translate', category: 'Live API', rpm: -1, tpm: 20000, rpd: -1 },
  { name: 'Gemini 3 Flash Live', category: 'Live API', rpm: -1, tpm: 65000, rpd: -1 },
  { name: 'Gemini 2.5 Flash Native Audio Dialog', category: 'Live API', rpm: -1, tpm: 1000000, rpd: -1 },
];

export const OPENROUTER_PREFERRED_MODELS = [
  'baidu/ernie-5.5-flash-preview:free',
  'google/gemma-4-26b-a4b-it',
  'google/gemma-4-31b-it',
  'liquid/lfm-3-1.7b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'nvidia/nemotron-3.5-super-vl',
  'nvidia/nemotron-3.5-lightning',
  'particle-ai/particle-1',
  'scaledown/toolcall:free',
  'meta/muse-ember-1.1:free',
];

export const NVIDIA_PREFERRED_MODELS = [
  'thinkingmachines/inkling-2-mini',
  'thinkingmachines/inkling-2-small',
  'moonshotai/kimi-k3.1-pro',
  'mistralai/mistral-large-4',
  'nvidia/nemotron-3.5-bolt-e4b',
  'minimaxai/minimax-m3.1-flash',
  'stepfun-ai/step-5-preview',
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'z-ai/glm-5-3-flash',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'poolside/laguna-xs-2.1',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
];

export function normalizeKey(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/^models\//, '')
    .replace(/[^a-z0-9]+/g, '');
}

export function matchGeminiQuota(modelId = '', displayName = '') {
  const idNorm = normalizeKey(modelId);
  const nameNorm = normalizeKey(displayName);
  // Exact match first, then longest substring match
  let exact = GEMINI_QUOTA_CATALOG.find(
    (q) => normalizeKey(q.name) === idNorm || normalizeKey(q.name) === nameNorm
  );
  if (exact) return exact;
  const sorted = [...GEMINI_QUOTA_CATALOG].sort((a, b) => b.name.length - a.name.length);
  for (const q of sorted) {
    const qn = normalizeKey(q.name);
    if (idNorm.includes(qn) || nameNorm.includes(qn)) return q;
    // Handle e.g. gemma-4-26b-a4b-it matching "Gemma 4 26B"
    if (idNorm.startsWith(qn) || nameNorm.startsWith(qn)) return q;
  }
  return null;
}

export function isChatSuitableGeminiModel(modelId = '', displayName = '', methods = [], quota = null) {
  const low = `${modelId} ${displayName}`.toLowerCase();
  if (!Array.isArray(methods) || !methods.includes('generateContent')) return false;
  if (
    /embedding|tts|transcribe|translate|lyria|imagen|image|audio-dialog|native-audio|computer-use|robotics|decision|genie|veo/.test(
      low
    )
  ) {
    return false;
  }
  if (quota && quota.category && !/text-out|other|agents/i.test(quota.category)) {
    return false;
  }
  return true;
}

export function isZeroQuota(quota) {
  if (!quota) return false;
  return quota.rpm === 0 && quota.rpd === 0;
}

export function isOpenRouterPreferred(modelId = '') {
  const low = modelId.toLowerCase();
  return OPENROUTER_PREFERRED_MODELS.some((p) => {
    const pl = p.toLowerCase();
    return low === pl || low === pl.replace(/:free$/, '') || `${low}:free` === pl;
  });
}

export function isNvidiaPreferred(modelId = '') {
  const n = normalizeKey(modelId);
  return NVIDIA_PREFERRED_MODELS.some((p) => {
    const pn = normalizeKey(p);
    return n === pn || n.includes(pn) || pn.includes(n);
  });
}

export function isChatSuitableOpenAiModel(modelId = '') {
  const low = modelId.toLowerCase();
  if (/embed|rerank|whisper|tts|audio|guard|safety|ocr|parse|retriever|bge-|nv-embed|clip|sdxl|flux|video|image-gen|diffusion|deplot|kosmos|fuyu|neva/.test(low)) {
    return false;
  }
  return true;
}

export function formatQuotaLabel(quota) {
  if (!quota) return null;
  const rpm = quota.rpm === -1 ? '∞' : quota.rpm ?? '-';
  const rpd = quota.rpd === -1 ? '∞' : quota.rpd ?? '-';
  const tpm =
    quota.tpm == null
      ? '-'
      : quota.tpm >= 1_000_000
      ? `${(quota.tpm / 1_000_000).toFixed(0)}M`
      : quota.tpm >= 1_000
      ? `${Math.round(quota.tpm / 1_000)}K`
      : String(quota.tpm);
  return `${rpm} RPM · ${tpm} TPM · ${rpd} RPD`;
}
