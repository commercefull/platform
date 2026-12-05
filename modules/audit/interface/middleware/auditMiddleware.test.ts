/**
 * Tests for audit middleware.
 *
 * Verifies that mutating requests trigger audit log entries
 * and that sensitive fields are redacted.
 */

import type { HttpRequest, HttpResponse } from 'libs/http';

// Mock the wired use case
jest.mock('../../application/useCases/wired', () => ({
  recordAuditLogUseCase: {
    execute: jest.fn().mockResolvedValue({}),
  },
}));

import { auditMiddleware, recordAudit } from './auditMiddleware';
import { recordAuditLogUseCase } from '../../application/useCases/wired';

describe('auditMiddleware', () => {
  let mockReq: Partial<HttpRequest>;
  let mockRes: Partial<HttpResponse>;
  let nextFn: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    mockReq = {
      method: 'POST',
      path: '/business/products',
      route: { path: '/business/products' } as unknown as HttpRequest['route'],
      params: {},
      body: { name: 'Widget', price: 10 },
      ip: '192.168.1.1',
      socket: { remoteAddress: '192.168.1.1' } as unknown as HttpRequest['socket'],
      headers: { 'user-agent': 'Mozilla/5.0' },
      user: {
        userId: 'user-1',
        id: 'user-1',
        email: 'admin@test.com',
        name: 'Admin',
        type: 'organization',
        organizationId: 'org-1',
        storeId: 'store-1',
        permissions: ['*'],
        role: 'ADMIN',
      } as unknown as HttpRequest['user'],
    };

    const sendFn = jest.fn(function (this: HttpResponse, _body: unknown) {
      return this;
    });
    mockRes = {
      statusCode: 200,
      send: sendFn,
    };
    nextFn = jest.fn();
  });

  it('should call next() for non-mutating requests', () => {
    mockReq.method = 'GET';
    auditMiddleware(mockReq as HttpRequest, mockRes as HttpResponse, nextFn);
    expect(nextFn).toHaveBeenCalled();
  });

  it('should call next() for unrecognized paths', () => {
    (mockReq as { path: string }).path = '/health';
    mockReq.route = undefined;
    auditMiddleware(mockReq as HttpRequest, mockRes as HttpResponse, nextFn);
    expect(nextFn).toHaveBeenCalled();
  });

  it('should record audit entry on successful POST', async () => {
    auditMiddleware(mockReq as HttpRequest, mockRes as HttpResponse, nextFn);
    expect(nextFn).toHaveBeenCalled();

    // Simulate response
    (mockRes.send as jest.Mock).call(mockRes as HttpResponse, JSON.stringify({ name: 'Widget', id: 'prod-1' }));

    // Wait for fire-and-forget
    await new Promise(resolve => setTimeout(resolve, 10));

    expect(recordAuditLogUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'user-1',
        actorType: 'organization',
        action: expect.any(String),
        resourceType: 'product',
      }),
    );
  });

  it('should NOT record audit entry on error responses', async () => {
    mockRes.statusCode = 500;
    auditMiddleware(mockReq as HttpRequest, mockRes as HttpResponse, nextFn);

    (mockRes.send as jest.Mock).call(mockRes as HttpResponse, 'Internal Error');

    await new Promise(resolve => setTimeout(resolve, 10));

    expect(recordAuditLogUseCase.execute).not.toHaveBeenCalled();
  });

  it('should redact sensitive fields recursively and parse mounted /business paths', async () => {
    (mockReq as unknown as { baseUrl: string; path: string }).baseUrl = '/business';
    (mockReq as { path: string }).path = '/orders/ord-1';
    mockReq.route = undefined;
    mockReq.method = 'DELETE';
    mockReq.body = { name: 'Widget', password: 'secret123', apiKey: 'key-abc', nested: { clientSecret: 'shh' } };
    auditMiddleware(mockReq as HttpRequest, mockRes as HttpResponse, nextFn);

    (mockRes.send as jest.Mock).call(mockRes as HttpResponse, '{}');

    await new Promise(resolve => setTimeout(resolve, 10));

    const callArg = (recordAuditLogUseCase.execute as jest.Mock).mock.calls[0][0];
    expect(callArg.resourceType).toBe('order');
    expect(callArg.action).toBe('order.delete');
    expect(callArg.metadata.body.password).toBe('[REDACTED]');
    expect(callArg.metadata.body.apiKey).toBe('[REDACTED]');
    expect(callArg.metadata.body.nested.clientSecret).toBe('[REDACTED]');
    expect(callArg.metadata.body.name).toBe('Widget');
  });
});

describe('recordAudit helper', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call the use case with provided data', async () => {
    await recordAudit({
      action: 'order.refund',
      resourceType: 'order',
      actor: { id: 'user-1', type: 'admin', email: 'admin@test.com', organizationId: 'org-1' },
      resource: { id: 'ord-1', name: 'ORD-100' },
      metadata: { amount: 50 },
    });

    expect(recordAuditLogUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'order.refund',
        resourceType: 'order',
        actorId: 'user-1',
        actorType: 'admin',
        resourceId: 'ord-1',
        resourceName: 'ORD-100',
        organizationId: 'org-1',
        metadata: { amount: 50 },
      }),
    );
  });
});
