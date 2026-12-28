import dns from 'node:dns/promises';
import net from 'node:net';

const ALLOWED_PROXY_SUFFIXES = [
  'twimg.com',
  'fxtwitter.com',
  'vxtwitter.com',
  'bsky.app',
  'bsky.network',
  'redd.it',
  'redditmedia.com',
  'tiktokcdn.com',
  'tiktokcdn-us.com',
  'tiktokv.com',
  'cdninstagram.com',
  'fbcdn.net',
  'ytimg.com',
  'vimeocdn.com',
  'commondatastorage.googleapis.com',
  'interactive-examples.mdn.mozilla.net',
  'archive.org',
  'pexels.com',
  'pixabay.com',
  'cloudinary.com',
  'imgur.com',
];

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Ontorage/1.0';

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIpv4(normalized.slice(7));
  }
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe80') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }
  if (normalized.startsWith('ff')) return true;
  return false;
}

function isPrivateIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

export async function assertSafeHttpUrl(rawUrl, options = {}) {
  const { requireProxyAllowlist = false } = options;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal addresses are blocked');
  }

  if (requireProxyAllowlist) {
    const allowed = ALLOWED_PROXY_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
    if (!allowed) {
      throw new Error(`Host "${host}" is not in the media proxy allowlist`);
    }
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private IP addresses are blocked');
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records.length) throw new Error('Could not resolve host');
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error('Private network destinations are blocked');
      }
    }
  } catch (err) {
    if (err.message.includes('blocked')) throw err;
    throw new Error(`DNS lookup failed for ${host}`);
  }

  return parsed;
}

export async function safeFetch(url, init = {}, maxRedirects = 4) {
  let current = url;
  for (let i = 0; i <= maxRedirects; i += 1) {
    await assertSafeHttpUrl(current, {
      requireProxyAllowlist: Boolean(init.requireProxyAllowlist),
    });
    const controller = new AbortController();
    const timeoutMs = init.timeoutMs ?? 9000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(current, {
        ...init,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: '*/*',
          ...(init.headers || {}),
        },
        redirect: 'manual',
        signal: controller.signal,
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return { res, finalUrl: current };
        current = new URL(location, current).toString();
        continue;
      }
      return { res, finalUrl: current };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects');
}

export function isProxyAllowedUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return ALLOWED_PROXY_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export async function readBodyWithLimit(res, maxBytes = 700_000) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}
