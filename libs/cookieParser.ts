import { createHmac, timingSafeEqual } from 'crypto';
import type { HttpHandler } from './http';

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Signed-cookie format compatible with `cookie-parser` + Express `res.cookie`:
 * `s:<value>.<base64(HMAC-SHA256(value, secret)) without '=' padding>`
 * (also accepts `base64url` signatures for backward compatibility).
 */
function unsignCookie(raw: string, secret: string): string | undefined {
  const dotIndex = raw.lastIndexOf('.');
  if (dotIndex < 0) {
    return undefined;
  }
  const value = raw.slice(0, dotIndex);
  const signature = raw.slice(dotIndex + 1);
  const hmac = createHmac('sha256', secret).update(value);
  const expectedBase64 = hmac.digest('base64').replace(/=+$/, '');
  const expectedBase64Url = expectedBase64.replace(/\+/g, '-').replace(/\//g, '_');

  if (constantTimeEquals(expectedBase64, signature) || constantTimeEquals(expectedBase64Url, signature)) {
    return value;
  }
  return undefined;
}

/**
 * Parse the `Cookie` header into `req.cookies` / `req.signedCookies`.
 *
 * Matches `cookie-parser` semantics: first occurrence wins, values are
 * URI-decoded first (so Express's `s%3A...` signed cookies are recognized),
 * and when a secret is configured `s:`-prefixed cookies are verified into
 * `req.signedCookies` instead of `req.cookies`.
 */
export function cookieParser(secret?: string): HttpHandler {
  return (req, _res, next) => {
    const cookies: Record<string, string> = {};
    const signedCookies: Record<string, string> = {};

    const header = req.headers.cookie;
    if (typeof header === 'string') {
      for (const pair of header.split(';')) {
        const eqIndex = pair.indexOf('=');
        if (eqIndex < 0) {
          continue;
        }
        const key = pair.slice(0, eqIndex).trim();
        if (key === '' || key in cookies || key in signedCookies) {
          continue;
        }
        let value = pair.slice(eqIndex + 1).trim();
        try {
          value = decodeURIComponent(value);
        } catch {
          // Keep the raw value if it is not valid percent-encoding.
        }
        if (secret && value.startsWith('s:')) {
          const unsigned = unsignCookie(value.slice(2), secret);
          if (unsigned !== undefined) {
            signedCookies[key] = unsigned;
          }
          continue;
        }
        cookies[key] = value;
      }
    }

    req.cookies = cookies;
    req.signedCookies = signedCookies;
    next();
  };
}
