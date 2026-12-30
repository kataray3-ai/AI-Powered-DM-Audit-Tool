import dns from 'node:dns/promises';
import net from 'node:net';

const PRIVATE_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true; // Link-local fe80::/10
  }
  if (normalized.startsWith('ff')) return true; // Multicast
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateIPv4(mapped);
    }
    return true;
  }
  return false;
}

export function isPrivateIp(address: string): boolean {
  const kind = net.isIP(address);
  if (kind === 4) return isPrivateIPv4(address);
  if (kind === 6) return isPrivateIPv6(address);
  return true;
}

export function normalizeAndParseUrl(rawInput: string): URL {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) {
    throw new Error('Please enter a website URL.');
  }
  if (trimmed.length > 2048) {
    throw new Error('The URL is too long.');
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Please enter a valid HTTP or HTTPS website URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS website URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    if (net.isIP(parsed.hostname) === 0) {
      throw new Error('Please enter a public domain name (e.g., https://www.example.com).');
    }
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Only standard web ports (80 and 443) can be audited.');
  }
  parsed.hash = '';
  return parsed;
}

export async function assertPublicUrl(url: URL): Promise<void> {
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    PRIVATE_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Private or internal network addresses cannot be audited.');
  }

  if (net.isIP(host) !== 0) {
    if (isPrivateIp(host)) {
      throw new Error('Private or internal IP addresses cannot be audited.');
    }
    return;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve domain "${host}". Check the URL and try again.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`No public DNS records found for "${host}".`);
  }

  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error('This domain resolves to a restricted network address and cannot be audited.');
    }
  }
}

export async function safeFetch(
  rawUrl: string,
  options: {
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
    method?: 'GET' | 'HEAD';
    accept?: string;
  } = {}
): Promise<{
  response: Response;
  finalUrl: string;
  bodyText: string;
  redirectHops: number;
  elapsedMs: number;
}> {
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const maxRedirects = options.maxRedirects ?? 4;
  const method = options.method ?? 'GET';

  let currentUrl = normalizeAndParseUrl(rawUrl);
  let redirectHops = 0;
  const startedAt = Date.now();

  while (true) {
    await assertPublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; DigitalMarketingAuditTool/1.0; +https://example.invalid/bot)',
          Accept: options.accept ?? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
      }
      throw new Error(`Unable to connect to ${currentUrl.hostname}.`);
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get('location');
      if (!location) {
        return {
          response,
          finalUrl: currentUrl.toString(),
          bodyText: '',
          redirectHops,
          elapsedMs: Date.now() - startedAt,
        };
      }
      if (redirectHops >= maxRedirects) {
        throw new Error('Too many redirects while accessing this website.');
      }
      redirectHops += 1;
      currentUrl = normalizeAndParseUrl(new URL(location, currentUrl).toString());
      continue;
    }

    let bodyText = '';
    if (method !== 'HEAD' && response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          total += value.byteLength;
          if (total > maxBytes) {
            const allowed = value.subarray(0, Math.max(0, maxBytes - (total - value.byteLength)));
            if (allowed.byteLength > 0) chunks.push(allowed);
            await reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
        }
      } finally {
        clearTimeout(timer);
      }
      const merged = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      bodyText = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    } else {
      clearTimeout(timer);
    }

    return {
      response,
      finalUrl: currentUrl.toString(),
      bodyText,
      redirectHops,
      elapsedMs: Date.now() - startedAt,
    };
  }
}

export function sanitizeText(value: unknown, maxLen = 1000): string {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

// Lightweight in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  if (rateBuckets.size > 2000) {
    for (const [k, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => now - t < windowMs);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }
  return true;
}
