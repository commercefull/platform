import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/secrets', () => ({
  getSecret: jest.fn(() => 'test-secret-key-at-least-32-characters-long'),
}));

jest.mock('../../../../libs/jobs/cronScheduler', () => ({
  JobScheduler: { scheduleEmail: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../../domain/events/emitIdentityEvent', () => ({
  emitOrganizationLogin: jest.fn(),
  emitOrganizationRegistered: jest.fn(),
}));

jest.mock('../../../../libs/auth', () => ({
  isAccessTokenBlacklisted: jest.fn().mockResolvedValue(false),
}));

jest.mock('../../application/wired', () => ({
  orgCredentialPort: {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    updateLoginTimestamp: jest.fn(),
    createPasswordResetToken: jest.fn(),
    verifyPasswordResetToken: jest.fn(),
    changePassword: jest.fn(),
    authenticate: jest.fn(),
    createWithPassword: jest.fn(),
  },
  customerCredentialPort: {
    findById: jest.fn(),
    changePassword: jest.fn(),
  },
  logoutSessionUseCase: {
    revokeAllForUser: jest.fn().mockResolvedValue(2),
  },
  issueOrganizationTokenPairUseCase: { execute: jest.fn() },
  renewOrganizationAccessTokenUseCase: { execute: jest.fn() },
  cleanupExpiredTokensUseCase: {
    execute: jest.fn().mockResolvedValue({ refreshTokens: 1, blacklistTokens: 2 }),
  },
}));

import {
  loginOrganization,
  registerOrganization,
  issueTokenPair,
  renewAccessToken,
  checkTokenValidity,
  requestPasswordReset,
  resetPassword,
  getUserAuthDetails,
  revokeUserTokens,
  forceResetPassword,
  cleanupExpiredTokens,
} from './identityBusinessController';
import {
  orgCredentialPort,
  customerCredentialPort,
  logoutSessionUseCase,
  issueOrganizationTokenPairUseCase,
  renewOrganizationAccessTokenUseCase,
} from '../../application/wired';
import { generateAccessToken } from '../../utils/jwtHelpers';
import { emitOrganizationLogin, emitOrganizationRegistered } from '../../domain/events/emitIdentityEvent';

function createMockRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & { status: jest.Mock; json: jest.Mock };
}

describe('identityBusinessController security controls', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe('AUTH-01: requestPasswordReset & resetPassword', () => {
    it('should NOT expose resetToken in production', async () => {
      process.env.NODE_ENV = 'production';
      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'org-1', email: 'victim@org.com' });
      (orgCredentialPort.createPasswordResetToken as jest.Mock).mockResolvedValue('secret-reset-token');

      const req = { body: { email: 'victim@org.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>;
      const res = createMockRes();

      await requestPasswordReset(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const body = res.json.mock.calls[0][0];
      expect(body.resetToken).toBeUndefined();
      expect(body.message).toBe('If an account exists with that email, a password reset link has been sent');
    });

    it('should NOT expose resetToken in staging', async () => {
      process.env.NODE_ENV = 'staging';
      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'org-1', email: 'victim@org.com' });
      (orgCredentialPort.createPasswordResetToken as jest.Mock).mockResolvedValue('secret-reset-token');

      const req = { body: { email: 'victim@org.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>;
      const res = createMockRes();

      await requestPasswordReset(req, res);

      expect(res.json.mock.calls[0][0].resetToken).toBeUndefined();
    });

    it('should return identical message for existing and nonexistent emails in production', async () => {
      process.env.NODE_ENV = 'production';
      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValueOnce({ id: 'org-1', email: 'exists@org.com' });
      (orgCredentialPort.createPasswordResetToken as jest.Mock).mockResolvedValue('tok');
      const res1 = createMockRes();
      await requestPasswordReset(
        { body: { email: 'exists@org.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>,
        res1,
      );

      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValueOnce(null);
      const res2 = createMockRes();
      await requestPasswordReset(
        { body: { email: 'missing@org.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>,
        res2,
      );

      expect(res1.json.mock.calls[0][0]).toEqual(res2.json.mock.calls[0][0]);
    });

    it('should revoke existing tokens and reject short passwords on resetPassword', async () => {
      const shortRes = createMockRes();
      await resetPassword(
        { body: { token: 't', newPassword: 'short' } } as unknown as HttpRequest<
          Record<string, string>,
          unknown,
          { token: string; newPassword?: string }
        >,
        shortRes,
      );
      expect(shortRes.status).toHaveBeenCalledWith(400);

      (orgCredentialPort.verifyPasswordResetToken as jest.Mock).mockResolvedValue('org-1');
      const okRes = createMockRes();
      await resetPassword(
        { body: { token: 'valid-tok', newPassword: 'StrongPassword123!' } } as unknown as HttpRequest<
          Record<string, string>,
          unknown,
          { token: string; newPassword?: string }
        >,
        okRes,
      );
      expect(okRes.status).toHaveBeenCalledWith(200);
      expect(orgCredentialPort.changePassword).toHaveBeenCalledWith('org-1', 'StrongPassword123!');
      expect(logoutSessionUseCase.revokeAllForUser).toHaveBeenCalledWith('org-1', 'organization');
    });
  });

  describe('AUTH-04: cross-tenant & RBAC authorization on /business/auth/* management', () => {
    it('should deny organization A from force-resetting organization B password', async () => {
      const req = {
        user: { id: 'org-A', role: 'organization', type: 'organization' },
        body: { userId: 'org-B', userType: 'organization', newPassword: 'AttackerPassword123!' },
      } as unknown as HttpRequest<Record<string, string>, unknown, { userId: string; userType: string; newPassword: string }>;
      const res = createMockRes();

      await forceResetPassword(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(orgCredentialPort.changePassword).not.toHaveBeenCalled();
    });

    it('should deny organization A from inspecting or revoking organization B', async () => {
      const getRes = createMockRes();
      await getUserAuthDetails(
        {
          user: { id: 'org-A', role: 'organization' },
          params: { userId: 'org-B' },
          query: { userType: 'organization' },
        } as unknown as HttpRequest<Record<string, string>, { userType?: string }>,
        getRes,
      );
      expect(getRes.status).toHaveBeenCalledWith(403);

      const revRes = createMockRes();
      await revokeUserTokens(
        {
          user: { id: 'org-A', role: 'organization' },
          body: { userId: 'org-B', userType: 'organization' },
        } as unknown as HttpRequest<Record<string, string>, unknown, { userId: string; userType: string }>,
        revRes,
      );
      expect(revRes.status).toHaveBeenCalledWith(403);
      expect(logoutSessionUseCase.revokeAllForUser).not.toHaveBeenCalled();
    });

    it('should deny low-privilege RBAC roles (VIEWER, MANAGER) from forceResetPassword and cleanupExpiredTokens', async () => {
      for (const role of ['VIEWER', 'CASHIER', 'MANAGER']) {
        const res = createMockRes();
        await forceResetPassword(
          {
            user: { id: 'user-1', role, type: 'organization', organizationId: 'org-A' },
            body: { userId: 'cust-1', userType: 'customer', newPassword: 'NewPassword123!' },
          } as unknown as HttpRequest<Record<string, string>, unknown, { userId: string; userType: string; newPassword: string }>,
          res,
        );
        expect(res.status).toHaveBeenCalledWith(403);

        const cleanRes = createMockRes();
        await cleanupExpiredTokens(
          { user: { id: 'user-1', role, type: 'organization', organizationId: 'org-A' } } as unknown as HttpRequest<
            Record<string, string>,
            unknown
          >,
          cleanRes,
        );
        expect(cleanRes.status).toHaveBeenCalledWith(403);
      }
      expect(customerCredentialPort.changePassword).not.toHaveBeenCalled();
    });

    it('should reject invalid userType values with 400', async () => {
      const res = createMockRes();
      await forceResetPassword(
        {
          user: { id: 'admin-1', role: 'ADMIN', type: 'admin' },
          body: { userId: 'org-B', userType: 'superadmin', newPassword: 'NewPassword123!' },
        } as unknown as HttpRequest<Record<string, string>, unknown, { userId: string; userType: string; newPassword: string }>,
        res,
      );
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should allow platform ADMIN to force-reset an organization and revoke its tokens', async () => {
      const res = createMockRes();
      await forceResetPassword(
        {
          user: { id: 'admin-1', role: 'ADMIN', type: 'admin' },
          body: { userId: 'org-B', userType: 'organization', newPassword: 'NewPassword123!' },
        } as unknown as HttpRequest<Record<string, string>, unknown, { userId: string; userType: string; newPassword: string }>,
        res,
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(orgCredentialPort.changePassword).toHaveBeenCalledWith('org-B', 'NewPassword123!');
      expect(logoutSessionUseCase.revokeAllForUser).toHaveBeenCalledWith('org-B', 'organization');
    });
  });
});

describe('identityBusinessController remaining endpoints', () => {
  const req = (overrides: Record<string, unknown> = {}) =>
    ({ body: {}, query: {}, params: {}, headers: {}, ip: '1.2.3.4', ...overrides }) as never;

  describe('loginOrganization', () => {
    it('should 400 when email or password is missing', async () => {
      const res = createMockRes();
      await loginOrganization(req({ body: { email: 'a@b.com' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 401 on bad credentials', async () => {
      (orgCredentialPort.authenticate as jest.Mock).mockResolvedValue(null);
      const res = createMockRes();
      await loginOrganization(req({ body: { email: 'a@b.com', password: 'x' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should 403 for non-active accounts', async () => {
      (orgCredentialPort.authenticate as jest.Mock).mockResolvedValue({ id: 'o-1', email: 'a@b.com', status: 'pending' });
      const res = createMockRes();
      await loginOrganization(req({ body: { email: 'a@b.com', password: 'x' } }), res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json.mock.calls[0][0].message).toContain('pending');
    });

    it('should return a JWT and emit the login event for active orgs', async () => {
      (orgCredentialPort.authenticate as jest.Mock).mockResolvedValue({ id: 'o-1', email: 'a@b.com', name: 'Org', status: 'active' });
      const res = createMockRes();
      await loginOrganization(req({ body: { email: 'a@b.com', password: 'x' }, headers: { 'user-agent': 'ua' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].accessToken).toBeTruthy();
      expect(emitOrganizationLogin).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'o-1', userAgent: 'ua' }));
    });
  });

  describe('registerOrganization', () => {
    const validBody = { email: 'n@e.com', password: 'password123', name: 'Biz' };

    it('should 400 when required fields are missing', async () => {
      const res = createMockRes();
      await registerOrganization(req({ body: { email: 'a@b.com' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 409 when the email is already registered', async () => {
      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'existing' });
      const res = createMockRes();
      await registerOrganization(req({ body: validBody }), res);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should create a pending org and emit the registration event', async () => {
      (orgCredentialPort.findByEmail as jest.Mock).mockResolvedValue(null);
      (orgCredentialPort.createWithPassword as jest.Mock).mockResolvedValue({
        id: 'o-2',
        email: 'n@e.com',
        name: 'Biz',
        status: 'pending',
      });
      const res = createMockRes();
      await registerOrganization(req({ body: { ...validBody, phone: '5' } }), res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json.mock.calls[0][0].organization.status).toBe('pending');
      expect(res.json.mock.calls[0][0].accessToken).toBeUndefined();
      expect(emitOrganizationRegistered).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'o-2' }));
      expect(orgCredentialPort.createWithPassword).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }));
    });
  });

  describe('issueTokenPair + renewAccessToken + checkTokenValidity', () => {
    it('should issue an org token pair', async () => {
      (issueOrganizationTokenPairUseCase.execute as jest.Mock).mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
        expiresIn: 3600,
        subject: { id: 'o-1', email: 'a@b.com', name: 'O' },
      });
      const res = createMockRes();
      await issueTokenPair(req({ body: { email: 'a@b.com', password: 'x' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].refreshToken).toBe('rt');
    });

    it('should renew an org access token', async () => {
      (renewOrganizationAccessTokenUseCase.execute as jest.Mock).mockResolvedValue({ accessToken: 'new-at', expiresIn: 3600 });
      const res = createMockRes();
      await renewAccessToken(req({ body: { refreshToken: 'rt' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].accessToken).toBe('new-at');
    });

    it('should validate org tokens and reject wrong roles', async () => {
      const res = createMockRes();
      await checkTokenValidity(req({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);

      const res2 = createMockRes();
      await checkTokenValidity(req({ body: { token: 'garbage' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(401);

      const customerToken = generateAccessToken({
        userId: 'c-1',
        userEmail: 'c@b.com',
        userRole: 'customer',
        jwtSecret: 'test-secret-key-at-least-32-characters-long',
        expiresIn: '1h',
      });
      const res3 = createMockRes();
      await checkTokenValidity(req({ body: { token: customerToken } }), res3);
      expect(res3.status).toHaveBeenCalledWith(401);

      const orgToken = generateAccessToken({
        userId: 'o-1',
        userEmail: 'o@b.com',
        userRole: 'organization',
        jwtSecret: 'test-secret-key-at-least-32-characters-long',
        expiresIn: '1h',
      });
      const res4 = createMockRes();
      await checkTokenValidity(req({ body: { token: orgToken } }), res4);
      expect(res4.status).toHaveBeenCalledWith(200);
      expect(res4.json.mock.calls[0][0].organization.id).toBe('o-1');
    });
  });
});
