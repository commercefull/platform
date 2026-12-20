import crypto from 'crypto';
import { signToken } from '../../../../libs/jwt';
import { SocialTokenVerifier } from './SocialTokenVerifier';
import { SocialTokenVerificationError } from '../../domain/services/SocialTokenVerifier';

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

    const validIdToken = signToken({ sub: 'apple-user-1', email: 'apple@example.com', email_verified: true }, privateKey, {
      algorithm: 'RS256',
      keyid: 'apple-key-1',
      issuer: 'https://appleid.apple.com',
      audience: 'com.commercefull.app',
      expiresIn: '5m',
    });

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

    const forgedToken = signToken({ sub: 'victim', email: 'victim@example.com', email_verified: true }, attacker.privateKey, {
      algorithm: 'RS256',
      keyid: 'apple-key-1',
      issuer: 'https://appleid.apple.com',
      audience: 'com.commercefull.app',
      expiresIn: '5m',
    });

    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ keys: [jwk] }),
    });

    const verifier = new SocialTokenVerifier(mockFetch as unknown as typeof fetch);
    await expect(verifier.verify('apple', { idToken: forgedToken })).rejects.toThrow(SocialTokenVerificationError);
  });

  describe('all provider branches', () => {
    const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    const verifier = (f: jest.Mock) => new SocialTokenVerifier(f as unknown as typeof fetch);

    it('should reject when neither token is provided', async () => {
      await expect(verifier(jest.fn()).verify('google', {})).rejects.toThrow('Access token or ID token is required');
    });

    it('should reject an unsupported provider', async () => {
      await expect(verifier(jest.fn()).verify('myspace' as never, { accessToken: 't' })).rejects.toThrow('Unsupported provider');
    });

    it('should wrap network failures and non-JSON bodies from fetchJson', async () => {
      await expect(verifier(jest.fn().mockRejectedValue(new Error('net'))).verify('github', { accessToken: 't' })).rejects.toThrow(
        'Unable to verify token with social provider',
      );
      await expect(
        verifier(jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => 'not-an-object' })).verify('github', {
          accessToken: 't',
        }),
      ).rejects.toThrow('Malformed response');
    });

    it('should verify github with primary verified email', async () => {
      const f = jest
        .fn()
        .mockResolvedValueOnce(okJson({ id: 42, login: 'octo', name: 'Octo Cat', avatar_url: 'av', html_url: 'hp' }))
        .mockResolvedValueOnce(okJson([{ email: 'o@c.com', primary: true, verified: true }]));
      const profile = await verifier(f).verify('github', { accessToken: 'gh' });
      expect(profile.providerUserId).toBe('42');
      expect(profile.email).toBe('o@c.com');
      expect(profile.emailVerified).toBe(true);
      expect(profile.firstName).toBe('Octo');
      expect(profile.lastName).toBe('Cat');
      expect(profile.profileUrl).toBe('hp');
    });

    it('should fall back to the profile email when the emails endpoint fails', async () => {
      const f = jest
        .fn()
        .mockResolvedValueOnce(okJson({ id: 'gh-1', login: 'mona', email: 'm@c.com', name: '' }))
        .mockRejectedValueOnce(new Error('forbidden'));
      const profile = await verifier(f).verify('github', { accessToken: 'gh' });
      expect(profile.email).toBe('m@c.com');
      expect(profile.emailVerified).toBe(false);
      expect(profile.displayName).toBe('mona');
      expect(profile.firstName).toBeUndefined();
      expect(profile.lastName).toBeUndefined();
    });

    it('should use any verified email when none is primary, and skip non-ok email responses', async () => {
      const f = jest
        .fn()
        .mockResolvedValueOnce(okJson({ id: 7, login: 'hub' }))
        .mockResolvedValueOnce(
          okJson([
            { email: 'a@x', verified: false },
            { email: 'b@x', verified: true },
          ]),
        );
      const profile = await verifier(f).verify('github', { accessToken: 'gh' });
      expect(profile.email).toBe('b@x');

      const f2 = jest
        .fn()
        .mockResolvedValueOnce(okJson({ id: 8, login: 'hub2' }))
        .mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) });
      const p2 = await verifier(f2).verify('github', { accessToken: 'gh' });
      expect(p2.emailVerified).toBe(false);
    });

    it('should reject github without an access token or with a missing id', async () => {
      await expect(verifier(jest.fn()).verify('github', { idToken: 'x' })).rejects.toThrow('GitHub requires an access token');
      const f = jest.fn().mockResolvedValue(okJson({ login: 'x' }));
      await expect(verifier(f).verify('github', { accessToken: 't' })).rejects.toThrow('missing id');
    });

    it('should verify microsoft via graph userinfo with preferred_username fallback', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ sub: 'ms-1', preferred_username: 'u@ms.com', name: 'Ms User' }));
      const profile = await verifier(f).verify('microsoft', { accessToken: 'ms' });
      expect(profile.providerUserId).toBe('ms-1');
      expect(profile.email).toBe('u@ms.com');
      expect(profile.emailVerified).toBe(true);
      await expect(verifier(jest.fn()).verify('microsoft', { idToken: 'x' })).rejects.toThrow('Microsoft requires an access token');
    });

    it('should reject microsoft userinfo missing sub', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ name: 'x' }));
      await expect(verifier(f).verify('microsoft', { accessToken: 'ms' })).rejects.toThrow('missing subject');
    });

    it('should verify facebook with nested picture url', async () => {
      const f = jest
        .fn()
        .mockResolvedValue(
          okJson({ id: 'fb-1', email: 'f@b.com', name: 'Fb', first_name: 'F', last_name: 'B', picture: { data: { url: 'pic' } } }),
        );
      const profile = await verifier(f).verify('facebook', { accessToken: 'fb' });
      expect(profile.providerUserId).toBe('fb-1');
      expect(profile.avatarUrl).toBe('pic');
      await expect(verifier(jest.fn()).verify('facebook', { idToken: 'x' })).rejects.toThrow('Facebook requires an access token');
    });

    it('should reject facebook responses missing id', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ name: 'x' }));
      await expect(verifier(f).verify('facebook', { accessToken: 'fb' })).rejects.toThrow('missing id');
    });

    it('should verify linkedin via userinfo', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ sub: 'li-1', email: 'l@i.com', email_verified: 'true' }));
      const profile = await verifier(f).verify('linkedin', { accessToken: 'li' });
      expect(profile.providerUserId).toBe('li-1');
      expect(profile.emailVerified).toBe(true);
      await expect(verifier(jest.fn()).verify('linkedin', { idToken: 'x' })).rejects.toThrow('LinkedIn requires an access token');
    });

    it('should verify twitter via nested data object with username fallback', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ data: { id: 'tw-1', username: 'bird' } }));
      const profile = await verifier(f).verify('twitter', { accessToken: 'tw' });
      expect(profile.providerUserId).toBe('tw-1');
      expect(profile.displayName).toBe('bird');
      expect(profile.email).toBeUndefined();
      await expect(verifier(jest.fn()).verify('twitter', { idToken: 'x' })).rejects.toThrow('Twitter requires an access token');
    });

    it('should reject twitter responses missing the user id', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ data: {} }));
      await expect(verifier(f).verify('twitter', { accessToken: 'tw' })).rejects.toThrow('missing user id');
    });

    it('should verify a google ID token via tokeninfo when no access token', async () => {
      delete process.env.GOOGLE_CLIENT_ID;
      const f = jest.fn().mockResolvedValue(okJson({ sub: 'g-1', email: 'g@g.com', email_verified: 'true' }));
      const profile = await verifier(f).verify('google', { idToken: 'idt' });
      expect(f.mock.calls[0][0]).toContain('tokeninfo?id_token=idt');
      expect(profile.providerUserId).toBe('g-1');
    });

    it('should reject a google ID token missing sub', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ aud: 'a' }));
      await expect(verifier(f).verify('google', { idToken: 'idt' })).rejects.toThrow('missing subject');
    });

    it('should reject google access-token userinfo missing sub', async () => {
      const f = jest.fn().mockResolvedValue(okJson({ email: 'x@y' }));
      await expect(verifier(f).verify('google', { accessToken: 't' })).rejects.toThrow('missing subject');
    });
  });

  describe('apple id_token verification', () => {
    const { privateKey, publicKeyJwk } = (() => {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      return { privateKey, publicKeyJwk: { ...publicKey.export({ format: 'jwk' }), kid: 'apple-key-1' } };
    })();
    const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    const verifier = (f: jest.Mock) => new SocialTokenVerifier(f as unknown as typeof fetch);
    const sign = (claims: Record<string, unknown>) => signToken(claims, privateKey, { algorithm: 'RS256', keyid: 'apple-key-1' });

    it('should require an id token', async () => {
      await expect(verifier(jest.fn()).verify('apple', { accessToken: 'x' })).rejects.toThrow('requires an ID token');
    });

    it('should reject tokens with missing kid or non-RS256 alg', async () => {
      const hs = signToken({ sub: 'x' }, 'hs', { algorithm: 'HS256' });
      await expect(verifier(jest.fn()).verify('apple', { idToken: hs })).rejects.toThrow('Invalid Apple ID token header');
      const noKid = signToken({ sub: 'x' }, privateKey, { algorithm: 'RS256' });
      await expect(verifier(jest.fn()).verify('apple', { idToken: noKid })).rejects.toThrow('Invalid Apple ID token header');
    });

    it('should verify a valid apple id_token against the JWKS', async () => {
      process.env.APPLE_CLIENT_ID = 'com.example.app';
      const token = sign({
        iss: 'https://appleid.apple.com',
        aud: 'com.example.app',
        sub: 'apple-sub',
        email: 'a@p.com',
        email_verified: 'true',
        exp: Math.floor(Date.now() / 1000) + 600,
      });
      const f = jest.fn().mockResolvedValue(okJson({ keys: [publicKeyJwk] }));
      const profile = await verifier(f).verify('apple', { idToken: token });
      expect(profile.providerUserId).toBe('apple-sub');
      expect(profile.email).toBe('a@p.com');
      expect(profile.emailVerified).toBe(true);
      expect(f.mock.calls[0][0]).toBe('https://appleid.apple.com/auth/keys');
    });

    it('should reject when the signing key is absent, JWKS is empty, signature is bad, or sub is missing', async () => {
      process.env.APPLE_CLIENT_ID = 'com.example.app';
      const token = sign({ iss: 'https://appleid.apple.com', aud: 'com.example.app', sub: 's', exp: Math.floor(Date.now() / 1000) + 600 });

      const wrongKid = jest.fn().mockResolvedValue(okJson({ keys: [{ ...publicKeyJwk, kid: 'other' }] }));
      await expect(verifier(wrongKid).verify('apple', { idToken: token })).rejects.toThrow('signing key not found');

      const emptyJwks = jest.fn().mockResolvedValue(okJson({ keys: [] }));
      await expect(verifier(emptyJwks).verify('apple', { idToken: token })).rejects.toThrow('no keys');

      const goodJwks = jest.fn().mockResolvedValue(okJson({ keys: [publicKeyJwk] }));
      const badAud = sign({ iss: 'https://appleid.apple.com', aud: 'other.app', sub: 's', exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(verifier(goodJwks).verify('apple', { idToken: badAud })).rejects.toThrow('signature or claims invalid');

      const noSub = sign({ iss: 'https://appleid.apple.com', aud: 'com.example.app', exp: Math.floor(Date.now() / 1000) + 600 });
      const goodJwks2 = jest.fn().mockResolvedValue(okJson({ keys: [publicKeyJwk] }));
      await expect(verifier(goodJwks2).verify('apple', { idToken: noSub })).rejects.toThrow('missing subject');
    });
  });
});
