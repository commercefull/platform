import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/secrets', () => ({
  getSecret: jest.fn(() => 'test-secret-key-at-least-32-characters-long'),
}));

jest.mock('../../../../libs/jobs/cronScheduler', () => ({
  JobScheduler: { scheduleEmail: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../../application/wired', () => ({
  orgCredentialPort: {
    findByEmail: jest.fn(),
    findById: jest.fn(),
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
  requestPasswordReset,
  resetPassword,
  getUserAuthDetails,
  revokeUserTokens,
  forceResetPassword,
  cleanupExpiredTokens,
} from './identityBusinessController';
import { orgCredentialPort, customerCredentialPort, logoutSessionUseCase } from '../../application/wired';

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
