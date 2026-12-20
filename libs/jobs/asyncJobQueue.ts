/**
 * AsyncJobQueue — in-process FIFO queue with durable Postgres backing (INT-04).
 *
 * Durable jobs are written to "backgroundJob" BEFORE enqueueing; status transitions
 * (pending → running → completed/failed) are tracked so a boot-time `recover()` sweep
 * can re-enqueue everything a restart left behind.
 */

import { query, queryOne } from '../db';
import { isDatabaseConfigured } from '../db/poolConfig';
import { logger } from '../logger';
import type { DurableJobRef, JobKindHandler, JobQueue } from './types';

export type { DurableJobRef } from './types';

/** Pending-job cap — an unbounded queue OOMs the replica under producer bursts (INT-04). */
const ASYNC_QUEUE_MAX_SIZE = 1_000;
/** Upper bound on waiting for in-flight jobs during shutdown drain. */
const ASYNC_QUEUE_DRAIN_TIMEOUT_MS = 10_000;

export class AsyncJobQueue implements JobQueue {
  private queue: Array<{ id: string; handler: () => Promise<void>; priority: number; durable?: DurableJobRef }> = [];
  private processing: boolean = false;
  private concurrency: number = 3;
  private activeJobs: number = 0;
  private drainResolvers: Array<() => void> = [];
  private delayTimers: Set<NodeJS.Timeout> = new Set();

  /** Persist a durable job row (best-effort — keeps the job in-memory if the DB is unavailable). */
  private async persist(durable: DurableJobRef, delayMs: number): Promise<void> {
    if (!isDatabaseConfigured()) return;
    try {
      const rows = await queryOne<{ jobId: string }>(
        `INSERT INTO "backgroundJob" ("kind", "payload", "status", "scheduledAt")
         VALUES ($1, $2, 'pending', now() + ($3 || ' milliseconds')::interval) RETURNING "jobId"`,
        [durable.kind, JSON.stringify(durable.data ?? {}), String(Math.max(0, Math.round(delayMs)))],
      );
      durable.rowId = rows?.jobId;
    } catch (err) {
      logger.error('Durable job persist failed — job stays in-memory only', { kind: durable.kind, error: err });
    }
  }

  private async transition(durable: DurableJobRef | undefined, sql: string, extra: unknown[] = []): Promise<void> {
    if (!durable?.rowId) return;
    try {
      await query(sql, [durable.rowId, ...extra]);
    } catch (err) {
      logger.error('Durable job status update failed', { rowId: durable.rowId, error: err });
    }
  }

  async add(handler: () => Promise<void>, priority: number = 5, delayMs: number = 0, durable?: DurableJobRef): Promise<string> {
    const id = `job-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    // Skip persist when recovering an existing durable row (rowId already set)
    // so restarts never duplicate rows and strand the original as 'pending'.
    if (durable && !durable.rowId) await this.persist(durable, delayMs);
    if (delayMs > 0) {
      const timer = setTimeout(() => {
        this.delayTimers.delete(timer);
        this.enqueue(id, handler, priority, durable);
      }, delayMs);
      timer.unref?.();
      this.delayTimers.add(timer);
      return id;
    }
    this.enqueue(id, handler, priority, durable);
    return id;
  }

  private enqueue(id: string, handler: () => Promise<void>, priority: number, durable?: DurableJobRef): void {
    if (this.queue.length >= ASYNC_QUEUE_MAX_SIZE) {
      logger.error('Async job dropped — queue full', { id, queueSize: this.queue.length, maxSize: ASYNC_QUEUE_MAX_SIZE });
      return;
    }
    this.queue.push({ id, handler, priority, durable });
    this.queue.sort((a, b) => b.priority - a.priority); // Higher priority first
    void this.process();
  }

  private async process(): Promise<void> {
    if (this.processing || this.activeJobs >= this.concurrency) return;

    this.processing = true;

    while (this.queue.length > 0 && this.activeJobs < this.concurrency) {
      const job = this.queue.shift();
      if (!job) break;

      this.activeJobs++;
      void this.transition(
        job.durable,
        `UPDATE "backgroundJob" SET "status" = 'running', "attempts" = "attempts" + 1, "startedAt" = now(), "updatedAt" = now() WHERE "jobId" = $1`,
      );
      job
        .handler()
        .then(() =>
          this.transition(
            job.durable,
            `UPDATE "backgroundJob" SET "status" = 'completed', "finishedAt" = now(), "updatedAt" = now() WHERE "jobId" = $1`,
          ),
        )
        .catch(err => {
          logger.error('Job failed', { id: job.id, error: err });
          return this.transition(
            job.durable,
            `UPDATE "backgroundJob" SET "status" = 'failed', "lastError" = $2, "finishedAt" = now(), "updatedAt" = now() WHERE "jobId" = $1`,
            [String(err instanceof Error ? err.message : err).slice(0, 2000)],
          );
        })
        .finally(() => {
          this.activeJobs--;
          if (this.activeJobs === 0 && this.drainResolvers.length > 0) {
            this.drainResolvers.splice(0).forEach(resolve => resolve());
          }
          void this.process();
        });
    }

    this.processing = false;
  }

  /** INT-04: re-enqueue durable jobs still pending or stuck 'running' after a crash. */
  async recover(kindHandlers: Record<string, JobKindHandler<never>>): Promise<number> {
    if (!isDatabaseConfigured()) return 0;
    const rows = await query<
      Array<{
        jobId: string;
        kind: string;
        payload: unknown;
        priority: number;
        scheduledAt: Date;
      }>
    >(
      `SELECT "jobId", "kind", "payload", "priority", "scheduledAt"
       FROM "backgroundJob"
       WHERE "status" = 'pending'
          OR ("status" = 'running' AND "updatedAt" < now() - interval '10 minutes')
       ORDER BY "scheduledAt" ASC`,
    );
    let requeued = 0;
    for (const row of rows ?? []) {
      const mk = kindHandlers[row.kind];
      if (!mk) {
        await query(
          `UPDATE "backgroundJob" SET "status" = 'failed', "lastError" = 'unknown kind at recovery', "updatedAt" = now() WHERE "jobId" = $1`,
          [row.jobId],
        );
        continue;
      }
      const durable: DurableJobRef = { kind: row.kind, data: row.payload, rowId: row.jobId };
      const delay = Math.max(0, new Date(row.scheduledAt).getTime() - Date.now());
      const data = row.payload;
      await this.add(
        async () => {
          await mk(data as never);
        },
        row.priority,
        delay,
        durable,
      );
      requeued++;
    }
    if (requeued) logger.info('Durable jobs recovered', { requeued });
    return requeued;
  }

  /** Best-effort drain: stop accepting work, wait for in-flight jobs (bounded). */
  async shutdown(): Promise<void> {
    for (const timer of this.delayTimers) clearTimeout(timer);
    this.delayTimers.clear();
    this.queue = [];
    if (this.activeJobs === 0) return;
    await new Promise<void>(resolve => {
      this.drainResolvers.push(resolve);
      setTimeout(resolve, ASYNC_QUEUE_DRAIN_TIMEOUT_MS).unref?.();
    });
  }

  getQueueSize(): number {
    return this.queue.length;
  }

  getActiveJobs(): number {
    return this.activeJobs;
  }
}
