import { createHash } from 'crypto';
import type { HttpRequest, HttpResponse } from './http';
import { idempotencyMiddleware } from './idempotency';
import { queryOne, query } from './db';

jest.mock('./db', () => ({
  query: jest.fn(async () => ({ rows: [], rowCount: 0 })),
  queryOne: jest.fn(async () => null),
}));

const queryOneMock = jest.mocked(queryOne);
const queryMock = jest.mocked(query);

const PATH = '/business/transactions';

function requestHash(method: string, path: string, body: unknown): string {
  const raw = Buffer.isBuffer(body) ? body.toString('utf8') : JSON.stringify(body ?? {});
  return createHash('sha256').update(`${method} ${path} ${raw}`).digest('hex');
}

function makeReq(overrides: Partial<HttpRequest> = {}): HttpRequest {
  return {
    method: 'POST',
    path: PATH,
    headers: { 'idempotency-key': 'idem-1' },
    body: { amount: 100 },
    user: { userId: 'u1', organizationId: 'org-1', type: 'organization' },
    ...overrides,
  } as unknown as HttpRequest;
}

function makeRes() {
  const listeners = new Map<string, Array<() => void>>();
  const res = {
    statusCode: 200,
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
    on: jest.fn((event: string, cb: () => void) => {
      listeners.set(event, [...(listeners.get(event) ?? []), cb]);
    }),
    emitFinish: () => {
      for (const cb of listeners.get('finish') ?? []) cb();
    },
  };
  return res as unknown as HttpResponse & { json: jest.Mock; setHeader: jest.Mock; status: jest.Mock; emitFinish: () => void };
}

const claimedRow = (overrides: Record<string, unknown> = {}) => ({
  idempotencyKeyId: 'row-1',
  scope: 'payment.transaction:org-1',
  key: 'idem-1',
  requestHash: requestHash('POST', PATH, { amount: 100 }),
  state: 'in_flight',
  responseStatus: null,
  responseBody: null,
  expiresAt: new Date(Date.now() + 60_000),
  ...overrides,
});

const mw = () => idempotencyMiddleware('payment.transaction');

describe('idempotencyMiddleware', () => {
  beforeEach(() => {
    queryOneMock.mockReset().mockResolvedValue(null);
    queryMock.mockClear();
  });

  it('should pass through when no Idempotency-Key header is present', async () => {
    const req = makeReq({ headers: {} });
    const next = jest.fn();
    await mw()(req, makeRes(), next);
    expect(next).toHaveBeenCalled();
    expect(queryOneMock).not.toHaveBeenCalled();
  });

  it('should claim a fresh key and persist the handler response', async () => {
    queryOneMock.mockResolvedValueOnce(claimedRow()); // INSERT RETURNING
    const req = makeReq();
    const res = makeRes();
    const next = jest.fn();
    await mw()(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith('Idempotency-Key', 'idem-1');
    res.json({ ok: true });
    await Promise.resolve();
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('UPDATE "idempotencyKey"'), expect.any(Array));
  });

  it('should replay the stored response on a completed duplicate', async () => {
    queryOneMock
      .mockResolvedValueOnce(null) // INSERT lost race
      .mockResolvedValueOnce(claimedRow({ state: 'completed', responseStatus: 201, responseBody: { id: 't1' } }));
    const res = makeRes();
    const next = jest.fn();
    await mw()(makeReq(), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith('Idempotent-Replayed', 'true');
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 't1' });
  });

  it('should return 422 when the key was used with a different payload', async () => {
    queryOneMock.mockResolvedValueOnce(null).mockResolvedValueOnce(claimedRow({ requestHash: 'other-hash', state: 'completed' }));
    const res = makeRes();
    const next = jest.fn();
    await mw()(makeReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('should return 409 while the original request is still in flight', async () => {
    queryOneMock.mockResolvedValueOnce(null).mockResolvedValueOnce(claimedRow({ state: 'in_flight' }));
    const res = makeRes();
    const next = jest.fn();
    await mw()(makeReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('should re-claim an expired key seamlessly', async () => {
    const expired = claimedRow({ state: 'completed', expiresAt: new Date(Date.now() - 1000) });
    const reclaimed = claimedRow({ idempotencyKeyId: 'row-2' });
    queryOneMock
      .mockResolvedValueOnce(null) // initial INSERT hits expired row
      .mockResolvedValueOnce(expired) // findRow deletes expired row and returns null
      .mockResolvedValueOnce(reclaimed); // retry claim succeeds
    const res = makeRes();
    const next = jest.fn();
    await mw()(makeReq(), res, next);
    expect(next).toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith('Idempotency-Key', 'idem-1');
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM "idempotencyKey"'), ['row-1']);
  });

  it('should release the in_flight claim on 5xx responses so retries succeed', async () => {
    queryOneMock.mockResolvedValueOnce(claimedRow());
    const res = makeRes();
    res.statusCode = 500;
    await mw()(makeReq(), res, jest.fn());
    res.json({ success: false, message: 'Internal error' });
    await Promise.resolve();
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining(`DELETE FROM "idempotencyKey" WHERE "idempotencyKeyId" = $1`), [
      'row-1',
    ]);
  });

  it('should release the in_flight claim if the response finishes without res.json', async () => {
    queryOneMock.mockResolvedValueOnce(claimedRow());
    const res = makeRes();
    await mw()(makeReq(), res, jest.fn());
    res.emitFinish();
    await Promise.resolve();
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining(`DELETE FROM "idempotencyKey" WHERE "idempotencyKeyId" = $1`), [
      'row-1',
    ]);
  });

  it('should fall back to user.id when userId and organizationId are absent', async () => {
    queryOneMock.mockResolvedValueOnce(claimedRow({ scope: 'payment.transaction:cust-9' }));
    const req = makeReq({ user: { id: 'cust-9', type: 'customer' } } as Partial<HttpRequest>);
    await mw()(req, makeRes(), jest.fn());
    expect(queryOneMock).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "idempotencyKey"'), [
      'payment.transaction:cust-9',
      'idem-1',
      expect.any(String),
      'POST',
      PATH,
      expect.any(Date),
    ]);
  });

  it('should scope keys by the authenticated principal', async () => {
    queryOneMock.mockResolvedValueOnce(claimedRow({ scope: 'payment.transaction:u2' }));
    const req = makeReq({ user: { userId: 'u2', type: 'customer' } } as Partial<HttpRequest>);
    await mw()(req, makeRes(), jest.fn());
    expect(queryOneMock).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "idempotencyKey"'), [
      'payment.transaction:u2',
      'idem-1',
      expect.any(String),
      'POST',
      PATH,
      expect.any(Date),
    ]);
  });

  it('should fail open when the store errors', async () => {
    queryOneMock.mockRejectedValueOnce(new Error('db down'));
    const next = jest.fn();
    await mw()(makeReq(), makeRes(), next);
    expect(next).toHaveBeenCalled();
  });
});
