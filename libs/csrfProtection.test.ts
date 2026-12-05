import { createCsrfProtection, createCsrfTokenProtection } from './csrfProtection';
import type { HttpRequest, HttpResponse } from './http';

function mockReq(overrides: Record<string, unknown> = {}): HttpRequest {
  return {
    method: 'POST',
    path: '/cart',
    ip: '1.2.3.4',
    protocol: 'https',
    headers: {
      host: 'shop.example.com',
      cookie: 'cf_session=abc123',
      origin: 'https://shop.example.com',
      ...(overrides.headers as Record<string, string> | undefined),
    },
    ...overrides,
  } as unknown as HttpRequest;
}

function mockRes(): HttpResponse & { statusCode: number; body: unknown } {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
  };
  return res as unknown as HttpResponse & { statusCode: number; body: unknown };
}

describe('createCsrfProtection (A-13)', () => {
  const next = jest.fn();
  let middleware: ReturnType<typeof createCsrfProtection>;

  beforeEach(() => {
    jest.clearAllMocks();
    middleware = createCsrfProtection();
  });

  it('should allow safe methods without any checks', () => {
    const res = mockRes();
    middleware(mockReq({ method: 'GET', headers: { host: 'shop.example.com' } }), res, next);
    expect(next).toHaveBeenCalled();
  });

  it('should allow unsafe requests authenticated with a Bearer token', () => {
    const res = mockRes();
    middleware(
      mockReq({ headers: { host: 'shop.example.com', cookie: 'cf_session=x', authorization: 'Bearer tok' } }),
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });

  it('should allow unsafe requests without a session cookie', () => {
    const res = mockRes();
    middleware(mockReq({ headers: { host: 'shop.example.com', cookie: 'theme=dark' } }), res, next);
    expect(next).toHaveBeenCalled();
  });

  it('should allow a same-origin mutation carrying a session cookie', () => {
    const res = mockRes();
    middleware(mockReq(), res, next);
    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  it('should reject a cross-site mutation carrying a session cookie', () => {
    const res = mockRes();
    middleware(
      mockReq({ headers: { host: 'shop.example.com', cookie: 'cf_session=x', origin: 'https://evil.example' } }),
      res,
      next,
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('should reject a session-cookie mutation with no Origin or Referer', () => {
    const res = mockRes();
    middleware(mockReq({ headers: { host: 'shop.example.com', cookie: 'cf_session=x' } }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });
});

describe('createCsrfTokenProtection (per-form tokens)', () => {
  const next = jest.fn();
  const mutationNext = jest.fn();
  let middleware: ReturnType<typeof createCsrfTokenProtection>;

  function mockResWithLocals() {
    const res = mockRes() as unknown as HttpResponse & {
      locals: Record<string, unknown>;
      cookie: jest.Mock;
      statusCode: number;
    };
    res.locals = {};
    res.cookie = jest.fn();
    return res;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.COOKIE_SECRET = 'test-cookie-secret';
    middleware = createCsrfTokenProtection();
  });

  afterEach(() => {
    delete process.env.COOKIE_SECRET;
  });

  function tokenFor(res: HttpResponse & { locals: Record<string, unknown> }): string {
    return res.locals.csrfToken as string;
  }

  it('should issue a token bound to the session cookie on safe methods', () => {
    const res = mockResWithLocals();
    middleware(mockReq({ method: 'GET', headers: { cookie: 'cf_session=sess-1' } }), res, next);
    expect(next).toHaveBeenCalled();
    expect(tokenFor(res)).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('should mint a binding cookie and issue a token for anonymous requests', () => {
    const res = mockResWithLocals();
    middleware(mockReq({ method: 'GET', headers: {} }), res, next);
    expect(next).toHaveBeenCalled();
    expect(res.cookie).toHaveBeenCalledWith('cf_csrfid', expect.any(String), expect.objectContaining({ httpOnly: true }));
    expect(tokenFor(res)).toBeTruthy();
  });

  it('should pass a mutation whose token verifies against the session binding', () => {
    const issueRes = mockResWithLocals();
    middleware(mockReq({ method: 'GET', headers: { cookie: 'cf_session=sess-9' } }), issueRes, next);
    const token = tokenFor(issueRes);

    const res = mockResWithLocals();
    middleware(
      mockReq({ headers: { cookie: 'cf_session=sess-9' }, body: { _csrf: token } }),
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });

  it('should accept the token via the x-csrf-token header', () => {
    const issueRes = mockResWithLocals();
    middleware(mockReq({ method: 'GET', headers: { cookie: 'cf_session=sess-9' } }), issueRes, next);
    const token = tokenFor(issueRes);

    const res = mockResWithLocals();
    middleware(
      mockReq({ headers: { cookie: 'cf_session=sess-9', 'x-csrf-token': token } }),
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });

  it('should reject a token bound to a different session', () => {
    const issueRes = mockResWithLocals();
    middleware(mockReq({ method: 'GET', headers: { cookie: 'cf_session=attacker-sess' } }), issueRes, next);
    const stolenToken = tokenFor(issueRes);

    const res = mockResWithLocals();
    middleware(
      mockReq({ headers: { cookie: 'cf_session=victim-sess' }, body: { _csrf: stolenToken } }),
      res,
      mutationNext,
    );
    expect(mutationNext).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('should reject a session-cookie mutation with no token and no Fetch Metadata', () => {
    const res = mockResWithLocals();
    middleware(mockReq({ headers: { cookie: 'cf_session=sess-1' } }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('should allow a tokenless same-origin form post flagged by Sec-Fetch-Site', () => {
    const res = mockResWithLocals();
    middleware(
      mockReq({ headers: { cookie: 'cf_session=sess-1', 'sec-fetch-site': 'same-origin' } }),
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });

  it('should skip token validation for Bearer-authenticated requests', () => {
    const res = mockResWithLocals();
    middleware(
      mockReq({ headers: { cookie: 'cf_session=sess-1', authorization: 'Bearer tok' } }),
      res,
      next,
    );
    expect(next).toHaveBeenCalled();
  });

  it('should skip token validation when no session cookie is present', () => {
    const res = mockResWithLocals();
    middleware(mockReq({ headers: { cookie: 'theme=dark' } }), res, next);
    expect(next).toHaveBeenCalled();
  });
});
