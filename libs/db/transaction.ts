import type { PoolClient, QueryResult } from 'pg';
import { getActivePool, mapPgError } from './pool';
import { incrementQueryCounter } from './queryCounter';
import { observeDbQuery } from '../runtimeMetrics';
import { transactionStorage, type TransactionState } from './transactionContext';

const QUERY_TYPE_PATTERN = /^\s*(select|insert|update|delete|with|create|alter|drop)/i;
const queryTypeOf = (text: string): string => QUERY_TYPE_PATTERN.exec(text)?.[1]?.toLowerCase() ?? 'other';

/**
 * A transaction-scoped query client that mirrors the signature of the
 * module-level `query` / `queryOne` helpers but routes all statements
 * through a single pooled connection inside an explicit transaction.
 */
export interface TxClient {
  query<T>(text: string, params?: Array<unknown>): Promise<T | null>;
  queryOne<T>(text: string, params?: Array<unknown>): Promise<T | null>;
}

const createTxClient = (client: PoolClient): TxClient => ({
  async query<T>(text: string, params?: Array<unknown>): Promise<T | null> {
    incrementQueryCounter(text);
    const startedAt = Date.now();
    let res: QueryResult;
    try {
      res = await client.query(text, params);
      observeDbQuery(queryTypeOf(text), Date.now() - startedAt);
    } catch (e: unknown) {
      throw mapPgError(e);
    }
    return res.rows.length > 0 ? (res.rows as T) : null;
  },

  async queryOne<T>(text: string, params?: Array<unknown>): Promise<T | null> {
    incrementQueryCounter(text);
    const startedAt = Date.now();
    let res: QueryResult;
    try {
      res = await client.query(text, params);
      observeDbQuery(queryTypeOf(text), Date.now() - startedAt);
    } catch (e: unknown) {
      throw mapPgError(e);
    }
    return res.rows.length > 0 ? (res.rows[0] as T) : null;
  },
});

/**
 * Execute `fn` inside a database transaction.
 *
 * - Acquires a dedicated client from the pool.
 * - Issues `BEGIN`, runs `fn`, and calls `COMMIT` on success.
 * - On any thrown error, calls `ROLLBACK` and re-throws.
 * - Always releases the client back to the pool.
 *
 * The transaction's client is propagated through `AsyncLocalStorage`, so
 * **every** `query` / `queryOne` call inside `fn` — in any helper,
 * repository, or use case, whether or not it receives the `TxClient` —
 * runs on the same connection and participates in the transaction.
 * Callers should still prefer the explicit `tx` argument where practical;
 * it keeps transaction scope visible and fails loudly if used after the
 * callback returns.
 *
 * Nested `withTransaction()` calls reuse the enclosing connection and
 * join the outer transaction via `SAVEPOINT` / `RELEASE SAVEPOINT`
 * (partial `ROLLBACK TO SAVEPOINT` on failure).
 *
 * @example
 * ```ts
 * import { withTransaction } from 'libs/db';
 *
 * await withTransaction(async (tx) => {
 *   await tx.query('INSERT INTO "order" ...', [...]);
 *   // Repository calls via query()/queryOne() join this transaction
 *   // automatically — no need to thread `tx` through every signature.
 *   await orderRepository.save(order);
 * });
 * ```
 */
export async function withTransaction<T>(fn: (tx: TxClient) => Promise<T>): Promise<T> {
  const enclosing = transactionStorage.getStore();
  if (enclosing) {
    return withSavepoint(enclosing, fn);
  }

  const pool = getActivePool();
  const client = await pool.connect();

  try {
    incrementQueryCounter('BEGIN');
    await client.query('BEGIN');

    const txState: TransactionState = { client, depth: 0, deferredStatements: [] };
    const result = await transactionStorage.run(txState, () => fn(createTxClient(client)));

    // Flush statements deferred during fn (e.g. outbox inserts queued by
    // `deferStatementInTx`) on the same connection, inside the transaction.
    // A failure here rolls back the business write together with the
    // events — atomicity holds in both directions.
    for (const stmt of txState.deferredStatements) {
      incrementQueryCounter(stmt.text);
      await client.query(stmt.text, stmt.params);
    }

    incrementQueryCounter('COMMIT');
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      incrementQueryCounter('ROLLBACK');
      await client.query('ROLLBACK');
    } catch {
      // Best-effort rollback; the original error is more important
    }
    throw err;
  } finally {
    client.release();
  }
}

let savepointCounter = 0;

/**
 * Nested `withTransaction()` — the callback joins the enclosing
 * transaction on the same connection, isolated by a savepoint. A failure
 * rolls back only the work done inside the nested block; the outer
 * transaction may still commit if it catches the error.
 */
const withSavepoint = async <T>(enclosing: TransactionState, fn: (tx: TxClient) => Promise<T>): Promise<T> => {
  const { client } = enclosing;
  const savepoint = `sp_${++savepointCounter}`;
  // Statements deferred inside this block must not survive its rollback —
  // remember the boundary so the catch path can drop them.
  const deferredBoundary = enclosing.deferredStatements.length;

  incrementQueryCounter(`SAVEPOINT ${savepoint}`);
  await client.query(`SAVEPOINT ${savepoint}`);

  try {
    const nestedState: TransactionState = { client, depth: enclosing.depth + 1, deferredStatements: enclosing.deferredStatements };
    const result = await transactionStorage.run(nestedState, () => fn(createTxClient(client)));
    incrementQueryCounter(`RELEASE SAVEPOINT ${savepoint}`);
    await client.query(`RELEASE SAVEPOINT ${savepoint}`);
    return result;
  } catch (err) {
    enclosing.deferredStatements.length = deferredBoundary;
    try {
      incrementQueryCounter(`ROLLBACK TO SAVEPOINT ${savepoint}`);
      await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
    } catch {
      // The transaction may already be aborted; the outer tx will roll back
    }
    throw err;
  }
};
