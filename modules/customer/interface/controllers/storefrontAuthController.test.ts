import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../../../libs/storefrontRespond', () => ({
  storefrontRespond: jest.fn(),
}));

jest.mock('../../application/useCases/wired', () => ({
  getCustomerUseCase: { execute: jest.fn() },
  updateCustomerUseCase: { execute: jest.fn() },
  authenticateCustomerUseCase: { execute: jest.fn() },
  registerCustomerUseCase: { execute: jest.fn() },
  changePasswordUseCase: { execute: jest.fn() },
}));

jest.mock('../../../basket/application/useCases/wired', () => ({
  mergeGuestBasketOnLoginUseCase: { execute: jest.fn().mockResolvedValue(undefined) },
  MergeGuestBasketOnLoginCommand: jest.fn().mockImplementation(function (
    this: Record<string, unknown>,
    customerId: string,
    sessionId?: string,
  ) {
    this.customerId = customerId;
    this.sessionId = sessionId;
  }),
}));

import { signIn, signOut } from './storefrontAuthController';
import { authenticateCustomerUseCase } from '../../application/useCases/wired';
import { mergeGuestBasketOnLoginUseCase } from '../../../basket/application/useCases/wired';

describe('storefrontAuthController security controls (AUTH-10)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should block open redirects and regenerate session on signIn while preserving guest basket merge', async () => {
    (authenticateCustomerUseCase.execute as jest.Mock).mockResolvedValue({
      customerId: 'cust-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Smith',
    });

    const regenerate = jest.fn((cb: (err?: unknown) => void) => cb());
    const req = {
      body: { email: 'alice@example.com', password: 'Password123!', redirectTo: 'https://evil.example.com/phish' },
      session: { id: 'guest-sess-1', regenerate },
      flash: jest.fn(),
    } as unknown as HttpRequest;
    const res = {
      redirect: jest.fn(),
    } as unknown as HttpResponse & { redirect: jest.Mock };

    await signIn(req, res);

    expect(regenerate).toHaveBeenCalledTimes(1);
    expect(mergeGuestBasketOnLoginUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'cust-1', sessionId: 'guest-sess-1' }),
    );
    expect(res.redirect).toHaveBeenCalledWith(302, '/');
  });

  it('should reject protocol-relative //evil.com redirects', async () => {
    (authenticateCustomerUseCase.execute as jest.Mock).mockResolvedValue({
      customerId: 'cust-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Smith',
    });

    const req = {
      body: { email: 'alice@example.com', password: 'Password123!', redirectTo: '//evil.example.com' },
      session: { id: 'guest-sess-1', regenerate: (cb: () => void) => cb() },
      flash: jest.fn(),
    } as unknown as HttpRequest;
    const res = { redirect: jest.fn() } as unknown as HttpResponse & { redirect: jest.Mock };

    await signIn(req, res);
    expect(res.redirect).toHaveBeenCalledWith(302, '/');
  });

  it('should await session destroy and clear sesId cookie on signOut', async () => {
    let destroyed = false;
    const req = {
      user: { customerId: 'cust-1' },
      session: {
        destroy: (cb: () => void) => {
          destroyed = true;
          cb();
        },
      },
      flash: jest.fn(),
    } as unknown as HttpRequest;
    const res = {
      clearCookie: jest.fn(),
      redirect: jest.fn(),
    } as unknown as HttpResponse & { clearCookie: jest.Mock; redirect: jest.Mock };

    await signOut(req, res);

    expect(destroyed).toBe(true);
    expect(res.clearCookie).toHaveBeenCalledWith('sesId', expect.objectContaining({ httpOnly: true, sameSite: 'lax' }));
    expect(req.flash).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(302, '/');
  });
});
