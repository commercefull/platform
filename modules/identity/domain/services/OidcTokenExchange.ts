/**
 * OIDC Token Exchange Service
 *
 * Handles the OIDC authorization code flow:
 * 1. Build authorization URL
 * 2. Exchange authorization code for tokens
 * 3. Fetch userinfo from the IdP
 *
 * In production, this would use a library like openid-client.
 * For now, we implement the flow using fetch.
 */

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { OidcProvider, OidcClaimMapping } from '../../domain/entities/OidcProvider';
import { OidcTokenError, OidcDiscoveryError } from '../../domain/errors/SsoErrors';
import { safeFetch, readBodyWithLimit } from '../../../../libs/safeFetch';

const OIDC_FETCH_TIMEOUT_MS = 10_000;
const MAX_OIDC_RESPONSE_BYTES = 256 * 1024;

interface OidcJwk {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  x?: string;
  y?: string;
  crv?: string;
}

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

export class OidcTokenExchange {
  private discoveryCache: Map<string, { doc: OidcDiscoveryDocument; fetchedAt: Date }> = new Map();
  private jwksCache: Map<string, { keys: OidcJwk[]; fetchedAt: number }> = new Map();
  private readonly CACHE_TTL_MS = 3600000; // 1 hour

  /**
   * Build the authorization URL for the OIDC code flow.
   */
  buildAuthorizationUrl(provider: OidcProvider, state: string, codeChallenge?: string, nonce?: string): string {
    const authEndpoint = provider.useDiscovery ? provider.issuerUrl : provider.authorizationEndpoint || provider.issuerUrl;

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: provider.clientId,
      redirect_uri: provider.redirectUri,
      scope: provider.scopes.join(' '),
      state,
    });

    if (nonce) {
      params.append('nonce', nonce);
    }

    if (provider.usePkce && codeChallenge) {
      params.append('code_challenge', codeChallenge);
      params.append('code_challenge_method', 'S256');
    }

    return `${authEndpoint}?${params.toString()}`;
  }

  /**
   * Generate PKCE code verifier and challenge.
   */
  generatePkcePair(): { verifier: string; challenge: string } {
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    return { verifier, challenge };
  }

  /**
   * Generate a random state parameter for CSRF protection.
   */
  generateState(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Exchange an authorization code for tokens.
   */
  async exchangeCodeForTokens(provider: OidcProvider, code: string, codeVerifier?: string): Promise<OidcTokens> {
    const tokenEndpoint = provider.tokenEndpoint || `${provider.issuerUrl}/token`;

    const body: Record<string, string> = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: provider.redirectUri,
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
    };

    if (provider.usePkce && codeVerifier) {
      body.code_verifier = codeVerifier;
    }

    try {
      const response = await safeFetch(
        tokenEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(body).toString(),
        },
        { timeoutMs: OIDC_FETCH_TIMEOUT_MS },
      );

      if (!response.ok) {
        throw new OidcTokenError(`Token endpoint returned ${response.status}`);
      }

      const data = JSON.parse((await readBodyWithLimit(response, MAX_OIDC_RESPONSE_BYTES)).toString('utf8')) as Record<string, unknown>;
      const expiresIn = data.expires_in as number;
      const expiresAt = new Date(Date.now() + (expiresIn || 3600) * 1000);

      return {
        accessToken: data.access_token as string,
        idToken: data.id_token as string | undefined,
        refreshToken: data.refresh_token as string | undefined,
        tokenType: data.token_type as string,
        expiresAt,
        scope: data.scope as string | undefined,
      };
    } catch (error) {
      if (error instanceof OidcTokenError) throw error;
      throw new OidcTokenError(`Failed to exchange code: ${(error as Error).message}`);
    }
  }

  /**
   * Fetch userinfo from the IdP using the access token.
   */
  async fetchUserInfo(provider: OidcProvider, accessToken: string): Promise<OidcUserInfo> {
    const userinfoEndpoint = provider.userinfoEndpoint || `${provider.issuerUrl}/userinfo`;

    try {
      const response = await safeFetch(
        userinfoEndpoint,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
        { timeoutMs: OIDC_FETCH_TIMEOUT_MS },
      );

      if (!response.ok) {
        throw new OidcTokenError(`Userinfo endpoint returned ${response.status}`);
      }

      const claims = JSON.parse((await readBodyWithLimit(response, MAX_OIDC_RESPONSE_BYTES)).toString('utf8')) as Record<string, unknown>;
      return this.mapClaimsToUserInfo(claims, provider.claimMapping);
    } catch (error) {
      if (error instanceof OidcTokenError) throw error;
      throw new OidcTokenError(`Failed to fetch userinfo: ${(error as Error).message}`);
    }
  }

  /**
   * Map OIDC claims to user info using the provider's claim mapping.
   */
  mapClaimsToUserInfo(claims: Record<string, unknown>, mapping: OidcClaimMapping): OidcUserInfo {
    const email = claims[mapping.email] as string;
    if (!email) throw new OidcTokenError('Email not found in OIDC userinfo');

    return {
      sub: claims.sub as string,
      email,
      emailVerified: claims.email_verified as boolean | undefined,
      firstName: claims[mapping.firstName] as string | undefined,
      lastName: claims[mapping.lastName] as string | undefined,
      displayName: claims[mapping.displayName] as string | undefined,
      externalId: claims.sub as string,
      rawClaims: claims,
    };
  }

  /**
   * Fetch OIDC discovery document (with caching).
   */
  async fetchDiscovery(issuerUrl: string): Promise<OidcDiscoveryDocument> {
    const cached = this.discoveryCache.get(issuerUrl);
    if (cached && Date.now() - cached.fetchedAt.getTime() < this.CACHE_TTL_MS) {
      return cached.doc;
    }

    const discoveryUrl = `${issuerUrl.replace(/\/$/, '')}/.well-known/openid-configuration`;

    try {
      const response = await safeFetch(discoveryUrl, {}, { timeoutMs: OIDC_FETCH_TIMEOUT_MS });
      if (!response.ok) {
        throw new OidcDiscoveryError(`Discovery endpoint returned ${response.status}`);
      }

      const doc = JSON.parse((await readBodyWithLimit(response, MAX_OIDC_RESPONSE_BYTES)).toString('utf8')) as OidcDiscoveryDocument;
      this.discoveryCache.set(issuerUrl, { doc, fetchedAt: new Date() });
      return doc;
    } catch (error) {
      if (error instanceof OidcDiscoveryError) throw error;
      throw new OidcDiscoveryError(`Failed to fetch discovery document: ${(error as Error).message}`);
    }
  }

  /**
   * Resolve the JWKS URI for a provider (explicit config or discovery).
   */
  private async resolveJwksUri(provider: OidcProvider): Promise<string | null> {
    if (provider.jwksUri) return provider.jwksUri;
    if (provider.useDiscovery) {
      const doc = await this.fetchDiscovery(provider.issuerUrl);
      return doc.jwksUri || null;
    }
    return null;
  }

  private async fetchJwks(jwksUri: string): Promise<OidcJwk[]> {
    const cached = this.jwksCache.get(jwksUri);
    if (cached && Date.now() - cached.fetchedAt < this.CACHE_TTL_MS) {
      return cached.keys;
    }
    const response = await safeFetch(jwksUri, {}, { timeoutMs: OIDC_FETCH_TIMEOUT_MS });
    if (!response.ok) {
      throw new OidcTokenError(`JWKS endpoint returned ${response.status}`);
    }
    const data = JSON.parse((await readBodyWithLimit(response, MAX_OIDC_RESPONSE_BYTES)).toString('utf8')) as { keys?: OidcJwk[] };
    const keys = Array.isArray(data.keys) ? data.keys : [];
    if (keys.length === 0) {
      throw new OidcTokenError('JWKS endpoint returned no keys');
    }
    this.jwksCache.set(jwksUri, { keys, fetchedAt: Date.now() });
    return keys;
  }

  /**
   * Verify an id_token: JWKS signature (RS256/ES256), issuer, audience,
   * expiry, and (when supplied) the nonce issued at login initiation.
   * Returns the verified claims.
   */
  async verifyIdToken(provider: OidcProvider, idToken: string, expectedNonce?: string): Promise<Record<string, unknown>> {
    const decoded = jwt.decode(idToken, { complete: true }) as { header?: { kid?: string; alg?: string } } | null;
    const kid = decoded?.header?.kid;
    const alg = decoded?.header?.alg;
    if (!kid || (alg !== 'RS256' && alg !== 'ES256')) {
      throw new OidcTokenError('Unsupported or missing id_token header');
    }

    const jwksUri = await this.resolveJwksUri(provider);
    if (!jwksUri) {
      throw new OidcTokenError('No JWKS URI configured or discoverable — cannot verify id_token');
    }
    const keys = await this.fetchJwks(jwksUri);
    const jwk = keys.find(k => k.kid === kid);
    if (!jwk) {
      throw new OidcTokenError('id_token signing key not found in JWKS');
    }

    let payload: jwt.JwtPayload;
    try {
      const publicKey = crypto.createPublicKey({ key: jwk as unknown as crypto.webcrypto.JsonWebKey, format: 'jwk' });
      payload = jwt.verify(idToken, publicKey, {
        algorithms: [alg],
        audience: provider.clientId,
      }) as jwt.JwtPayload;
    } catch {
      throw new OidcTokenError('id_token signature or claims invalid');
    }

    const expectedIssuer = provider.issuerUrl.replace(/\/$/, '');
    const actualIssuer = typeof payload.iss === 'string' ? payload.iss.replace(/\/$/, '') : '';
    if (actualIssuer !== expectedIssuer) {
      throw new OidcTokenError('id_token issuer mismatch');
    }

    if (expectedNonce && payload.nonce !== expectedNonce) {
      throw new OidcTokenError('id_token nonce mismatch');
    }

    return payload as Record<string, unknown>;
  }
}
