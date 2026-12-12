/**
 * Identity Business Router
 * Routes for merchant/admin authentication
 */

import { createHttpRouter } from 'libs/http';
import { validateRequest, z } from 'libs/validation';
import { asyncHandler } from '../../../../libs/asyncHandler';
import {
  loginOrganization,
  registerOrganization,
  issueTokenPair,
  renewAccessToken,
  checkTokenValidity,
  requestPasswordReset,
  resetPassword,
  getUserAuthDetails,
  revokeUserTokens,
  forceResetPassword,
  cleanupExpiredTokens,
} from '../controllers/identityBusinessController';
import { userStoreRouter } from './userStoreRouter';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';

const router = createHttpRouter();

// Edge shape checks — business rules stay in the controllers.
const credentialsSchema = z.object({ email: z.email(), password: z.string().min(1) }).passthrough();
const registerSchema = z.object({ email: z.email(), password: z.string().min(1), name: z.string().min(1) }).passthrough();
const refreshTokenSchema = z.object({ refreshToken: z.string().min(1) }).passthrough();
const tokenSchema = z.object({ token: z.string().min(1) }).passthrough();
const emailSchema = z.object({ email: z.email() }).passthrough();
const userIdBodySchema = z.object({ userId: z.string().min(1) }).passthrough();
const userIdParamsSchema = z.object({ userId: z.string().min(1) }).passthrough();

// -------------------- Public Auth Routes --------------------

// Simple login (returns access token only)
router.post('/auth/login', validateRequest({ body: credentialsSchema }), asyncHandler(loginOrganization));

// Register new merchant account
router.post('/auth/register', validateRequest({ body: registerSchema }), asyncHandler(registerOrganization));

// Token-based auth (returns access + refresh tokens)
router.post('/auth/token', validateRequest({ body: credentialsSchema }), asyncHandler(issueTokenPair));

// Refresh access token
router.post('/auth/refresh', validateRequest({ body: refreshTokenSchema }), asyncHandler(renewAccessToken));

// Validate token
router.post('/auth/validate', validateRequest({ body: tokenSchema }), asyncHandler(checkTokenValidity));

// Password reset flow
router.post('/auth/forgot-password', validateRequest({ body: emailSchema }), asyncHandler(requestPasswordReset));
router.post('/auth/reset-password', validateRequest({ body: tokenSchema }), asyncHandler(resetPassword));

// -------------------- Admin Auth Management Routes (Protected) --------------------

router.use('/auth', isOrganizationLoggedIn);
router.use('/auth', requireResourceAccess('user'), requireStoreAccess());

router.get('/auth/user/:userId', validateRequest({ params: userIdParamsSchema }), asyncHandler(getUserAuthDetails));
router.post('/auth/revoke-tokens', validateRequest({ body: userIdBodySchema }), asyncHandler(revokeUserTokens));
router.post(
  '/auth/force-reset',
  requirePermission('user', 'manage'),
  validateRequest({ body: userIdBodySchema }),
  asyncHandler(forceResetPassword),
);
router.post('/auth/cleanup-tokens', asyncHandler(cleanupExpiredTokens));

router.use(userStoreRouter);

export const identityBusinessRouter = router;
