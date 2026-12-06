/**
 * Social Token Verifier
 *
 * Server-side OAuth/OIDC token verification for social login providers.
 * Never trusts client-supplied profile claims — always verifies the accessToken
 * or idToken directly against the upstream identity provider.
 */

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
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

interface AppleJwk {
  kty: string;
  kid: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
const APPLE_ISSUER = 'https://appleid.apple.com';

export class SocialTokenVerifier {
  private appleJwksCache: { keys: AppleJwk[]; fetchedAt: number } | null = null;
  private readonly jwksTtlMs = 60 * 60 * 1000; // 1 hour

  constructor(
    private readonly fetchFn: typeof fetch = fetch,
    private readonly timeoutMs: number = DEFAULT_TIMEOUT_MS,
  ) {}

  async verify(provider: SocialProvider, tokens: { accessToken?: string; idToken?: string }): Promise<VerifiedSocialProfile> {
    const { accessToken, idToken } = tokens;
    if (!accessToken && !idToken) {
      throw new SocialTokenVerificationError('Access token or ID token is required');
    }

    switch (provider) {
      case 'google':
        return this.verifyGoogle(accessToken, idToken);
      case 'github':
        return this.verifyGithub(accessToken);
      case 'microsoft':
        return this.verifyMicrosoft(accessToken);
      case 'facebook':
        return this.verifyFacebook(accessToken);
      case 'linkedin':
        return this.verifyLinkedin(accessToken);
      case 'twitter':
        return this.verifyTwitter(accessToken);
      case 'apple':
        return this.verifyApple(idToken);
      default:
        throw new SocialTokenVerificationError(`Unsupported provider: ${provider}`);
    }
  }

  private async fetchJson(url: string, headers: Record<string, string> = {}): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json', ...headers },
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new SocialTokenVerificationError('Unable to verify token with social provider');
    }

    if (!response.ok) {
      throw new SocialTokenVerificationError(`Social provider rejected token (HTTP ${response.status})`);
    }

    const body = await response.json();
    if (!body || typeof body !== 'object') {
      throw new SocialTokenVerificationError('Malformed response from social provider');
    }
    return body as Record<string, unknown>;
  }

  private async verifyGoogle(accessToken?: string, idToken?: string): Promise<VerifiedSocialProfile> {
    if (accessToken) {
      const data = await this.fetchJson('https://openidconnect.googleapis.com/v1/userinfo', {
        Authorization: `Bearer ${accessToken}`,
      });
      const sub = data.sub as string | undefined;
      if (!sub) throw new SocialTokenVerificationError('Google userinfo missing subject');
      return {
        providerUserId: sub,
        email: data.email as string | undefined,
        emailVerified: data.email_verified === true || data.email_verified === 'true',
        displayName: data.name as string | undefined,
        firstName: data.given_name as string | undefined,
        lastName: data.family_name as string | undefined,
        avatarUrl: data.picture as string | undefined,
        rawData: data,
      };
    }

    const data = await this.fetchJson(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken!)}`);
    const sub = data.sub as string | undefined;
    if (!sub) throw new SocialTokenVerificationError('Google ID token missing subject');
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (expectedClientId && data.aud !== expectedClientId) {
      throw new SocialTokenVerificationError('Google ID token audience mismatch');
    }
    return {
      providerUserId: sub,
      email: data.email as string | undefined,
      emailVerified: data.email_verified === true || data.email_verified === 'true',
      displayName: data.name as string | undefined,
      firstName: data.given_name as string | undefined,
      lastName: data.family_name as string | undefined,
      avatarUrl: data.picture as string | undefined,
      rawData: data,
    };
  }

  private async verifyGithub(accessToken?: string): Promise<VerifiedSocialProfile> {
    if (!accessToken) throw new SocialTokenVerificationError('GitHub requires an access token');
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Commercefull-Auth/1.0',
    };
    const data = await this.fetchJson('https://api.github.com/user', headers);
    const id = data.id !== undefined && data.id !== null ? String(data.id) : undefined;
    if (!id) throw new SocialTokenVerificationError('GitHub user response missing id');

    let email = data.email as string | undefined;
    let emailVerified = false;

    try {
      const emailResp = await this.fetchFn('https://api.github.com/user/emails', {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (emailResp.ok) {
        const emails = (await emailResp.json()) as Array<{ email: string; primary?: boolean; verified?: boolean }>;
        const primaryVerified = emails.find(e => e.primary && e.verified) || emails.find(e => e.verified);
        if (primaryVerified) {
          email = primaryVerified.email;
          emailVerified = true;
        }
      }
    } catch {
      // Keep profile email if /user/emails scope was not granted
    }

    const fullName = (data.name as string | undefined) || '';
    const [firstName, ...rest] = fullName.trim().split(/\s+/);
    return {
      providerUserId: id,
      email,
      emailVerified,
      displayName: fullName || (data.login as string | undefined),
      firstName: firstName || undefined,
      lastName: rest.length > 0 ? rest.join(' ') : undefined,
      avatarUrl: data.avatar_url as string | undefined,
      profileUrl: data.html_url as string | undefined,
      rawData: data,
    };
  }

  private async verifyMicrosoft(accessToken?: string): Promise<VerifiedSocialProfile> {
    if (!accessToken) throw new SocialTokenVerificationError('Microsoft requires an access token');
    const data = await this.fetchJson('https://graph.microsoft.com/oidc/userinfo', {
      Authorization: `Bearer ${accessToken}`,
    });
    const sub = data.sub as string | undefined;
    if (!sub) throw new SocialTokenVerificationError('Microsoft userinfo missing subject');
    return {
      providerUserId: sub,
      email: (data.email as string | undefined) || (data.preferred_username as string | undefined),
      emailVerified: Boolean(data.email || data.preferred_username),
      displayName: data.name as string | undefined,
      firstName: data.given_name as string | undefined,
      lastName: data.family_name as string | undefined,
      avatarUrl: data.picture as string | undefined,
      rawData: data,
    };
  }

  private async verifyFacebook(accessToken?: string): Promise<VerifiedSocialProfile> {
    if (!accessToken) throw new SocialTokenVerificationError('Facebook requires an access token');
    const data = await this.fetchJson('https://graph.facebook.com/v18.0/me?fields=id,email,name,first_name,last_name,picture', {
      Authorization: `Bearer ${accessToken}`,
    });
    const id = data.id as string | undefined;
    if (!id) throw new SocialTokenVerificationError('Facebook response missing id');
    const picture = data.picture as { data?: { url?: string } } | undefined;
    return {
      providerUserId: id,
      email: data.email as string | undefined,
      emailVerified: Boolean(data.email),
      displayName: data.name as string | undefined,
      firstName: data.first_name as string | undefined,
      lastName: data.last_name as string | undefined,
      avatarUrl: picture?.data?.url,
      rawData: data,
    };
  }

  private async verifyLinkedin(accessToken?: string): Promise<VerifiedSocialProfile> {
    if (!accessToken) throw new SocialTokenVerificationError('LinkedIn requires an access token');
    const data = await this.fetchJson('https://api.linkedin.com/v2/userinfo', {
      Authorization: `Bearer ${accessToken}`,
    });
    const sub = data.sub as string | undefined;
    if (!sub) throw new SocialTokenVerificationError('LinkedIn userinfo missing subject');
    return {
      providerUserId: sub,
      email: data.email as string | undefined,
      emailVerified: data.email_verified === true || data.email_verified === 'true',
      displayName: data.name as string | undefined,
      firstName: data.given_name as string | undefined,
      lastName: data.family_name as string | undefined,
      avatarUrl: data.picture as string | undefined,
      rawData: data,
    };
  }

  private async verifyTwitter(accessToken?: string): Promise<VerifiedSocialProfile> {
    if (!accessToken) throw new SocialTokenVerificationError('Twitter requires an access token');
    const resp = await this.fetchJson('https://api.twitter.com/2/users/me?user.fields=profile_image_url,name,username', {
      Authorization: `Bearer ${accessToken}`,
    });
    const data = resp.data as Record<string, unknown> | undefined;
    const id = data?.id as string | undefined;
    if (!id) throw new SocialTokenVerificationError('Twitter response missing user id');
    return {
      providerUserId: id,
      email: undefined,
      emailVerified: false,
      displayName: (data?.name as string | undefined) || (data?.username as string | undefined),
      avatarUrl: data?.profile_image_url as string | undefined,
      rawData: resp,
    };
  }

  private async verifyApple(idToken?: string): Promise<VerifiedSocialProfile> {
    if (!idToken) throw new SocialTokenVerificationError('Apple sign-in requires an ID token');
    const decoded = jwt.decode(idToken, { complete: true }) as { header?: { kid?: string; alg?: string } } | null;
    const kid = decoded?.header?.kid;
    const alg = decoded?.header?.alg;
    if (!kid || alg !== 'RS256') {
      throw new SocialTokenVerificationError('Invalid Apple ID token header');
    }

    const keys = await this.getAppleJwks();
    const jwk = keys.find(k => k.kid === kid);
    if (!jwk) {
      throw new SocialTokenVerificationError('Apple signing key not found');
    }

    let payload: jwt.JwtPayload;
    try {
      const publicKey = crypto.createPublicKey({ key: jwk as unknown as crypto.webcrypto.JsonWebKey, format: 'jwk' });
      const expectedAud = process.env.APPLE_CLIENT_ID;
      payload = jwt.verify(idToken, publicKey, {
        algorithms: ['RS256'],
        issuer: APPLE_ISSUER,
        ...(expectedAud ? { audience: expectedAud } : {}),
      }) as jwt.JwtPayload;
    } catch {
      throw new SocialTokenVerificationError('Apple ID token signature or claims invalid');
    }

    if (!payload.sub) {
      throw new SocialTokenVerificationError('Apple ID token missing subject');
    }

    return {
      providerUserId: payload.sub,
      email: payload.email as string | undefined,
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      rawData: payload as Record<string, unknown>,
    };
  }

  private async getAppleJwks(): Promise<AppleJwk[]> {
    if (this.appleJwksCache && Date.now() - this.appleJwksCache.fetchedAt < this.jwksTtlMs) {
      return this.appleJwksCache.keys;
    }
    const data = await this.fetchJson(APPLE_JWKS_URL);
    const keys = Array.isArray(data.keys) ? (data.keys as AppleJwk[]) : [];
    if (keys.length === 0) {
      throw new SocialTokenVerificationError('Apple JWKS returned no keys');
    }
    this.appleJwksCache = { keys, fetchedAt: Date.now() };
    return keys;
  }
}
