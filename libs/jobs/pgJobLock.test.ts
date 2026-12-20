jest.mock('../db/pool', () => ({
  getActivePool: jest.fn(),
}));

jest.mock('../db/poolConfig', () => ({
  isDatabaseConfigured: jest.fn(),
}));

import { getActivePool } from '../db/pool';
import { isDatabaseConfigured } from '../db/poolConfig';
import { PgJobLockProvider } from './pgJobLock';

describe('PgJobLockProvider', () => {
  const client = { query: jest.fn(), release: jest.fn() };
  const pool = { connect: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(isDatabaseConfigured).mockReturnValue(true);
    pool.connect.mockResolvedValue(client);
    jest.mocked(getActivePool).mockReturnValue(pool as never);
  });

  it('should return unlocked without touching the pool when the database is not configured', async () => {
    jest.mocked(isDatabaseConfigured).mockReturnValue(false);

    const lock = await new PgJobLockProvider().tryAcquire('job-1');

    expect(lock).toBe('unlocked');
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('should return a handle that holds the client until release', async () => {
    client.query.mockResolvedValue({ rows: [{ locked: true }] });

    const lock = await new PgJobLockProvider().tryAcquire('job-1');

    expect(lock).not.toBe('blocked');
    expect(lock).not.toBe('unlocked');
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('pg_try_advisory_lock'), ['cron:job-1']);
    expect(client.release).not.toHaveBeenCalled();

    await (lock as { release(): Promise<void> }).release();
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_unlock'), ['cron:job-1']);
    expect(client.release).toHaveBeenCalled();
  });

  it('should return blocked and release the client when another replica holds the lock', async () => {
    client.query.mockResolvedValue({ rows: [{ locked: false }] });

    const lock = await new PgJobLockProvider().tryAcquire('job-1');

    expect(lock).toBe('blocked');
    expect(client.release).toHaveBeenCalled();
  });

  it('should release the client and rethrow when the lock query fails', async () => {
    client.query.mockRejectedValue(new Error('connection reset'));

    await expect(new PgJobLockProvider().tryAcquire('job-1')).rejects.toThrow('connection reset');
    expect(client.release).toHaveBeenCalled();
  });
});
