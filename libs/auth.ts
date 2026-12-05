import type { HttpNext, HttpRequest, HttpResponse, HttpUser } from './http';
import jwt from 'jsonwebtoken';
import { SessionService } from './session';
import { queryOne } from './db';

const hasBearerToken = (req: HttpRequest): boolean => {
  const auth = req.headers['authorization'];
  return typeof auth === 'string' && /^Bearer\s+\S+/i.test(auth);
};

const isJsonRequest = (req: HttpRequest): boolean => {
  if (hasBearerToken(req)) return true;
  if (req.xhr) return true;
  const accept = req.headers.accept;
  if (!accept) return true;
  return accept.includes('json') && !accept.includes('text/html');
};

// JWT secrets — validated via libs/secrets (fail-fast in production)
import { getSecret } from './secrets';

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
 */
export const isAccessTokenBlacklisted = async (token: string): Promise<boolean> => {
  if (process.env.JEST_WORKER_ID !== undefined || process.env.NODE_ENV === 'test') {
    return false;
  }
  const row = await queryOne<{ authTokenBlacklistId: string }>(
    `SELECT "authTokenBlacklistId" FROM "identityTokenBlacklist" WHERE "token" = $1 AND "expiresAt" > NOW()`,
    [token],
  );
  return Boolean(row);
};

/**
 * Verify an API access token: pins HS256 (no algorithm confusion) and rejects
 * refresh tokens so a long-lived refresh token cannot be used as a bearer token.
 * Throws on any invalid token.
 */
export const verifyAccessJwt = (token: string, secret: string): HttpUser => {
  const decoded = jwt.verify(token, String(secret), { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || decoded.tokenUse === 'refresh') {
    throw new Error('Invalid token type');
  }
  return decoded as HttpUser;
};

/**
 * Authenticate API requests via JWT
 */
const authenticateToken = async (req: HttpRequest, res: HttpResponse, next: HttpNext, secret: string): Promise<void> => {
  // Get token from header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN format

  if (!token) {
    res.status(401).json({ success: false, message: 'Access token is required' });
    return;
  }

  try {
    // Verify token signature/claims and ensure it has not been revoked
    const decoded = verifyAccessJwt(token, secret);
    if (await isAccessTokenBlacklisted(token)) {
      res.status(401).json({ success: false, message: 'Token has been revoked' });
      return;
    }
    req.user = decoded;
    return next();
  } catch {
    // Return 401 for invalid/expired tokens (not 403 which is for authorization failures)
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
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
    return res.redirect(loginPath);
  }

  const cookieOpts = getSessionCookieOptions();

  try {
    const session = await SessionService.getSession(sessionId);

    if (!session) {
      res.clearCookie(SESSION_COOKIE_NAME, cookieOpts);
      return res.redirect(loginPath);
    }

    // Check user type matches
    if (session.userType !== userType) {
      res.clearCookie(SESSION_COOKIE_NAME, cookieOpts);
      return res.redirect(loginPath);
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
      organizationId: session.organizationId,
      companyId: session.companyId,
      storeId: session.storeId,
      storeRole: session.storeRole,
      storeIds: session.storeIds,
      permissions: session.permissions,
    };

    return next();
  } catch {
    res.clearCookie(SESSION_COOKIE_NAME, cookieOpts);
    return res.redirect(loginPath);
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

  res.redirect('/signin');
};

export const optionalCustomerAuth = async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const decoded = verifyAccessJwt(token, CUSTOMER_JWT_SECRET);
      if (!(await isAccessTokenBlacklisted(token))) {
        req.user = decoded;
      }
    } catch {
      // Invalid token — continue without user
    }
  }

  next();
};
