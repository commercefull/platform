/**
 * Postgres Outbox Event Provider
 *
 * Durable provider backed by the `platformEventOutbox` table:
 * - publish() inserts a pending row (at-least-once, survives crashes)
 * - subscriber is the claim-based outbox dispatcher (FOR UPDATE SKIP LOCKED,
 *   exponential backoff, dead-letter on max attempts)
 *
 * Inside withTransaction(), publish() defers the insert to the commit
 * boundary on the same connection (deferStatementInTx) — emit() commits
 * atomically with the business write with no extra API.
 */

import { getActivePool } from '../../../db/pool';
import { deferStatementInTx } from '../../../db/transactionContext';
import { startOutboxDispatcher, stopOutboxDispatcher } from './outboxDispatcher';
import { OUTBOX_INSERT_SQL, currentTraceContextParams } from './outboxWriter';
import type { EventTransport } from '../../eventTransport';
import { logger } from '../../../logger';

export function createPostgresTransport(): EventTransport {
  return {
    provider: 'postgres',
    publisher: {
      async publish(payload) {
        const params = [
          payload.type,
          JSON.stringify(payload.data),
          payload.correlationId ?? null,
          payload.source ?? null,
          ...currentTraceContextParams(),
        ];

        // Inside withTransaction(): defer the insert to the commit boundary
        // so the event row commits atomically with the business write.
        // This makes emit() safe even when callers fire-and-forget — a
        // floating emit can never outlive the transaction and auto-commit
        // an outbox row for rolled-back work.
        if (deferStatementInTx(OUTBOX_INSERT_SQL, params)) {
          logger.debug('Event deferred to transaction commit boundary', { type: payload.type, correlationId: payload.correlationId });
          return;
        }

        await getActivePool().query(OUTBOX_INSERT_SQL, params);
        logger.debug('Event published to outbox transport', {
          type: payload.type,
          correlationId: payload.correlationId,
        });
      },
    },
    subscriber: {
      start(dispatch) {
        startOutboxDispatcher(undefined, dispatch);
      },
      stop: () => stopOutboxDispatcher(),
    },
  };
}
