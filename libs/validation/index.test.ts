import { z, parsePagination, safeValidate, validateRequest } from './index';
import type { HttpNext, HttpRequest, HttpResponse } from '../http';

const mockRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });
const mockNext = (): jest.Mock => jest.fn();

describe('parsePagination', () => {
  it('clamps limit to [1, 100] and defaults offset to 0', () => {
    expect(parsePagination({ limit: '500', offset: '-3' })).toEqual({ limit: 20, offset: 0 });
    expect(parsePagination({ limit: 'x' })).toEqual({ limit: 20, offset: 0 });
    expect(parsePagination({ limit: '5' }, 10)).toEqual({ limit: 5, offset: 0 });
  });
});

describe('safeValidate', () => {
  const schema = z.object({ email: z.email() });

  it('returns the typed value on success', () => {
    expect(safeValidate(schema, { email: 'a@b.co' })).toEqual({ value: { email: 'a@b.co' } });
  });

  it('returns path: message issues on failure', () => {
    const { issues } = safeValidate(schema, { email: 'nope' });
    expect(issues?.[0]).toMatch(/^email: /);
  });
});

describe('validateRequest', () => {
  const bodySchema = z.object({ email: z.email(), qty: z.coerce.number().int().min(1) });
  const querySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).catch(20) });
  const paramsSchema = z.object({ id: z.string().min(1) });

  const call = (schemas: Parameters<typeof validateRequest>[0], req: Partial<HttpRequest>) => {
    const res = mockRes();
    const next = mockNext();
    validateRequest(schemas)(req as HttpRequest, res as unknown as HttpResponse, next as unknown as HttpNext);
    return { res, next };
  };

  it('calls next and replaces body with the parsed value', () => {
    const req = { body: { email: 'a@b.co', qty: '3' } } as Partial<HttpRequest>;
    const { res, next } = call({ body: bodySchema }, req);
    expect(next).toHaveBeenCalled();
    expect(req.body).toEqual({ email: 'a@b.co', qty: 3 });
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 400 with issues when body fails validation', () => {
    const { res, next } = call({ body: bodySchema }, { body: { email: 'bad', qty: 0 } } as Partial<HttpRequest>);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(false);
    expect(payload.message).toBe('Invalid request body');
    expect(payload.issues).toHaveLength(2);
  });

  it('validates query and applies schema defaults (including Express 5 getter-only req.query)', () => {
    const req = {} as Partial<HttpRequest>;
    Object.defineProperty(req, 'query', {
      get: () => ({ limit: 'junk' }),
      configurable: true,
      enumerable: true,
    });
    const { next } = call({ query: querySchema }, req);
    expect(next).toHaveBeenCalled();
    expect(req.query).toEqual({ limit: 20 });
  });

  it('returns 400 when params fail validation', () => {
    const { res, next } = call({ params: paramsSchema }, { params: { id: '' } } as Partial<HttpRequest>);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toBe('Invalid request params');
  });

  it('short-circuits on the first failing part', () => {
    const { res, next } = call({ body: bodySchema, params: paramsSchema }, {
      body: { email: 'bad' },
      params: { id: '' },
    } as Partial<HttpRequest>);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledTimes(1);
  });

  it('passes through when no schemas are given', () => {
    const { next } = call({}, { body: { any: 'thing' } } as Partial<HttpRequest>);
    expect(next).toHaveBeenCalled();
  });
});
