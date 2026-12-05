import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { SocialTokenVerifier, SocialTokenVerificationError } from './SocialTokenVerifier';

describe('SocialTokenVerifier (AUTH-02)', () => {
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalAppleClientId = process.env.APPLE_CLIENT_ID;

  afterEach(() => {
    process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
    process.env.APPLE_CLIENT_ID = originalAppleClientId;
  });

  it('should verify a Google access token via Google userinfo endpoint', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        sub: 'google-sub-123',
        email: 'alice@example.com',
        email_verified: true,
        name: 'Alice Smith',
        given_name: 'Alice',
        family_name: 'Smith',
        picture: 'https://example.com/alice.png',
      }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    const profile = await verifier.verify('google', { accessToken: 'valid-google-token' });

    expect(mockFetch).toHaveBeenCalledWith(
      'https://openidconnect.googleapis.com/v1/userinfo',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer valid-google-token' }),
      }),
    );
    expect(profile.providerUserId).toBe('google-sub-123');
    expect(profile.email).toBe('alice@example.com');
    expect(profile.emailVerified).toBe(true);
  });

  it('should reject a Google token when provider returns 401', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'invalid_token' }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    await expect(verifier.verify('google', { accessToken: 'forged-token' })).rejects.toThrow(SocialTokenVerificationError);
  });

  it('should reject a Google ID token whose audience does not match GOOGLE_CLIENT_ID', async () => {
    process.env.GOOGLE_CLIENT_ID = 'expected-client-id.apps.googleusercontent.com';
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        sub: 'google-sub-123',
        email: 'alice@example.com',
        email_verified: 'true',
        aud: 'attacker-client-id.apps.googleusercontent.com',
      }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    await expect(verifier.verify('google', { idToken: 'other-app-id-token' })).rejects.toThrow('audience mismatch');
  });

  it('should verify a GitHub access token and prefer primary verified email', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 42,
          login: 'octocat',
          name: 'Mona Octocat',
          email: null,
          avatar_url: 'https://avatars.githubusercontent.com/u/42',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          { email: 'unverified@example.com', primary: false, verified: false },
          { email: 'mona@github.com', primary: true, verified: true },
        ],
      });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    const profile = await verifier.verify('github', { accessToken: 'gho_valid' });

    expect(profile.providerUserId).toBe('42');
    expect(profile.email).toBe('mona@github.com');
    expect(profile.emailVerified).toBe(true);
    expect(profile.firstName).toBe('Mona');
    expect(profile.lastName).toBe('Octocat');
  });

  it('should cryptographically verify an Apple ID token against Apple JWKS', async () => {
    process.env.APPLE_CLIENT_ID = 'com.commercefull.app';
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'apple-key-1', use: 'sig', alg: 'RS256' };

    const validIdToken = jwt.sign(
      { sub: 'apple-user-1', email: 'apple@example.com', email_verified: true },
      privateKey,
      {
        algorithm: 'RS256',
        keyid: 'apple-key-1',
        issuer: 'https://appleid.apple.com',
        audience: 'com.commercefull.app',
        expiresIn: '5m',
      },
    );

    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ keys: [jwk] }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    const profile = await verifier.verify('apple', { idToken: validIdToken });

    expect(profile.providerUserId).toBe('apple-user-1');
    expect(profile.email).toBe('apple@example.com');
    expect(profile.emailVerified).toBe(true);
  });

  it('should reject a forged Apple ID token signed with an untrusted key', async () => {
    process.env.APPLE_CLIENT_ID = 'com.commercefull.app';
    const trusted = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const attacker = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwk = { ...trusted.publicKey.export({ format: 'jwk' }), kid: 'apple-key-1', use: 'sig', alg: 'RS256' };

    const forgedToken = jwt.sign(
      { sub: 'victim', email: 'victim@example.com', email_verified: true },
      attacker.privateKey,
      {
        algorithm: 'RS256',
        keyid: 'apple-key-1',
        issuer: 'https://appleid.apple.com',
        audience: 'com.commercefull.app',
        expiresIn: '5m',
      },
    );

    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ keys: [jwk] }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    await expect(verifier.verify('apple', { idToken: forgedToken })).rejects.toThrow(SocialTokenVerificationError);
  });
});
