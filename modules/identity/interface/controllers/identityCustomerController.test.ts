import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/secrets', () => ({
  getSecret: jest.fn(() => 'test-secret-key-at-least-32-characters-long'),
}));

jest.mock('../../../../libs/jobs/cronScheduler', () => ({
  JobScheduler: { scheduleEmail: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('../../domain/events/emitIdentityEvent', () => ({
  emitCustomerLogin: jest.fn(),
}));

jest.mock('../../../../libs/auth', () => ({
  isAccessTokenBlacklisted: jest.fn().mockResolvedValue(false),
}));

jest.mock('../../application/wired', () => ({
  customerCredentialPort: {
    findByEmail: jest.fn(),
    authenticate: jest.fn(),
    updateLoginTimestamp: jest.fn(),
    createWithPassword: jest.fn(),
    createPasswordResetToken: jest.fn(),
    verifyPasswordResetToken: jest.fn(),
    changePassword: jest.fn(),
    createEmailVerificationToken: jest.fn(),
    verifyEmailVerificationToken: jest.fn(),
  },
  issueCustomerTokenPairUseCase: { execute: jest.fn() },
  renewCustomerAccessTokenUseCase: { execute: jest.fn() },
  logoutSessionUseCase: {
    execute: jest.fn(),
    revokeAllForUser: jest.fn().mockResolvedValue(1),
  },
}));

import {
  loginCustomer,
  registerCustomer,
  issueTokenPair,
  renewAccessToken,
  checkTokenValidity,
  requestEmailVerification,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  logoutCustomer,
  get2FAStatus,
} from './identityCustomerController';
import { generateAccessToken } from '../../utils/jwtHelpers';
import { emitCustomerLogin } from '../../domain/events/emitIdentityEvent';
import { JobScheduler } from '../../../../libs/jobs/cronScheduler';
import {
  customerCredentialPort,
  logoutSessionUseCase,
  issueCustomerTokenPairUseCase,
  renewCustomerAccessTokenUseCase,
} from '../../application/wired';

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

describe('identityCustomerController remaining endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const req = (overrides: Record<string, unknown> = {}) =>
    ({ body: {}, query: {}, params: {}, headers: {}, ip: '1.2.3.4', ...overrides }) as never;

  describe('loginCustomer', () => {
    it('should 400 when email or password is missing', async () => {
      const res = createMockRes();
      await loginCustomer(req({ body: { email: 'a@b.com' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 401 on bad credentials', async () => {
      (customerCredentialPort.authenticate as jest.Mock).mockResolvedValue(null);
      const res = createMockRes();
      await loginCustomer(req({ body: { email: 'a@b.com', password: 'wrong' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return a JWT on success and emit the login event', async () => {
      (customerCredentialPort.authenticate as jest.Mock).mockResolvedValue({ id: 'c-1', email: 'a@b.com' });
      const res = createMockRes();
      await loginCustomer(req({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'user-agent': 'ua' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].accessToken).toBeTruthy();
      expect(customerCredentialPort.updateLoginTimestamp).toHaveBeenCalledWith('c-1');
      expect(emitCustomerLogin).toHaveBeenCalledWith(expect.objectContaining({ customerId: 'c-1', userAgent: 'ua' }));
    });
  });

  describe('registerCustomer', () => {
    const validBody = { email: 'n@e.com', password: 'password123', firstName: 'N', lastName: 'E' };

    it('should 400 when required fields are missing', async () => {
      const res = createMockRes();
      await registerCustomer(req({ body: { email: 'a@b.com', password: 'pw' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 400 for a short password', async () => {
      const res = createMockRes();
      await registerCustomer(req({ body: { ...validBody, password: 'short' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].message).toContain('8 characters');
    });

    it('should 409 when the email is already registered', async () => {
      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'existing' });
      const res = createMockRes();
      await registerCustomer(req({ body: validBody }), res);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should create the account and return a JWT', async () => {
      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue(null);
      (customerCredentialPort.createWithPassword as jest.Mock).mockResolvedValue({
        id: 'c-2',
        email: 'n@e.com',
        firstName: 'N',
        lastName: 'E',
      });
      const res = createMockRes();
      await registerCustomer(req({ body: { ...validBody, phone: '555' } }), res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json.mock.calls[0][0].accessToken).toBeTruthy();
      expect(customerCredentialPort.createWithPassword).toHaveBeenCalledWith(expect.objectContaining({ phone: '555', isVerified: false }));
    });
  });

  describe('issueTokenPair + renewAccessToken', () => {
    it('should issue a token pair via the use case', async () => {
      (issueCustomerTokenPairUseCase.execute as jest.Mock).mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
        expiresIn: 3600,
        subject: { id: 'c-1', email: 'a@b.com' },
      });
      const res = createMockRes();
      await issueTokenPair(req({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'user-agent': 'ua' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].refreshToken).toBe('rt');
    });

    it('should renew an access token', async () => {
      (renewCustomerAccessTokenUseCase.execute as jest.Mock).mockResolvedValue({ accessToken: 'new-at', expiresIn: 3600 });
      const res = createMockRes();
      await renewAccessToken(req({ body: { refreshToken: 'rt' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].accessToken).toBe('new-at');
    });
  });

  describe('checkTokenValidity', () => {
    const validToken = generateAccessToken({
      userId: 'c-1',
      userEmail: 'a@b.com',
      userRole: 'customer',
      jwtSecret: 'test-secret-key-at-least-32-characters-long',
      expiresIn: '1h',
    });

    it('should 400 without a token', async () => {
      const res = createMockRes();
      await checkTokenValidity(req({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should 401 for a malformed token', async () => {
      const res = createMockRes();
      await checkTokenValidity(req({ body: { token: 'garbage' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json.mock.calls[0][0].valid).toBe(false);
    });

    it('should 401 for a non-customer role token', async () => {
      const orgToken = generateAccessToken({
        userId: 'o-1',
        userEmail: 'o@b.com',
        userRole: 'organization',
        jwtSecret: 'test-secret-key-at-least-32-characters-long',
        expiresIn: '1h',
      });
      const res = createMockRes();
      await checkTokenValidity(req({ body: { token: orgToken } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should 200 with the decoded customer for a valid token', async () => {
      const res = createMockRes();
      await checkTokenValidity(req({ body: { token: validToken } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].customer.id).toBe('c-1');
    });
  });

  describe('requestEmailVerification + verifyEmail', () => {
    it('should 400 without an email', async () => {
      const res = createMockRes();
      await requestEmailVerification(req({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should send a verification email for an unverified account', async () => {
      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'c-1', isVerified: false });
      (customerCredentialPort.createEmailVerificationToken as jest.Mock).mockResolvedValue('ev-token');
      const res = createMockRes();
      await requestEmailVerification(req({ body: { email: 'a@b.com' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(JobScheduler.scheduleEmail).toHaveBeenCalledWith(expect.objectContaining({ template: 'email-verification' }));
      expect(res.json.mock.calls[0][0].data.token).toBe('ev-token');
    });

    it('should not send an email for verified or unknown accounts', async () => {
      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue({ id: 'c-1', isVerified: true });
      const res = createMockRes();
      await requestEmailVerification(req({ body: { email: 'a@b.com' } }), res);
      expect(JobScheduler.scheduleEmail).not.toHaveBeenCalled();

      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue(null);
      const res2 = createMockRes();
      await requestEmailVerification(req({ body: { email: 'ghost@x.com' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(200);
    });

    it('should verify email with a valid token and 400 otherwise', async () => {
      const res = createMockRes();
      await verifyEmail(req({ query: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);

      (customerCredentialPort.verifyEmailVerificationToken as jest.Mock).mockResolvedValue(null);
      const res2 = createMockRes();
      await verifyEmail(req({ query: { token: 'bad' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(400);

      (customerCredentialPort.verifyEmailVerificationToken as jest.Mock).mockResolvedValue('c-1');
      const res3 = createMockRes();
      await verifyEmail(req({ query: { token: 'good' } }), res3);
      expect(res3.status).toHaveBeenCalledWith(200);
    });
  });

  describe('requestPasswordReset + resetPassword extras', () => {
    it('should 400 without an email', async () => {
      const res = createMockRes();
      await requestPasswordReset(req({ body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return success without a token for unknown emails (enumeration guard)', async () => {
      (customerCredentialPort.findByEmail as jest.Mock).mockResolvedValue(null);
      const res = createMockRes();
      await requestPasswordReset(req({ body: { email: 'ghost@x.com' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].resetToken).toBeUndefined();
      expect(JobScheduler.scheduleEmail).not.toHaveBeenCalled();
    });

    it('should 400 when token or password is missing, or password is short', async () => {
      const res = createMockRes();
      await resetPassword(req({ body: { token: 't' } }), res);
      expect(res.status).toHaveBeenCalledWith(400);

      const res2 = createMockRes();
      await resetPassword(req({ body: { token: 't', newPassword: 'short' } }), res2);
      expect(res2.status).toHaveBeenCalledWith(400);
      expect(res2.json.mock.calls[0][0].message).toContain('8 characters');
    });

    it('should accept the legacy `password` field name', async () => {
      (customerCredentialPort.verifyPasswordResetToken as jest.Mock).mockResolvedValue('c-1');
      const res = createMockRes();
      await resetPassword(req({ body: { token: 't', password: 'longenoughpw' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(customerCredentialPort.changePassword).toHaveBeenCalledWith('c-1', 'longenoughpw');
    });
  });

  describe('logoutCustomer + get2FAStatus', () => {
    it('should 401 without a customer id or access token', async () => {
      const res = createMockRes();
      await logoutCustomer(req({ user: { customerId: 'c-1' }, body: {} }), res);
      expect(res.status).toHaveBeenCalledWith(401);

      const res2 = createMockRes();
      await logoutCustomer(req({ headers: { authorization: 'Bearer tok' }, body: {} }), res2);
      expect(res2.status).toHaveBeenCalledWith(401);
    });

    it('should revoke the session on logout', async () => {
      const res = createMockRes();
      await logoutCustomer(req({ user: { id: 'c-1' }, headers: { authorization: 'Bearer at' }, body: { refreshToken: 'rt' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should report 2FA disabled for an authenticated customer', async () => {
      const res = createMockRes();
      await get2FAStatus(req({ user: { customerId: 'c-1' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].data.enabled).toBe(false);

      const res2 = createMockRes();
      await get2FAStatus(req({}), res2);
      expect(res2.status).toHaveBeenCalledWith(401);
    });
  });
});
