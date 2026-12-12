/* eslint-disable @typescript-eslint/no-unused-vars */
/**
 * Cron Job Scheduler
 * A lightweight background job scheduler that runs directly on the EC2 instance.
 * Uses Node.js setInterval for recurring tasks - no external dependencies like Redis/Bull.
 *
 * For production, these jobs can also be triggered via system crontab on EC2.
 */

import { isDatabaseConfigured } from '../db/poolConfig';
import { query, queryOne } from '../db';
import { AsyncJobQueue } from './asyncJobQueue';
import type { DurableJobRef } from './asyncJobQueue';
import { getActivePool } from '../db/pool';
import type { PoolClient } from 'pg';
import { logger } from '../logger';
import { observeScheduledJob } from '../runtimeMetrics';

/** Spread lock acquisitions so replicas waking on the same tick don't collide (INT-04). */
const LOCK_JITTER_MS = 3_000;
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Try to take a distributed lock for a scheduled job. Returns:
 * - `'unlocked'` — no database configured; run without coordination (single-replica dev/test)
 * - `'blocked'` — another replica holds the job; skip this run
 * - a `PoolClient` — this replica holds the session-level advisory lock; caller must release
 */
const tryAcquireJobLock = async (jobId: string): Promise<PoolClient | 'unlocked' | 'blocked'> => {
  if (!isDatabaseConfigured()) return 'unlocked';
  const client = await getActivePool().connect();
  try {
    const res = await client.query<{ locked: boolean }>(`SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked`, [
      `cron:${jobId}`,
    ]);
    if (res.rows?.[0]?.locked) return client;
    client.release();
    return 'blocked';
  } catch (e) {
    client.release();
    throw e;
  }
};

interface ScheduledJob {
  id: string;
  name: string;
  handler: () => Promise<void>;
  intervalMs: number;
  lastRun?: Date;
  nextRun?: Date;
  isRunning: boolean;
  runCount: number;
  errorCount: number;
  enabled: boolean;
}

interface JobResult {
  jobId: string;
  success: boolean;
  duration: number;
  error?: string;
  timestamp: Date;
}

class CronScheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private jobHistory: JobResult[] = [];
  private maxHistorySize: number = 100;

  constructor() {}

  /**
   * Register a new scheduled job
   */
  registerJob(id: string, name: string, handler: () => Promise<void>, intervalMs: number, startImmediately: boolean = false): void {
    if (this.jobs.has(id)) {
      logger.warn('Job already exists', { id, hint: 'Use updateJob() to modify' });
      return;
    }

    const job: ScheduledJob = {
      id,
      name,
      handler,
      intervalMs,
      isRunning: false,
      runCount: 0,
      errorCount: 0,
      enabled: true,
      nextRun: new Date(Date.now() + intervalMs),
    };

    this.jobs.set(id, job);

    // Start the interval — jittered so multi-replica schedulers don't align (INT-04)
    const interval = setInterval(async () => {
      await sleep(Math.floor(Math.random() * LOCK_JITTER_MS));
      await this.executeJob(id);
    }, intervalMs);
    interval.unref?.();

    this.intervals.set(id, interval);

    logger.info('Registered job', { name, id, intervalSeconds: intervalMs / 1000 });

    // Run immediately if requested
    if (startImmediately) {
      void this.executeJob(id);
    }
  }

  /**
   * Execute a job by ID
   */
  private async executeJob(id: string): Promise<void> {
    const job = this.jobs.get(id);
    if (!job || !job.enabled || job.isRunning) return;

    job.isRunning = true;
    const startTime = Date.now();
    let lockClient: PoolClient | null = null;

    try {
      const lock = await tryAcquireJobLock(id);
      if (lock === 'blocked') {
        logger.debug('Job skipped — held by another replica', { id });
        return;
      }
      if (lock !== 'unlocked') lockClient = lock;

      await job.handler();

      const result: JobResult = {
        jobId: id,
        success: true,
        duration: Date.now() - startTime,
        timestamp: new Date(),
      };

      this.addToHistory(result);
      observeScheduledJob(id, true, result.duration);
      job.runCount++;
      job.lastRun = new Date();
      job.nextRun = new Date(Date.now() + job.intervalMs);
    } catch (error: unknown) {
      const result: JobResult = {
        jobId: id,
        success: false,
        duration: Date.now() - startTime,
        error: (error as Error).message,
        timestamp: new Date(),
      };

      this.addToHistory(result);
      observeScheduledJob(id, false, result.duration);
      job.errorCount++;
      job.lastRun = new Date();
      job.nextRun = new Date(Date.now() + job.intervalMs);
      logger.error('Scheduled job failed', { id, name: job.name, error: result.error });
    } finally {
      job.isRunning = false;
      if (lockClient) {
        try {
          await lockClient.query(`SELECT pg_advisory_unlock(hashtextextended($1, 0))`, [`cron:${id}`]);
        } finally {
          lockClient.release();
        }
      }
    }
  }

  /**
   * Run a job manually (outside of schedule)
   */
  async runJobNow(id: string): Promise<JobResult | null> {
    const job = this.jobs.get(id);
    if (!job) {
      return null;
    }

    if (job.isRunning) {
      logger.warn('Job already running', { id });
      return null;
    }

    await this.executeJob(id);
    return this.jobHistory.findLast(h => h.jobId === id) || null;
  }

  /**
   * Enable/disable a job
   */
  setJobEnabled(id: string, enabled: boolean): void {
    const job = this.jobs.get(id);
    if (job) {
      job.enabled = enabled;
    }
  }

  /**
   * Remove a job
   */
  removeJob(id: string): void {
    const interval = this.intervals.get(id);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(id);
    }
    this.jobs.delete(id);
  }

  /**
   * Get all registered jobs
   */
  getJobs(): ScheduledJob[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(id: string): ScheduledJob | undefined {
    return this.jobs.get(id);
  }

  /**
   * Get job execution history
   */
  getHistory(jobId?: string, limit: number = 20): JobResult[] {
    let history = this.jobHistory;
    if (jobId) {
      history = history.filter(h => h.jobId === jobId);
    }
    return history.slice(-limit);
  }

  /**
   * Get scheduler statistics
   */
  getStats(): {
    totalJobs: number;
    activeJobs: number;
    runningJobs: number;
    totalRuns: number;
    totalErrors: number;
  } {
    const jobs = Array.from(this.jobs.values());
    return {
      totalJobs: jobs.length,
      activeJobs: jobs.filter(j => j.enabled).length,
      runningJobs: jobs.filter(j => j.isRunning).length,
      totalRuns: jobs.reduce((sum, j) => sum + j.runCount, 0),
      totalErrors: jobs.reduce((sum, j) => sum + j.errorCount, 0),
    };
  }

  /**
   * Stop all jobs and shutdown scheduler
   */
  shutdown(): void {
    Array.from(this.intervals.entries()).forEach(([_id, interval]) => {
      clearInterval(interval);
    });
    this.intervals.clear();
    this.jobs.clear();
    // Best-effort drain of in-flight async jobs before process exit (INT-04).
    void asyncJobQueue.shutdown();
  }

  private addToHistory(result: JobResult): void {
    this.jobHistory.push(result);
    // Keep history size manageable
    if (this.jobHistory.length > this.maxHistorySize) {
      this.jobHistory = this.jobHistory.slice(-this.maxHistorySize);
    }
  }
}

// Export singleton instance
export const cronScheduler = new CronScheduler();

/** Time intervals in milliseconds — for scheduled job definitions. */
export const MINUTES = 60 * 1000;
export const HOURS = 60 * MINUTES;

/**
 * Module-owned scheduled job definition.
 * Each module declares its recurring jobs in `scheduledJobs.ts`;
 * boot registers them via `cronScheduler.registerJob`.
 */
export interface ScheduledJobDefinition {
  id: string;
  name: string;
  handler: () => Promise<void>;
  intervalMs: number;
  startImmediately?: boolean;
}

/**
 * Job data interfaces (for compatibility with existing code)
 */
export interface EmailJobData {
  to: string;
  subject: string;
  template: string;
  data: Record<string, unknown>;
  priority?: 'low' | 'normal' | 'high';
}

export interface ReportJobData {
  reportType: 'sales' | 'inventory' | 'orders' | 'customers';
  dateRange: {
    start: string;
    end: string;
  };
  format: 'pdf' | 'csv' | 'xlsx';
  filters?: Record<string, unknown>;
  recipientEmail: string;
}

export interface NotificationJobData {
  userId?: string;
  userType?: 'customer' | 'organization' | 'admin';
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  channels?: ('email' | 'sms' | 'push' | 'in_app')[];
  /** Resolve the recipient user by email when userId is not known (e.g. report delivery). */
  recipientEmail?: string;
}

/**
 * Simple in-memory job queue for one-off async tasks
 * Use this for tasks that need to run asynchronously but not on a schedule
 */
const asyncJobQueue = new AsyncJobQueue();

/** INT-04: re-enqueue durable jobs left pending/running by a restart. Call after all creators are registered. */
export function recoverDurableJobs(): Promise<number> {
  const handlers: Record<string, (data: never) => Promise<void>> = {
    email: async d => {
      if (emailCreator) await emailCreator(d as unknown as EmailJobData);
    },
    report: async d => {
      if (reportCreator) await reportCreator(d as unknown as ReportJobData);
    },
    notification: async d => {
      if (notificationCreator) await notificationCreator(d as unknown as NotificationJobData);
    },
  };
  return asyncJobQueue.recover(handlers);
}

// ── Job handler registration (dependency injection) ──────────────
// Modules are wired at boot via setNotificationCreator / setEmailCreator / setReportCreator.
// This keeps libs/ free of module imports.

type NotificationCreator = (data: NotificationJobData) => Promise<void>;
type EmailCreator = (data: EmailJobData) => Promise<void>;
type ReportCreator = (data: ReportJobData) => Promise<void>;

let notificationCreator: NotificationCreator | null = null;
let emailCreator: EmailCreator | null = null;
let reportCreator: ReportCreator | null = null;

export function setNotificationCreator(fn: NotificationCreator): void {
  notificationCreator = fn;
}

export function setEmailCreator(fn: EmailCreator): void {
  emailCreator = fn;
}

export function setReportCreator(fn: ReportCreator): void {
  reportCreator = fn;
}

/**
 * Job scheduler utilities (compatible API with previous Bull-based implementation)
 */
export class JobScheduler {
  static async scheduleEmail(data: EmailJobData, _delay?: number): Promise<void> {
    await asyncJobQueue.add(
      async () => {
        if (emailCreator) {
          await emailCreator(data);
        } else {
          logger.warn('[JobScheduler.scheduleEmail] no email creator registered');
        }
      },
      5,
      _delay ?? 0,
      { kind: 'email', data },
    );
  }

  static async scheduleReport(data: ReportJobData): Promise<void> {
    await asyncJobQueue.add(
      async () => {
        if (reportCreator) {
          await reportCreator(data);
        } else {
          logger.warn('[JobScheduler.scheduleReport] no report creator registered');
        }
      },
      5,
      0,
      { kind: 'report', data },
    );
  }

  static async scheduleNotification(data: NotificationJobData): Promise<void> {
    await asyncJobQueue.add(
      async () => {
        if (notificationCreator) {
          await notificationCreator(data);
        } else {
          logger.warn('[JobScheduler.scheduleNotification] no notification creator registered');
        }
      },
      5,
      0,
      { kind: 'notification', data },
    );
  }
}

/**
 * Get queue stats (compatible API)
 */
const getQueueStats = async (): Promise<{
  scheduled: ReturnType<typeof cronScheduler.getStats>;
  async: { queueSize: number; activeJobs: number };
}> => {
  return {
    scheduled: cronScheduler.getStats(),
    async: {
      queueSize: asyncJobQueue.getQueueSize(),
      activeJobs: asyncJobQueue.getActiveJobs(),
    },
  };
};
