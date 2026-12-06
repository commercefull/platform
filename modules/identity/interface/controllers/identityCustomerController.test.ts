import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/secrets', () => ({
  getSecret: jest.fn(() => 'test-secret-key-at-least-32-characters-long'),
}));

jest.mock('../../../../libs/jobs/cronScheduler', () => ({
  JobScheduler: { scheduleEmail: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../../application/wired', () => ({
  customerCredentialPort: {
    findByEmail: jest.fn(),
    createPasswordResetToken: jest.fn(),
    verifyPasswordResetToken: jest.fn(),
    changePassword: jest.fn(),
  },
  issueCustomerTokenPairUseCase: { execute: jest.fn() },
  renewCustomerAccessTokenUseCase: { execute: jest.fn() },
  logoutSessionUseCase: {
    execute: jest.fn(),
    revokeAllForUser: jest.fn().mockResolvedValue(1),
  },
}));

import { requestPasswordReset, resetPassword } from './identityCustomerController';
import { customerCredentialPort, logoutSessionUseCase } from '../../application/wired';

function createMockRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & { status: jest.Mock; json: jest.Mock };
}

describe('identityCustomerController security controls (AUTH-01)', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('should NOT return resetToken in production', async () => {
    process.env.NODE_ENV = 'production';
    (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'cust-1', email: 'victim@example.com' });
    (customerCredentialPort.createPasswordResetToken as jest.Mock).mockResolvedValue('secret-customer-reset-token');

    const res = createMockRes();
    await requestPasswordReset(
      { body: { email: 'victim@example.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>,
      res,
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].resetToken).toBeUndefined();
    expect(res.json.mock.calls[0][0].message).toBe('If an account exists with that email, a password reset link has been sent');
  });

  it('should return identical payload for existing and missing customer emails in production', async () => {
    process.env.NODE_ENV = 'production';
    (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValueOnce({ id: 'cust-1', email: 'exists@example.com' });
    (customerCredentialPort.createPasswordResetToken as jest.Mock).mockResolvedValue('tok');
    const res1 = createMockRes();
    await requestPasswordReset(
      { body: { email: 'exists@example.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>,
      res1,
    );

    (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValueOnce(null);
    const res2 = createMockRes();
    await requestPasswordReset(
      { body: { email: 'missing@example.com' } } as unknown as HttpRequest<Record<string, string>, unknown, { email: string }>,
      res2,
    );

    expect(res1.json.mock.calls[0][0]).toEqual(res2.json.mock.calls[0][0]);
  });

  it('should revoke existing refresh tokens when resetting password', async () => {
    (customerCredentialPort.verifyPasswordResetToken as jest.Mock).mockResolvedValue('cust-1');
    const res = createMockRes();

    await resetPassword(
      { body: { token: 'valid', newPassword: 'StrongPassword123!' } } as unknown as HttpRequest<
        Record<string, string>,
        unknown,
        { token: string; newPassword?: string }
      >,
      res,
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(customerCredentialPort.changePassword).toHaveBeenCalledWith('cust-1', 'StrongPassword123!');
    expect(logoutSessionUseCase.revokeAllForUser).toHaveBeenCalledWith('cust-1', 'customer');
  });
});
