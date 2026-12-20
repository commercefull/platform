/**
 * Job System Types — ports and payload contracts.
 *
 * Ports (JobQueue, JobLockProvider, JobSchedulerPort) define the seams; the
 * concrete Postgres/in-process implementations live in sibling files:
 * - AsyncJobQueue     — in-process FIFO queue with Postgres-backed durability
 * - PgJobLockProvider — Postgres advisory locks for multi-replica cron
 * - CronScheduler     — setInterval scheduler implementing JobSchedulerPort
 *
 * Payload contracts (EmailJobData, ReportJobData, NotificationJobData) are the
 * published language producers and handlers share. Modules can extend
 * JobPayloads via declaration merging for module-owned job kinds.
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

/** Kind → payload map. Extend via declaration merging for module-owned kinds. */
export interface JobPayloads {
  email: EmailJobData;
  report: ReportJobData;
  notification: NotificationJobData;
}

export type JobKind = keyof JobPayloads | (string & {});

export type JobKindHandler<T = unknown> = (data: T) => Promise<void>;

/** Durable enqueue metadata — persisted to "backgroundJob" before the job runs. */
export interface DurableJobRef {
  kind: JobKind;
  data: unknown;
  rowId?: string;
}

/**
 * Async job queue port — enqueue one-off work, optionally durable.
 * The default implementation (AsyncJobQueue) is an in-process FIFO queue
 * with Postgres-backed durability; a BullMQ/SQS adapter can implement the
 * same port without touching producers.
 */
export interface JobQueue {
  add(handler: () => Promise<void>, priority?: number, delayMs?: number, durable?: DurableJobRef): Promise<string>;
  /** Re-enqueue durable jobs left pending/running by a restart. */
  recover(handlers: Record<string, JobKindHandler<never>>): Promise<number>;
  /** Stop accepting work and drain in-flight jobs (bounded). */
  shutdown(): Promise<void>;
  getQueueSize(): number;
  getActiveJobs(): number;
}

/** Distributed lock port — coordinates cron ticks across replicas. */
export interface JobLockHandle {
  release(): Promise<void>;
}

export type JobLock = JobLockHandle | 'unlocked' | 'blocked';

export interface JobLockProvider {
  /**
   * Try to take a distributed lock for a scheduled job. Returns:
   * - `'unlocked'` — no coordination available; run without it (single-replica dev/test)
   * - `'blocked'` — another replica holds the job; skip this run
   * - a JobLockHandle — this replica holds the lock; caller must release
   */
  tryAcquire(jobId: string): Promise<JobLock>;
}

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

export interface JobResult {
  jobId: string;
  success: boolean;
  duration: number;
  error?: string;
  timestamp: Date;
}

export interface ScheduledJobStatus {
  id: string;
  name: string;
  intervalMs: number;
  lastRun?: Date;
  nextRun?: Date;
  isRunning: boolean;
  runCount: number;
  errorCount: number;
  enabled: boolean;
}

export interface SchedulerStats {
  totalJobs: number;
  activeJobs: number;
  runningJobs: number;
  totalRuns: number;
  totalErrors: number;
}

/** Cron scheduler port — recurring jobs with optional distributed locking. */
export interface JobSchedulerPort {
  registerJob(id: string, name: string, handler: () => Promise<void>, intervalMs: number, startImmediately?: boolean): void;
  runJobNow(id: string): Promise<JobResult | null>;
  setJobEnabled(id: string, enabled: boolean): void;
  removeJob(id: string): void;
  getJobs(): ScheduledJobStatus[];
  getJob(id: string): ScheduledJobStatus | undefined;
  getHistory(jobId?: string, limit?: number): JobResult[];
  getStats(): SchedulerStats;
  shutdown(): void;
}
