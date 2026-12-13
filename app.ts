/**
 * Entry point — wires the app from boot/createApp.ts to an HTTP listener
 * plus process signal handlers. Keep this file thin.
 */
import './boot/tracing'; // must be first — OTel hooks Express/pg before they load
import { stopTracing } from './boot/tracing';
import { createApp } from './boot/createApp';
import { logger } from './libs/logger';
import { closeDatabasePool } from './libs/db/pool';
import { stopEventTransport } from './libs/events/transportRegistry';
import { closeRedisClient } from './libs/redisClient';
import { flushAnalyticsWrites } from './modules/analytics/infrastructure';
import { cronScheduler } from './libs/jobs/cronScheduler';
import { stopGraphQLServer } from './boot/graphql';

const main = async (): Promise<void> => {
  const { app, healthService } = await createApp();

  const port = process.env.PORT || 10000;
  app.set('port', port);
  const server = app.listen(port, () => {
    logger.info(`Commercefull service started on port ${port}`);
  });
  server.keepAliveTimeout = Number(process.env.HTTP_KEEP_ALIVE_TIMEOUT_MS || 5_000);
  server.headersTimeout = Number(process.env.HTTP_HEADERS_TIMEOUT_MS || 10_000);
  server.requestTimeout = Number(process.env.HTTP_REQUEST_TIMEOUT_MS || 30_000);

  server.on('error', (err: Error) => {
    logger.error('Server error:', err);
    process.exit(1);
  });

  let shutdownRequested = false;
  const shutdown = (signal: string): void => {
    if (shutdownRequested) return;
    shutdownRequested = true;
    healthService.startDraining();
    cronScheduler.shutdown();
    logger.info('Graceful shutdown started', { signal });

    const forceShutdown = setTimeout(
      () => {
        server.closeAllConnections();
        process.exit(1);
      },
      Number(process.env.SHUTDOWN_TIMEOUT_MS || 30_000),
    );
    forceShutdown.unref();

    server.close(() => {
      void flushAnalyticsWrites({ stop: true })
        .catch(() => {})
        .then(() =>
          Promise.allSettled([stopGraphQLServer(), stopEventTransport(), closeRedisClient(), closeDatabasePool(), stopTracing()]),
        )
        .then(results => {
          clearTimeout(forceShutdown);
          const failed = results.some(result => result.status === 'rejected');
          process.exit(failed ? 1 : 0);
        });
    });
    server.closeIdleConnections();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('uncaughtException', (err: Error) => {
    logger.error('Uncaught exception', { message: err.message, stack: err.stack });
    process.exit(1);
  });

  process.on('unhandledRejection', (reason: unknown) => {
    logger.error('Unhandled promise rejection', {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    });
    // Drain gracefully instead of dropping connections mid-flight (A-15)
    shutdown('unhandledRejection');
  });
};

void main().catch(err => {
  logger.error('Failed to start application', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
