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
}));

import { customerSocialLogin, merchantSocialLogin } from './identitySocialController';
import { customerSocialLoginUseCase, organizationSocialLoginUseCase } from '../../application/wired';
import { SocialTokenVerifier, SocialTokenVerificationError } from '../../domain/services/SocialTokenVerifier';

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
