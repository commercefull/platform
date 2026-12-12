# Observability (OpenTelemetry, Logging & Metrics)

Commercefull ships with three integrated telemetry pillars designed for containerized, multi-replica production deployments:

1. **Distributed Tracing (OpenTelemetry)** — auto-instrumented HTTP/Express, PostgreSQL, Redis, and outbound `fetch`/`undici`, with W3C trace continuity across the transactional outbox into worker processes.
2. **Structured, PII-Redacted Logging (Winston)** — JSON logs on stdout with automatic `correlationId`, `traceId`, and `spanId` injection.
3. **Prometheus Runtime Metrics (`/metrics`)** — bounded-cardinality HTTP, database, cache, scheduled job, outbox, pool, memory, and event-loop metrics.

---

## 1. OpenTelemetry Distributed Tracing

Tracing is bootstrapped in `boot/tracing.ts`, which is imported **first** in both `app.ts` and `worker.ts` so instrumentation hooks load before Express, `pg`, `ioredis`, `http`, and `undici`.

### Enabling Tracing

Tracing is opt-in and disabled by default (`OTEL_ENABLED` unset or `0`), costing nothing until enabled:

```bash
OTEL_ENABLED=1
OTEL_SERVICE_NAME=commercefull            # or commercefull-worker on worker nodes
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318/v1/traces
```

Because `boot/tracing.ts` uses `@opentelemetry/exporter-trace-otlp-http`, standard OpenTelemetry environment variables also work out of the box:

| Variable                      | Purpose                                                                | Default                    |
| ----------------------------- | ---------------------------------------------------------------------- | -------------------------- |
| `OTEL_ENABLED`                | Set to `1` to register the `NodeTracerProvider` and instrumentations   | disabled                   |
| `OTEL_SERVICE_NAME`           | `service.name` resource attribute                                      | `commercefull`             |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP/HTTP trace collector endpoint                                     | OTel SDK default (`:4318`) |
| `OTEL_EXPORTER_OTLP_HEADERS`  | Optional auth headers for managed collectors (`key=value,key2=value2`) | unset                      |
| `OTEL_TRACES_SAMPLER`         | Sampler (`parentbased_traceidratio`, `always_on`, etc.)                | `parentbased_always_on`    |
| `OTEL_TRACES_SAMPLER_ARG`     | Sampling ratio when using `traceidratio` (e.g. `0.1` for 10%)          | unset                      |

### Auto-Instrumented Libraries

`boot/tracing.ts` deliberately composes lean, individual packages instead of `@opentelemetry/sdk-node` / `@opentelemetry/auto-instrumentations-node` (avoiding unused exporters and transitive advisories):

- `@opentelemetry/instrumentation-express` — route-matched Express spans
- `@opentelemetry/instrumentation-http` — inbound/outbound Node `http`/`https`
- `@opentelemetry/instrumentation-undici` — outbound `fetch()` / `libs/safeFetch` calls (PSP adapters, webhooks, DAM)
- `@opentelemetry/instrumentation-pg` — PostgreSQL queries and transactions
- `@opentelemetry/instrumentation-ioredis` — Redis cache, session, and token blacklist operations

### End-to-End Trace Continuity

1. **Logs ↔ Traces**: `libs/logger.ts` attaches `traceId` and `spanId` from `trace.getSpan(context.active())` onto every application and HTTP access log line automatically, alongside the request's `correlationId`.
2. **HTTP → PostgreSQL Outbox → Worker**:
   - When an event is published via the Postgres outbox (`libs/events/providers/postgres/outboxWriter.ts` / `postgresProvider.ts`), `currentTraceContextParams()` injects the active W3C `traceparent` and `tracestate` headers into the `platformEventOutbox` row (added in migration `20261201000005_platform_outboxTraceContext.js`).
   - When `outboxDispatcher.ts` claims and dispatches the row (in the web process or a separate `worker.ts` replica), it extracts `traceparent`/`tracestate` with `propagation.extract(...)` and runs `dispatch(payload)` inside `otelContext.with(...)` and `runWithCorrelationId(...)`.
   - Downstream database writes, emails, and outbound webhook deliveries therefore appear as child spans of the originating checkout/order HTTP request.
3. **Graceful Shutdown**: `app.ts` and `worker.ts` call `stopTracing()` during `SIGTERM`/`SIGINT` draining so `BatchSpanProcessor` flushes buffered spans before exit.

### Local Development Setup (Jaeger All-in-One)

To inspect traces locally with Jaeger's native OTLP/HTTP receiver:

```bash
docker run --rm -d --name jaeger \
  -p 16686:16686 \
  -p 4318:4318 \
  jaegertracing/all-in-one:latest

OTEL_ENABLED=1 OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318/v1/traces yarn dev
```

Open `http://localhost:16686`, trigger a request (or checkout flow with `EVENT_BUS_PROVIDER=postgres`), and search for service `commercefull`.

---

## 2. Structured Logging & PII Redaction

All runtime logging goes through `libs/logger.ts` (`logger` and `expressHttpLogger`).

- **Correlation & Trace Fields**: Every log line emitted by both `logger` and `httpAccessLogger` automatically includes `correlationId` (from `libs/correlationId.ts` `AsyncLocalStorage`) plus `traceId` and `spanId` when tracing is active.
- **Recursive PII / Secret Redaction**: `redactionFormat` recursively walks logged metadata (up to depth 6) and replaces values for keys matching `password`, `token`, `authorization`, `cookie`, `secret`, `apiKey`/`api_key`, `creditCard`/`credit_card`, `cvv`, and `ssn` with `[REDACTED]`. Query strings inside logged string values are stripped (`?…`).
- **Structured HTTP Access Logs**: `expressHttpLogger` emits one JSON `http_request` entry per request on response finish with `{ method, path, statusCode, durationMs, correlationId, userId, surface }`. It logs `req.path` (never raw `req.url`) so query tokens, reset links, and search queries never enter logs.
- **12-Factor Output**: In production (`NODE_ENV=production`), logs write to **stdout only** by default (`LOG_FILE_ENABLED` defaults off); set `LOG_FILE_ENABLED=1` only on bare-metal VPS deployments that require daily rotated files under `./logs/`. In development, file logging defaults on (`LOG_FILE_ENABLED=0` disables it).

---

## 3. Prometheus Metrics (`/metrics`)

Enable Prometheus exposition on both `app.ts` and `worker.ts` with `METRICS_ENABLED=1`.

### Access Control

`/metrics` is never exposed to the public internet:

- Callers must either present `Authorization: Bearer <METRICS_TOKEN>` (verified in constant time via `safeEqual`) **or** connect from a private/loopback TCP peer (`req.socket.remoteAddress`, immune to `X-Forwarded-For` spoofing).
- Unauthorized requests receive `404 Not Found`.

### Exported Metric Families

All series include `# HELP` and `# TYPE` headers and enforce bounded label cardinality (HTTP methods outside `GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS` collapse to `OTHER`; paths collapse to coarse `surface` buckets; SQL statements collapse to `query_type`):

| Metric                                                            | Type      | Labels                             | Notes                                                                                                                                 |
| ----------------------------------------------------------------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `commercefull_http_requests_total`                                | counter   | `method`, `surface`, `status`      | `surface` ∈ `operational\|graphql\|acp\|webhook\|customer\|business\|admin\|storefront`; `status` is class (`2xx`, `4xx`, `5xx`)      |
| `commercefull_http_request_duration_milliseconds`                 | histogram | `method`, `surface`, `status`      | Request latency buckets (25ms – 5000ms)                                                                                               |
| `commercefull_http_errors_total`                                  | counter   | `code`, `surface`                  | Exact HTTP status codes `>= 400`                                                                                                      |
| `commercefull_db_query_duration_seconds`                          | histogram | `query_type`                       | Buckets and `_sum` in seconds (`select`, `insert`, `update`, `delete`, `with`, `other`); instrumented on pool and transaction clients |
| `commercefull_cache_operations_total`                             | counter   | `backend`, `outcome`               | `memory\|redis` × `hit\|miss\|error`                                                                                                  |
| `commercefull_scheduled_job_runs_total`                           | counter   | `job`, `outcome`                   | `success\|failure`                                                                                                                    |
| `commercefull_scheduled_job_duration_milliseconds`                | counter   | `job`                              | `_sum` and `_count` per scheduled job                                                                                                 |
| `commercefull_outbox_pending_count`                               | gauge     | —                                  | Pending rows in `platformEventOutbox` (web `/metrics`)                                                                                |
| `commercefull_outbox_dead_letter_count`                           | gauge     | —                                  | Dead-lettered outbox rows                                                                                                             |
| `commercefull_outbox_oldest_age_seconds`                          | gauge     | —                                  | Age of oldest pending outbox row in seconds                                                                                           |
| `commercefull_db_pool_total` / `_idle` / `_waiting`               | gauge     | —                                  | Active `pg.Pool` counts                                                                                                               |
| `commercefull_process_resident_memory_bytes` / `_heap_used_bytes` | gauge     | —                                  | Node process memory                                                                                                                   |
| `commercefull_event_loop_delay_milliseconds`                      | gauge     | `quantile` (`0.5`, `0.95`, `0.99`) | Reset after each scrape so every scrape reflects the latest window                                                                    |

---

## 4. Health & Readiness Probes

| Endpoint      | Purpose                                        | Behavior                                                                                                    |
| ------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /live`   | Liveness probe                                 | Process state only (`starting` / `ok` / `draining`); no DB/Redis I/O                                        |
| `GET /ready`  | Readiness probe (`200` ok / `503` unavailable) | Checks startup + PostgreSQL (`SELECT 1`) + Redis (`PING` when required)                                     |
| `GET /health` | Same report as `/ready`                        | Cached for ~3s with single-flight coalescing (`libs/health.ts`) so floods cannot amplify into DB/Redis load |

Probe timeout is configurable via `HEALTH_CHECK_TIMEOUT_MS` (default `2000` ms).
