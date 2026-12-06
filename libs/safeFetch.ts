/**
 * SSRF-safe outbound fetch.
 *
 * All outbound HTTP requests whose target URL is (partly) derived from
 * user/tenant-configured data must go through `safeFetch` instead of the
 * global `fetch`. It:
 *
 * 1. Allows only `http:`/`https:` (and requires `https:` in production).
 * 2. Rejects URLs with embedded credentials and blocked hostnames.
 * 3. Resolves DNS before connecting and blocks loopback, RFC 1918 private
 *    ranges, link-local/cloud-metadata (169.254.0.0/16), CGNAT, ULA,
 *    IPv4-mapped IPv6, NAT64, 6to4 and Teredo tunnels to private space.
 * 4. Handles redirects manually (`redirect: 'manual'`) and re-validates
 *    every redirect hop, defeating 302-to-metadata bypasses.
 * 5. Enforces a strict timeout on every request.
 *
 * Residual: the DNS check is best-effort against fast DNS rebinding
 * (validated answer vs. actual connection). Host firewall egress rules
 * remain the primary control for that attack class.
 */

import { lookup } from 'dns/promises';
import { isIP } from 'net';

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfBlockedError';
  }
}

export interface SafeFetchOptions {
  /** Per-request timeout in ms (default 10s). */
  timeoutMs?: number;
  /** Maximum redirect hops to follow (default 5). */
  maxRedirects?: number;
  /** Require https:// (default: true when NODE_ENV === 'production'). */
  requireHttps?: boolean;
  /** Escape hatch for targets legitimately on private networks. Default false. */
  allowPrivateNetwork?: boolean;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata.google.internal']);
const BLOCKED_HOSTNAME_SUFFIXES = ['.localhost', '.internal', '.local', '.lan', '.corp', '.home.arpa'];

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map(p => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return nums.every(n => Number.isInteger(n) && n >= 0 && n <= 255) ? nums : null;
}

/**
 * Blocked IPv4 ranges as [network, prefixBits] — matched by comparing the
 * leading bits of the dotted-quad integer.
 */
const BLOCKED_IPV4_CIDRS: ReadonlyArray<readonly [number, number]> = [
  [0x00000000, 8], // 0.0.0.0/8 "this network"
  [0x0a000000, 8], // 10.0.0.0/8 RFC 1918
  [0x7f000000, 8], // 127.0.0.0/8 loopback
  [0xa9fe0000, 16], // 169.254.0.0/16 link-local / cloud metadata (AWS, GCP, Azure)
  [0xac100000, 12], // 172.16.0.0/12 RFC 1918
  [0xc0a80000, 16], // 192.168.0.0/16 RFC 1918
  [0x64400000, 10], // 100.64.0.0/10 CGNAT
  [0xc6120000, 15], // 198.18.0.0/15 benchmarking
  [0xc0000200, 24], // 192.0.2.0/24 TEST-NET-1
  [0xc6336400, 24], // 198.51.100.0/24 TEST-NET-2
  [0xcb007100, 24], // 203.0.113.0/24 TEST-NET-3
  [0xe0000000, 4], // 224.0.0.0/4 multicast
  [0xf0000000, 4], // 240.0.0.0/4 reserved + broadcast
];

function isBlockedIpv4(parts: number[]): boolean {
  const ip = (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0) as number;
  return BLOCKED_IPV4_CIDRS.some(([network, bits]) => ip >>> (32 - bits) === network >>> (32 - bits));
}

export function expandIpv6(ip: string): number[] | null {
  let addr = ip.toLowerCase();
  const lastColon = addr.lastIndexOf(':');
  const tail = addr.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4 = parseIpv4(tail);
    if (!v4) return null;
    addr = `${addr.slice(0, lastColon + 1)}${(((v4[0] << 8) | v4[1]) >>> 0).toString(16)}:${(((v4[2] << 8) | v4[3]) >>> 0).toString(16)}`;
  }
  if (addr.includes('::')) {
    const [left, right] = addr.split('::');
    const leftParts = left ? left.split(':') : [];
    const rightParts = right ? right.split(':') : [];
    const missing = 8 - leftParts.length - rightParts.length;
    if (missing < 0 || addr.split('::').length !== 2) return null;
    addr = [...leftParts, ...Array<string>(missing).fill('0'), ...rightParts].join(':');
  }
  const parts = addr.split(':');
  if (parts.length !== 8) return null;
  const groups = parts.map(p => (/^[0-9a-f]{1,4}$/.test(p) ? parseInt(p, 16) : NaN));
  return groups.every(g => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

function mappedIpv4(groups: number[]): number[] {
  return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff];
}

/** Extract the embedded IPv4 octets for transition/mechanism prefixes, or null. */
function ipv6EmbeddedIpv4(groups: number[]): number[] | null {
  const isZero = (g: number) => g === 0;
  if (groups.slice(0, 5).every(isZero) && groups[5] === 0xffff) return mappedIpv4(groups); // ::ffff:a.b.c.d
  if (groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 5).every(isZero)) return mappedIpv4(groups); // NAT64
  if (groups[0] === 0x2002) return [groups[1] >> 8, groups[1] & 0xff, groups[2] >> 8, groups[2] & 0xff]; // 6to4
  return null;
}

function isBlockedIpv6SpecialRange(groups: number[]): boolean {
  const first = groups[0];
  if (first === 0x2001 && (groups[1] === 0x0000 || groups[1] === 0x0db8)) return true; // Teredo / documentation
  if (first >= 0xfe80 && first <= 0xfebf) return true; // link-local
  if (first >= 0xfc00 && first <= 0xfdff) return true; // unique local
  return first >= 0xff00; // multicast
}

function isBlockedIpv6(groups: number[]): boolean {
  const isZero = (g: number) => g === 0;
  if (groups.every(isZero)) return true; // :: unspecified
  if (groups.slice(0, 7).every(isZero) && groups[7] === 1) return true; // ::1 loopback
  const embedded = ipv6EmbeddedIpv4(groups);
  if (embedded) return isBlockedIpv4(embedded);
  return isBlockedIpv6SpecialRange(groups);
}

export function isBlockedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const parts = parseIpv4(ip);
    return parts ? isBlockedIpv4(parts) : true;
  }
  if (version === 6) {
    const groups = expandIpv6(ip);
    return groups ? isBlockedIpv6(groups) : true;
  }
  return true;
}

// DNS resolution is skipped in unit-test environments so mocked fetch
// calls do not require real DNS. Set SAFE_FETCH_ENFORCE_DNS=1 to force it.
function shouldSkipDnsResolution(): boolean {
  if (process.env.SAFE_FETCH_ENFORCE_DNS === '1') return false;
  return process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
}

/** Resolve a hostname and reject when any answer lands in blocked space. */
async function assertHostnameResolvesPublicly(host: string): Promise<void> {
  if (shouldSkipDnsResolution()) return;

  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch (err) {
    throw new SsrfBlockedError(`DNS resolution failed: ${(err as Error).message}`);
  }
  if (!addresses || addresses.length === 0) {
    throw new SsrfBlockedError('DNS resolution returned no addresses');
  }
  if (addresses.some(({ address }) => isBlockedIp(address))) {
    throw new SsrfBlockedError('Hostname resolves to a blocked address');
  }
}

/**
 * Operator allowlist of hosts legitimately reachable on private networks
 * (comma-separated `SAFE_FETCH_ALLOWED_PRIVATE_HOSTS`, e.g. local test
 * fixtures or trusted internal services). Scheme/credential checks still
 * apply; everything else is skipped for these hosts.
 */
function isPrivateAllowlisted(host: string): boolean {
  const configured = process.env.SAFE_FETCH_ALLOWED_PRIVATE_HOSTS;
  if (!configured) return false;
  return configured
    .split(',')
    .map(h => h.trim().toLowerCase())
    .includes(host);
}

function assertUrlSchemeAndCredentials(url: URL, requireHttps: boolean): void {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new SsrfBlockedError(`URL scheme '${url.protocol.replace(/:$/, '')}' is not allowed`);
  }
  if (url.protocol === 'http:' && requireHttps) {
    throw new SsrfBlockedError('Plain HTTP outbound requests are not allowed');
  }
  if (url.username || url.password) {
    throw new SsrfBlockedError('URLs with embedded credentials are not allowed');
  }
}

/**
 * Validate that a URL is safe to fetch server-side. Returns the parsed URL.
 * Throws SsrfBlockedError for disallowed schemes, credentials, hostnames,
 * literal IPs, or DNS answers pointing at private/reserved space.
 */
export async function assertPublicUrl(rawUrl: string, opts: SafeFetchOptions = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError('Invalid outbound URL');
  }

  const requireHttps = opts.requireHttps ?? process.env.NODE_ENV === 'production';
  assertUrlSchemeAndCredentials(url, requireHttps);

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) throw new SsrfBlockedError('URL has an empty hostname');
  if (opts.allowPrivateNetwork || isPrivateAllowlisted(host)) return url;
  if (BLOCKED_HOSTNAMES.has(host) || BLOCKED_HOSTNAME_SUFFIXES.some(s => host.endsWith(s))) {
    throw new SsrfBlockedError(`Hostname is not allowed`);
  }

  if (isIP(host)) {
    if (isBlockedIp(host)) throw new SsrfBlockedError(`Target IP address is not allowed`);
    return url;
  }

  await assertHostnameResolvesPublicly(host);
  return url;
}

/**
 * Fetch a remote URL with SSRF protection: scheme/hostname/DNS validation,
 * per-hop redirect re-validation, and a strict timeout.
 */
export async function safeFetch(rawUrl: string, init: RequestInit = {}, opts: SafeFetchOptions = {}): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRedirects = opts.maxRedirects ?? DEFAULT_MAX_REDIRECTS;

  let current = (await assertPublicUrl(rawUrl, opts)).toString();
  let method = (init.method ?? 'GET').toUpperCase();
  let body = init.body;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const response = await fetch(current, {
      ...init,
      method,
      body,
      redirect: 'manual',
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });

    const location = response.headers?.get?.('location') ?? null;
    if (!REDIRECT_STATUSES.has(response.status) || !location) {
      return response;
    }

    const next = await assertPublicUrl(new URL(location, current).toString(), opts);
    current = next.toString();

    if (response.status !== 307 && response.status !== 308) {
      method = 'GET';
      body = undefined;
    }
  }

  throw new SsrfBlockedError(`Too many redirects (max ${maxRedirects})`);
}

/**
 * Read a response body with a hard byte cap, aborting the stream early when
 * the cap is exceeded (prevents OOM on missing/forged Content-Length).
 */
export async function readBodyWithLimit(response: Response, maxBytes: number): Promise<Buffer> {
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) throw new SsrfBlockedError(`Response body exceeds ${maxBytes} bytes`);
    return buf;
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          throw new SsrfBlockedError(`Response body exceeds ${maxBytes} bytes`);
        }
        chunks.push(Buffer.from(value));
      }
    }
  } finally {
    if (total > maxBytes) {
      reader.cancel().catch(() => undefined);
    }
  }
  return Buffer.concat(chunks);
}
