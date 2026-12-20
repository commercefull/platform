import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/secrets', () => ({
  getSecret: jest.fn(() => 'test-secret-key-at-least-32-characters-long'),
}));

jest.mock('../../application/wired', () => ({
  customerSocialLoginUseCase: { execute: jest.fn() },
  organizationSocialLoginUseCase: { execute: jest.fn() },
  linkSocialAccountUseCase: { execute: jest.fn() },
  unlinkSocialAccountUseCase: { execute: jest.fn() },
  getLinkedAccountsUseCase: { execute: jest.fn() },
  // Real instance so jest.spyOn(SocialTokenVerifier.prototype, 'verify') controls it.
  socialTokenVerifier: new (jest.requireActual('../../infrastructure/services/SocialTokenVerifier').SocialTokenVerifier)(),
}));

import {
  customerSocialLogin,
  merchantSocialLogin,
  getOAuthConfig,
  linkCustomerSocialAccount,
  unlinkCustomerSocialAccount,
  getCustomerLinkedAccounts,
  getOrganizationLinkedAccounts,
} from './identitySocialController';
import {
  customerSocialLoginUseCase,
  organizationSocialLoginUseCase,
  linkSocialAccountUseCase,
  unlinkSocialAccountUseCase,
  getLinkedAccountsUseCase,
} from '../../application/wired';
import { SocialTokenVerifier } from '../../infrastructure/services/SocialTokenVerifier';
import { SocialTokenVerificationError } from '../../domain/services/SocialTokenVerifier';

function createMockRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & { status: jest.Mock; json: jest.Mock };
}

describe('identitySocialController security controls (AUTH-02)', () => {
  let verifySpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    verifySpy = jest.spyOn(SocialTokenVerifier.prototype, 'verify');
  });

  afterEach(() => {
    verifySpy.mockRestore();
  });

  it('should reject login when upstream provider verification fails despite client-supplied profile', async () => {
    verifySpy.mockRejectedValue(new SocialTokenVerificationError('Social provider rejected token (HTTP 401)'));

    const req = {
      params: { provider: 'google' },
      body: {
        accessToken: 'fake-token',
        profile: { id: 'spoofed', email: 'victim@company.com' },
      },
      ip: '127.0.0.1',
    } as unknown as HttpRequest<Record<string, string>, unknown, Record<string, unknown>>;
    const res = createMockRes();

    await expect(customerSocialLogin(req, res)).rejects.toThrow(SocialTokenVerificationError);
    expect(customerSocialLoginUseCase.execute).not.toHaveBeenCalled();
  });

  it('should use server-verified email/id and ignore spoofed req.body.profile', async () => {
    verifySpy.mockResolvedValue({
      providerUserId: 'verified-google-sub',
      email: 'real-user@example.com',
      emailVerified: true,
      displayName: 'Real User',
      rawData: {},
    });
    (customerSocialLoginUseCase.execute as jest.Mock).mockResolvedValue({
      isNewUser: false,
      userId: 'cust-real',
      email: 'real-user@example.com',
      userType: 'customer',
      provider: 'google',
      socialAccountId: 'sa-1',
      profile: { firstName: 'Real', lastName: 'User' },
    });

    const req = {
      params: { provider: 'google' },
      body: {
        accessToken: 'real-token',
        profile: { id: 'attacker-id', email: 'victim@company.com' },
      },
      ip: '127.0.0.1',
    } as unknown as HttpRequest<Record<string, string>, unknown, Record<string, unknown>>;
    const res = createMockRes();

    await customerSocialLogin(req, res);

    expect(customerSocialLoginUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        profile: expect.objectContaining({
          providerUserId: 'verified-google-sub',
          email: 'real-user@example.com',
        }),
      }),
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('should NOT issue an access token for a newly created pending organization', async () => {
    verifySpy.mockResolvedValue({
      providerUserId: 'verified-sub',
      email: 'neworg@example.com',
      emailVerified: true,
      displayName: 'New Org',
      rawData: {},
    });
    (organizationSocialLoginUseCase.execute as jest.Mock).mockResolvedValue({
      isNewUser: true,
      userId: 'org-pending',
      email: 'neworg@example.com',
      userType: 'organization',
      provider: 'google',
      socialAccountId: 'sa-2',
      profile: { displayName: 'New Org' },
    });

    const req = {
      params: { provider: 'google' },
      body: { accessToken: 'real-token' },
      ip: '127.0.0.1',
    } as unknown as HttpRequest<Record<string, string>, unknown, Record<string, unknown>>;
    const res = createMockRes();

    await merchantSocialLogin(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json.mock.calls[0][0].accessToken).toBeUndefined();
    expect(res.json.mock.calls[0][0].organization.status).toBe('pending');
  });
});

describe('identitySocialController remaining branches', () => {
  let verifySpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    verifySpy = jest.spyOn(SocialTokenVerifier.prototype, 'verify');
  });

  afterEach(() => {
    verifySpy.mockRestore();
  });

  const req = (overrides: Record<string, unknown> = {}) =>
    ({ params: { provider: 'google' }, body: {}, query: {}, ip: '1.2.3.4', ...overrides }) as never;

  const verifiedProfile = {
    providerUserId: 'sub-1',
    email: 'u@example.com',
    emailVerified: true,
    displayName: 'User',
    firstName: 'U',
    lastName: 'Ser',
    avatarUrl: 'av',
    rawData: {},
  };

  describe('getOAuthConfig', () => {
    it('should 400 for an unsupported provider', async () => {
      const res = createMockRes();
      await getOAuthConfig(req({ params: { provider: 'myspace' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it.each(['google', 'facebook', 'apple', 'github', 'twitter', 'linkedin', 'microsoft'])(
      'should return public config for %s',
      async provider => {
        const res = createMockRes();
        await getOAuthConfig(req({ params: { provider } }), res);
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json.mock.calls[0][0].config.authUrl).toBeTruthy();
      },
    );
  });

  describe('customerSocialLogin', () => {
    it('should 400 for an unsupported provider', async () => {
      const res = createMockRes();
      await customerSocialLogin(req({ params: { provider: 'myspace' }, body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 400 when neither token is provided', async () => {
      const res = createMockRes();
      await customerSocialLogin(req({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].message).toContain('required');
    });

    it('should 401 when the verified profile has no confirmed email', async () => {
      verifySpy.mockResolvedValue({ ...verifiedProfile, email: undefined });
      const res = createMockRes();
      await customerSocialLogin(req({ body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);

      verifySpy.mockResolvedValue({ ...verifiedProfile, emailVerified: false });
      const res2 = createMockRes();
      await customerSocialLogin(req({ body: { accessToken: 't' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(401);
    });

    it('should issue a JWT and map profile fields on success', async () => {
      verifySpy.mockResolvedValue(verifiedProfile);
      (customerSocialLoginUseCase.execute as jest.Mock).mockResolvedValue({
        isNewUser: false,
        userId: 'c-1',
        email: 'u@example.com',
        provider: 'google',
        profile: { firstName: 'U', lastName: 'Ser', avatarUrl: 'av' },
      });
      const res = createMockRes();
      await customerSocialLogin(req({ body: { accessToken: 't', refreshToken: 'rt', expiresAt: '2099-01-01', scopes: 'a,b' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      const body = res.json.mock.calls[0][0];
      expect(body.accessToken).toBeTruthy();
      expect(body.customer.id).toBe('c-1');
      const cmd = (customerSocialLoginUseCase.execute as jest.Mock).mock.calls[0][0] as { profile: { scopes?: string[] } };
      expect(cmd.profile.scopes).toEqual(['a', 'b']);
    });
  });

  describe('merchantSocialLogin', () => {
    it('should 400 for an unsupported provider or missing tokens', async () => {
      const res = createMockRes();
      await merchantSocialLogin(req({ params: { provider: 'myspace' }, body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);

      const res2 = createMockRes();
      await merchantSocialLogin(req({ body: {} }), res2);
      expect(res2.status).toHaveBeenCalledWith(400);
    });

    it('should 401 when email is unverified', async () => {
      verifySpy.mockResolvedValue({ ...verifiedProfile, emailVerified: false });
      const res = createMockRes();
      await merchantSocialLogin(req({ body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should issue a JWT for an existing organization', async () => {
      verifySpy.mockResolvedValue(verifiedProfile);
      (organizationSocialLoginUseCase.execute as jest.Mock).mockResolvedValue({
        isNewUser: false,
        userId: 'org-1',
        email: 'u@example.com',
        provider: 'google',
        profile: { displayName: 'Org', avatarUrl: 'av' },
      });
      const res = createMockRes();
      await merchantSocialLogin(req({ body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].accessToken).toBeTruthy();
    });
  });

  describe('link/unlink customer social account', () => {
    const authed = (body: Record<string, unknown> = {}, params: Record<string, string> = { provider: 'google' }) =>
      req({ user: { id: 'cust-1' }, body, params });

    it('should 401 when not authenticated', async () => {
      const res = createMockRes();
      await linkCustomerSocialAccount(req({ body: { accessToken: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);

      const res2 = createMockRes();
      await unlinkCustomerSocialAccount(req({}), res2);
      expect(res2.status).toHaveBeenCalledWith(401);
    });

    it('should 400 for bad provider or missing tokens', async () => {
      const res = createMockRes();
      await linkCustomerSocialAccount(authed({ accessToken: 't' }, { provider: 'bad' }), res);
      expect(res.status).toHaveBeenCalledWith(400);

      const res2 = createMockRes();
      await linkCustomerSocialAccount(authed({}), res2);
      expect(res2.status).toHaveBeenCalledWith(400);
    });

    it('should link an account after verification', async () => {
      verifySpy.mockResolvedValue(verifiedProfile);
      (linkSocialAccountUseCase.execute as jest.Mock).mockResolvedValue({ socialAccountId: 'sa-1' });
      const res = createMockRes();
      await linkCustomerSocialAccount(authed({ accessToken: 't', scopes: 'x' }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].linkedAccount.socialAccountId).toBe('sa-1');
    });

    it('should unlink an account', async () => {
      const res = createMockRes();
      await unlinkCustomerSocialAccount(authed(), res);
      expect(unlinkSocialAccountUseCase.execute).toHaveBeenCalledWith({ userId: 'cust-1', userType: 'customer', provider: 'google' });
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('linked accounts listings', () => {
    it('should 401 without auth and list for customers', async () => {
      const res = createMockRes();
      await getCustomerLinkedAccounts(req({}), res);
      expect(res.status).toHaveBeenCalledWith(401);

      (getLinkedAccountsUseCase.execute as jest.Mock).mockResolvedValue([{ provider: 'google' }]);
      const res2 = createMockRes();
      await getCustomerLinkedAccounts(req({ user: { id: 'c-1' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(200);
      expect(res2.json.mock.calls[0][0].linkedAccounts).toHaveLength(1);
      expect(getLinkedAccountsUseCase.execute).toHaveBeenCalledWith('c-1', 'customer');
    });

    it('should 401 without auth and list for organizations', async () => {
      const res = createMockRes();
      await getOrganizationLinkedAccounts(req({}), res);
      expect(res.status).toHaveBeenCalledWith(401);

      (getLinkedAccountsUseCase.execute as jest.Mock).mockResolvedValue([]);
      const res2 = createMockRes();
      await getOrganizationLinkedAccounts(req({ user: { id: 'o-1' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(200);
      expect(getLinkedAccountsUseCase.execute).toHaveBeenCalledWith('o-1', 'organization');
    });
  });
});
