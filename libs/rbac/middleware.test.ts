import type { HttpRequest, HttpResponse } from '../http';
import { requirePermission, requireResourceAccess, requireStoreAccess, buildContextFromRequest, resolveOrganizationId } from './middleware';
import type { HttpUser } from '../http';

const mockRes = () => {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    send(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as HttpResponse & { statusCode: number; body: unknown };
};

const mockReq = (user: HttpUser | undefined, method = 'GET'): HttpRequest =>
  ({
    user,
    method,
    headers: { accept: 'application/json' },
    params: {},
    query: {},
    body: {},
  }) as unknown as HttpRequest;

describe('resolveOrganizationId', () => {
  it('returns organizationId when present on the principal', async () => {
    expect(resolveOrganizationId({ organizationId: 'org-1' } as HttpUser)).toBe('org-1');
  });

  it('falls back to id for org-owner JWTs (id is the org id)', async () => {
    expect(resolveOrganizationId({ id: 'org-2', role: 'organization' } as HttpUser)).toBe('org-2');
  });

  it('falls back to id for type=organization principals', async () => {
    expect(resolveOrganizationId({ id: 'org-3', type: 'organization' } as HttpUser)).toBe('org-3');
  });

  it('returns undefined for non-org principals without organizationId', async () => {
    expect(resolveOrganizationId({ id: 'user-1', role: 'customer' } as HttpUser)).toBeUndefined();
  });

  it('returns undefined when no user', async () => {
    expect(resolveOrganizationId(undefined)).toBeUndefined();
  });
});

describe('requireResourceAccess', () => {
  it('returns 401 when no user is authenticated', async () => {
    const req = mockReq(undefined);
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('order')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
  });

  it('allows org-owner principals (role organization → *:*)', async () => {
    const req = mockReq({ id: 'org-1', role: 'organization' } as HttpUser, 'DELETE');
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('order')(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('allows platform admin roles on any resource', async () => {
    const req = mockReq({ id: 'a1', role: 'super_admin', type: 'admin' } as HttpUser);
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('gdpr')(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('denies roles without a matching policy (fail closed)', async () => {
    const req = mockReq({ id: 'u1', role: 'customer', type: 'customer' } as HttpUser);
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('order')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('maps HTTP methods to actions — VIEWER can GET but not POST', async () => {
    const user = { id: 'v1', role: 'VIEWER' } as HttpUser;

    const getReq = mockReq(user, 'GET');
    const getRes = mockRes();
    const getNext = jest.fn();
    await requireResourceAccess('order')(getReq, getRes, getNext);
    expect(getNext).toHaveBeenCalled();

    const postReq = mockReq(user, 'POST');
    const postRes = mockRes();
    const postNext = jest.fn();
    await requireResourceAccess('order')(postReq, postRes, postNext);
    expect(postNext).not.toHaveBeenCalled();
    expect(postRes.statusCode).toBe(403);
  });

  it('deny rules win over wildcard allows (MANAGER cannot delete users)', async () => {
    const req = mockReq({ id: 'm1', role: 'MANAGER' } as HttpUser, 'DELETE');
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('user')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('matches role names case-insensitively', async () => {
    const req = mockReq({ id: 's1', role: 'support' } as HttpUser, 'GET');
    const res = mockRes();
    const next = jest.fn();
    await requireResourceAccess('order')(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  describe('requirePermission', () => {
    const next = () => jest.fn();

    it('returns 401 json when unauthenticated on a json request', async () => {
      const res = mockRes();
      const n = next();
      await requirePermission('product', 'create')(mockReq(undefined), res, n);
      expect(res.statusCode).toBe(401);
      expect(res.body).toEqual({ success: false, message: 'Authentication required' });
      expect(n).not.toHaveBeenCalled();
    });

    it('sends a plain-text 401 for unauthenticated non-json requests', async () => {
      const res = mockRes();
      const req = mockReq(undefined);
      req.headers.accept = 'text/html';
      Object.defineProperty(req, 'xhr', { value: false, writable: true });
      await requirePermission('product', 'view')(req, res, next());
      expect(res.statusCode).toBe(401);
      expect(res.body).toBe('Authentication required');
    });

    it('sends a plain-text 403 for denied non-json requests', async () => {
      const res = mockRes();
      const req = mockReq({ id: 'u', role: 'nobody' } as HttpUser);
      req.headers.accept = 'text/html';
      Object.defineProperty(req, 'xhr', { value: false, writable: true });
      await requirePermission('product', 'create')(req, res, next());
      expect(res.statusCode).toBe(403);
      expect(res.body).toBe('Forbidden');
    });

    it('includes the denial reason for denied json requests', async () => {
      const res = mockRes();
      await requirePermission('product', 'delete')(mockReq({ id: 'u', role: 'nobody' } as HttpUser), res, next());
      expect(res.statusCode).toBe(403);
      expect((res.body as Record<string, unknown>).reason).toBeDefined();
    });

    it('calls next for an allowed principal', async () => {
      const res = mockRes();
      const n = next();
      await requirePermission('product', 'view')(mockReq({ id: 'u', role: 'organization' } as HttpUser), res, n);
      expect(n).toHaveBeenCalled();
    });
  });

  describe('buildContextFromRequest', () => {
    it('resolves resource store/org ids from params, body, and query', () => {
      const req = mockReq({ id: 'u', role: 'x', storeId: 'my-store' } as HttpUser);
      (req.params as Record<string, string>).storeId = 'p-store';
      (req.params as Record<string, string>).organizationId = 'p-org';
      const ctx = buildContextFromRequest(req);
      expect(ctx.resourceStoreId).toBe('p-store');
      expect(ctx.resourceOrganizationId).toBe('p-org');
      expect(ctx.storeId).toBe('my-store');
    });

    it('falls back through body then query for the resource store id', () => {
      const req = mockReq({ id: 'u' } as HttpUser);
      (req.query as Record<string, string>).storeId = 'q-store';
      expect(buildContextFromRequest(req).resourceStoreId).toBe('q-store');
      (req.body as Record<string, unknown>).storeId = 'b-store';
      expect(buildContextFromRequest(req).resourceStoreId).toBe('b-store');
    });

    it('falls back through body then query for the resource org id', () => {
      const req = mockReq({ id: 'u' } as HttpUser);
      (req.query as Record<string, string>).organizationId = 'q-org';
      expect(buildContextFromRequest(req).resourceOrganizationId).toBe('q-org');
      (req.body as Record<string, unknown>).organizationId = 'b-org';
      expect(buildContextFromRequest(req).resourceOrganizationId).toBe('b-org');
    });

    it('infers customer userType for customer principals and organization otherwise', () => {
      expect(buildContextFromRequest(mockReq({ id: 'u', role: 'customer' } as HttpUser)).userType).toBe('customer');
      expect(buildContextFromRequest(mockReq({ id: 'u', role: 'admin' } as HttpUser)).userType).toBe('organization');
      expect(buildContextFromRequest(mockReq({ id: 'u', type: 'b2b' } as HttpUser)).userType).toBe('b2b');
    });

    it('handles a request with no user', () => {
      const ctx = buildContextFromRequest(mockReq(undefined));
      expect(ctx.userId).toBe('');
      expect(ctx.organizationId).toBeUndefined();
    });
  });

  describe('requireStoreAccess', () => {
    const next = () => jest.fn();

    it('redirects to /admin/login for unauthenticated browser requests', async () => {
      const res = mockRes() as HttpResponse & { redirectedTo?: string };
      (res as { redirect?: (p: string) => void }).redirect = jest.fn();
      const req = mockReq(undefined);
      req.headers.accept = 'text/html';
      Object.defineProperty(req, 'xhr', { value: false, writable: true });
      requireStoreAccess('order', 'view')(req, res, next());
      expect(res.redirect).toHaveBeenCalledWith(302, '/admin/login');
    });

    it('returns 401 json for unauthenticated api requests', async () => {
      const res = mockRes();
      requireStoreAccess('order', 'view')(mockReq(undefined), res, next());
      expect(res.statusCode).toBe(401);
    });

    it('denies access when targeting a store outside the assignment', async () => {
      const res = mockRes();
      const req = mockReq({ id: 'u', role: 'x', storeIds: ['s-1'] } as HttpUser);
      (req.params as Record<string, string>).storeId = 'other-store';
      requireStoreAccess()(req, res, next());
      expect(res.statusCode).toBe(403);
      expect((res.body as Record<string, unknown>).message).toBe('Access denied to this store');
    });

    it('allows access to an assigned store via storeIds', async () => {
      const res = mockRes();
      const n = next();
      const req = mockReq({ id: 'u', role: 'x', storeIds: ['s-1', 's-2'] } as HttpUser);
      (req.params as Record<string, string>).storeId = 's-2';
      requireStoreAccess()(req, res, n);
      expect(n).toHaveBeenCalled();
    });

    it('allows access to the primary storeId', async () => {
      const n = next();
      const req = mockReq({ id: 'u', role: 'x', storeId: 's-1' } as HttpUser);
      (req.params as Record<string, string>).storeId = 's-1';
      requireStoreAccess()(req, mockRes(), n);
      expect(n).toHaveBeenCalled();
    });

    it('allows access when no store scoping applies', async () => {
      const n = next();
      const req = mockReq({ id: 'u', role: 'x' } as HttpUser);
      (req.params as Record<string, string>).storeId = 'any-store';
      requireStoreAccess()(req, mockRes(), n);
      expect(n).toHaveBeenCalled();
    });

    it('denies when the permission check fails', async () => {
      const res = mockRes();
      requireStoreAccess('user', 'delete')(mockReq({ id: 'u', role: 'nobody' } as HttpUser), res, next());
      expect(res.statusCode).toBe(403);
    });
  });
});
