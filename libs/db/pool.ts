/* eslint-disable @typescript-eslint/no-unused-vars */
import PG from 'pg';
import { getTestDbName } from './testDbContext';
import { getTransactionClient } from './transactionContext';
import { incrementQueryCounter } from './queryCounter';
import { observeDbQuery } from '../runtimeMetrics';
import { ConflictError, BadRequestError, InternalServerError } from '../errors';
import { logger } from '../logger';
import { resolvePoolConfig } from './poolConfig';

const isTestEnv = process.env.JEST_WORKER_ID !== undefined || process.env.NODE_ENV === 'test';

// Return PostgreSQL bigint (OID 20) as JS numbers instead of strings.
// Money columns are integer cents and aggregate results (COUNT/SUM/AVG over
// them) fit comfortably within Number.MAX_SAFE_INTEGER. Type parsers are
// global to the `pg` driver, so this covers test pools as well.
PG.types.setTypeParser(20, (val: string) => (val === null ? val : Number(val)));

export const pool = isTestEnv ? (null as unknown as PG.Pool) : new PG.Pool(resolvePoolConfig());

// Prevent idle client errors (failover, DB restart, network reset) from crashing the process
if (pool) {
  pool.on('error', (err: Error) => {
    logger.error('Unexpected idle PostgreSQL client error', { error: err.message });
  });
}

// Cache of per-database pools for test isolation
const testPools = new Map<string, PG.Pool>();

const getTestPool = (database: string): PG.Pool => {
  let p = testPools.get(database);
  if (!p) {
    p = new PG.Pool({
      port: parseInt(process.env.POSTGRES_PORT || '', 10),
      host: process.env.POSTGRES_HOST,
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database,
      max: 10,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 2000,
    });
    // Swallow pool-level errors so the server doesn't crash when
    // a test DB is dropped (connections get killed by DROP DATABASE FORCE)
    p.on('error', (_err: Error) => {
      // Pool error — likely a killed connection during test DB teardown
    });
    testPools.set(database, p);
  }
  return p;
};

export const getActivePool = (): PG.Pool => {
  const testDb = getTestDbName();
  if (testDb) {
    return getTestPool(testDb);
  }
  return pool;
};

export const getPoolStats = (): { total: number; idle: number; waiting: number } => {
  const activePool = getActivePool();
  return { total: activePool.totalCount, idle: activePool.idleCount, waiting: activePool.waitingCount };
};

export const closeDatabasePool = async (): Promise<void> => {
  if (!isTestEnv) await pool.end();
};

export const closeAllTestPools = async (): Promise<void> => {
  const entries = [...testPools.entries()];
  testPools.clear();
  for (const [, p] of entries) {
    await p.end().catch(() => {});
  }
};

const closeTestPool = async (database: string): Promise<void> => {
  const p = testPools.get(database);
  if (p) {
    testPools.delete(database);
    await p.end().catch(() => {});
  }
};

/**
 * Map a PostgreSQL error (from `pg`) to an `AppError` subclass so the
 * error middleware returns the correct status and structured body.
 *
 * Client-influenceable integrity violations keep their 4xx semantics:
 *
 * - 23505 unique_violation     → 409 ConflictError
 * - 23503 foreign_key_violation → 409 ConflictError (referenced row missing/in use)
 * - 22P02 invalid_text_representation → 400 BadRequestError (e.g. malformed UUID)
 * - 22001 string_data_right_truncation → 400 BadRequestError (field too long)
 *
 * Everything else is a defect in our SQL, schema, or seed data — those
 * are 500s so they surface as unexpected errors instead of masquerading
 * as expected client input:
 *
 * - 23502 not_null_violation   → 500 (our INSERT omitted a required value)
 * - 23514 check_violation      → 500 (a value validation should have rejected)
 * - 42601 syntax_error / 42P01 undefined_table / 42703 undefined_column /
 *   42702 ambiguous_column / 42883 undefined_function / 42P02 undefined_parameter /
 *   42804 datatype_mismatch  → 500
 * - everything else           → generic Error → 500
 */
export function mapPgError(e: unknown): Error {
  const pgErr = e as { code?: string; message?: string; constraint?: string };
  const code = pgErr.code;
  const msg = pgErr.message ?? (e as Error).message;

  switch (code) {
    case '23505':
      return new ConflictError('Resource already exists', { cause: e });
    case '23503':
      return new ConflictError('Referenced resource does not exist or is in use', { cause: e });
    case '22P02':
      // A-18: never echo raw pg error text (it leaks SQL/type internals) —
      // the detail stays available via `cause` for server-side logs.
      return new BadRequestError('Invalid input format', { cause: e });
    case '22001':
      return new BadRequestError('Value too long for field', { cause: e });
    case '23502':
    case '23514':
    case '42601':
    case '42P01':
    case '42P02':
    case '42702':
    case '42703':
    case '42804':
    case '42883':
      return new InternalServerError('Database error', { details: { pgCode: code, message: msg }, cause: e });
    default:
      return new Error(`Query failed: ${msg}`, { cause: e });
  }
}

const QUERY_TYPE_PATTERN = /^\s*(select|insert|update|delete|with|create|alter|drop)/i;

const queryTypeOf = (text: string): string => QUERY_TYPE_PATTERN.exec(text)?.[1]?.toLowerCase() ?? 'other';

export const query = async <T>(text: string, params?: Array<unknown>): Promise<T | null> => {
  let res: PG.QueryResult;

  try {
    // Inside `withTransaction()`, run on the dedicated transaction client
    // so the statement participates in the transaction (INT-01).
    const target = getTransactionClient() ?? getActivePool();
    incrementQueryCounter(text);
    const startedAt = Date.now();
    if (params !== undefined) {
      res = await target.query(text, params);
    } else {
      res = await target.query(text);
    }
    observeDbQuery(queryTypeOf(text), Date.now() - startedAt);
  } catch (e: unknown) {
    throw mapPgError(e);
  }

  if (res.rows.length > 0) {
    return res.rows as unknown as T;
  }

  return null;
};

export const queryOne = async <T>(text: string, params: Array<unknown>): Promise<T | null> => {
  let res: PG.QueryResult;

  try {
    const target = getTransactionClient() ?? getActivePool();
    incrementQueryCounter(text);
    const startedAt = Date.now();
    res = await target.query(text, params);
    observeDbQuery(queryTypeOf(text), Date.now() - startedAt);
  } catch (e: unknown) {
    throw mapPgError(e);
  }

  if (res.rows.length === 1) {
    return res.rows[0] as unknown as T;
  }

  return null;
};
