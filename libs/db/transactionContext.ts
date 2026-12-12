import { AsyncLocalStorage } from 'node:async_hooks';
import type { PoolClient } from 'pg';

/**
 * A statement queued to run on the transaction's connection immediately
 * before COMMIT — see `deferStatementInTx`.
 */
interface DeferredStatement {
  text: string;
  params?: unknown[];
}

/**
 * State propagated through `AsyncLocalStorage` while a `withTransaction()`
 * callback is running. It carries the dedicated pool client so that every
 * database helper in the same async call tree (`query`, `queryOne`, nested
 * `withTransaction`) executes on the same physical connection — making the
 * entire call tree atomic, including call sites that never receive the
 * `TxClient` argument.
 */
export interface TransactionState {
  client: PoolClient;
  depth: number;
  /**
   * Statements deferred to the commit boundary. Shared by reference across
   * nested savepoint scopes so `withSavepoint` can discard entries queued
   * by a block that rolled back.
   */
  deferredStatements: DeferredStatement[];
}

export const transactionStorage = new AsyncLocalStorage<TransactionState>();

/**
 * The dedicated client of the enclosing transaction, or `undefined` when
 * the current async context is not inside `withTransaction()`.
 */
export const getTransactionClient = (): PoolClient | undefined => transactionStorage.getStore()?.client;

/**
 * Queue a statement to run on the transaction's connection just before
 * COMMIT, in push order. Returns `false` when no transaction is active.
 *
 * Used by the event outbox so `eventBus.emit()` inside `withTransaction()`
 * commits atomically with the business write — safely even when the emit
 * is not awaited (a floating emit can never outlive the transaction and
 * auto-commit on the released connection).
 */
export const deferStatementInTx = (text: string, params?: unknown[]): boolean => {
  const state = transactionStorage.getStore();
  if (!state) return false;
  state.deferredStatements.push({ text, params });
  return true;
};
