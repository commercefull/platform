/**
 * OpenTelemetry bootstrap (staff review §7.1). Must be the first import in the
 * process entrypoint so instrumentation hooks Express, pg, ioredis, and
 * http/undici before the application modules load.
 *
 * Enabled only when OTEL_ENABLED=1. The OTEL_* standard env vars
 * (OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_TRACES_SAMPLER_ARG, …) drive exporter
 * configuration via the OTLP/HTTP exporter's env parsing. W3C `traceparent`
 * propagation is the SDK default — outbox rows carry the context forward
 * (see libs/events/providers/postgres/outboxWriter.ts).
 *
 * Deliberately composed from individual packages rather than
 * @opentelemetry/sdk-node + auto-instrumentations-node — those meta-packages
 * pull zipkin/jaeger/prometheus exporters and protobufjs (GHSA critical).
 */

import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { logger } from '../libs/logger';

let provider: NodeTracerProvider | undefined;

export function startTracing(): void {
  if (process.env.OTEL_ENABLED !== '1' || provider) return;

  provider = new NodeTracerProvider({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: process.env.OTEL_SERVICE_NAME ?? 'commercefull',
    }),
    spanProcessors: [new BatchSpanProcessor(new OTLPTraceExporter())],
  });
  provider.register();

  registerInstrumentations({
    instrumentations: [
      new ExpressInstrumentation(),
      new HttpInstrumentation(),
      new UndiciInstrumentation(),
      new PgInstrumentation(),
      new IORedisInstrumentation(),
    ],
  });
  logger.info('OpenTelemetry tracing started', { exporter: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'otlp-default' });
}

export async function stopTracing(): Promise<void> {
  if (!provider) return;
  const instance = provider;
  provider = undefined;
  await instance.shutdown().catch(err => logger.error('OpenTelemetry shutdown failed', { error: err }));
}

// Side effect on import — entrypoints import this file first.
startTracing();
