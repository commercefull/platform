import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { HttpNext, HttpRequest, HttpResponse } from './http';
import { logger } from './logger';
import { cookieResponse, jsonResponse } from './apiResponse';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Session-cookie names whose presence means the request is ambiently authenticated. */
const SESSION_COOKIE_PATTERN = /\b(?:cf_session|sesId)=/;

/** Cookie carrying the per-client binding id for anonymous (pre-session) requests. */
const CSRF_BINDING_COOKIE = 'cf_csrfid';
/** Submitted token locations: form field / query param / header. */
const CSRF_FIELD_NAME = '_csrf';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * CSRF defence-in-depth for cookie-authenticated requests (A-13).
 *
 * `SameSite=Lax` blocks most cross-site POSTs but not every vector
 * (same-site subdomain injection, relaxed browser behaviour, non-standard
 * clients). This middleware additionally requires unsafe methods carrying a
 * session cookie to present an `Origin` (or `Referer`) that matches the
 * request host or an `ALLOWED_ORIGINS` entry.
 *
 * Skipped for Bearer-authenticated API calls — tokens are not ambient
 * credentials and browsers never attach them automatically. Mount only on
 * cookie-session surfaces (storefront, admin): IdP POST callbacks (SAML
 * ACS), webhooks, and Bearer APIs must not pass through it.
 */
export function createCsrfProtection() {
  const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map(origin => origin.trim().toLowerCase())
      .filter(Boolean),
  );

  return (req: HttpRequest, res: HttpResponse, next: HttpNext): void => {
    if (SAFE_METHODS.has(req.method)) return next();

    const authorization = req.headers.authorization;
    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) return next();

    const cookieHeader = req.headers.cookie;
    if (typeof cookieHeader !== 'string' || !SESSION_COOKIE_PATTERN.test(cookieHeader)) return next();

    const source = req.headers.origin || req.headers.referer;
    let origin: string | undefined;
    if (typeof source === 'string' && source) {
      try {
        origin = new URL(source).origin.toLowerCase();
      } catch {
        origin = undefined; // malformed → reject below
      }
    }

    const host = typeof req.headers.host === 'string' ? req.headers.host.toLowerCase() : '';
    const hostOrigin = `${req.protocol}://${host}`.toLowerCase();

    if (origin && (origin === hostOrigin || origin === `https://${host}` || allowedOrigins.has(origin))) {
      return next();
    }

    logger.warn('CSRF origin check failed', { path: req.path, method: req.method, origin, ip: req.ip });
    jsonResponse(res, 403, { success: false, message: 'Forbidden' });
  };
}

/* ------------------------------------------------------------------ */
/* Per-form synchronizer tokens (A-13 hardening)                        */
/* ------------------------------------------------------------------ */

let processFallbackSecret: Buffer | undefined;

/** Token signing key: dedicated env first, then the cookie secret (required in prod by libs/secrets). */
function csrfTokenSecret(): Buffer {
  const configured = process.env.CSRF_TOKEN_SECRET || process.env.COOKIE_SECRET;
  if (configured) return Buffer.from(configured, 'utf8');
  // Dev/test fallback — tokens are valid only for the process lifetime.
  processFallbackSecret ??= randomBytes(32);
  return processFallbackSecret;
}

function signToken(nonce: string, bindingId: string): string {
  return createHmac('sha256', csrfTokenSecret()).update(`${nonce}.${bindingId}`).digest('base64url');
}

/** Stateless token: `nonce.mac` where mac binds nonce + client binding id. */
function issueCsrfToken(bindingId: string): string {
  const nonce = randomBytes(16).toString('base64url');
  return `${nonce}.${signToken(nonce, bindingId)}`;
}

function verifyCsrfToken(token: string, bindingId: string): boolean {
  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) return false;
  const expected = signToken(token.slice(0, dot), bindingId);
  const provided = Buffer.from(token.slice(dot + 1));
  const reference = Buffer.from(expected);
  return provided.length === reference.length && timingSafeEqual(provided, reference);
}

function cookieValue(req: HttpRequest, name: string): string | undefined {
  const signed = (req.signedCookies as Record<string, string | false> | undefined)?.[name];
  if (typeof signed === 'string' && signed) return signed;
  const plain = (req.cookies as Record<string, string> | undefined)?.[name];
  if (typeof plain === 'string' && plain) return plain;
  const raw = req.headers.cookie;
  if (typeof raw !== 'string') return undefined;
  return raw.match(new RegExp(`(?:^|;)\\s*${name}=([^;]+)`))?.[1];
}

/**
 * Client identity the token is bound to: the verified session id when the
 * session middleware ran, else the session/binding cookie values. Every
 * option is consistent per client and unreadable cross-site.
 */
function inboundBindingId(req: HttpRequest): string | undefined {
  return (
    (typeof req.sessionID === 'string' && req.sessionID) ||
    cookieValue(req, 'cf_session') ||
    cookieValue(req, 'sesId') ||
    cookieValue(req, CSRF_BINDING_COOKIE)
  );
}

function submittedCsrfToken(req: HttpRequest): string | undefined {
  const body = req.body as Record<string, unknown> | undefined;
  const fromBody = typeof body?.[CSRF_FIELD_NAME] === 'string' ? (body[CSRF_FIELD_NAME] as string) : undefined;
  const header = req.headers[CSRF_HEADER_NAME];
  const fromHeader = typeof header === 'string' && header ? header : undefined;
  const query = req.query?.[CSRF_FIELD_NAME];
  const fromQuery = typeof query === 'string' && query ? query : undefined;
  return fromBody || fromHeader || fromQuery;
}

/**
 * Synchronizer-token CSRF layer — mount right after `createCsrfProtection()`
 * on the same cookie-session surfaces.
 *
 * Issues `res.locals.csrfToken` on every request (HMAC-bound to the session
 * id, session cookie, or a minted `cf_csrfid` binding cookie) so templates
 * can render `<meta name="csrf-token">` and `csrf.js` can inject `_csrf`
 * fields into forms / `x-csrf-token` headers into fetch/XHR calls.
 *
 * Unsafe requests carrying a session cookie must present a valid token in
 * `_csrf` (body or query — the latter covers multipart forms) or the
 * `x-csrf-token` header. Bearer calls and cookie-free requests skip token
 * validation; non-JS same-origin form posts (`Sec-Fetch-Site: same-origin`)
 * remain allowed since Origin + Fetch Metadata already prove intent.
 */
export function createCsrfTokenProtection() {
  const isProduction = process.env.NODE_ENV === 'production';

  return (req: HttpRequest, res: HttpResponse, next: HttpNext): void => {
    const authorization = req.headers.authorization;
    const hasBearer = typeof authorization === 'string' && authorization.startsWith('Bearer ');
    const cookieHeader = req.headers.cookie;
    const hasSessionCookie = typeof cookieHeader === 'string' && SESSION_COOKIE_PATTERN.test(cookieHeader);

    const bindingId = inboundBindingId(req);
    let effectiveId = bindingId;
    if (!effectiveId && !hasBearer) {
      // No session yet — mint a per-client binding cookie so anonymous
      // forms (login, guest actions) still carry unforgeable tokens.
      effectiveId = randomBytes(16).toString('base64url');
      cookieResponse(res, CSRF_BINDING_COOKIE, effectiveId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        path: '/',
      });
    }
    if (effectiveId) res.locals.csrfToken = issueCsrfToken(effectiveId);

    if (SAFE_METHODS.has(req.method) || hasBearer || !hasSessionCookie) return next();

    const token = submittedCsrfToken(req);
    if (bindingId && token && verifyCsrfToken(token, bindingId)) return next();

    // Non-JS same-origin form posts: Fetch Metadata (a forbidden header)
    // plus the Origin check already prove same-site intent.
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite === 'same-origin' || fetchSite === 'none') {
      logger.warn('CSRF token missing on same-origin form post', { path: req.path, method: req.method });
      return next();
    }

    logger.warn('CSRF token validation failed', { path: req.path, method: req.method, ip: req.ip });
    jsonResponse(res, 403, { success: false, message: 'Forbidden' });
  };
}
