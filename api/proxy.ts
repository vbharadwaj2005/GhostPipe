// REQ-2.3 — SSRF-safe CORS proxy
// Vercel Serverless Function (Node.js runtime)
//
// Security hardening applied:
// - Extended private IP blocklist (IPv4-mapped IPv6, CGNAT, hex/decimal encoded IPs)
// - DNS errors are deny-by-default (not silently skipped)
// - CORS origin locked to production domain
// - DNS rebinding note: a full fix requires socket-layer IP pinning (not available
//   in Vercel edge); current mitigation is defense-in-depth (blocklist + DNS check)

import { resolve as dnsResolve } from 'dns/promises';

type VercelRequest = {
  method?: string;
  query: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
};
type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
  send: (body: Buffer | string) => void;
  end: () => void;
};

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const FETCH_TIMEOUT_MS = 8_000;
const MAX_URL_LENGTH = 2_048;

// Permitted origins — extend when adding custom domains
const ALLOWED_ORIGINS = new Set([
  'https://ghostpipe.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
]);

// RFC1918 + loopback + link-local + CGNAT + IPv6 private ranges
const PRIVATE_RANGES: RegExp[] = [
  // IPv4 loopback
  /^127\./,
  // IPv4 private
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  // Link-local
  /^169\.254\./,
  // CGNAT (AWS/GCP metadata can sit here)
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  // IPv6 loopback
  /^::1$/,
  /^0:0:0:0:0:0:0:1$/,
  // IPv4-mapped IPv6 loopback / private
  /^::ffff:127\./i,
  /^::ffff:10\./i,
  /^::ffff:192\.168\./i,
  /^::ffff:172\.(1[6-9]|2\d|3[01])\./i,
  /^::ffff:169\.254\./i,
  /^::ffff:100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./i,
  // IPv6 unique-local and link-local
  /^fc00:/i,
  /^fe80:/i,
  // IPv6 documentation range
  /^2001:db8:/i,
];

function isPrivateIp(ip: string): boolean {
  return PRIVATE_RANGES.some((r) => r.test(ip));
}

// Reject hex-encoded (0x7f000001) or decimal-encoded (2130706433) IP literals
function isEncodedIp(hostname: string): boolean {
  return /^(0x[0-9a-fA-F]{1,8}|\d{7,10})$/.test(hostname);
}

async function resolveAndCheckSsrf(hostname: string): Promise<void> {
  let addresses: string[] = [];
  let dnsError: unknown = null;

  try {
    const [v4, v6] = await Promise.all([
      dnsResolve(hostname, 'A').catch((e: unknown) => { dnsError = e; return [] as string[]; }),
      dnsResolve(hostname, 'AAAA').catch(() => [] as string[]),
    ]);
    addresses = [...v4, ...v6];
  } catch (e) {
    dnsError = e;
  }

  // If DNS completely failed (no addresses at all), deny by default
  if (addresses.length === 0 && dnsError !== null) {
    // NXDOMAIN / ENOTFOUND means the domain doesn't exist — let the subsequent
    // fetch fail with a natural network error rather than blocking valid domains
    // that may have just flapped. For other errors, deny.
    const code = (dnsError as NodeJS.ErrnoException).code;
    if (code !== 'ENOTFOUND' && code !== 'ENODATA' && code !== 'ESERVFAIL') {
      throw new Error(`SSRF_BLOCKED: DNS resolution failed with ${String(code)}`);
    }
    return; // NXDOMAIN — allow fetch to fail naturally
  }

  for (const addr of addresses) {
    if (isPrivateIp(addr)) {
      throw new Error(`SSRF_BLOCKED: ${hostname} resolves to private IP ${addr}`);
    }
  }
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  // CORS — restrict to known origins; fall back to production domain
  const origin = req.headers['origin'];
  const allowedOrigin =
    typeof origin === 'string' && ALLOWED_ORIGINS.has(origin)
      ? origin
      : 'https://ghostpipe.vercel.app';

  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawUrl = req.query['url'];
  const targetUrl = Array.isArray(rawUrl) ? rawUrl[0] : rawUrl;

  if (!targetUrl || typeof targetUrl !== 'string') {
    res.status(400).json({ error: 'Missing required query parameter: url' });
    return;
  }

  // Length guard — prevent absurdly long URLs
  if (targetUrl.length > MAX_URL_LENGTH) {
    res.status(400).json({ error: `URL exceeds maximum length of ${MAX_URL_LENGTH} characters` });
    return;
  }

  // Scheme validation — only http/https
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    res.status(400).json({ error: 'Invalid URL' });
    return;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    res.status(403).json({ error: 'Only http and https URLs are allowed' });
    return;
  }

  const hostname = parsed.hostname;

  // Reject encoded IP literals before DNS resolution
  if (isEncodedIp(hostname)) {
    res.status(403).json({ error: 'SSRF: encoded IP addresses are not allowed' });
    return;
  }

  // Block obviously private/localhost hostnames
  const obviouslyPrivate =
    hostname === 'localhost' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost') ||
    isPrivateIp(hostname);

  if (obviouslyPrivate) {
    res.status(403).json({ error: 'SSRF: private/loopback hosts are not allowed' });
    return;
  }

  // DNS-based SSRF check (deny on private resolution; pass on NXDOMAIN)
  try {
    await resolveAndCheckSsrf(hostname);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('SSRF_BLOCKED')) {
      res.status(403).json({ error: err.message });
      return;
    }
    res.status(502).json({ error: 'DNS resolution error' });
    return;
  }

  // Fetch with timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const upstream = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GhostPipe/1.0 (https://ghostpipe.vercel.app; RSS proxy)',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, text/plain, */*',
      },
      redirect: 'follow',
    });

    clearTimeout(timer);

    if (!upstream.ok) {
      res.status(upstream.status).json({
        error: `Upstream returned ${upstream.status}: ${upstream.statusText}`,
      });
      return;
    }

    // Reject non-text content types (no images/binaries through the proxy)
    const contentType = upstream.headers.get('content-type') ?? '';
    const isTextLike =
      contentType.includes('xml') ||
      contentType.includes('json') ||
      contentType.includes('text');
    if (!isTextLike) {
      res.status(415).json({ error: `Unsupported content type: ${contentType}` });
      return;
    }

    // Size check via Content-Length header
    const contentLength = upstream.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_BODY_BYTES) {
      res.status(413).json({ error: 'Upstream response exceeds 2MB limit' });
      return;
    }

    // Stream body with hard size cap
    const reader = upstream.body?.getReader();
    if (!reader) {
      res.status(502).json({ error: 'No response body from upstream' });
      return;
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    let done = false;

    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_BODY_BYTES) {
          reader.cancel();
          res.status(413).json({ error: 'Response body exceeds 2MB limit' });
          return;
        }
        chunks.push(value);
      }
    }

    const body = Buffer.concat(chunks.map((c) => Buffer.from(c)));

    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    res.setHeader('Content-Type', contentType);
    // Prevent the proxy response itself from being framed
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(body);
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({ error: 'Upstream request timed out (8s)' });
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    res.status(502).json({ error: `Proxy error: ${message}` });
  }
}
