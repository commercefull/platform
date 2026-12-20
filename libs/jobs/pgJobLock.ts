/**
 * Postgres Job Lock Provider
 *
 * Session-level advisory locks coordinate scheduled-job ticks across replicas:
 * `pg_try_advisory_lock` is taken on a dedicated pooled client and held until
 * the job finishes. This is the only file in libs/jobs coupled to `pg`.
 */

import type { PoolClient } from 'pg';
import { getActivePool } from '../db/pool';
import { isDatabaseConfigured } from '../db/poolConfig';
import type { JobLock, JobLockHandle, JobLockProvider } from './types';

class PgJobLockHandle implements JobLockHandle {
  constructor(
    private readonly client: PoolClient,
    private readonly jobId: string,
  ) {}

  async release(): Promise<void> {
    try {
      await this.client.query(`SELECT pg_advisory_unlock(hashtextextended($1, 0))`, [`cron:${this.jobId}`]);
    } finally {
      this.client.release();
    }
  }
}

export class PgJobLockProvider implements JobLockProvider {
  async tryAcquire(jobId: string): Promise<JobLock> {
    if (!isDatabaseConfigured()) return 'unlocked';
    const client = await getActivePool().connect();
    try {
      const res = await client.query<{ locked: boolean }>(`SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked`, [
        `cron:${jobId}`,
      ]);
      if (res.rows?.[0]?.locked) return new PgJobLockHandle(client, jobId);
      client.release();
      return 'blocked';
    } catch (e) {
      client.release();
      throw e;
    }
  }
}
