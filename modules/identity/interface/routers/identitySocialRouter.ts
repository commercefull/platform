/**
 * Identity Social Login Router
 *
 * Routes for OAuth/social login authentication.
 */

import { createHttpRouter } from 'libs/http';
import { validateRequest, z } from 'libs/validation';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { isCustomerLoggedIn, isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requireStoreAccess } from '../../../../libs/rbac/middleware';
import {
  getOAuthConfig,
  customerSocialLogin,
  merchantSocialLogin,
  linkCustomerSocialAccount,
  unlinkCustomerSocialAccount,
  getCustomerLinkedAccounts,
  getOrganizationLinkedAccounts,
} from '../controllers/identitySocialController';

const router = createHttpRouter();

// Reject unknown OAuth providers at the edge — keep in sync with SocialProvider.
const providerParamsSchema = z
  .object({ provider: z.enum(['google', 'facebook', 'apple', 'github', 'twitter', 'linkedin', 'microsoft']) })
  .passthrough();

// ============================================================================
// Public Routes - OAuth Configuration
// ============================================================================

/**
 * GET /identity/social/:provider/config
 * Get OAuth configuration for a provider (client ID, auth URL, scopes)
 */
router.get('/identity/:provider/config', validateRequest({ params: providerParamsSchema }), asyncHandler(getOAuthConfig));

// ============================================================================
// Customer Social Login Routes
// ============================================================================

/**
 * POST /identity/social/:provider/customer
 * Authenticate or register a customer via social login
 * Body: { accessToken, idToken?, profile: { id, email, name?, ... } }
 */
router.post('/identity/:provider/customer', validateRequest({ params: providerParamsSchema }), asyncHandler(customerSocialLogin));

/**
 * POST /identity/social/:provider/customer/link
 * Link a social account to an existing customer (requires auth)
 * Body: { accessToken, profile: { id, email?, ... } }
 */
router.post(
  '/identity/:provider/customer/link',
  isCustomerLoggedIn,
  validateRequest({ params: providerParamsSchema }),
  asyncHandler(linkCustomerSocialAccount),
);

/**
 * DELETE /identity/social/:provider/customer/unlink
 * Unlink a social account from a customer (requires auth)
 */
router.delete(
  '/identity/:provider/customer/unlink',
  isCustomerLoggedIn,
  validateRequest({ params: providerParamsSchema }),
  asyncHandler(unlinkCustomerSocialAccount),
);

/**
 * GET /identity/social/customer/accounts
 * Get all linked social accounts for a customer (requires auth)
 */
router.get('/identity/customer/accounts', isCustomerLoggedIn, asyncHandler(getCustomerLinkedAccounts));

// ============================================================================
// Merchant Social Login Routes
// ============================================================================

/**
 * POST /identity/social/:provider/merchant
 * Authenticate or register a merchant via social login
 * Body: { accessToken, idToken?, profile: { id, email, name?, ... } }
 */
router.post('/identity/:provider/merchant', validateRequest({ params: providerParamsSchema }), asyncHandler(merchantSocialLogin));
router.post('/identity/:provider/organization', validateRequest({ params: providerParamsSchema }), asyncHandler(merchantSocialLogin));

/**
 * GET /identity/social/merchant/accounts
 * Get all linked social accounts for a merchant (requires auth)
 */
router.get(
  '/identity/merchant/accounts',
  isOrganizationLoggedIn,
  requireResourceAccess('user'),
  requireStoreAccess(),
  asyncHandler(getOrganizationLinkedAccounts),
);
router.get(
  '/identity/organization/accounts',
  isOrganizationLoggedIn,
  requireResourceAccess('user'),
  requireStoreAccess(),
  asyncHandler(getOrganizationLinkedAccounts),
);

export const identitySocialRouter = router;
