/**
 * Social Token Verifier — domain port, error, and value type.
 *
 * Contract for server-side OAuth/OIDC token verification against upstream
 * social identity providers. The concrete provider-API implementation lives
 * in infrastructure/services/SocialTokenVerifier.
 */

import { AppError } from '../../../../libs/errors';
import type { SocialProvider } from '../entities/SocialAccount';

export class SocialTokenVerificationError extends AppError {
  constructor(message: string = 'Invalid or expired social authentication token') {
    super(message, 401, { code: 'identity.social_token_invalid' });
  }
}

export interface VerifiedSocialProfile {
  providerUserId: string;
  email?: string;
  emailVerified?: boolean;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  profileUrl?: string;
  rawData: Record<string, unknown>;
}

export interface SocialTokenVerifierPort {
  verify(provider: SocialProvider, tokens: { accessToken?: string; idToken?: string }): Promise<VerifiedSocialProfile>;
}
