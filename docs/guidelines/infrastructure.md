# Infrastructure & Deployment

> For environment promotion strategy, seed strategy per environment, and AWS dual-hosting parity, see [environment-pipelines.md](./environment-pipelines.md).

## `infra/` Directory

| Directory | Strategy                       | Use Case                      |
| --------- | ------------------------------ | ----------------------------- |
| `vps/`    | Ansible on traditional VPS     | Simple, full control          |
| `docker/` | Docker Compose (local/staging) | Development, CI               |
| `gcp/`    | Terraform + Cloud Run          | Google Cloud deployment       |
| `azure/`  | Terraform + Container Apps     | Azure deployment              |
| `aws/`    | AWS CDK + ECS Fargate + RDS    | High availability, enterprise |

## Docker Development & Distroless Production Image

```bash
# Start all services (dev)
docker-compose up -d

# Production build (Alpine)
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# Slim distroless production image (Debian 12 glibc, nonroot uid 65532, no shell/TS/tests)
docker build -f infra/docker/Dockerfile.distroless -t commercefull .
```

- `infra/docker/Dockerfile.distroless` builds in `node:22-bookworm-slim` (matching the Debian 12 glibc ABI of `gcr.io/distroless/nodejs22-debian12:nonroot` so native modules like `sharp` link cleanly), strips `.ts`/test files from `web/`, keeps application code root-owned read-only (only `/app/uploads` and `/app/public/uploads` are owned by `nonroot`), and defaults `LOG_FILE_ENABLED=0`.
- **Signed Builds & SBOM**: `.github/workflows/signed-image.yml` builds and pushes `Dockerfile.distroless` to GHCR on `main` pushes and `v*` release tags, signs the image digest keyless via Cosign (GitHub OIDC → Fulcio), attaches a CycloneDX SBOM attestation, and verifies the signature round-trips:

```bash
cosign verify ghcr.io/<owner>/<repo>@sha256:<digest> \
  --certificate-oidc-issuer=https://token.actions.githubusercontent.com \
  --certificate-identity-regexp="^https://github.com/<owner>/<repo>/"
```

## Zero-Downtime Migration Guards

- `knexfile.js` applies connection-level DDL timeouts to every migration connection:
  - `PG_MIGRATION_LOCK_TIMEOUT_MS` (default `3000` ms) — aborts DDL waiting for a table lock instead of queueing behind long reads.
  - `PG_MIGRATION_STATEMENT_TIMEOUT_MS` (default `30000` ms) — caps total statement execution time.
- CI validates all new/modified migrations via `scripts/validate-migrations.ts` (enforcing expand/contract rules on `exports.up` and requiring `exports.down`).

## Background Jobs & Multi-Replica Safety

- `CronScheduler` (`libs/jobs/cronScheduler.ts`) acquires a non-blocking PostgreSQL session advisory lock (`pg_try_advisory_lock(hashtextextended('cron:<jobId>', 0))` via `PgJobLockProvider` in `libs/jobs/pgJobLock.ts`) per run with up to 3s tick jitter so scaled replicas do not double-run scheduled jobs.
- `AsyncJobQueue` (`libs/jobs/asyncJobQueue.ts`) persists `enqueueJob` tasks (kinds: email, report, notification — handlers registered via `registerJobHandler` in module `scheduledJobs.ts`) into the `backgroundJob` table before enqueueing (`pending → running → completed/failed`), drains in-flight work on `SIGTERM`/`SIGINT`, and re-enqueues pending or stale `running` (>10 min) rows at boot via `recoverDurableJobs()`.

## Observability & Health Check

> For OpenTelemetry tracing, W3C outbox trace propagation, PII-redacted structured logging, and Prometheus metric families, see the [Observability Guide](../guides/observability.md).

```
GET /live   → liveness only (no dependency probes)
GET /ready  → startup + database + Redis probes
GET /health → same report as /ready
```

Readiness probes are cached for ~3s with single-flight coalescing
(`libs/health.ts`, `checkCacheMs`), so health-check traffic and floods cannot
amplify into `SELECT 1`/`PING` load on PostgreSQL/Redis. These paths are also
exempt from the global rate limiter and `ORIGIN_VERIFY_SECRET` — keep them
cheap; never add uncached work to them.

`GET /metrics` (when `METRICS_ENABLED=1`) requires either the `METRICS_TOKEN`
bearer — compared in constant time via `safeEqual` — or a private/loopback
TCP peer; it returns 404 otherwise.

## Environment Variables

```bash
# Application
PORT=3000
NODE_ENV=development
BASE_URL=http://127.0.0.1:3000
SERVERLESS=0

# Database
POSTGRES_PORT=5432
POSTGRES_HOST=127.0.0.1
POSTGRES_USER=ecomm-user
POSTGRES_PASSWORD=ecomm-password
POSTGRES_DB=ecomm-db

# Authentication
SESSION_SECRET=<64-char-hex>
CUSTOMER_JWT_SECRET=<secure-secret>
MERCHANT_JWT_SECRET=<secure-secret>
ADMIN_JWT_SECRET=<secure-secret>
B2B_JWT_SECRET=<secure-secret>
COOKIE_SECRET=<secure-secret>
COOKIE_DOMAIN=

# External Services
STRIPE_PRIVATE_KEY=<stripe-key>
MJ_APIKEY_PUBLIC=<mailjet-public>
MJ_APIKEY_PRIVATE=<mailjet-private>
APP_EMAIL=hello@example.com

# Redis (optional)
# REDIS_URL=redis://localhost:6379

# CORS
ALLOWED_ORIGINS=https://yourdomain.com
```
