import EventEmitter from 'events';
import { randomUUID } from 'crypto';
import { logger } from '../logger';
import { getCorrelationId, runWithCorrelationId } from '../correlationId';
import { getEventPublisher, setEventDispatch, getEventTransportProvider } from './transportRegistry';
import { query } from '../db';
import { isDatabaseConfigured } from '../db/poolConfig';

export type { EventType, EventPayload } from './eventTypes';
import type { EventType, EventPayload, EventHandler } from './eventTypes';

class EventBus {
  private emitter: EventEmitter;
  private handlers: Map<EventType, EventHandler[]> = new Map();

  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(100);
    // Default (memory) publisher: in-process dispatch with error boundaries.
    // initEventTransport() may replace this with a durable/cloud transport.
    setEventDispatch(this.dispatch.bind(this));
  }

  /**
   * Emit an event through the configured transport.
   * With the default memory provider this dispatches to registered handlers
   * in-process; other providers persist/publish for their subscriber to
   * deliver to dispatch().
   */
  emit(type: EventType, data: unknown, correlationId?: string, source?: string): Promise<void> {
    const payload: EventPayload = {
      type,
      data,
      timestamp: new Date(),
      correlationId: correlationId ?? getCorrelationId(),
      source,
      eventId: randomUUID(),
    };

    logger.debug('Event emitted', { type, correlationId: payload.correlationId, source });

    // Attach the logging .catch() directly to the returned promise so
    // fire-and-forget callers cannot trigger unhandledRejection → shutdown,
    // while awaiting callers still observe the rejection.
    const published = Promise.resolve().then(() => getEventPublisher().publish(payload));
    published.catch((err: unknown) => {
      logger.error('Event publish failed', {
        type,
        correlationId: payload.correlationId,
        source,
        error: (err as Error).message,
        stack: (err as Error).stack,
      });
    });
    return published;
  }

  /**
   * Dispatch a received event payload to registered handlers.
   *
   * Used by every provider's subscriber (postgres outbox loop, cloud
   * receive loops, memory fallback). Unlike emit(), this does NOT publish —
   * it invokes handlers directly with per-handler error boundaries. If any
   * handler throws, the error is re-thrown so the provider can retry/nack.
   */
  async dispatch(payload: EventPayload): Promise<void> {
    // Restore the originating request's correlation context so handler logs
    // and any re-emitted events stay on the same trace.
    await runWithCorrelationId(payload.correlationId, async () => {
      const { type } = payload;

      logger.debug('Dispatching event', { type, correlationId: payload.correlationId });

      const errors: Error[] = [];
      // Per-handler idempotency (INT-02): a redelivered event re-runs only the
      // handlers that failed last time — processedEvent rows record success
      // per (eventId, handlerName). Fail-open: a missing/migrated table or DB
      // blip degrades to at-least-once rather than dropping deliveries.
      const provider = getEventTransportProvider();
      const dedupeEnabled = Boolean(payload.eventId) && isDatabaseConfigured() && provider !== undefined && provider !== 'memory';
      const alreadyProcessed = async (handlerName: string): Promise<boolean> => {
        if (!dedupeEnabled) return false;
        try {
          const rows = await query<{ processedEventId: string }[]>(
            `SELECT "processedEventId" FROM "processedEvent" WHERE "eventId" = $1 AND "handlerName" = $2`,
            [payload.eventId, handlerName],
          );
          return Boolean(rows?.length);
        } catch {
          return false;
        }
      };
      const markProcessed = async (handlerName: string): Promise<void> => {
        if (!dedupeEnabled) return;
        await query(`INSERT INTO "processedEvent" ("eventId", "handlerName") VALUES ($1, $2) ON CONFLICT DO NOTHING`, [
          payload.eventId,
          handlerName,
        ]).catch(err => logger.error('Failed to record processed event', { type, handlerName, error: (err as Error).message }));
      };

      let handlerIndex = 0;
      const runHandler = async (handler: EventHandler) => {
        const handlerName = handler.name || `handler:${type}:${handlerIndex++}`;
        try {
          if (await alreadyProcessed(handlerName)) {
            logger.debug('Skipping already-processed handler', { type, handlerName, correlationId: payload.correlationId });
            return;
          }
          await handler(payload);
          await markProcessed(handlerName);
        } catch (err: unknown) {
          logger.error('Event handler error (boundary caught)', {
            type,
            handlerName,
            correlationId: payload.correlationId,
            error: (err as Error).message,
            stack: (err as Error).stack,
          });
          errors.push(err as Error);
        }
      };

      // EventEmitter listeners (on()/wildcard) — awaited with the same error
      // boundary so async listeners can't float a rejection into
      // unhandledRejection → shutdown.
      for (const listener of this.emitter.listeners(type)) {
        await runHandler(listener as EventHandler);
      }
      for (const listener of this.emitter.listeners('*')) {
        await runHandler(listener as EventHandler);
      }

      // Registered handlers — collect errors instead of swallowing.
      for (const handler of this.handlers.get(type) || []) {
        await runHandler(handler);
      }

      // If any handler failed, re-throw so the subscriber can retry/nack
      if (errors.length > 0) {
        throw new Error(
          `Event dispatch failed for ${type}: ${errors.length} handler(s) failed. First error: ${errors[0]?.message ?? 'unknown error'}`,
        );
      }
    });
  }

  /** @deprecated Use dispatch() — provider-neutral name. */
  dispatchFromOutbox(payload: EventPayload): Promise<void> {
    return this.dispatch(payload);
  }

  /**
   * Register an event handler
   */
  on(type: EventType | '*', handler: EventHandler): void {
    this.emitter.on(type, handler);
  }

  /**
   * Remove an event handler
   */
  off(type: EventType | '*', handler: EventHandler): void {
    this.emitter.off(type, handler);
  }

  /**
   * Register a typed event handler
   */
  registerHandler(type: EventType, handler: EventHandler): void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    this.handlers.get(type)!.push(handler);
  }

  /**
   * Unregister a typed event handler
   */
  unregisterHandler(type: EventType, handler: EventHandler): void {
    const handlers = this.handlers.get(type);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * Get all registered event types
   */
  getRegisteredTypes(): EventType[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Get handler count for an event type
   */
  getHandlerCount(type: EventType): number {
    return this.handlers.get(type)?.length || 0;
  }
}

export const eventBus = new EventBus();
