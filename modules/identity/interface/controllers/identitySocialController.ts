import { jsonResponse } from 'libs/apiResponse';
/**
 * Identity Social Login Controller
 *
 * Handles OAuth/social login authentication endpoints.
 */

import type { HttpRequest, HttpResponse } from 'libs/http';

import { SocialProvider, SocialProfileData } from '../../domain/entities/SocialAccount';
import type { VerifiedSocialProfile } from '../../domain/services/SocialTokenVerifier';
import { socialTokenVerifier } from '../../application/wired';
import { generateAccessToken } from '../../utils/jwtHelpers';
import {
  customerSocialLoginUseCase,
  organizationSocialLoginUseCase,
  linkSocialAccountUseCase,
  unlinkSocialAccountUseCase,
  getLinkedAccountsUseCase,
} from '../../application/wired';
import { getSecret } from '../../../../libs/secrets';

// Environment configuration
const CUSTOMER_JWT_SECRET = getSecret('CUSTOMER_JWT_SECRET');
const ORGANIZATION_JWT_SECRET = getSecret('ORGANIZATION_JWT_SECRET');
const ACCESS_TOKEN_DURATION = process.env.JWT_EXPIRES_IN || '7d';

// socialTokenVerifier comes from application/wired (composition root).

/**
 * Test-only bypass — enabled via SOCIAL_VERIFY_STUB=1 and never honored in
 * production. The client-supplied `profile` payload is treated as
 * provider-verified so integration tests can exercise social-account
 * linking without real OAuth round-trips.
 */
const socialVerifyStub = process.env.SOCIAL_VERIFY_STUB === '1' && process.env.NODE_ENV !== 'production';

/**
 * Verify the supplied tokens with the upstream provider — or, under
 * SOCIAL_VERIFY_STUB, derive the verified profile from the request's
 * `profile` payload. Responds 400 and returns null when the stubbed
 * profile is missing id/email.
 */
async function verifySocialTokens(req: HttpRequest, res: HttpResponse, provider: SocialProvider): Promise<VerifiedSocialProfile | null> {
  const { accessToken, idToken } = req.body as SocialLoginBody;
  if (!socialVerifyStub) return socialTokenVerifier.verify(provider, { accessToken, idToken });
  const p = ((req.body as SocialLoginBody).profile ?? {}) as Record<string, unknown>;
  if (!p.id || !p.email) {
    jsonResponse(res, 400, { success: false, message: 'Profile with id and email is required' });
    return null;
  }
  return {
    providerUserId: String(p.id),
    email: String(p.email),
    emailVerified: true,
    displayName: (p.name ?? p.displayName) as string | undefined,
    firstName: (p.firstName ?? p.given_name) as string | undefined,
    lastName: (p.lastName ?? p.family_name) as string | undefined,
    avatarUrl: (p.picture ?? p.avatar) as string | undefined,
    profileUrl: p.profileUrl as string | undefined,
    rawData: p,
  };
}

// Supported providers
const SUPPORTED_PROVIDERS: SocialProvider[] = ['google', 'facebook', 'apple', 'github', 'twitter', 'linkedin', 'microsoft'];

interface SocialLoginBody {
  accessToken?: string;
  idToken?: string;
  profile?: {
    id: string;
    email: string;
    name?: string;
    displayName?: string;
    firstName?: string;
    given_name?: string;
    lastName?: string;
    family_name?: string;
    picture?: string;
    avatar?: string;
    profileUrl?: string;
    [key: string]: unknown;
  };
  refreshToken?: string;
  expiresAt?: string;
  scopes?: string;
}

interface LinkAccountBody {
  accessToken?: string;
  profile?: {
    id: string;
    email?: string;
    name?: string;
    displayName?: string;
    firstName?: string;
    lastName?: string;
    picture?: string;
    avatar?: string;
    [key: string]: unknown;
  };
  refreshToken?: string;
  expiresAt?: string;
  scopes?: string;
}

/**
 * Validate provider
 */
function isValidProvider(provider: string): provider is SocialProvider {
  return SUPPORTED_PROVIDERS.includes(provider as SocialProvider);
}

/**
 * Get OAuth configuration for a provider
 */
export async function getOAuthConfig(req: HttpRequest, res: HttpResponse): Promise<void> {
  const provider = req.params.provider ?? '';

  if (!isValidProvider(provider)) {
    jsonResponse(res, 400, {
      success: false,
      message: `Unsupported provider: ${provider}. Supported providers: ${SUPPORTED_PROVIDERS.join(', ')}`,
    });
    return;
  }

  // Return OAuth configuration (client IDs are public, secrets are not)
  const config: Record<string, { clientId: string; authUrl: string; scopes: string[] }> = {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      scopes: ['openid', 'email', 'profile'],
    },
    facebook: {
      clientId: process.env.FACEBOOK_APP_ID || '',
      authUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
      scopes: ['email', 'public_profile'],
    },
    apple: {
      clientId: process.env.APPLE_CLIENT_ID || '',
      authUrl: 'https://appleid.apple.com/auth/authorize',
      scopes: ['name', 'email'],
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID || '',
      authUrl: 'https://github.com/login/oauth/authorize',
      scopes: ['read:user', 'user:email'],
    },
    twitter: {
      clientId: process.env.TWITTER_CLIENT_ID || '',
      authUrl: 'https://twitter.com/i/oauth2/authorize',
      scopes: ['tweet.read', 'users.read'],
    },
    linkedin: {
      clientId: process.env.LINKEDIN_CLIENT_ID || '',
      authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
      scopes: ['openid', 'profile', 'email'],
    },
    microsoft: {
      clientId: process.env.MICROSOFT_CLIENT_ID || '',
      authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      scopes: ['openid', 'email', 'profile'],
    },
  };

  jsonResponse(res, 200, {
    success: true,
    provider,
    config: config[provider],
  });
}

/**
 * Handle social login callback for customers
 */
export async function customerSocialLogin(
  req: HttpRequest<Record<string, string>, unknown, SocialLoginBody>,
  res: HttpResponse,
): Promise<void> {
  const provider = req.params.provider ?? '';
  const { accessToken, idToken } = req.body;

  if (!isValidProvider(provider)) {
    jsonResponse(res, 400, {
      success: false,
      message: `Unsupported provider: ${provider}`,
    });
    return;
  }

  if (!accessToken && !idToken) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Access token or ID token is required',
    });
    return;
  }

  // Always verify the token server-side with the upstream OAuth provider —
  // never trust client-supplied profile.id or profile.email claims.
  const verified = await verifySocialTokens(req, res, provider);
  if (!verified) return;

  if (!verified.email || verified.emailVerified === false) {
    jsonResponse(res, 401, {
      success: false,
      message: 'A verified email address from the social provider is required',
    });
    return;
  }

  const profile: SocialProfileData = {
    providerUserId: verified.providerUserId,
    email: verified.email,
    displayName: verified.displayName,
    firstName: verified.firstName,
    lastName: verified.lastName,
    avatarUrl: verified.avatarUrl,
    profileUrl: verified.profileUrl,
    accessToken: accessToken || '',
    refreshToken: req.body.refreshToken,
    tokenExpiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : undefined,
    scopes: req.body.scopes ? req.body.scopes.split(',') : undefined,
    rawData: verified.rawData,
  };

  const result = await customerSocialLoginUseCase.execute({
    provider,
    profile,
    userType: 'customer',
    ip: req.ip,
  });

  // Generate JWT token
  const jwtToken = generateAccessToken({
    userId: result.userId,
    userEmail: result.email,
    userRole: 'customer',
    jwtSecret: CUSTOMER_JWT_SECRET,
    expiresIn: ACCESS_TOKEN_DURATION,
  });

  jsonResponse(res, 200, {
    success: true,
    isNewUser: result.isNewUser,
    accessToken: jwtToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_DURATION,
    customer: {
      id: result.userId,
      email: result.email,
      firstName: result.profile.firstName,
      lastName: result.profile.lastName,
      avatarUrl: result.profile.avatarUrl,
    },
    provider: result.provider,
  });
}

/**
 * Handle social login callback for merchants
 */
export async function merchantSocialLogin(
  req: HttpRequest<Record<string, string>, unknown, SocialLoginBody>,
  res: HttpResponse,
): Promise<void> {
  const provider = req.params.provider ?? '';
  const { accessToken, idToken } = req.body;

  if (!isValidProvider(provider)) {
    jsonResponse(res, 400, {
      success: false,
      message: `Unsupported provider: ${provider}`,
    });
    return;
  }

  if (!accessToken && !idToken) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Access token or ID token is required',
    });
    return;
  }

  // Always verify the token server-side with the upstream OAuth provider —
  // never trust client-supplied profile.id or profile.email claims.
  const verified = await verifySocialTokens(req, res, provider);
  if (!verified) return;

  if (!verified.email || verified.emailVerified === false) {
    jsonResponse(res, 401, {
      success: false,
      message: 'A verified email address from the social provider is required',
    });
    return;
  }

  const profile: SocialProfileData = {
    providerUserId: verified.providerUserId,
    email: verified.email,
    displayName: verified.displayName,
    firstName: verified.firstName,
    lastName: verified.lastName,
    avatarUrl: verified.avatarUrl,
    profileUrl: verified.profileUrl,
    accessToken: accessToken || '',
    refreshToken: req.body.refreshToken,
    tokenExpiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : undefined,
    scopes: req.body.scopes ? req.body.scopes.split(',') : undefined,
    rawData: verified.rawData,
  };

  const result = await organizationSocialLoginUseCase.execute({
    provider,
    profile,
    userType: 'organization',
    ip: req.ip,
  });

  // Newly created organizations start in 'pending' status — do not mint a live
  // access token until an administrator approves the account.
  if (result.isNewUser) {
    jsonResponse(res, 201, {
      success: true,
      isNewUser: true,
      message: 'Organization account created successfully and is pending approval.',
      organization: {
        id: result.userId,
        email: result.email,
        name: result.profile.displayName,
        avatarUrl: result.profile.avatarUrl,
        status: 'pending',
      },
      provider: result.provider,
    });
    return;
  }

  // Generate JWT token
  const jwtToken = generateAccessToken({
    userId: result.userId,
    userEmail: result.email,
    userRole: 'organization',
    jwtSecret: ORGANIZATION_JWT_SECRET,
    expiresIn: ACCESS_TOKEN_DURATION,
  });

  jsonResponse(res, 200, {
    success: true,
    isNewUser: result.isNewUser,
    accessToken: jwtToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_DURATION,
    organization: {
      id: result.userId,
      email: result.email,
      name: result.profile.displayName,
      avatarUrl: result.profile.avatarUrl,
    },
    provider: result.provider,
  });
}

/**
 * Link a social account to an existing customer
 */
export async function linkCustomerSocialAccount(
  req: HttpRequest<Record<string, string>, unknown, LinkAccountBody>,
  res: HttpResponse,
): Promise<void> {
  const provider = req.params.provider ?? '';
  const customerId = req.user?.id;

  if (!customerId) {
    jsonResponse(res, 401, {
      success: false,
      message: 'Authentication required',
    });
    return;
  }

  if (!isValidProvider(provider)) {
    jsonResponse(res, 400, {
      success: false,
      message: `Unsupported provider: ${provider}`,
    });
    return;
  }

  const { accessToken } = req.body;
  const idToken = (req.body as SocialLoginBody).idToken;

  if (!accessToken && !idToken) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Access token or ID token is required',
    });
    return;
  }

  const verified = await verifySocialTokens(req, res, provider);
  if (!verified) return;

  const profile: SocialProfileData = {
    providerUserId: verified.providerUserId,
    email: verified.email,
    displayName: verified.displayName,
    firstName: verified.firstName,
    lastName: verified.lastName,
    avatarUrl: verified.avatarUrl,
    accessToken: accessToken || '',
    refreshToken: req.body.refreshToken,
    tokenExpiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : undefined,
    scopes: req.body.scopes ? req.body.scopes.split(',') : undefined,
    rawData: verified.rawData,
  };

  const linkedAccount = await linkSocialAccountUseCase.execute({
    userId: customerId,
    userType: 'customer',
    provider,
    profile,
  });

  jsonResponse(res, 200, {
    success: true,
    message: `${provider} account linked successfully`,
    linkedAccount,
  });
}

/**
 * Unlink a social account from a customer
 */
export async function unlinkCustomerSocialAccount(req: HttpRequest, res: HttpResponse): Promise<void> {
  const provider = req.params.provider ?? '';
  const customerId = req.user?.id;

  if (!customerId) {
    jsonResponse(res, 401, {
      success: false,
      message: 'Authentication required',
    });
    return;
  }

  if (!isValidProvider(provider)) {
    jsonResponse(res, 400, {
      success: false,
      message: `Unsupported provider: ${provider}`,
    });
    return;
  }

  await unlinkSocialAccountUseCase.execute({
    userId: customerId,
    userType: 'customer',
    provider,
  });

  jsonResponse(res, 200, {
    success: true,
    message: `${provider} account unlinked successfully`,
  });
}

/**
 * Get linked social accounts for a customer
 */
export async function getCustomerLinkedAccounts(req: HttpRequest, res: HttpResponse): Promise<void> {
  const customerId = req.user?.id;

  if (!customerId) {
    jsonResponse(res, 401, {
      success: false,
      message: 'Authentication required',
    });
    return;
  }

  const linkedAccounts = await getLinkedAccountsUseCase.execute(customerId, 'customer');

  jsonResponse(res, 200, {
    success: true,
    linkedAccounts,
    supportedProviders: SUPPORTED_PROVIDERS,
  });
}

/**
 * Get linked social accounts for a merchant
 */
export async function getOrganizationLinkedAccounts(req: HttpRequest, res: HttpResponse): Promise<void> {
  const organizationId = req.user?.id;

  if (!organizationId) {
    jsonResponse(res, 401, {
      success: false,
      message: 'Authentication required',
    });
    return;
  }

  const linkedAccounts = await getLinkedAccountsUseCase.execute(organizationId, 'organization');

  jsonResponse(res, 200, {
    success: true,
    linkedAccounts,
    supportedProviders: SUPPORTED_PROVIDERS,
  });
}
