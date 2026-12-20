/**
 * Cron Job Scheduler
 * A lightweight background job scheduler that runs directly on the EC2 instance.
 * Uses Node.js setInterval for recurring tasks - no external dependencies like Redis/Bull.
 *
 * For production, these jobs can also be triggered via system crontab on EC2.
 */

import { PgJobLockProvider } from './pgJobLock';
import { shutdownJobQueue } from './jobQueue';
import { logger } from '../logger';
import { observeScheduledJob } from '../runtimeMetrics';
import type {
  JobLockHandle,
  JobLockProvider,
  JobResult,
  JobSchedulerPort,
  ScheduledJobStatus,
  SchedulerStats,
} from './types';

export type { ScheduledJobDefinition } from './types';

/** Spread lock acquisitions so replicas waking on the same tick don't collide (INT-04). */
const LOCK_JITTER_MS = 3_000;
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

interface ScheduledJob extends ScheduledJobStatus {
  handler: () => Promise<void>;
}

export class CronScheduler implements JobSchedulerPort {
  private jobs: Map<string, ScheduledJob> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private jobHistory: JobResult[] = [];
  private maxHistorySize: number = 100;

  constructor(private readonly lockProvider: JobLockProvider = new PgJobLockProvider()) {}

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
    let lockHandle: JobLockHandle | null = null;

    try {
      const lock = await this.lockProvider.tryAcquire(id);
      if (lock === 'blocked') {
        logger.debug('Job skipped — held by another replica', { id });
        return;
      }
      if (lock !== 'unlocked') lockHandle = lock;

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
      if (lockHandle) await lockHandle.release();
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
  getJobs(): ScheduledJobStatus[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(id: string): ScheduledJobStatus | undefined {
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
  getStats(): SchedulerStats {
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
    for (const interval of this.intervals.values()) {
      clearInterval(interval);
    }
    this.intervals.clear();
    this.jobs.clear();
    // Best-effort drain of in-flight async jobs before process exit (INT-04).
    void shutdownJobQueue();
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
export const cronScheduler: JobSchedulerPort = new CronScheduler();

/** Time intervals in milliseconds — for scheduled job definitions. */
export const MINUTES = 60 * 1000;
export const HOURS = 60 * MINUTES;
