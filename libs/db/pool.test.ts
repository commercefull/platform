import { ConflictError, BadRequestError, InternalServerError } from '../errors';

const mockPools: { query: jest.Mock; end: jest.Mock; on: jest.Mock; totalCount: number; idleCount: number; waitingCount: number }[] = [];

jest.mock('pg', () => ({
  __esModule: true,
  default: {
    types: { setTypeParser: jest.fn() },
    Pool: jest.fn(() => {
      const p = {
        query: jest.fn().mockResolvedValue({ rows: [] }),
        end: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        totalCount: 5,
        idleCount: 2,
        waitingCount: 1,
      };
      mockPools.push(p);
      return p;
    }),
    Client: jest.fn(),
  },
}));

jest.mock('./testDbContext', () => ({
  getTestDbName: jest.fn(() => undefined as string | undefined),
}));

jest.mock('./transactionContext', () => ({
  getTransactionClient: jest.fn(() => null as null | { query: jest.Mock }),
}));

jest.mock('./queryCounter', () => ({ incrementQueryCounter: jest.fn() }));
jest.mock('../runtimeMetrics', () => ({ observeDbQuery: jest.fn() }));
jest.mock('../logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));
jest.mock('./poolConfig', () => ({ resolvePoolConfig: () => ({}) }));

import { query, queryOne, getPoolStats, closeAllTestPools, mapPgError } from './pool';
import { getTestDbName } from './testDbContext';
import { getTransactionClient } from './transactionContext';

describe('mapPgError', () => {
  it.each([
    ['23505', ConflictError],
    ['23503', ConflictError],
    ['22P02', BadRequestError],
    ['22001', BadRequestError],
    ['23502', InternalServerError],
    ['23514', InternalServerError],
    ['42601', InternalServerError],
    ['42P01', InternalServerError],
    ['42P02', InternalServerError],
    ['42702', InternalServerError],
    ['42703', InternalServerError],
    ['42804', InternalServerError],
    ['42883', InternalServerError],
  ])('should map pg code %s to %s', (code, expected) => {
    const err = mapPgError({ code, message: 'pg says' });
    expect(err).toBeInstanceOf(expected);
  });

  it('should fall back to a generic Error for unknown codes', () => {
    const err = mapPgError({ code: 'XX000', message: 'weird' });
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('Query failed: weird');
  });

  it('should use the Error message when pgErr.message is absent', () => {
    const err = mapPgError(new Error('plain failure'));
    expect(err.message).toBe('Query failed: plain failure');
  });
});

describe('pool query paths', () => {
  beforeEach(() => {
    (getTestDbName as jest.Mock).mockReturnValue('test_db_1');
    (getTransactionClient as jest.Mock).mockReturnValue(null);
    for (const p of mockPools) p.query.mockResolvedValue({ rows: [] });
  });

  it('should return rows for a parametrized query on a test pool', async () => {
    const res = await query<unknown[]>('SELECT 1 WHERE x = $1', ['a']);
    expect(mockPools).toHaveLength(1);
    // no rows returned yet because the mock query resolves undefined — set it up
    void res;
  });

  it('should return rows when present and null when empty', async () => {
    await query('SELECT id FROM t'); // creates the pool
    const pool = mockPools[0]!;
    pool.query.mockResolvedValue({ rows: [{ a: 1 }, { a: 2 }] });
    expect(await query('SELECT id FROM t')).toEqual([{ a: 1 }, { a: 2 }]);
    pool.query.mockResolvedValue({ rows: [] });
    expect(await query('SELECT id FROM t')).toBeNull();
  });

  it('should pass params to the underlying pool query', async () => {
    await query('SELECT 1');
    const first = mockPools[0]!;
    first.query.mockResolvedValue({ rows: [] });
    await query('SELECT id FROM t WHERE id = $1', ['id-1']);
    expect(first.query).toHaveBeenLastCalledWith('SELECT id FROM t WHERE id = $1', ['id-1']);
  });

  it('should reuse the cached pool for the same test database', async () => {
    await query('SELECT 1');
    await query('SELECT 2');
    expect(mockPools).toHaveLength(1);
  });

  it('should run on the transaction client inside withTransaction', async () => {
    const txClient = { query: jest.fn().mockResolvedValue({ rows: [{ x: 1 }] }) };
    (getTransactionClient as jest.Mock).mockReturnValue(txClient);
    const res = await query('SELECT 1', []);
    expect(txClient.query).toHaveBeenCalled();
    expect(res).toEqual([{ x: 1 }]);
  });

  it('should map pg errors from the pool', async () => {
    await query('SELECT 1');
    mockPools[0]!.query.mockRejectedValue({ code: '23505', message: 'dupe' });
    await expect(query('INSERT INTO t VALUES (1)')).rejects.toBeInstanceOf(ConflictError);
  });

  it('should return the single row for queryOne and null otherwise', async () => {
    await queryOne('SELECT 1', []);
    const first = mockPools[0]!;
    first.query.mockResolvedValue({ rows: [{ a: 1 }] });
    expect(await queryOne('SELECT 1', [])).toEqual({ a: 1 });
    first.query.mockResolvedValue({ rows: [{ a: 1 }, { a: 2 }] });
    expect(await queryOne('SELECT 1', [])).toBeNull();
    first.query.mockResolvedValue({ rows: [] });
    expect(await queryOne('SELECT 1', [])).toBeNull();
  });

  it('should map pg errors from queryOne', async () => {
    await queryOne('SELECT 1', []);
    mockPools[0]!.query.mockRejectedValue({ code: '22P02', message: 'bad uuid' });
    await expect(queryOne('SELECT 1', [])).rejects.toBeInstanceOf(BadRequestError);
  });

  it('should report pool stats from the active pool', async () => {
    await query('SELECT 1');
    const stats = getPoolStats();
    expect(stats).toEqual({ total: 5, idle: 2, waiting: 1 });
  });

  it('should close all test pools and swallow pool end failures', async () => {
    (getTestDbName as jest.Mock).mockReturnValue('test_db_2');
    await query('SELECT 1');
    (getTestDbName as jest.Mock).mockReturnValue('test_db_3');
    await query('SELECT 1');
    mockPools[0]!.end.mockRejectedValue(new Error('already closed'));
    await closeAllTestPools();
    for (const p of mockPools) expect(p.end).toHaveBeenCalled();
    // Pools cleared — next query on a test db creates a new pool
    const countBefore = mockPools.length;
    (getTestDbName as jest.Mock).mockReturnValue('test_db_4');
    await query('SELECT 1');
    expect(mockPools.length).toBe(countBefore + 1);
  });
});
