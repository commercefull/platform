import type { PoolClient } from 'pg';

jest.mock('pg', () => {
  const actual = jest.requireActual<typeof import('pg')>('pg');
  const actualWithDefault = actual as typeof actual & { default?: Partial<typeof actual> };
  const Pool = jest.fn();
  const defaultExport = { ...actual, ...actualWithDefault.default, Pool };
  return { __esModule: true, ...actual, Pool, default: defaultExport };
});

import PG from 'pg';
import { closeAllTestPools, query, queryOne } from './pool';
import { runWithTestDb } from './testDbContext';
import { deferStatementInTx } from './transactionContext';
import { withTransaction } from './transaction';

interface FakeClient {
  client: PoolClient;
  statements: string[];
}

const createFakeClient = (): FakeClient => {
  const statements: string[] = [];
  const client = {
    query: jest.fn(async (text: string) => {
      statements.push(text);
      return { rows: [] };
    }),
    release: jest.fn(),
  } as unknown as PoolClient;
  return { client, statements };
};

interface FakePool {
  connect: jest.Mock;
  query: jest.Mock;
  on: jest.Mock;
  end: jest.Mock;
}

const createFakePool = (clients: FakeClient[]): FakePool => {
  const queue = [...clients];
  return {
    connect: jest.fn(async () => {
      const next = queue.shift();
      if (!next) throw new Error('fake pool exhausted');
      return next.client;
    }),
    query: jest.fn(async () => ({ rows: [] })),
    on: jest.fn(),
    end: jest.fn(async () => {}),
  };
};

const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));

describe('libs/db/transaction', () => {
  let clients: FakeClient[];
  let fakePool: FakePool;

  beforeEach(() => {
    clients = [createFakeClient(), createFakeClient(), createFakeClient()];
    fakePool = createFakePool(clients);
    // `runWithTestDb` makes getActivePool() build a `new PG.Pool(...)`; the
    // mocked constructor returns this fake so no real connection is opened.
    jest.mocked(PG.Pool).mockImplementation(() => fakePool as unknown as PG.Pool);
  });

  afterEach(async () => {
    await closeAllTestPools();
  });

  const inTestDb = <T>(fn: () => Promise<T>): Promise<T> => runWithTestDb('test_tx_ctx', fn);

  it('should BEGIN, COMMIT and release the client when fn succeeds', async () => {
    const [c1] = clients;
    const result = await inTestDb(() =>
      withTransaction(async tx => {
        await tx.query('INSERT INTO "order" ("orderId") VALUES ($1)', ['o1']);
        return 42;
      }),
    );

    expect(result).toBe(42);
    expect(c1.statements).toEqual(['BEGIN', 'INSERT INTO "order" ("orderId") VALUES ($1)', 'COMMIT']);
    expect(c1.client.release).toHaveBeenCalledTimes(1);
    expect(fakePool.connect).toHaveBeenCalledTimes(1);
    expect(fakePool.query).not.toHaveBeenCalled();
  });

  it('should route global query() and queryOne() onto the transaction client when inside withTransaction', async () => {
    const [c1] = clients;

    await inTestDb(() =>
      withTransaction(async () => {
        await query('SELECT 1');
        await queryOne('SELECT 2', []);
      }),
    );

    expect(c1.statements).toEqual(['BEGIN', 'SELECT 1', 'SELECT 2', 'COMMIT']);
    expect(fakePool.query).not.toHaveBeenCalled();
  });

  it('should run global query() on the pool when outside a transaction', async () => {
    await inTestDb(() => query('SELECT 1'));

    expect(fakePool.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('should use a SAVEPOINT on the same client when withTransaction is nested', async () => {
    const [c1] = clients;

    await inTestDb(() =>
      withTransaction(async tx => {
        await tx.query('INSERT INTO "order" ("orderId") VALUES ($1)', ['o1']);
        await withTransaction(async inner => {
          await inner.query('INSERT INTO "orderItem" ("orderItemId") VALUES ($1)', ['i1']);
          await query('UPDATE "order" SET "status" = $1', ['nested']);
        });
      }),
    );

    expect(fakePool.connect).toHaveBeenCalledTimes(1);
    expect(c1.statements[0]).toBe('BEGIN');
    expect(c1.statements[1]).toContain('INSERT INTO "order"');
    expect(c1.statements[2]).toMatch(/^SAVEPOINT sp_\d+$/);
    expect(c1.statements[3]).toContain('INSERT INTO "orderItem"');
    expect(c1.statements[4]).toContain('UPDATE "order"');
    expect(c1.statements[5]).toMatch(/^RELEASE SAVEPOINT sp_\d+$/);
    expect(c1.statements[6]).toBe('COMMIT');
    expect(c1.statements).toHaveLength(7);
  });

  it('should ROLLBACK TO SAVEPOINT on nested failure and still COMMIT the outer transaction when caught', async () => {
    const [c1] = clients;

    await inTestDb(() =>
      withTransaction(async () => {
        await expect(
          withTransaction(async () => {
            throw new Error('inner failed');
          }),
        ).rejects.toThrow('inner failed');
      }),
    );

    expect(c1.statements[0]).toBe('BEGIN');
    expect(c1.statements[1]).toMatch(/^SAVEPOINT sp_\d+$/);
    expect(c1.statements[2]).toMatch(/^ROLLBACK TO SAVEPOINT sp_\d+$/);
    expect(c1.statements[3]).toBe('COMMIT');
    expect(c1.client.release).toHaveBeenCalledTimes(1);
  });

  it('should ROLLBACK, release the client and rethrow when fn throws', async () => {
    const [c1] = clients;

    await expect(
      inTestDb(() =>
        withTransaction(async tx => {
          await tx.query('UPDATE "order" SET "status" = $1', ['x']);
          throw new Error('boom');
        }),
      ),
    ).rejects.toThrow('boom');

    expect(c1.statements).toEqual(['BEGIN', 'UPDATE "order" SET "status" = $1', 'ROLLBACK']);
    expect(c1.client.release).toHaveBeenCalledTimes(1);
  });

  it('should flush statements deferred via deferStatementInTx on the same connection before COMMIT', async () => {
    const [c1] = clients;

    await inTestDb(() =>
      withTransaction(async tx => {
        await tx.query('INSERT INTO "order" ("orderId") VALUES ($1)', ['o1']);
        // Simulates eventBus.emit() inside a transaction — the outbox insert
        // must land before COMMIT even when the emit is not awaited.
        deferStatementInTx('INSERT INTO "platformEventOutbox" ...', ['order.created']);
      }),
    );

    expect(c1.statements).toEqual([
      'BEGIN',
      'INSERT INTO "order" ("orderId") VALUES ($1)',
      'INSERT INTO "platformEventOutbox" ...',
      'COMMIT',
    ]);
  });

  it('should return false from deferStatementInTx when no transaction is active', () => {
    expect(deferStatementInTx('SELECT 1')).toBe(false);
  });

  it('should drop deferred statements from a nested block that rolled back', async () => {
    const [c1] = clients;

    await inTestDb(() =>
      withTransaction(async () => {
        deferStatementInTx('OUTER-EVENT');
        await expect(
          withTransaction(async () => {
            deferStatementInTx('INNER-EVENT');
            throw new Error('inner failed');
          }),
        ).rejects.toThrow('inner failed');
      }),
    );

    expect(c1.statements.filter(s => !s.startsWith('SAVEPOINT') && !s.startsWith('RELEASE') && !s.startsWith('ROLLBACK TO'))).toEqual([
      'BEGIN',
      'OUTER-EVENT',
      'COMMIT',
    ]);
    expect(c1.statements).not.toContain('INNER-EVENT');
  });

  it('should discard deferred statements when the transaction rolls back', async () => {
    const [c1] = clients;

    await expect(
      inTestDb(() =>
        withTransaction(async () => {
          deferStatementInTx('LOST-EVENT');
          throw new Error('boom');
        }),
      ),
    ).rejects.toThrow('boom');

    expect(c1.statements).toEqual(['BEGIN', 'ROLLBACK']);
  });

  it('should isolate concurrent transactions on separate clients', async () => {
    const [c1, c2] = clients;

    await inTestDb(() =>
      Promise.all([
        withTransaction(async tx => {
          await tick();
          await tx.query('Q-A');
        }),
        withTransaction(async tx => {
          await tx.query('Q-B');
        }),
      ]),
    );

    expect(fakePool.connect).toHaveBeenCalledTimes(2);

    const clientA = c1.statements.includes('Q-A') ? c1 : c2;
    const clientB = c1.statements.includes('Q-B') ? c1 : c2;
    expect(clientA).not.toBe(clientB);
    expect(clientA.statements).toEqual(['BEGIN', 'Q-A', 'COMMIT']);
    expect(clientB.statements).toEqual(['BEGIN', 'Q-B', 'COMMIT']);
  });

  it('should return null from tx.query/tx.queryOne when no rows match', async () => {
    const c1 = clients[0]!;
    await inTestDb(() =>
      withTransaction(async tx => {
        const rows = await tx.query('UPDATE "order" SET x=1 WHERE false');
        expect(rows).toBeNull();
        const row = await tx.queryOne('SELECT "orderId" FROM "order" WHERE false');
        expect(row).toBeNull();
      }),
    );
    expect(c1.statements).toEqual(['BEGIN', 'UPDATE "order" SET x=1 WHERE false', 'SELECT "orderId" FROM "order" WHERE false', 'COMMIT']);
  });

  it('should join nested withTransaction via SAVEPOINT and release it', async () => {
    const c1 = clients[0]!;
    await inTestDb(() =>
      withTransaction(async tx => {
        await tx.query('OUTER');
        await withTransaction(async inner => {
          await inner.query('INNER');
        });
      }),
    );
    expect(c1.statements[0]).toBe('BEGIN');
    expect(c1.statements.some(t => /^SAVEPOINT sp_\d+$/.test(t))).toBe(true);
    expect(c1.statements.some(t => /^RELEASE SAVEPOINT sp_\d+$/.test(t))).toBe(true);
    expect(c1.statements.at(-1)).toBe('COMMIT');
  });

  it('should roll back to the savepoint and drop deferred statements on nested failure', async () => {
    const c1 = clients[0]!;
    await inTestDb(() =>
      withTransaction(async tx => {
        await tx.query('OUTER');
        await expect(
          withTransaction(async () => {
            deferStatementInTx('LOST-EVENT');
            throw new Error('nested boom');
          }),
        ).rejects.toThrow('nested boom');
        deferStatementInTx('KEPT-EVENT');
      }),
    );
    expect(c1.statements.some(t => /^ROLLBACK TO SAVEPOINT sp_\d+$/.test(t))).toBe(true);
    expect(c1.statements).toContain('KEPT-EVENT');
    expect(c1.statements).not.toContain('LOST-EVENT');
    expect(c1.statements.at(-1)).toBe('COMMIT');
  });
});
