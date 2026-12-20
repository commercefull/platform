import type { HttpNext, HttpRequest, HttpResponse, HttpUser } from './http';
import { verifyToken, type JwtPayload } from './jwt';
import { SessionService } from './session';
import { query } from './db';
import { epochSentinelToken, isBlacklistDistributed, isJtiRevoked, revokedByCachedEpoch, sha256Token } from './tokenBlacklist';

const extractBearerToken = (req: HttpRequest): string | undefined => {
  const auth = req.headers['authorization'];
  if (typeof auth !== 'string') return undefined;
  const match = /^Bearer\s+(\S+)$/i.exec(auth.trim());
  return match?.[1];
};

const hasBearerToken = (req: HttpRequest): boolean => extractBearerToken(req) !== undefined;

const isJsonRequest = (req: HttpRequest): boolean => {
  if (hasBearerToken(req)) return true;
  if (req.xhr) return true;
  const accept = req.headers.accept;
  if (!accept) return true;
  return accept.includes('json') && !accept.includes('text/html');
};

// JWT secrets — validated via libs/secrets (fail-fast in production)
import { getSecret } from './secrets';
import { clearCookieResponse, jsonResponse, redirectResponse } from './apiResponse';

const ORGANIZATION_JWT_SECRET = getSecret('ORGANIZATION_JWT_SECRET');
const CUSTOMER_JWT_SECRET = getSecret('CUSTOMER_JWT_SECRET');
const ADMIN_JWT_SECRET = getSecret('ADMIN_JWT_SECRET');
const _B2B_JWT_SECRET = getSecret('B2B_JWT_SECRET');

// Session cookie name
const SESSION_COOKIE_NAME = 'cf_session';

function getSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    ...(isProd && process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
}

/**
 * Check whether an access token has been explicitly revoked (logged out).
 * Pass the decoded `jti` when available: a Redis-backed `tokenbl` cache lookup
 * replaces the Postgres query on the hot path (PERF-01). With the memory
 * backend — or for legacy tokens without `jti` — the Postgres row remains the
 * source of truth so cross-replica revocation still works.
 */
export const isAccessTokenBlacklisted = async (
  token: string,
  jti?: string,
  iatSec?: number,
  userType?: string,
  userId?: string,
): Promise<boolean> => {
  if (process.env.JEST_WORKER_ID !== undefined || process.env.NODE_ENV === 'test') {
    return false;
  }
  if (await isJtiRevoked(jti)) {
    return true;
  }
  const epochVerdict = await revokedByCachedEpoch(userType, userId, iatSec);
  if (epochVerdict === true) {
    return true;
  }
  if (jti && isBlacklistDistributed()) {
    return false;
  }
  // PG fallback (memory backend / legacy jti-less tokens): match the hashed or
  // legacy plaintext token row, plus the per-principal epoch sentinel row.
  const sentinel = userType && userId ? epochSentinelToken(userType, userId) : '';
  const rows = await query<{ token: string; invalidatedAt: Date }[]>(
    `SELECT "token", "invalidatedAt" FROM "identityTokenBlacklist" WHERE "token" IN ($1, $2, $3) AND "expiresAt" > NOW()`,
    [token, sha256Token(token), sentinel],
  );
  return (rows ?? []).some(row =>
    row.token.startsWith('epoch:') ? typeof iatSec !== 'number' || iatSec * 1000 <= row.invalidatedAt.getTime() : true,
  );
};

/**
 * Verify an API access token: pins HS256 (no algorithm confusion) and rejects
 * refresh tokens so a long-lived refresh token cannot be used as a bearer token.
 * Throws on any invalid token.
 */
export const verifyAccessJwt = (token: string, secret: string): HttpUser => {
  const decoded = verifyToken<JwtPayload | string>(token, String(secret), { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || decoded.tokenUse === 'refresh') {
    throw new Error('Invalid token type');
  }
  return decoded as HttpUser;
};

/** Extract the epoch-check tuple (iat, userType, userId) from a verified JWT payload. */
const epochClaims = (decoded: HttpUser): { iat?: number; userType?: string; userId?: string } => {
  const payload = decoded as Record<string, unknown>;
  return {
    iat: payload.iat as number | undefined,
    userType: (decoded.role ?? decoded.type ?? payload.userType) as string | undefined,
    userId: decoded.id ?? decoded.userId ?? (payload.sub as string | undefined) ?? (payload.subjectId as string | undefined),
  };
};

/** Verified-token revocation check: jti, then per-principal epoch, then PG fallback. */
const isRevokedAccessToken = async (token: string, decoded: HttpUser): Promise<boolean> => {
  const { iat, userType, userId } = epochClaims(decoded);
  return isAccessTokenBlacklisted(token, decoded.jti, iat, userType, userId);
};

/**
 * Authenticate API requests via JWT
 */
const authenticateToken = async (req: HttpRequest, res: HttpResponse, next: HttpNext, secret: string): Promise<void> => {
  // Get token from header (enforce Bearer scheme — SEC-04)
  const token = extractBearerToken(req);

  if (!token) {
    jsonResponse(res, 401, { success: false, message: 'Access token is required' });
    return;
  }

  try {
    // Verify token signature/claims and ensure it has not been revoked
    const decoded = verifyAccessJwt(token, secret);
    if (await isRevokedAccessToken(token, decoded)) {
      jsonResponse(res, 401, { success: false, message: 'Token has been revoked' });
      return;
    }
    // Normalize org principals: org-owner JWTs carry the org id in `id` (or
    // `subjectId`), not `organizationId`. Tenant scoping (requireStoreAccess,
    // assertStoreChannelAccess, RBAC conditions) reads organizationId — an
    // undefined value silently disables the check (SEC-02).
    if (!decoded.organizationId) {
      const payload = decoded as Record<string, unknown>;
      if (decoded.role === 'organization' || decoded.type === 'organization' || payload.userType === 'organization') {
        decoded.organizationId =
          (payload.organizationId as string | undefined) ??
          decoded.id ??
          decoded.userId ??
          (payload.sub as string | undefined) ??
          (payload.subjectId as string | undefined);
      }
    }
    req.user = decoded;
    return next();
  } catch {
    // Return 401 for invalid/expired tokens (not 403 which is for authorization failures)
    jsonResponse(res, 401, { success: false, message: 'Invalid or expired token' });
  }
};

/**
 * Authenticate web requests via session
 */
const authenticateSession = async (
  req: HttpRequest,
  res: HttpResponse,
  next: HttpNext,
  userType: 'admin' | 'organization' | 'b2b' | 'customer',
  loginPath: string,
): Promise<void> => {
  // Get session ID from cookie
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];

  if (!sessionId) {
    redirectResponse(res, loginPath);
    return;
  }

  const cookieOpts = getSessionCookieOptions();

  try {
    const session = await SessionService.getSession(sessionId);

    if (!session) {
      clearCookieResponse(res, SESSION_COOKIE_NAME, cookieOpts);
      redirectResponse(res, loginPath);
      return;
    }

    // Check user type matches
    if (session.userType !== userType) {
      clearCookieResponse(res, SESSION_COOKIE_NAME, cookieOpts);
      redirectResponse(res, loginPath);
      return;
    }

    // Update session activity
    await SessionService.updateActivity(sessionId);

    // Attach user to request
    req.user = {
      userId: session.userId,
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      type: session.userType,
      // Org sessions for org-owner logins may omit organizationId — the
      // user id IS the org id in that shape (SEC-02).
      organizationId: session.organizationId ?? (session.userType === 'organization' ? session.userId : undefined),
      companyId: session.companyId,
      storeId: session.storeId,
      storeRole: session.storeRole,
      storeIds: session.storeIds,
      permissions: session.permissions,
    };

    return next();
  } catch {
    clearCookieResponse(res, SESSION_COOKIE_NAME, cookieOpts);
    redirectResponse(res, loginPath);
    return;
  }
};

/**
 * Admin authentication middleware
 * Uses session for web, JWT for API
 */
export const isAdminLoggedIn = async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
  // Check if it's an API call
  if (isJsonRequest(req)) {
    return authenticateToken(req, res, next, ADMIN_JWT_SECRET);
  }

  // Web request - use session
  return authenticateSession(req, res, next, 'admin', '/admin/login');
};

/**
 * Merchant authentication middleware
 * /business/* API endpoints always require Bearer JWT (never fall back to cookie auth via Accept header).
 */
export const isOrganizationLoggedIn = async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
  const baseUrl = (req as unknown as { baseUrl?: string }).baseUrl || '';
  if (baseUrl.startsWith('/business') || isJsonRequest(req)) {
    return authenticateToken(req, res, next, ORGANIZATION_JWT_SECRET);
  }

  // Web request - use session
  return authenticateSession(req, res, next, 'organization', '/admin/login');
};

export const isCustomerLoggedIn = async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
  const baseUrl = (req as unknown as { baseUrl?: string }).baseUrl || '';
  if (baseUrl.startsWith('/customer') || isJsonRequest(req)) {
    return authenticateToken(req, res, next, CUSTOMER_JWT_SECRET);
  }

  // Accept a hydrated storefront session user
  if (req.user) {
    return next();
  }

  redirectResponse(res, '/signin');
};

export const optionalCustomerAuth = async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
  const token = extractBearerToken(req);

  if (token) {
    try {
      const decoded = verifyAccessJwt(token, CUSTOMER_JWT_SECRET);
      if (!(await isRevokedAccessToken(token, decoded))) {
        req.user = decoded;
      }
    } catch {
      // Invalid token — continue without user
    }
  }

  next();
};
