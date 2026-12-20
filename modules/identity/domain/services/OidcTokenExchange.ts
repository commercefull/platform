/**
 * OIDC Token Exchange — domain port and value types.
 *
 * Contract for the OIDC authorization code flow (authorization URL, code
 * exchange, id_token verification, userinfo). The concrete HTTP/JWKS
 * implementation lives in infrastructure/services/OidcTokenExchange.
 */

import type { OidcClaimMapping, OidcProvider } from '../entities/OidcProvider';

export interface OidcTokens {
  accessToken: string;
  idToken?: string;
  refreshToken?: string;
  tokenType: string;
  expiresAt: Date;
  scope?: string;
}

export interface OidcUserInfo {
  sub: string;
  email: string;
  emailVerified?: boolean;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  externalId: string;
  rawClaims: Record<string, unknown>;
}

export interface OidcDiscoveryDocument {
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  userinfoEndpoint: string;
  jwksUri: string;
}

export interface OidcTokenExchangePort {
  buildAuthorizationUrl(provider: OidcProvider, state: string, codeChallenge?: string, nonce?: string): string;
  generatePkcePair(): { verifier: string; challenge: string };
  generateState(): string;
  exchangeCodeForTokens(provider: OidcProvider, code: string, codeVerifier?: string): Promise<OidcTokens>;
  fetchUserInfo(provider: OidcProvider, accessToken: string): Promise<OidcUserInfo>;
  mapClaimsToUserInfo(claims: Record<string, unknown>, mapping: OidcClaimMapping): OidcUserInfo;
  fetchDiscovery(issuerUrl: string): Promise<OidcDiscoveryDocument>;
  verifyIdToken(provider: OidcProvider, idToken: string, expectedNonce?: string): Promise<Record<string, unknown>>;
}
