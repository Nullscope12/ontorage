import { Readable } from 'node:stream';
import { safeFetch } from './urlSafety.mjs';

export async function handleMediaProxy(req, res) {
  const target = String(req.query.url || '').trim();
  if (!target) {
    res.status(400).json({ error: 'Missing url parameter' });
    return;
  }

  try {
    const headers = {};
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const { res: upstream } = await safeFetch(
      target,
      {
        headers,
        timeoutMs: 15_000,
        requireProxyAllowlist: true,
      },
      4
    );

    const contentType = upstream.headers.get('content-type') || '';
    const isMedia =
      contentType.startsWith('video/') ||
      contentType.startsWith('image/') ||
      contentType.startsWith('audio/') ||
      contentType.includes('mpegurl') ||
      contentType === 'application/octet-stream';

    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status || 502).json({ error: `Upstream returned ${upstream.status}` });
      return;
    }
    if (!isMedia) {
      res.status(415).json({ error: 'Proxied resource is not media' });
      return;
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', contentType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    const passHeaders = ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];
    for (const h of passHeaders) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    req.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(400).json({ error: err.message || 'Proxy error' });
    }
  }
}
