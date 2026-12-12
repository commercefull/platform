/**
 * Identity Customer Router
 * Routes for customer authentication
 */

import { createHttpRouter } from 'libs/http';
import { validateRequest, z } from 'libs/validation';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { isCustomerLoggedIn } from '../../../../libs/auth';
import {
  loginCustomer,
  registerCustomer,
  issueTokenPair,
  renewAccessToken,
  checkTokenValidity,
  requestEmailVerification,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  logoutCustomer,
  get2FAStatus,
} from '../controllers/identityCustomerController';

const router = createHttpRouter();

// Edge shape checks — business rules (password strength, uniqueness) stay in the controllers.
const credentialsSchema = z.object({ email: z.email(), password: z.string().min(1) }).passthrough();
const registerSchema = z
  .object({ email: z.email(), password: z.string().min(1), firstName: z.string().min(1), lastName: z.string().min(1) })
  .passthrough();
const refreshTokenSchema = z.object({ refreshToken: z.string().min(1) }).passthrough();
const tokenSchema = z.object({ token: z.string().min(1) }).passthrough();
const emailSchema = z.object({ email: z.email() }).passthrough();

// -------------------- Public Auth Routes --------------------

// Simple login (returns access token only)
router.post('/identity/login', validateRequest({ body: credentialsSchema }), asyncHandler(loginCustomer));

// Register new customer account
router.post('/identity/register', validateRequest({ body: registerSchema }), asyncHandler(registerCustomer));

// Token-based auth (returns access + refresh tokens)
router.post('/identity/token', validateRequest({ body: credentialsSchema }), asyncHandler(issueTokenPair));

// Refresh access token
router.post('/identity/refresh', validateRequest({ body: refreshTokenSchema }), asyncHandler(renewAccessToken));

// Validate token
router.post('/identity/validate', validateRequest({ body: tokenSchema }), asyncHandler(checkTokenValidity));

router.post('/identity/request-verification', validateRequest({ body: emailSchema }), asyncHandler(requestEmailVerification));
router.get('/identity/verify-email', validateRequest({ query: tokenSchema }), asyncHandler(verifyEmail));

// Password reset flow
router.post('/identity/forgot-password', validateRequest({ body: emailSchema }), asyncHandler(requestPasswordReset));
router.post('/identity/reset-password', validateRequest({ body: tokenSchema }), asyncHandler(resetPassword));

// -------------------- Authenticated Routes --------------------

// Logout (requires auth to blacklist token)
router.post('/identity/logout', isCustomerLoggedIn, asyncHandler(logoutCustomer));

// 2FA status (requires auth)
router.get('/identity/2fa/status', isCustomerLoggedIn, asyncHandler(get2FAStatus));

export const identityCustomerRouter = router;
