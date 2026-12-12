import { monitorEventLoopDelay } from 'perf_hooks';

const durationBuckets = [25, 50, 100, 250, 500, 1_000, 2_500, 5_000];
const dbDurationBuckets = [1, 5, 10, 25, 50, 100, 250, 500, 1_000];
const HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

const requests = new Map<string, number>();
const errors = new Map<string, number>();
const durations = new Map<string, number[]>();
const durationSums = new Map<string, number>();
const dbDurations = new Map<string, number[]>();
const dbDurationSums = new Map<string, number>();
const dbDurationCounts = new Map<string, number>();
const cacheOperations = new Map<string, number>();
const scheduledJobs = new Map<string, { success: number; failure: number; durationMs: number }>();
// Under Jest every test file loads this module inside a fresh vm sandbox; an
// enabled native histogram would retain that sandbox context for the life of
// the worker, so tests get a no-op shim (metrics tests still see the series).
const eventLoopDelay = process.env.JEST_WORKER_ID
  ? { enable: () => {}, reset: () => {}, percentile: (_percentile: number) => NaN }
  : monitorEventLoopDelay({ resolution: 20 });
eventLoopDelay.enable();

const surfaceForPath = (path: string): string => {
  if (path === '/health' || path === '/live' || path === '/ready' || path === '/metrics') return 'operational';
  if (path === '/graphql' || path.startsWith('/graphql/')) return 'graphql';
  if (path.startsWith('/acp')) return 'acp';
  if (path.endsWith('/webhook') || path.includes('/webhook/') || path.startsWith('/webhooks')) return 'webhook';
  if (path.startsWith('/customer')) return 'customer';
  if (path.startsWith('/business')) return 'business';
  if (path.startsWith('/admin')) return 'admin';
  return 'storefront';
};

const statusClass = (status: number): string => `${Math.floor(status / 100)}xx`;
// `method` is whitelisted to standard HTTP verbs — anything else (a malformed
// request line, CONNECT, etc.) collapses to OTHER so the label cardinality
// stays bounded.
const safeMethod = (method: string): string => (HTTP_METHODS.has(method) ? method : 'OTHER');
const labels = (method: string, surface: string, status: string): string => `method="${method}",surface="${surface}",status="${status}"`;

export function observeHttpRequest(method: string, path: string, status: number, durationMs: number): void {
  const key = labels(safeMethod(method), surfaceForPath(path), statusClass(status));
  requests.set(key, (requests.get(key) ?? 0) + 1);
  const values = durations.get(key) ?? durationBuckets.map(() => 0);
  durationBuckets.forEach((bucket, index) => {
    if (durationMs <= bucket) values[index]++;
  });
  durations.set(key, values);
  durationSums.set(key, (durationSums.get(key) ?? 0) + durationMs);
  if (status >= 400) {
    const errorKey = `code="${status}",surface="${surfaceForPath(path)}"`;
    errors.set(errorKey, (errors.get(errorKey) ?? 0) + 1);
  }
}

// `queryType` is a coarse class (select/insert/update/delete/other) — never the
// SQL text, which would make label cardinality unbounded.
export function observeDbQuery(queryType: string, durationMs: number): void {
  const values = dbDurations.get(queryType) ?? dbDurationBuckets.map(() => 0);
  dbDurationBuckets.forEach((bucket, index) => {
    if (durationMs <= bucket) values[index]++;
  });
  dbDurations.set(queryType, values);
  dbDurationSums.set(queryType, (dbDurationSums.get(queryType) ?? 0) + durationMs);
  dbDurationCounts.set(queryType, (dbDurationCounts.get(queryType) ?? 0) + 1);
}

export function observeCache(backend: 'memory' | 'redis', outcome: 'hit' | 'miss' | 'error'): void {
  const key = `backend="${backend}",outcome="${outcome}"`;
  cacheOperations.set(key, (cacheOperations.get(key) ?? 0) + 1);
}

export function observeScheduledJob(jobId: string, success: boolean, durationMs: number): void {
  const current = scheduledJobs.get(jobId) ?? { success: 0, failure: 0, durationMs: 0 };
  current[success ? 'success' : 'failure']++;
  current.durationMs += durationMs;
  scheduledJobs.set(jobId, current);
}

export interface OutboxMetrics {
  pending: number;
  deadLetter: number;
  oldestPending: Date | null;
}

export function resetRuntimeMetrics(): void {
  requests.clear();
  errors.clear();
  durations.clear();
  durationSums.clear();
  dbDurations.clear();
  dbDurationSums.clear();
  dbDurationCounts.clear();
  cacheOperations.clear();
  scheduledJobs.clear();
  eventLoopDelay.reset();
}

interface HistogramSeries {
  values: Map<string, number[]>;
  sums: Map<string, number>;
  counts: Map<string, number>;
  buckets: number[];
  divideBucketsBy?: number;
  divideSumBy: number;
  labelFor: (key: string) => string;
}

function renderHistogramLines(lines: string[], metric: string, series: HistogramSeries): void {
  const bucketDivisor = series.divideBucketsBy ?? 1;
  for (const [key, values] of series.values) {
    const label = series.labelFor(key);
    series.buckets.forEach((bucket, index) => lines.push(`${metric}_bucket{${label},le="${bucket / bucketDivisor}"} ${values[index]}`));
    lines.push(
      `${metric}_bucket{${label},le="+Inf"} ${series.counts.get(key) ?? 0}`,
      `${metric}_sum{${label}} ${(series.sums.get(key) ?? 0) / series.divideSumBy}`,
      `${metric}_count{${label}} ${series.counts.get(key) ?? 0}`,
    );
  }
}

export function renderRuntimeMetrics(pool: { total: number; idle: number; waiting: number }, outbox?: OutboxMetrics): string {
  const lines = [
    '# HELP commercefull_http_requests_total Total HTTP requests by method, surface, and status class',
    '# TYPE commercefull_http_requests_total counter',
    ...[...requests.entries()].map(([key, value]) => `commercefull_http_requests_total{${key}} ${value}`),
    '# HELP commercefull_http_request_duration_milliseconds HTTP request duration histogram in milliseconds',
    '# TYPE commercefull_http_request_duration_milliseconds histogram',
  ];
  renderHistogramLines(lines, 'commercefull_http_request_duration_milliseconds', {
    values: durations,
    sums: durationSums,
    counts: requests,
    buckets: durationBuckets,
    divideSumBy: 1,
    labelFor: key => key,
  });
  lines.push(
    '# HELP commercefull_http_errors_total Total HTTP responses with status >= 400 by status code and surface',
    '# TYPE commercefull_http_errors_total counter',
  );
  for (const [key, value] of errors) lines.push(`commercefull_http_errors_total{${key}} ${value}`);
  lines.push(
    '# HELP commercefull_db_query_duration_seconds Database query duration histogram in seconds',
    '# TYPE commercefull_db_query_duration_seconds histogram',
  );
  renderHistogramLines(lines, 'commercefull_db_query_duration_seconds', {
    values: dbDurations,
    sums: dbDurationSums,
    counts: dbDurationCounts,
    buckets: dbDurationBuckets,
    divideBucketsBy: 1000,
    divideSumBy: 1000,
    labelFor: key => `query_type="${key}"`,
  });
  lines.push(
    '# HELP commercefull_cache_operations_total Cache operations by backend and outcome',
    '# TYPE commercefull_cache_operations_total counter',
  );
  for (const [key, value] of cacheOperations) lines.push(`commercefull_cache_operations_total{${key}} ${value}`);
  lines.push(
    '# HELP commercefull_scheduled_job_runs_total Scheduled job executions by job id and outcome',
    '# TYPE commercefull_scheduled_job_runs_total counter',
    '# HELP commercefull_scheduled_job_duration_milliseconds Total scheduled job runtime in milliseconds',
    '# TYPE commercefull_scheduled_job_duration_milliseconds counter',
  );
  for (const [jobId, values] of scheduledJobs) {
    lines.push(
      `commercefull_scheduled_job_runs_total{job="${jobId}",outcome="success"} ${values.success}`,
      `commercefull_scheduled_job_runs_total{job="${jobId}",outcome="failure"} ${values.failure}`,
      `commercefull_scheduled_job_duration_milliseconds_sum{job="${jobId}"} ${values.durationMs}`,
      `commercefull_scheduled_job_duration_milliseconds_count{job="${jobId}"} ${values.success + values.failure}`,
    );
  }
  if (outbox) {
    lines.push(
      '# HELP commercefull_outbox_pending_count Platform outbox rows waiting to be dispatched',
      '# TYPE commercefull_outbox_pending_count gauge',
      `commercefull_outbox_pending_count ${outbox.pending}`,
      '# HELP commercefull_outbox_dead_letter_count Platform outbox rows permanently failed',
      '# TYPE commercefull_outbox_dead_letter_count gauge',
      `commercefull_outbox_dead_letter_count ${outbox.deadLetter}`,
      '# HELP commercefull_outbox_oldest_age_seconds Age of the oldest pending outbox row in seconds',
      '# TYPE commercefull_outbox_oldest_age_seconds gauge',
      `commercefull_outbox_oldest_age_seconds ${outbox.oldestPending ? (Date.now() - outbox.oldestPending.getTime()) / 1000 : 0}`,
    );
  }
  const memory = process.memoryUsage();
  // Event-loop delay is emitted as percentiles over the scrape window, then
  // reset so each /metrics scrape reports a fresh window instead of an
  // ever-growing cumulative histogram.
  lines.push(
    '# HELP commercefull_db_pool_total PostgreSQL pool size',
    '# TYPE commercefull_db_pool_total gauge',
    `commercefull_db_pool_total ${pool.total}`,
    '# HELP commercefull_db_pool_idle PostgreSQL pool idle clients',
    '# TYPE commercefull_db_pool_idle gauge',
    `commercefull_db_pool_idle ${pool.idle}`,
    '# HELP commercefull_db_pool_waiting PostgreSQL pool waiting clients',
    '# TYPE commercefull_db_pool_waiting gauge',
    `commercefull_db_pool_waiting ${pool.waiting}`,
    '# HELP commercefull_process_resident_memory_bytes Process resident memory in bytes',
    '# TYPE commercefull_process_resident_memory_bytes gauge',
    `commercefull_process_resident_memory_bytes ${memory.rss}`,
    '# HELP commercefull_process_heap_used_bytes Process heap used in bytes',
    '# TYPE commercefull_process_heap_used_bytes gauge',
    `commercefull_process_heap_used_bytes ${memory.heapUsed}`,
    '# HELP commercefull_event_loop_delay_milliseconds Event-loop delay percentiles over the last scrape window',
    '# TYPE commercefull_event_loop_delay_milliseconds gauge',
    `commercefull_event_loop_delay_milliseconds{quantile="0.5"} ${Number.isNaN(eventLoopDelay.percentile(50)) ? 0 : eventLoopDelay.percentile(50) / 1e6}`,
    `commercefull_event_loop_delay_milliseconds{quantile="0.95"} ${Number.isNaN(eventLoopDelay.percentile(95)) ? 0 : eventLoopDelay.percentile(95) / 1e6}`,
    `commercefull_event_loop_delay_milliseconds{quantile="0.99"} ${Number.isNaN(eventLoopDelay.percentile(99)) ? 0 : eventLoopDelay.percentile(99) / 1e6}`,
  );
  eventLoopDelay.reset();
  return lines.join('\n') + '\n';
}
