import { ConflictError, BadRequestError } from '../errors';

const clients: { connect: jest.Mock; query: jest.Mock; on: jest.Mock }[] = [];

jest.mock('pg', () => ({
  __esModule: true,
  default: {
    types: { setTypeParser: jest.fn() },
    Pool: jest.fn(),
    Client: jest.fn(() => {
      const c = { connect: jest.fn().mockResolvedValue(undefined), query: jest.fn().mockResolvedValue({ rows: [] }), on: jest.fn() };
      clients.push(c);
      return c;
    }),
  },
}));

jest.mock('./pool', () => {
  const { ConflictError, BadRequestError, InternalServerError } = jest.requireActual<typeof import('../errors')>('../errors');
  return {
    mapPgError: (e: { code?: string; message?: string }) => {
      switch (e.code) {
        case '23505':
        case '23503':
          return new ConflictError('conflict');
        case '22P02':
        case '22001':
          return new BadRequestError('bad input');
        default:
          return new InternalServerError('db');
      }
    },
  };
});

jest.mock('./queryCounter', () => ({ incrementQueryCounter: jest.fn() }));
jest.mock('./poolConfig', () => ({ resolvePoolConfig: jest.fn(() => ({ host: 'localhost', port: 5432 })) }));
jest.mock('../logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));

import { query, queryOne } from './client';

describe('serverless client query path', () => {
  async function client(): Promise<{ connect: jest.Mock; query: jest.Mock; on: jest.Mock }> {
    const existing = clients[clients.length - 1];
    if (existing) existing.query.mockResolvedValue({ rows: [] });
    await query('SELECT 1'); // lazily instantiates the memoized client
    const c = clients[clients.length - 1]!;
    c.query.mockClear();
    return c;
  }

  it('should lazily connect a single shared client and return rows', async () => {
    const c = await client();
    c.query.mockResolvedValue({ rows: [{ a: 1 }] });
    expect(await query<unknown[]>('SELECT 1')).toEqual([{ a: 1 }]);
    await query('SELECT 2');
    expect(c.query).toHaveBeenCalledTimes(2);
    expect(c.connect).toHaveBeenCalledTimes(1);
  });

  it('should return null when no rows come back', async () => {
    const c = await client();
    c.query.mockResolvedValue({ rows: [] });
    expect(await query('SELECT 1')).toBeNull();
  });

  it('should pass params through', async () => {
    const c = await client();
    c.query.mockResolvedValue({ rows: [] });
    await query('SELECT id FROM t WHERE id = $1', ['x']);
    expect(c.query).toHaveBeenLastCalledWith('SELECT id FROM t WHERE id = $1', ['x']);
  });

  it('should map pg errors', async () => {
    const c = await client();
    c.query.mockRejectedValue({ code: '23505' });
    await expect(query('INSERT')).rejects.toBeInstanceOf(ConflictError);
  });

  it('should return the single row for queryOne and null otherwise', async () => {
    const c = await client();
    c.query.mockResolvedValue({ rows: [{ a: 1 }] });
    expect(await queryOne('SELECT 1', [])).toEqual({ a: 1 });
    c.query.mockResolvedValue({ rows: [] });
    expect(await queryOne('SELECT 1', [])).toBeNull();
    c.query.mockResolvedValue({ rows: [{ a: 1 }, { a: 2 }] });
    expect(await queryOne('SELECT 1', [])).toBeNull();
  });

  it('should map pg errors from queryOne', async () => {
    const c = await client();
    c.query.mockRejectedValue({ code: '22P02' });
    await expect(queryOne('SELECT 1', [])).rejects.toBeInstanceOf(BadRequestError);
  });

  it('should reset the cached client on idle error so the next query reconnects', async () => {
    const c = await client();
    const errorHandler = c.on.mock.calls.find(([ev]: [string]) => ev === 'error')?.[1] as ((err: Error) => void) | undefined;
    expect(errorHandler).toBeDefined();
    errorHandler!(new Error('connection terminated'));
    const countBefore = clients.length;
    await query('SELECT 1');
    expect(clients.length).toBe(countBefore + 1);
  });
});
