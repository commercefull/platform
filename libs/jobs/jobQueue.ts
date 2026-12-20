/**
 * Job Queue — generic typed job-kind registry over the shared JobQueue port.
 *
 * Producers call `enqueueJob(kind, data)`; owning modules register handlers via
 * `registerJobHandler` at composition time (boot/scheduledJobs.ts). Kind →
 * payload typing comes from `JobPayloads` in ./types; modules may extend that
 * map via declaration merging for module-owned kinds.
 */

import { AsyncJobQueue } from './asyncJobQueue';
import { logger } from '../logger';
import type { JobKind, JobKindHandler, JobPayloads, JobQueue } from './types';

const queue: JobQueue = new AsyncJobQueue();
const kindHandlers = new Map<string, JobKindHandler<unknown>>();

type PayloadFor<K extends JobKind> = K extends keyof JobPayloads ? JobPayloads[K] : unknown;

/** Register the handler for a job kind. Owning modules call this at boot. */
export function registerJobHandler<K extends JobKind>(kind: K, handler: JobKindHandler<PayloadFor<K>>): void {
  kindHandlers.set(kind, handler as JobKindHandler<unknown>);
}

/** Enqueue one-off async work. Durable: persisted to "backgroundJob" before running. */
export async function enqueueJob<K extends JobKind>(
  kind: K,
  data: PayloadFor<K>,
  options: { priority?: number; delayMs?: number } = {},
): Promise<void> {
  await queue.add(
    async () => {
      const handler = kindHandlers.get(kind);
      if (!handler) {
        logger.warn('Job enqueued with no registered handler', { kind });
        return;
      }
      await handler(data);
    },
    options.priority ?? 5,
    options.delayMs ?? 0,
    { kind, data },
  );
}

/** INT-04: re-enqueue durable jobs left pending/running by a restart. Call after all handlers are registered. */
export function recoverDurableJobs(): Promise<number> {
  const handlers: Record<string, JobKindHandler<never>> = {};
  for (const [kind, handler] of kindHandlers) {
    handlers[kind] = handler as JobKindHandler<never>;
  }
  return queue.recover(handlers);
}

export function getJobQueueStats(): { queueSize: number; activeJobs: number } {
  return { queueSize: queue.getQueueSize(), activeJobs: queue.getActiveJobs() };
}

/** Best-effort drain of in-flight async jobs before process exit. */
export function shutdownJobQueue(): Promise<void> {
  return queue.shutdown();
}
