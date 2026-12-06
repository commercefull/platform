import jwt from 'jsonwebtoken';
import type { HttpNext, HttpRequest, HttpResponse } from './http';

jest.mock('./secrets', () => ({
  getSecret: (name: string) => `${name}-secret-key-at-least-32-characters`,
}));

jest.mock('./db', () => ({
  queryOne: jest.fn(),
}));

jest.mock('./session', () => ({
  SessionService: {
    getSession: jest.fn(),
    updateActivity: jest.fn(),
  },
}));

import { isAdminLoggedIn, isOrganizationLoggedIn } from './auth';

function createRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    redirect: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & typeof res;
}

describe('libs/auth security controls (AUTH-08)', () => {
  it('should authenticate Bearer JWT on /admin even when Accept is */*', async () => {
    const token = jwt.sign({ id: 'admin-1', role: 'ADMIN', tokenUse: 'access' }, 'ADMIN_JWT_SECRET-secret-key-at-least-32-characters', {
      algorithm: 'HS256',
    });
    const req = {
      headers: { authorization: `Bearer ${token}`, accept: '*/*' },
      xhr: false,
      cookies: {},
    } as unknown as HttpRequest;
    const res = createRes();
    const next = jest.fn() as unknown as HttpNext;

    await isAdminLoggedIn(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user?.id).toBe('admin-1');
  });

  it('should NOT fall back to cookie session on /business/* when Accept is text/html', async () => {
    const req = {
      baseUrl: '/business',
      headers: { accept: 'text/html' },
      xhr: false,
      cookies: { cf_session: 'valid-session-id' },
    } as unknown as HttpRequest;
    const res = createRes();
    const next = jest.fn() as unknown as HttpNext;

    await isOrganizationLoggedIn(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
