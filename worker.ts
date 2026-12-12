/**
 * Event Worker Entrypoint
 *
 * A consumer-only process: same codebase as app.ts but no web server.
 * Runs the configured event transport's subscriber (Postgres outbox,
 * GCP Pub/Sub, AWS SQS, or Azure Service Bus) plus scheduled jobs.
 *
 * Use this when the event consumer should scale or deploy independently
 * from the web tier — e.g. a dedicated Cloud Run service / ECS service /
 * Container App, or simply a second process on a VM.
 *
 *   yarn worker        # development (tsx)
 *   yarn prd:worker    # production bundle
 *
 * A minimal HTTP server exposes GET /health on PORT (default 3001) so
 * orchestrators can health-check the worker. Set WORKER_NO_HTTP=1 to
 * disable it entirely.
 */

import './boot/tracing'; // must be first — OTel hooks Express/pg before they load
import { stopTracing } from './boot/tracing';
import http from 'http';
import { logger } from './libs/logger';
import { registerAllEventHandlers } from './boot/registerEventHandlers';
import { startEventSubscriber, stopEventTransport } from './libs/events/transportRegistry';
import { initEventTransport } from './libs/events/providers';
import { eventBus } from './libs/events/eventBus';
import { initializeScheduledJobs } from './boot/scheduledJobs';
import { registerModuleManifestsSync } from './boot/moduleManifests';
import { themeRegistry } from './modules/theme/domain/services/ThemeRegistry';
import { blockSchemaRegistry } from './modules/pagebuilder/domain/services/BlockSchemaRegistry';
import { flushAnalyticsWrites } from './modules/analytics/infrastructure';
import { validateAllSecrets } from './libs/secrets';
import { closeDatabasePool, getPoolStats } from './libs/db/pool';
import { closeRedisClient } from './libs/redisClient';
import { cronScheduler } from './libs/jobs/cronScheduler';
import { renderRuntimeMetrics } from './libs/runtimeMetrics';
import { isBlockedIp } from './libs/safeFetch';
import { safeEqual } from './libs/httpSecurity';

registerModuleManifestsSync();
themeRegistry.registerBuiltInThemes();
blockSchemaRegistry.registerBuiltIns();
validateAllSecrets();

// Register handlers, install the transport, and start consuming.
registerAllEventHandlers();

// Readiness flipped once the subscriber is consuming — /health reports
// 503 until then so orchestrators don't route/probe too early.
let consuming = false;

initEventTransport(eventBus.dispatch.bind(eventBus))
  .then(provider => {
    logger.info('Event worker transport ready', { provider });
    return startEventSubscriber();
  })
  .then(() => {
    consuming = true;
    logger.info('Event worker consuming');
  })
  .catch(err => {
    logger.error('Event transport init failed', { error: (err as Error).message });
    process.exit(1);
  });

// Scheduled jobs run on the worker (not the web tier) when present.
if (process.env.CRON_DISABLED !== '1') {
  initializeScheduledJobs();
}

// Minimal health endpoint for container orchestrators.
// WORKER_BIND_HOST=127.0.0.1 binds it to loopback when the worker does
// not need to be reachable by an external probe (e.g. same-host setups).
let server: http.Server | null = null;
if (process.env.WORKER_NO_HTTP !== '1') {
  server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(consuming ? 200 : 503, { 'content-type': 'application/json' });
      res.end(consuming ? '{"status":"ok","role":"worker"}' : '{"status":"starting","role":"worker"}');
    } else if (req.url === '/metrics' && process.env.METRICS_ENABLED === '1') {
      // Same isolation as the web tier: METRICS_TOKEN or a private/loopback peer.
      const token = process.env.METRICS_TOKEN;
      const bearer = req.headers.authorization;
      const peer = req.socket.remoteAddress ?? '';
      const authorized =
        typeof token === 'string' && token.length > 0 && typeof bearer === 'string' && safeEqual(bearer, `Bearer ${token}`);
      if (!authorized && !isBlockedIp(peer)) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8' });
      res.end(renderRuntimeMetrics(getPoolStats()));
    } else {
      res.writeHead(404).end();
    }
  });
  const port = Number(process.env.PORT || 3001);
  const bindHost = process.env.WORKER_BIND_HOST || '0.0.0.0';
  server.listen(port, bindHost, () => logger.info('Worker health endpoint listening', { port, bindHost }));
}

const SHUTDOWN_TIMEOUT_MS = 10_000;

let shutdownRequested = false;
const shutdown = (signal: string): void => {
  if (shutdownRequested) return;
  shutdownRequested = true;
  consuming = false;
  cronScheduler.shutdown();
  logger.info('Worker graceful shutdown started', { signal });

  // Never hang forever waiting on resources — force-exit past the deadline.
  const killTimer = setTimeout(() => {
    logger.error('Worker graceful shutdown timed out — forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  killTimer.unref();

  const closeResources = () => {
    void flushAnalyticsWrites({ stop: true })
      .catch(() => {})
      .then(() => Promise.allSettled([stopEventTransport(), closeRedisClient(), closeDatabasePool(), stopTracing()]))
      .then(results => {
        const failed = results.some(result => result.status === 'rejected');
        process.exit(failed ? 1 : 0);
      });
  };
  if (server) server.close(closeResources);
  else closeResources();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Crash paths: log then run the same drain instead of dying abruptly,
// so in-flight outbox/transport state gets a chance to flush.
process.on('unhandledRejection', reason => {
  logger.error('Unhandled promise rejection in worker', { error: reason instanceof Error ? reason.message : String(reason) });
  shutdown('unhandledRejection');
});
process.on('uncaughtException', error => {
  logger.error('Uncaught exception in worker', { error: error.message, stack: error.stack });
  shutdown('uncaughtException');
});
