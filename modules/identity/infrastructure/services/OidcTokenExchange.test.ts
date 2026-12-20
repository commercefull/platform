import { signToken as jwtSignToken } from '../../../../libs/jwt';
import crypto from 'crypto';
import { OidcTokenExchange } from './OidcTokenExchange';
import { OidcProvider } from '../../domain/entities/OidcProvider';
import { OidcTokenError, OidcDiscoveryError } from '../../domain/errors/SsoErrors';
import { safeFetch, readBodyWithLimit } from '../../../../libs/safeFetch';

jest.mock('../../../../libs/safeFetch', () => ({
  safeFetch: jest.fn(),
  readBodyWithLimit: jest.fn(),
}));

const mockedFetch = safeFetch as jest.Mock;
const mockedReadBody = readBodyWithLimit as jest.Mock;

function jsonResponse(payload: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => payload };
}

describe('OidcTokenExchange', () => {
  let exchange: OidcTokenExchange;
  const provider = OidcProvider.create({
    providerId: 'p-1',
    organizationId: 'org-1',
    name: 'OIDC',
    issuerUrl: 'https://issuer.example.com/',
    clientId: 'client-1',
    clientSecret: 'secret-1',
    redirectUri: 'https://app.example.com/cb',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    exchange = new OidcTokenExchange();
  });

  describe('buildAuthorizationUrl', () => {
    it('should build a discovery-mode auth URL with state', () => {
      const url = exchange.buildAuthorizationUrl(provider, 'st-1');
      expect(url).toContain('https://issuer.example.com/?');
      expect(url).toContain('response_type=code');
      expect(url).toContain('client_id=client-1');
      expect(url).toContain('state=st-1');
    });

    it('should append nonce and PKCE challenge when provided', () => {
      const url = exchange.buildAuthorizationUrl(provider, 'st-1', 'challenge', 'nonce-1');
      expect(url).toContain('nonce=nonce-1');
      expect(url).toContain('code_challenge=challenge');
      expect(url).toContain('code_challenge_method=S256');
    });

    it('should use the manual authorization endpoint when discovery is disabled', () => {
      const manual = OidcProvider.create({
        providerId: 'p-2',
        organizationId: 'org-1',
        name: 'M',
        issuerUrl: 'https://i',
        clientId: 'c',
        clientSecret: 's',
        redirectUri: 'https://cb',
        useDiscovery: false,
        authorizationEndpoint: 'https://manual.auth/authorize',
        tokenEndpoint: 'https://t',
        userinfoEndpoint: 'https://u',
      });
      expect(exchange.buildAuthorizationUrl(manual, 'st')).toContain('https://manual.auth/authorize?');
    });
  });

  describe('generatePkcePair / generateState', () => {
    it('should generate a verifier whose challenge is its sha256', () => {
      const { verifier, challenge } = exchange.generatePkcePair();
      expect(crypto.createHash('sha256').update(verifier).digest('base64url')).toBe(challenge);
    });

    it('should generate distinct 32-hex-char states', () => {
      const a = exchange.generateState();
      expect(a).toMatch(/^[0-9a-f]{32}$/);
      expect(exchange.generateState()).not.toBe(a);
    });
  });

  describe('exchangeCodeForTokens', () => {
    it('should exchange a code and map token fields', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(
        Buffer.from(
          JSON.stringify({
            access_token: 'at',
            id_token: 'it',
            refresh_token: 'rt',
            token_type: 'Bearer',
            expires_in: 120,
            scope: 'openid',
          }),
        ),
      );
      const tokens = await exchange.exchangeCodeForTokens(provider, 'code-1', 'verifier-1');
      expect(tokens.accessToken).toBe('at');
      expect(tokens.idToken).toBe('it');
      expect(tokens.refreshToken).toBe('rt');
      expect(tokens.tokenType).toBe('Bearer');
      expect(tokens.scope).toBe('openid');
      expect(tokens.expiresAt.getTime()).toBeGreaterThan(Date.now());
      const body = mockedFetch.mock.calls[0][1].body as string;
      expect(body).toContain('code_verifier=verifier-1');
      expect(body).toContain('grant_type=authorization_code');
    });

    it('should omit code_verifier when PKCE verifier is absent and default expires_in', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from(JSON.stringify({ access_token: 'at', token_type: 'Bearer' })));
      await exchange.exchangeCodeForTokens(provider, 'code-1');
      const body = mockedFetch.mock.calls[0][1].body as string;
      expect(body).not.toContain('code_verifier');
    });

    it('should use the manual token endpoint when configured', async () => {
      const manual = OidcProvider.create({
        providerId: 'p-2',
        organizationId: 'o',
        name: 'M',
        issuerUrl: 'https://i',
        clientId: 'c',
        clientSecret: 's',
        redirectUri: 'https://cb',
        useDiscovery: false,
        authorizationEndpoint: 'https://a',
        tokenEndpoint: 'https://manual.token',
        userinfoEndpoint: 'https://u',
      });
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from('{}'));
      await exchange.exchangeCodeForTokens(manual, 'c');
      expect(mockedFetch.mock.calls[0][0]).toBe('https://manual.token');
    });

    it('should throw OidcTokenError on a non-ok token response', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}, false, 400));
      await expect(exchange.exchangeCodeForTokens(provider, 'bad')).rejects.toThrow(OidcTokenError);
      await expect(exchange.exchangeCodeForTokens(provider, 'bad')).rejects.toThrow('Token endpoint returned 400');
    });

    it('should wrap network failures in OidcTokenError', async () => {
      mockedFetch.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(exchange.exchangeCodeForTokens(provider, 'c')).rejects.toThrow('Failed to exchange code: ECONNREFUSED');
    });
  });

  describe('fetchUserInfo', () => {
    it('should map claims through the provider claim mapping', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(
        Buffer.from(
          JSON.stringify({
            sub: 'u-1',
            email: 'a@b.com',
            email_verified: true,
            given_name: 'A',
            family_name: 'B',
            name: 'A B',
          }),
        ),
      );
      const info = await exchange.fetchUserInfo(provider, 'at');
      expect(info.sub).toBe('u-1');
      expect(info.email).toBe('a@b.com');
      expect(info.emailVerified).toBe(true);
      expect(info.firstName).toBe('A');
      expect(info.lastName).toBe('B');
      expect(info.displayName).toBe('A B');
      expect(info.externalId).toBe('u-1');
      expect(mockedFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer at');
    });

    it('should throw when the email claim is missing', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from(JSON.stringify({ sub: 'u-1' })));
      await expect(exchange.fetchUserInfo(provider, 'at')).rejects.toThrow('Email not found');
    });

    it('should throw OidcTokenError on a non-ok userinfo response', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}, false, 401));
      await expect(exchange.fetchUserInfo(provider, 'bad')).rejects.toThrow('Userinfo endpoint returned 401');
    });

    it('should wrap fetch failures in OidcTokenError', async () => {
      mockedFetch.mockRejectedValue(new Error('timeout'));
      await expect(exchange.fetchUserInfo(provider, 'at')).rejects.toThrow('Failed to fetch userinfo: timeout');
    });
  });

  describe('fetchDiscovery', () => {
    const doc = {
      issuer: 'https://issuer.example.com',
      authorizationEndpoint: 'https://a',
      tokenEndpoint: 'https://t',
      userinfoEndpoint: 'https://u',
      jwksUri: 'https://j',
    };

    it('should fetch and cache the discovery document', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from(JSON.stringify(doc)));
      const first = await exchange.fetchDiscovery('https://issuer.example.com/');
      expect(first.jwksUri).toBe('https://j');
      expect(mockedFetch.mock.calls[0][0]).toBe('https://issuer.example.com/.well-known/openid-configuration');
      const second = await exchange.fetchDiscovery('https://issuer.example.com/');
      expect(second).toBe(first);
      expect(mockedFetch).toHaveBeenCalledTimes(1);
    });

    it('should throw OidcDiscoveryError on non-ok and wrap fetch errors', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}, false, 500));
      await expect(exchange.fetchDiscovery('https://i')).rejects.toThrow(OidcDiscoveryError);
      mockedFetch.mockRejectedValue(new Error('dns'));
      await expect(exchange.fetchDiscovery('https://i2')).rejects.toThrow('Failed to fetch discovery document: dns');
    });
  });

  describe('verifyIdToken', () => {
    const { privateKey, publicKeyJwk } = (() => {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      return { privateKey, publicKeyJwk: { ...publicKey.export({ format: 'jwk' }), kid: 'key-1' } };
    })();
    const signToken = (claims: Record<string, unknown>, kid: string | undefined = 'key-1') =>
      jwtSignToken(claims, privateKey, { algorithm: 'RS256', keyid: kid });
    const jwksProvider = OidcProvider.create({
      providerId: 'p-3',
      organizationId: 'o',
      name: 'J',
      issuerUrl: 'https://issuer.example.com/',
      clientId: 'client-1',
      clientSecret: 's',
      redirectUri: 'https://cb',
      jwksUri: 'https://issuer.example.com/jwks',
    });
    const validClaims = { iss: 'https://issuer.example.com', aud: 'client-1', sub: 'u-1', nonce: 'n-1' };

    function mockJwks(keys: unknown[] = [publicKeyJwk]) {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from(JSON.stringify({ keys })));
    }

    it('should verify a valid id_token and return claims', async () => {
      mockJwks();
      const token = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 });
      const payload = await exchange.verifyIdToken(jwksProvider, token, 'n-1');
      expect(payload.sub).toBe('u-1');
    });

    it('should reject tokens with unsupported alg or missing kid', async () => {
      const hsToken = jwtSignToken({ sub: 'x' }, 'hsecret', { algorithm: 'HS256' });
      await expect(exchange.verifyIdToken(jwksProvider, hsToken)).rejects.toThrow('Unsupported or missing id_token header');
      const noKid = jwtSignToken({ sub: 'x' }, privateKey, { algorithm: 'RS256' });
      await expect(exchange.verifyIdToken(jwksProvider, noKid)).rejects.toThrow('Unsupported or missing id_token header');
    });

    it('should reject when no JWKS URI is resolvable', async () => {
      const noJwks = OidcProvider.create({
        providerId: 'p-4',
        organizationId: 'o',
        name: 'N',
        issuerUrl: 'https://i',
        clientId: 'c',
        clientSecret: 's',
        redirectUri: 'https://cb',
        useDiscovery: false,
        authorizationEndpoint: 'https://a',
        tokenEndpoint: 'https://t',
        userinfoEndpoint: 'https://u',
      });
      const token = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(exchange.verifyIdToken(noJwks, token)).rejects.toThrow('No JWKS URI');
    });

    it('should resolve the JWKS URI via discovery when not configured', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody
        .mockResolvedValueOnce(
          Buffer.from(
            JSON.stringify({
              issuer: 'x',
              authorizationEndpoint: '',
              tokenEndpoint: '',
              userinfoEndpoint: '',
              jwksUri: 'https://issuer.example.com/jwks',
            }),
          ),
        )
        .mockResolvedValueOnce(Buffer.from(JSON.stringify({ keys: [publicKeyJwk] })));
      const token = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 });
      const payload = await exchange.verifyIdToken(provider, token);
      expect(payload.sub).toBe('u-1');
    });

    it('should reject when the signing key is not in the JWKS', async () => {
      mockJwks([{ ...publicKeyJwk, kid: 'other-key' }]);
      const token = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(exchange.verifyIdToken(jwksProvider, token)).rejects.toThrow('signing key not found');
    });

    it('should reject on JWKS fetch errors and empty key sets', async () => {
      mockedFetch.mockResolvedValue(jsonResponse({}, false, 503));
      const token = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(exchange.verifyIdToken(jwksProvider, token)).rejects.toThrow('JWKS endpoint returned 503');

      mockedFetch.mockResolvedValue(jsonResponse({}));
      mockedReadBody.mockResolvedValue(Buffer.from(JSON.stringify({ keys: [] })));
      await expect(exchange.verifyIdToken(jwksProvider, token)).rejects.toThrow('no keys');
    });

    it('should reject invalid signatures, issuer mismatch, and nonce mismatch', async () => {
      mockJwks();
      const badSig = signToken({ ...validClaims, exp: Math.floor(Date.now() / 1000) + 600 }).slice(0, -2) + 'xx';
      await expect(exchange.verifyIdToken(jwksProvider, badSig)).rejects.toThrow(OidcTokenError);

      const wrongIss = signToken({ ...validClaims, iss: 'https://evil.example.com', exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(exchange.verifyIdToken(jwksProvider, wrongIss)).rejects.toThrow('issuer mismatch');

      const wrongNonce = signToken({ ...validClaims, nonce: 'different', exp: Math.floor(Date.now() / 1000) + 600 });
      await expect(exchange.verifyIdToken(jwksProvider, wrongNonce, 'n-1')).rejects.toThrow('nonce mismatch');
    });
  });
});
