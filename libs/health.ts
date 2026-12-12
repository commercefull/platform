type HealthStatus = 'ok' | 'unavailable';
type HealthCheckStatus = 'ok' | 'failed' | 'starting' | 'draining' | 'not_required';

export interface HealthReport {
  status: HealthStatus;
  timestamp: string;
  checks: {
    startup: HealthCheckStatus;
    database?: HealthCheckStatus;
    redis?: HealthCheckStatus;
  };
}

interface HealthDependencies {
  checkDatabase: () => Promise<void>;
  checkRedis: () => Promise<void>;
  requiresRedis: boolean;
  timeoutMs?: number;
  /**
   * How long a probe result is reused before re-checking, in ms (default
   * 3000). `/health` and `/ready` are unauthenticated and mounted before
   * rate limiting — without caching, a request flood amplifies directly
   * into `SELECT 1` + `PING` load on PostgreSQL/Redis (SEC-04).
   */
  checkCacheMs?: number;
}

const withTimeout = (check: () => Promise<void>, timeoutMs: number): Promise<void> =>
  new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Health check timed out')), timeoutMs);
    check().then(
      () => {
        clearTimeout(timeout);
        resolve();
      },
      error => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });

export function createHealthService(dependencies: HealthDependencies) {
  let started = false;
  let draining = false;

  const cacheMs = dependencies.checkCacheMs ?? 3_000;
  let cachedChecks: { checks: HealthReport['checks']; expiresAt: number } | null = null;
  let inflightChecks: Promise<HealthReport['checks']> | null = null;

  const runChecks = async (): Promise<HealthReport['checks']> => {
    const checks: HealthReport['checks'] = { startup: 'ok', redis: dependencies.requiresRedis ? 'failed' : 'not_required' };
    const timeoutMs = dependencies.timeoutMs ?? 2_000;
    const results = await Promise.allSettled([
      withTimeout(dependencies.checkDatabase, timeoutMs),
      dependencies.requiresRedis ? withTimeout(dependencies.checkRedis, timeoutMs) : Promise.resolve(),
    ]);
    checks.database = results[0].status === 'fulfilled' ? 'ok' : 'failed';
    if (dependencies.requiresRedis) checks.redis = results[1].status === 'fulfilled' ? 'ok' : 'failed';
    return checks;
  };

  return {
    markStarted(): void {
      started = true;
    },
    startDraining(): void {
      draining = true;
    },
    liveness(): HealthReport {
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        checks: { startup: draining ? 'draining' : started ? 'ok' : 'starting' },
      };
    },
    async readiness(): Promise<HealthReport> {
      const startup = draining ? 'draining' : started ? 'ok' : 'starting';
      if (startup !== 'ok') {
        return { status: 'unavailable', timestamp: new Date().toISOString(), checks: { startup } };
      }

      // Single-flight + short cache: concurrent/flooded probes share one
      // in-flight check and reuse the result for `checkCacheMs`.
      let checks: HealthReport['checks'];
      if (cachedChecks && cachedChecks.expiresAt > Date.now()) {
        checks = cachedChecks.checks;
      } else {
        inflightChecks ??= runChecks().finally(() => {
          inflightChecks = null;
        });
        checks = await inflightChecks;
        cachedChecks = { checks, expiresAt: Date.now() + cacheMs };
      }

      const merged: HealthReport['checks'] = { ...checks, startup };
      const status = merged.database === 'ok' && merged.redis !== 'failed' ? 'ok' : 'unavailable';
      return { status, timestamp: new Date().toISOString(), checks: merged };
    },
  };
}
