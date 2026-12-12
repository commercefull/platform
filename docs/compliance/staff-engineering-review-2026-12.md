# Staff Engineering Architecture & Codebase Review

**Date**: December 2026  
**Reviewer Role**: Staff / Principal Software Engineer (L6/L7)  
**Scope**: Full-stack architectural, readability, performance, security, testability, and operational review of `commercefull/platform` (`v1.8.1`), grounded in direct inspection of runtime code (`app.ts`, `worker.ts`, `boot/`, `libs/`, `modules/`, `web/`), build/CI/IaC configs, database layer, and engineering guidelines (`README.md`, `ARCHITECTURE.md`, `AGENTS.md`, `docs/guidelines/`).

---

## 1. Executive Summary

### Codebase Snapshot (Verified)

| Dimension                            | Measured State                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business modules                     | **45** DDD bounded contexts (`0` legacy `repos/` folders remaining)                                                                                                                 |
| Source footprint                     | **2,891** TypeScript files (`modules/`, `libs/`, `web/`, `boot/`), **411** EJS templates                                                                                            |
| Database migrations                  | **299** Knex migrations (PostgreSQL 18, raw SQL via `pg`)                                                                                                                           |
| Automated tests                      | **777** unit test files (5,821 tests) + **177** integration test files (global floor `79/68/76/80`, measured `84.1/75.7` stmt/branch; tiered `85/80` on 10 critical scopes)         |
| Type escape hatches                  | **0** `@ts-ignore` / `@ts-expect-error`, **11** `eslint-disable` in `modules/`, **456** `as unknown as` (mostly test-file mocks)                                                    |
| Transaction / event / cache adoption | **26** `withTransaction()` calls — all execute atomically on one ALS-propagated connection; outbox rows written inside the same transactions; **5** runtime callers of `libs/cache` |

### What Is Already Strong (Preserve & Build On)

Before diving into gaps, this codebase has an unusually mature foundation for an open-source commerce monolith:

1. **Disciplined DDD & build-time architecture enforcement**: All 45 modules follow `domain → application → infrastructure → interface` with `0` circular dependencies, `0` `@ts-ignore`/`@ts-expect-error`, and build-failing `dependency-cruiser` + custom static SQL schema validation (`scripts/check-sql-schema.ts`).
2. **Global commerce primitives done right**: ISO-4217 integer-cent `Money` (`libs/money`), UUIDv7 identifiers (`libs/uuid`), `CommerceContext` (`libs/commerceContext`), `Market` readiness gates, explainable order decision provenance (`decisionLog`, `orderDiscount`, `orderTax`), and `libs/geo`/`libs/address` country metadata are clean, extensible abstractions.
3. **Strong baseline security primitives**: `libs/safeFetch.ts` (IPv4/IPv6/NAT64/Teredo SSRF protection + manual redirect validation + streaming body limit), `libs/secrets.ts` (fail-fast secret validation + cross-realm uniqueness checks), `libs/hash.ts` (scrypt), and the Dec 2026 security remediation PR show serious security engineering discipline.
4. **Express isolation (`libs/http`) & modular runtime**: Abstracting Express behind `libs/http` and separating `worker.ts` from `app.ts` gives real architectural optionality.

### Platform Scorecard

| Pillar                            | Current Grade | Core Bottleneck                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------- | :-----------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Correctness & Data Integrity**  |    **B+**     | All P0 primitives landed (ALS transactions + savepoints, transactional outbox everywhere, `DATABASE_URL` paths fixed, distributed cron lock + durable `backgroundJob`, `FOR UPDATE` financial guards, per-handler event idempotency). Held back by: multi-replica exactly-once soak test unverified                                                         |
| **Security**                      |    **B+**     | ORDER BY SQLi closed + lint-gated, RBAC + org scoping on all routers, stored XSS + CSP nonces done, `/health` throttled, Zod edge validation on auth routes, blocking Semgrep/OSV. Held back by: 164-finding audited Semgrep backlog (ratcheted, not eliminated); CSRF `same-origin` bypass pending form audit                                              |
| **Performance & Scalability**     |    **B+**     | Per-request blacklist query eliminated (Redis `jti` TTL), `MemoryCache` LRU-capped, `SELECT *` 940→156 ratcheted, global limit clamps, keyset pagination on 12 hot list paths. Held back by: ~60 offset-paginated list paths remain (mostly admin/page-UI); analytics aggregate ordering isn't keyset-able                                                  |
| **Readability & Maintainability** |    **B+**     | `libs/validation` + `validateRequest` middleware landed, 0 dependency-cruiser violations with cross-module rules enforced at error, knip clean, `?cursor=` convention uniform. Held back by: `noUncheckedIndexedAccess` debt fenced by ratchet (1,701-site baseline — new violations blocked, backlog unpaid); 456 `as unknown as`                          |
| **Testability & Quality**         |    **A-**     | In-process `createApp()` harness, loud test logins, `--forceExit` removed, 10 blocking CI gates + SHA-pinned actions + Semgrep/OSV, global floor 79/68/76/80 (measured 84.1/75.7) + tiered 85% stmt / 80% branch on all 10 critical scopes, 5,821 unit tests. Held back by: no browser E2E (descoped); integration suite requires live Postgres             |
| **Operational Excellence**        |    **B+**     | OTel tracing with outbox trace continuity, structured + PII-redacted logs, metrics overhaul (HELP/TYPE, error/db/outbox families, event-loop quantiles), distroless image, cosign-signed builds + SBOM attestation, migration lock timeouts. Held back by: traces unverified against a live collector; no staging smoke gate or alert/dashboard definitions |

### Top 10 P0/P1 Priority Findings

| ID          | Priority | Area               | Finding                                                                                                                                                                                                                                                                     |
| ----------- | :------: | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **INT-01**  |  **P0**  | Correctness        | **12+ `withTransaction(async () => ...)` calls ignore `tx`** — queries run auto-committed on the global pool and can **self-deadlock** the pool under concurrency (`CreateOrder`, `CancelOrder`, `ProcessRefund`, `RegisterCustomer`, `BasketRepository`, etc.).            |
| **SEC-01**  |  **P0**  | Security           | **Active `ORDER BY` SQL injection** across 10+ repositories (`OrderRepository`, `CustomerRepository`, `CouponRepository`, `StoreDispatchRepository`, `PaymentTransactionRepositoryImpl`, etc.) accepting unvalidated `orderBy` / `orderDirection`.                          |
| **SEC-02**  |  **P0**  | Security           | **RBAC is unenforced across 44 of 45 modules** (only `identityBusinessController.ts` calls `checkPermission()`, `0` calls in `web/`) and business list endpoints (e.g., `orderBusinessController.listOrders`) lack mandatory `organizationId` tenant scoping.               |
| **INT-02**  |  **P0**  | Reliability        | **Zero transactional outbox usage (`0` `writeToOutbox` vs `321` `eventBus.emit`) + unawaited `eventBus.emit()` calls** (`CreateOrder.ts:314`, `CompleteCheckout.ts:74`) that crash the entire Node process via `unhandledRejection → shutdown()` on any handler/DB failure. |
| **INT-03**  |  **P0**  | Reliability        | **Outbox dispatcher & RBAC policy loader silently skip execution when `DATABASE_URL` is used** (`if (!process.env.POSTGRES_HOST) return;` in `outboxDispatcher.ts:94` and `app.ts:100`), breaking Azure/GCP deployments.                                                    |
| **SEC-03**  |  **P0**  | Security / UX      | **Stored XSS in PageBuilder (`preview.ejs`)** AND **72 inline `<script>` tags across `web/` silently blocked by production CSP** (which omits `'unsafe-inline'` and has no CSP nonce mechanism).                                                                            |
| **PERF-01** |  **P1**  | Performance        | **PostgreSQL query on every authenticated API request** (`libs/auth.ts:43-52` queries raw JWT string in `identityTokenBlacklist`) + synchronous session write on every web GET (`authenticateSession`).                                                                     |
| **PERF-02** |  **P1**  | Reliability / Perf | **`MemoryCache` has no max-size/LRU eviction** — combined with attacker-controlled `?store=<random>` caching (`storeResolutionMiddleware.ts:430`), trivial OOM DoS; no cache-stampede coalescing; `Date` serialization drift between memory & Redis backends.               |
| **INT-04**  |  **P1**  | Reliability        | **Multi-replica concurrency hazards**: `CronScheduler` has no distributed lock (double-runs on PM2/ECS/K8s), `AsyncJobQueue` drops emails/reports on restart & swallows errors, `CompleteCheckout` / coupons / loyalty lack `FOR UPDATE` locking.                           |
| **TEST-01** |  **P1**  | Quality            | **Silent false-green integration tests** (`loginTestAdmin` returns `''`, tests guard with `if (!orgToken) return;`) and missing CI gates (`knip`, `format:check`, `test:storefront`, `prd:build`, Semgrep, OSV-Scanner, SHA-pinned actions).                                |

---

## 2. Correctness, Reliability & Data Integrity

### INT-01 (P0): False Transactions & Connection-Pool Self-Deadlock

> **Status**: ✅ Implemented (Dec 2026). `libs/db/transactionContext.ts` propagates the transaction `PoolClient` via `AsyncLocalStorage`; `query()`/`queryOne()` in `libs/db/pool.ts` route through it automatically, and nested `withTransaction()` calls use `SAVEPOINT` / `RELEASE SAVEPOINT` / `ROLLBACK TO SAVEPOINT`. Covered by `libs/db/transaction.test.ts` (7 tests).

- **Evidence**:
  - `libs/db/transaction.ts:36-92` creates a scoped `tx: TxClient` and passes it to `fn(tx)`, **without** binding the `PG.PoolClient` to `AsyncLocalStorage`.
  - `libs/db/pool.ts:138-176` (`query`, `queryOne`) always queries `getActivePool()`, completely unaware of any enclosing `withTransaction()`.
  - Across `modules/`, **at least 11 of 26 `withTransaction()` call sites ignore `tx`** (`withTransaction(async () => { ... })`) and call repository methods or global `query()` directly:
    - `modules/order/application/useCases/CreateOrder.ts:442`
    - `modules/order/application/useCases/UpdateOrderStatus.ts:57`
    - `modules/order/application/useCases/UpdatePaymentStatus.ts:55`
    - `modules/order/application/useCases/UpdateFulfillmentStatus.ts:55`
    - `modules/order/application/useCases/ProcessRefund.ts:90`
    - `modules/order/application/useCases/CancelOrder.ts:64`
    - `modules/payment/application/useCases/ProcessRefund.ts:79`
    - `modules/payment/infrastructure/repositories/PaymentTransactionRepositoryImpl.ts:126`
    - `modules/basket/infrastructure/repositories/BasketRepository.ts:401`
    - `modules/customer/application/useCases/RegisterCustomer.ts:105`
    - `modules/fulfillment/application/useCases/CreateFulfillment.ts:74`
- **Impact**:
  1. **Zero atomicity**: Every statement auto-commits on a separate connection. A failure midway through `CreateOrder` (e.g., `createDiscount` or `createTax` fails) leaves orphaned partial order rows permanently committed.
  2. **Connection-pool self-deadlock**: With `POSTGRES_POOL_MAX=10` (`libs/db/poolConfig.ts:51`), 10 concurrent `CreateOrder` calls each hold 1 connection idle inside an empty `BEGIN`, and then all 10 block waiting for an 11th connection to execute `orderRepository.save()` until `connectionTimeoutMillis` (2s) times out.
- **Recommendation**:
  Propagate the active `PG.PoolClient` via `AsyncLocalStorage` in `libs/db/transaction.ts` and support nested transactions via SQL `SAVEPOINT`:

  ```typescript
  // libs/db/transactionContext.ts
  import { AsyncLocalStorage } from 'node:async_hooks';
  import type { PoolClient } from 'pg';

  interface TxState {
    client: PoolClient;
    depth: number;
  }

  export const txStorage = new AsyncLocalStorage<TxState>();
  export const getActiveTxClient = (): PoolClient | undefined => txStorage.getStore()?.client;
  ```

  - Inside `libs/db/pool.ts`: `query()` and `queryOne()` check `getActiveTxClient() ?? getActivePool()`.
  - Inside `withTransaction(fn)`: if already inside `txStorage`, issue `SAVEPOINT sp_<depth>` / `RELEASE SAVEPOINT` / `ROLLBACK TO SAVEPOINT`; otherwise `pool.connect()` + `BEGIN` and run `txStorage.run({ client, depth: 0 }, () => fn(tx))`.
  - **Bonus**: Domain repositories stay 100% pure (no leaky `tx?: TxClient` parameter threading across 45 modules), and all 11+ broken call sites immediately become genuinely atomic.

---

### INT-02 (P0): Transactional Outbox Never Called + Unawaited `eventBus.emit()` Crashes the Server

> **Status**: ✅ Implemented (Dec 2026). `deferStatementInTx()` (`libs/db/transactionContext.ts`) lets `postgresProvider.publish()` defer the outbox INSERT to the commit boundary on the same connection — every `eventBus.emit()` inside `withTransaction()` is now atomic with the business write, awaited or not. `eventBus.emit()` attaches a logging `.catch` so fire-and-forget emits can no longer crash the process via `unhandledRejection → shutdown` (awaiting callers still see rejections). `dispatch()` runs handlers under `runWithCorrelationId()` and awaits `EventEmitter` listeners with the same error boundary. `@typescript-eslint/no-floating-promises` is enabled as an error for `libs/`, `boot/`, `web/`, `scripts/`, `app.ts`, `worker.ts` (8 violations fixed); the ~725 fire-and-forget call sites in `modules/` are guarded by the emit safety net — a mechanical `await` sweep remains as follow-up. Per-handler idempotency landed: `processedEvent(eventId, handlerName)` (migration `20261201000006`) records handler success; redeliveries re-run only failed handlers — enabled only for durable transports with a DB (memory/in-process dispatch skips it).

- **Evidence**:
  - `writeToOutbox()` has **0 call sites** in `modules/` (only referenced in `libs/events/providers/postgres/` and docs), while `eventBus.emit()` has **321 call sites**.
  - Multiple critical use cases invoke `eventBus.emit(...)` **without `await`** — e.g., `modules/order/application/useCases/CreateOrder.ts:314` and `modules/checkout/application/useCases/CompleteCheckout.ts:74`.
  - `app.ts:510-517` registers `process.on('unhandledRejection', () => shutdown('unhandledRejection'))`.
- **Impact**:
  1. **Silent event loss & dual-write inconsistency**: If the process crashes between DB commit and `eventBus.emit()`, downstream fulfillment, analytics, email, webhooks, and loyalty never fire.
  2. **Process-wide availability outage**: Any unawaited `eventBus.emit()` whose handler throws (in `memory` mode) or whose outbox `INSERT` transiently fails (in `postgres` mode) triggers `unhandledRejection` and **drains/shuts down the entire web server**.
  3. **Lost `correlationId` & non-idempotent fan-out retries**: `libs/events/eventBus.ts:48-79` does not re-enter `correlationId` `AsyncLocalStorage` during `dispatch()`, does not await `this.emitter.emit(...)` listeners, and retries _all_ handlers if handler #N fails — causing duplicate emails or duplicate side effects for handlers #1..#(N-1).
- **Recommendation**:
  1. Once `txStorage` (INT-01) is in place, make `postgresProvider.publish()` automatically write to `platformEventOutbox` using `getActiveTxClient() ?? pool` when `eventBus.emit()` is called inside `withTransaction()`. Every transactional use case immediately gets true atomic outbox semantics with zero boilerplate.
  2. Enable `@typescript-eslint/no-floating-promises` in `eslint.config.mjs` to catch every unawaited `eventBus.emit()` at lint time.
  3. Wrap `eventBus.dispatch(payload)` in `runWithCorrelationId(payload.correlationId, ...)` so worker/outbox logs retain end-to-end request correlation.
  4. Introduce per-handler idempotency tracking (`processedEvent(eventId, handlerName)` with a unique constraint) or fan-out-per-subscriber outbox rows so retrying one failed handler never re-executes already-succeeded handlers.

---

### INT-03 (P0): `DATABASE_URL` Silently Disables Outbox & RBAC Policies + Outbox Pool Starvation

> **Status**: ✅ Implemented (Dec 2026). `isDatabaseConfigured()` (`libs/db/poolConfig.ts`) now gates the outbox dispatcher and `loadOrgRolePolicies()` in `app.ts` — both accept `DATABASE_URL`. `dispatchBatch()` claims via `pool.query` and `dispatchOne` updates row status through the pool — no `PoolClient` is held across parallel handler execution. Covered by `outboxDispatcher.test.ts` incl. a `DATABASE_URL` regression test. LISTEN/NOTIFY wakeup and scheduled `cleanupProcessedEvents` remain as follow-up.

- **Evidence**:
  - `libs/events/providers/postgres/outboxDispatcher.ts:94`: `if (!process.env.POSTGRES_HOST) return;`
  - `app.ts:100`: `if (process.env.POSTGRES_HOST) { loadOrgRolePolicies()... }`
  - `libs/db/poolConfig.ts:45-47`: Azure and GCP IaC templates configure `DATABASE_URL` instead of `POSTGRES_HOST`.
  - `libs/events/providers/postgres/outboxDispatcher.ts:97-152`: `dispatchBatch()` checks out **one** `PG.PoolClient` and holds it across `await Promise.all(claimResult.rows.map(row => dispatchOne(client, ...)))` — concurrently multiplexing up to 20 updates on a single `pg.PoolClient` while holding that connection hostage during slow outbound HTTP webhooks/emails.
  - `libs/events/providers/postgres/outboxDispatcher.ts:333-347`: `cleanupProcessedEvents()` executes an unbounded `DELETE ... RETURNING "eventOutboxId"` (table lock / WAL spike) and is not scheduled in `boot/scheduledJobs.ts`.
- **Recommendation**:
  1. Replace `Boolean(process.env.POSTGRES_HOST)` checks with a single helper `isDatabaseConfigured()` checking `Boolean(process.env.DATABASE_URL || process.env.POSTGRES_HOST)`.
  2. In `outboxDispatcher.ts`, claim the batch with a single `pool.query(...)` (no held `PoolClient`!), release immediately, dispatch each event concurrently with bounded concurrency (`p-limit`), and update each row's terminal status via `pool.query(...)`.
  3. Add PostgreSQL `LISTEN/NOTIFY` wakeup (with a 5s fallback poll) to eliminate constant 500ms idle polling load on PostgreSQL when the outbox is empty.
  4. Schedule batched `cleanupProcessedEvents` (e.g., `DELETE ... WHERE "eventOutboxId" IN (SELECT ... LIMIT 5000)`) in `boot/scheduledJobs.ts`.

---

### INT-04 (P1): Multi-Replica Concurrency Hazards & Missing Row Locking

> **Status**: 🟡 Partially implemented (Dec 2026). `CronScheduler.executeJob` now takes a session-level PostgreSQL advisory lock (`pg_try_advisory_lock(hashtextextended('cron:<jobId>', 0))` on a dedicated pooled client — non-blocking, so a second replica skips instead of double-running; auto-released on client release, explicit `pg_advisory_unlock` in `finally`). Interval callbacks carry up to 3s jitter so replicas don't align. Job failures are now `logger.error`'d (previously only pushed to in-memory history), and `runJobNow` returns the latest run via `findLast` (was `find` → oldest). `AsyncJobQueue` gained a 1,000-item cap (drop + error log), `_delay` is honored via `setTimeout` deferral in `scheduleEmail`, and `shutdown()` drains in-flight jobs (10s bound, unref'd timer) — invoked from `cronScheduler.shutdown()` which `app.ts`/`worker.ts` already call on SIGTERM/SIGINT. `AsyncJobQueue` is now durable: every `JobScheduler.schedule*` call persists a `backgroundJob` row (kind + payload + priority + scheduledAt) before enqueueing — `libs/jobs/asyncJobQueue.ts` tracks `pending→running→completed/failed` transitions (attempts, lastError, finishedAt), and `recoverDurableJobs()` at the end of `initializeScheduledJobs` re-enqueues pending rows and stale `running` rows (>10 min) through the registered creators (email/report/notification); unknown kinds are marked failed. Financial read-modify-write paths are now serialized (INT-04): `OrderRepository.findByIdForUpdate` (row lock inside `withTransaction`, org-scope preserved) guards `ProcessRefund`/`CancelOrder`/`UpdatePaymentStatus`/`UpdateFulfillmentStatus`/`UpdateOrderStatus` — the whole read→mutate→save sequence sits inside one tx; `giftCardRepo.redeemGiftCard`/`reloadGiftCard`/`refundToGiftCard` use `getGiftCardForUpdate` + an atomic conditional debit (`AND "currentBalanceCents" >= $amt` + `RETURNING` rowcount check → `GiftCardInsufficientBalanceError`); `couponRepo.recordUsage` locks the coupon row `FOR UPDATE` and increments atomically guarded (`maxUsage IS NULL OR usageCount < maxUsage` — overshoot throws); `CheckoutRepository.findByIdForUpdate` + `CompleteCheckout` inside `withTransaction` make duplicate completions idempotent (post-lock re-check returns the completed response); `storeCreditLedger` computes `balanceAfterCents` **inside the INSERT** via a correlated SUM and `DebitStoreCredit`/`CompleteReturnRequest` serialize per-customer ledger writes via `pg_advisory_xact_lock(hashtext('storeCredit:<customerId>'))`; `loyaltyRepo.adjustCustomerPoints` runs read→adjust→record→tier-check in one tx with a `FOR UPDATE` row lock + atomic `GREATEST(0, currentPoints + $x)` arithmetic. Test doubles updated: `lazyMock` proxies alias `*ForUpdate` to the base mock and `withTransaction` is a reset-proof plain fn in order/checkout/returns `testUtils`. `b2bCompany` has no incremental balance write path yet (whole-entity upsert only) — nothing to lock. Remaining: none for the audited write paths — a periodic re-audit is needed as new mutation paths land.

- **Evidence**:
  - `libs/jobs/cronScheduler.ts:36-229`: Pure in-process `setInterval` with **no distributed lock**. Running `yarn prd:run:pm2` (`-i max`) or scaling ECS/Cloud Run/worker replicas causes every replica to run every scheduled job simultaneously.
  - `libs/jobs/cronScheduler.ts:107-120`: Caught job errors are **never logged** via `logger.error` (only pushed to an in-memory array).
  - `libs/jobs/cronScheduler.ts:141`: `runJobNow()` calls `this.jobHistory.find(h => h.jobId === id)`, returning the **oldest** run rather than the latest (`findLast`).
  - `libs/jobs/cronScheduler.ts:289-405`: `AsyncJobQueue` is volatile in-memory (emails, reports, notifications lost on deploy/crash), unbounded (no max queue size), ignores `scheduleEmail`'s `_delay` parameter, and is not drained on `shutdown()`.
  - `modules/checkout/application/useCases/CompleteCheckout.ts:46-86`: Read-modify-write without a transaction or `FOR UPDATE` lock; concurrent webhook + client completion double-confirms inventory, double-redeems coupons, and double-emits `checkout.completed`.
  - Across all 45 modules, `FOR UPDATE` appears in only **2 modules** (`inventory` and `webhook`). Coupon usage caps, gift-card/store-credit balances (`returns`), loyalty point redemptions (`loyalty`), B2B credit limits (`b2b`), and cumulative order refunds (`order`/`payment`) are vulnerable to concurrent double-spend races.
- **Recommendation**:
  1. Guard every scheduled job in `CronScheduler.executeJob()` with a non-blocking PostgreSQL session/transaction advisory lock (`pg_try_advisory_xact_lock(hashtext($1))`) or Redis `SET NX PX` lease, add jitter, log failures at `error` level, and fix `findLast`.
  2. Replace volatile `AsyncJobQueue` with the durable outbox / PostgreSQL job queue (or BullMQ on Redis when configured) so emails, notifications, and reports survive deployments.
  3. Add `FOR UPDATE` (or optimistic concurrency `WHERE version = $N`) on all balance/quota/state-transition writes: `checkoutSession`, `promotionCoupon`, `giftCard`, `storeCredit`, `loyaltyAccount`, `b2bCompany`, and `order` refund totals.

---

### INT-05 (P1): Database Driver & Helper Subtle Defects

> **Status**: 🟡 Partially implemented (Dec 2026). `libs/db/client.ts` now reuses `resolvePoolConfig()`, attaches an `'error'` listener that resets the memoized client, and clears `connectPromise` on connection failure. `boot/createApp.ts` `X-Query-Count` middleware now patches `res.end` _before_ `next()` and guards `res.setHeader` with `!res.headersSent`. Remaining: `queryOne` vs `tx.queryOne` `rows.length > 1` normalization and `queryRows<Row>()` helper.

- **Evidence**:
  - **Silent `queryOne` divergence**: `libs/db/pool.ts:171` returns `null` when `res.rows.length > 1`, whereas `libs/db/transaction.ts:70` returns `res.rows[0]`. The same query behaves differently inside vs. outside a transaction.
  - **Ergonomics bug in `query<T>()`**: `libs/db/pool.ts:153-157` returns `null` instead of `[]` for 0 rows, forcing hundreds of `rows || []` checks and preventing `query<DbRow>()` from guaranteeing an array return type (`Promise<T[]>`).
  - **Serverless client (`libs/db/client.ts:13-25`)**: Skips `resolvePoolConfig()` (no SSL/TLS, no `statement_timeout`, no `query_timeout`, no `'error'` listener), and caches a rejected `connectPromise` forever if the initial connect fails, permanently wedging the Lambda container.
  - **`app.ts:432-438` (`X-Query-Count` middleware)**: Still invokes `startQueryCounterContext(() => next())` _before_ patching `res.end` (so synchronous responses miss the header) and calls `res.setHeader` without checking `if (!res.headersSent)`.
- **Recommendation**:
  1. Standardize `queryOne` to return `res.rows[0] ?? null` (and add a strict `queryExactOne` that throws on `rows.length > 1`).
  2. Introduce `queryRows<Row>(sql, params): Promise<Row[]>` returning `[]` on empty sets (incrementally migrating callers off `query<Row[]>()`).
  3. Fix `libs/db/client.ts` to reuse `resolvePoolConfig()`, attach `client.on('error', resetClient)`, and clear `connectPromise` on rejection/disconnect.
  4. Patch `res.end` _before_ invoking `next()` in `app.ts:432`, guarded by `if (!res.headersSent)`.

---

## 3. Security Posture Review

> Note: This builds directly on top of the December 2026 security remediation (`95afd162`) and focuses strictly on **live, unfixed vulnerabilities and structural security gaps** verified in the current `HEAD`.

### SEC-01 (P0 — Critical): Active `ORDER BY` SQL Injection Across 10+ Repositories

> **Status**: ✅ Implemented (Dec 2026). `sanitizeOrderBy()` / `sanitizeSortDirection()` / `buildOrderClause()` added to `libs/db/searchHelpers.ts`; all 15 affected query sites across `modules/` and `libs/` now route through compile-time allowlists, and `yarn lint:sql` (`scripts/check-sql-schema.ts`) fails CI on any `ORDER BY` clause interpolating an unsanitized expression.

- **Evidence**:
  Controllers pass raw `req.query.orderBy` and `req.query.orderDirection` directly into use cases and repositories (e.g., `modules/order/interface/controllers/orderBusinessController.ts:42-56`), which interpolate them directly into SQL without allowlist validation:
  - `modules/order/infrastructure/repositories/OrderRepository.ts:76, 103`: `ORDER BY "${orderBy}" ${orderDir.toUpperCase()}`
  - `modules/customer/infrastructure/repositories/CustomerRepository.ts:40`
  - `modules/coupon/infrastructure/repositories/CouponRepository.ts:59`
  - `modules/inventory/infrastructure/repositories/StoreDispatchRepository.ts:51`
  - `modules/inventory/infrastructure/repositories/InventoryRepository.ts:88`
  - `modules/payment/infrastructure/repositories/PaymentTransactionRepositoryImpl.ts:84`
  - `modules/gdpr/infrastructure/repositories/GdprRepository.ts:47`
  - `modules/promotion/infrastructure/repositories/promotionRepo.ts:155`
  - `modules/promotion/infrastructure/repositories/discountRepo.ts:272`
  - `modules/promotion/infrastructure/repositories/couponRepo.ts:237, 274`
  - `modules/pricing/infrastructure/repositories/pricingRuleRepo.ts:254`
- **Impact**: Any authenticated customer (via `GET /customer/order` or GraphQL `myOrders`) or business user can inject arbitrary SQL via `orderBy` (breaking out of double quotes) or `orderDirection` (appending subqueries/expressions) to exfiltrate data across tenants (blind boolean/time-based SQLi).
- **Recommendation**:
  1. Create a shared `sanitizeOrderBy<const T extends readonly string[]>(column: string | undefined, direction: string | undefined, allowedColumns: T, defaultColumn: T[number])` utility in `libs/db/searchHelpers.ts` that strictly maps against a compile-time allowlist and restricts direction to `'ASC' | 'DESC'`.
  2. Add a check in `scripts/check-sql-schema.ts` (and/or Semgrep rule) that **fails CI** whenever any template literal containing `ORDER BY` interpolates a non-sanitized expression.

---

### SEC-02 (P0 — Critical): RBAC Policy Engine Unenforced (44/45 Modules) & Multi-Tenant Isolation Gaps

> **Status**: 🟢 Implemented (Dec 2026). Router-level RBAC is now enforced everywhere: all 49 business routers mounting `isOrganizationLoggedIn` also mount `requireResourceAccess('<resource>')` (method→action mapping: `GET→view`, `POST→create`, `PUT/PATCH→update`, `DELETE→delete`), and every `/admin/*` path prefix maps to a resource in `web/admin/adminRouters.ts`. `libs/rbac/defaultRoles.ts` gained the `organization` (org-owner `*:*`), `super_admin`, `admin` policies plus case-insensitive lookup; `SUPPORT`/`OPERATIONS` gained the `store`/`analytics`/`reporting`/`customer` reads their portals need. Tenant scoping is fixed at two levels: `resolveOrganizationId` normalizes the org id across token shapes (org-owner JWTs carry it in `id`, not `organizationId` — the root cause of the silent no-op), and `libs/auth.ts` stamps it onto `req.user` after JWT+session auth. `GET /business/orders` (list + stats + get-by-id/number) now always injects `organizationId` via an `EXISTS store.organizationId` clause (`OrderFilters.organizationId`, `findById/findByOrderNumber` optional scope param) and fails closed 403 when the scope is absent; `storeChannelError` passes the resolved org id so cross-org `storeId`/`channelId` params are rejected. The same leak pattern was audited across all 58 business controllers and fixed in the two other confirmed org-scoped reads: `listCoupons` (promotionCoupon, `organizationId` filter incl. platform-shared NULL rows) and `listProducts` (was trusting a **client-supplied** `?organizationId=` query param — now derived from the token via `resolveOrganizationId`, ignoring the param and failing closed without a scope; `createProduct` uses the resolver too). Audited-but-legitimately-global: `customer`/`currency`/`taxRate`/`taxZone`/`taxCategory` tables carry no `organizationId` (platform-shared). Store-chain scoping now covers: `listReturns`/`getReturn` (orderReturn→order→store), `listBaskets` (basket→store), `listStoreDispatches` (from/to store→org), `listInventoryLocations` (store OR distributionWarehouse chain, incl. platform-shared NULL-org warehouses), `getPurchaseOrders` (distributionWarehouse→org), and `pickupLocationPort.findAll` (storePickupLocation→store→org — all callers may pass `organizationId` via the new optional param). Single-get endpoints are scoped too: `getProduct` + `getCoupon` (post-fetch org check — NULL-org shared records stay readable), `getStoreDispatch` (from/to-store EXISTS), `getPurchaseOrderById` + `getReceivingRecordById` (warehouse EXISTS), `getBasket`/`getBasketSummary`/`deleteBasket` (store-chain; NULL-storeId guest baskets unscoped), and `getInventoryLocation` (pickup-location→store EXISTS — `PickupLocationPort.findById`/`getLocation` take optional `organizationId` end-to-end). Static coverage is enforced by `libs/rbac/routerCoverage.test.ts`. Mutation endpoints are hardened via verify-then-mutate: order commands (`UpdateOrderStatus`, `CancelOrder`, `ProcessRefund`, `GetOrderExplainability`, `UpdatePaymentStatus`, `UpdateFulfillmentStatus`, `AddOrderNote`) pass `command.organizationId` into the scoped `findById`; the 7 return state-transition use cases + `adminReturnsController` and the 4 store-dispatch transitions + `StoreDispatchController` do the same. Supplier mutations use shared guards in `purchaseOrderController`/`receivingController` — `requireOwnedPurchaseOrder`/`requireOwnedReceiving` verify the parent record via the scoped getter (404 on foreign) before update/delete/approve/cancel/send, and `requireOwnedPOItem`/`requireOwnedReceivingItem` resolve item id → parent record → parent check for `/purchase-order-items/:id` and `/receiving-items/:id` sub-resources (including `getPurchaseOrderItems`, `addPurchaseOrderItem`, `getReceivingItems`, `createReceivingItem`). `requireStoreAccess()` is now mounted globally on all business routers + the `/admin/*` prefix map (covers `storeId` in body/query) and per-route on `:storeId` path params in `assortmentBusinessRouter` and `themeRouter` — staff sessions carrying `storeId`/`storeIds` claims (stamped by `libs/auth.ts` from the session) are confined to their assigned stores; org owners with no store claims pass through. Warehouse and store modules closed the same way: `warehouseBusinessController` derives the org scope from the token for every handler (`getWarehouses`/`getWarehousesByMerchant`/`getWarehousesByCountry`/`getFulfillmentCenters`/`getReturnCenters`/`getWarehouseById`/`getWarehouseByCode`/`getDefaultWarehouse` — NULL-org warehouses treated as platform-shared), forces `createWarehouse`'s `organizationId` to the caller's org, and guards `update`/`delete`/`setDefault`/`activate`/`deactivate` via a `requireOwnedWarehouse` verify-then-mutate check; `StoreController` resolves `organizationId` from the token for `listStores`/`getStoresByBusiness`/`createStore`/`createStoreHierarchy` (client-supplied query/path/body values are ignored or rejected) and post-fetch-checks `getStore`/`getStoreBySlug`. Remaining: `Supplier` master records have no org link in the schema (needs a column + migration decision); `Supplier` master records now carry `organizationId` (migration `20261201000001_supplier_addOrganizationId`, NULL = platform-shared) with the full controller surface scoped — list post-filters, get-by-id/code 404s on foreign, create forces the caller's org, and every mutation + address sub-resource goes through `requireOwnedSupplier`/`requireOwnedSupplierAddress` verify-then-mutate; `loyalty`/`membership` are customer-chained and **accepted as platform-global by design** (customers are global); returns' residual port methods (`findByReturnNumber`, `findByOrderId`, `findByCustomerId`, `findInTransit`, `findNeedingInspection`) and the supplier filtered fan-outs (`listPurchaseOrders?status|supplierId|warehouseId=`, `listReceivingRecords?status|warehouseId|supplierId=`) now take the optional `organizationId` end-to-end and apply the warehouse/order-chain EXISTS clause — every reachable read path in the audited modules is scoped; a full **route-level `requirePermission` map is now enforced**: 110 action-verb routes across 30 business routers carry an explicit permission overriding the method→action default — `refund→refund`, `approve|reject→approve`, `publish→publish`, `payout→manage`, `export→export`, `import→import`, `reset|force|void|manage→manage`, and state transitions (`activate|deactivate|suspend|cancel|close|complete|transition|assign|archive|reopen|verify|confirm|submit|pay|send|notify|transfer|allocate|dispatch`) → `update`; customer/public routers stay exempt; and `orgPolicyCache` is now **distributed**: policy writers bump a shared `orgpolicy:version` key after reloading locally, `requirePermission`/`requireResourceAccess` run a throttled (10s/process) version check via `refreshOrgPoliciesIfStale()` and reload on drift — with `CACHE_BACKEND=redis` replicas converge in ≤10s without restart — while a boot-time `startOrgPolicyRefresher()` (60s) converges use-case-level `checkPermission` paths that bypass middleware (memory backend reloads unconditionally per tick since Postgres is the only cross-replica channel there).

- **Evidence**:
  - `libs/rbac/*` implements a full role/policy/field-level RBAC engine advertised as an Enterprise Feature in `README.md:93`.
  - Actual enforcement across the entire codebase: **only 1 file** (`modules/identity/interface/controllers/identityBusinessController.ts:54`) calls `checkPermission()`. **0 files in `web/`** and **0 of the other 44 modules** call `requirePermission`, `assertPermission`, `checkPermission`, or `requireStoreAccess`.
  - Multi-tenant scoping gap: `modules/order/interface/controllers/orderBusinessController.ts:41-61` (`GET /business/orders`) only validates `storeId`/`channelId` if provided; omitting them returns orders across **all organizations**.
  - `libs/rbac/checkPermission.ts:19-33`: `orgPolicyCache` is loaded once at boot in-memory; policy changes made on Replica A never propagate to Replicas B..N (and never load at all on `DATABASE_URL` deployments — see INT-03).
- **Impact**: Any authenticated user in an organization (including a `viewer` or `cashier`) has unrestricted super-user CRUD access across products, orders, refunds, webhooks, integrations, GDPR, and payouts; and in multi-tenant deployments, omitting filter params risks cross-tenant data disclosure.
- **Recommendation**:
  1. **Enforce RBAC by default at router/controller boundaries**: Add a route-audit test (mirroring the `isOrganizationLoggedIn` audit) that fails CI if any `/business/*` or `/admin/*` mutating route lacks a `requirePermission(resource, action)` middleware or use-case `assertPermission()` call.
  2. **Enforce multi-tenancy by construction**: Derive `organizationId` from `req.user.organizationId` (never optional from query params) inside a tenant-scoping middleware and propagate it via `AsyncLocalStorage`, or adopt PostgreSQL Row-Level Security (`SET LOCAL app.current_org_id = ...`) on tenant-owned tables.
  3. Move `orgPolicyCache` onto `libs/cache` (Redis-backed with short TTL + explicit pub/sub or event-bus invalidation on policy update).

---

### SEC-03 (P0 — Critical): Stored XSS in PageBuilder & 72 Inline `<script>` Tags Broken in Production CSP

> **Status**: ✅ Implemented (Dec 2026). Per-request `res.locals.cspNonce` middleware (before helmet) + `'nonce-…'` `script-src` directive; all 74 inline `<script>`/JSON-LD blocks across `web/` now carry `nonce="<%= cspNonce %>"`. `web/admin/views/pagebuilder/preview.ejs` and `web/admin/views/theme/preview.ejs` (same sinks, previously unflagged) are hardened: `headTags` filtered via `isSafeHeadTag`, `customCss` via `sanitizeInlineCss`, `bodyAttributes` via `isSafeBodyAttributeName` (all in new `libs/htmlSanitize.ts`), and every client-side interpolation escaped/`safeUrl`'d/allowlisted. Also fixed the `settings.productsPerRow` JS-injection vector and removed a broken server-side `renderBlock()` call that 500'd the pagebuilder preview whenever a draft had blocks. `html`/`rich-text` block types still render raw markup by design — neutralized by the nonce + `script-src-attr 'none'`. Remaining: production CSP smoke check (needs integration env), swapping the regex sanitizers for `sanitize-html`/`DOMPurify` if richer markup ever needs to survive, and migrating ~180 inline event handlers (`onclick=`/`onchange=` across `web/**/*.ejs`) to `addEventListener` — those are already blocked by `script-src-attr 'none'` in every environment (pre-existing breakage, not a regression from this change).

- **Evidence**:
  - `web/admin/views/pagebuilder/preview.ejs`:
    - Line 9: `<%- tag %>` injects raw unsanitized HTML tags into `<head>`.
    - Line 21: `<%- theme.customCss %>` inside `<style>` permits `</style><script>...` breakout.
    - Lines 46–152: Client-side `renderBlock()` interpolates `c.text`, `c.html`, `c.src`, `c.alt`, `c.headline`, `c.ctaLink`, `c.url`, `block.typeId`, etc. unescaped into `container.innerHTML`.
  - `app.ts:138-148`: In production (`NODE_ENV=production`), CSP `script-src` removes `'unsafe-inline'` and configures **no CSP nonce**. Yet `web/` contains **72 inline `<script>` blocks** (including `theme/detail.ejs`, `pagebuilder/builder.ejs`, `pagebuilder/preview.ejs`, `analytics/*.ejs`, `addresses/*.ejs`, `content/media/upload.ejs`).
  - `app.ts:46-47`: Production CSP pins **two** different versions of `@tabler/core` (`1.4.0` and `1.0.0-beta17`) and allows `https://www.googletagmanager.com` (known CSP bypass surface if untrusted containers are loaded).
- **Impact**:
  1. Stored XSS in Admin Panel (a malicious theme/pagebuilder block compromises admin sessions/actions).
  2. **Broken production UI**: Every admin chart, pagebuilder preview/editor, theme editor, address form, and DAM uploader that relies on inline `<script>` silently fails to execute in production browsers.
- **Recommendation**:
  1. Generate a cryptographically random 128-bit `res.locals.cspNonce` per request in `app.ts`, add `'nonce-${res.locals.cspNonce}'` to Helmet's `script-src`, and migrate inline `<script>` tags to either external fingerprinted JS modules (preferred) or `<script nonce="<%= cspNonce %>">` + `data-*` JSON `<script type="application/json">` islands.
  2. Sanitize all rich-text/HTML/CSS/head-tag inputs server-side with a battle-tested HTML sanitizer (`sanitize-html` or `DOMPurify` + `jsdom`), validate URLs against `https:`/`http:`/`/` (blocking `javascript:`), and build DOM nodes with `textContent`/safe attributes instead of raw string-concatenated `innerHTML`.
  3. Add an integration/E2E smoke check in `NODE_ENV=production` verifying 0 CSP violations on Admin and Storefront pages.

---

### SEC-04 (P1 — High): Unthrottled `/health` & `/ready` Database DoS + Minor Auth/Crypto Gaps

> **Status**: 🟡 Partially implemented (Dec 2026). Readiness probes are now cached ~3s with single-flight coalescing (`libs/health.ts` `checkCacheMs`), `/metrics` bearer auth uses `safeEqual` in both `app.ts` and `worker.ts`, and `libs/auth.ts` enforces the `Bearer ` scheme prefix. Remaining: social/SSO/B2B paths in `AUTH_RATE_LIMITED_PATHS` + per-account rate limiting, CSRF `sec-fetch-site` bypasses, `safeFetch` DNS-rebinding/redirect hardening, `fieldCrypto` key rotation/AAD, and Docker base image digest pinning.

- **Evidence**:
  - `app.ts:202-210` mounts `/live`, `/ready`, `/health` **before** `globalLimiter` (`app.ts:236`), and `libs/health.ts:54-70` runs `SELECT 1` + `redis.ping()` on **every** request with zero caching. Also `libs/httpSecurity.ts:39` exempts `/health`, `/live`, `/ready` from `ORIGIN_VERIFY_SECRET`, so direct-to-origin floods hit PostgreSQL unthrottled.
  - `app.ts:219` & `worker.ts:83`: `bearer === 'Bearer ' + metricsToken` uses non-constant-time equality (should use `safeEqual` from `libs/httpSecurity.ts`).
  - `libs/httpSecurity.ts:70-88`: `AUTH_RATE_LIMITED_PATHS` omits social login (`/customer/identity/:provider/*`), SSO callbacks (`/business/sso/*`), and B2B auth endpoints, and enforces IP-only limits (vulnerable to distributed credential stuffing).
  - `libs/csrfProtection.ts:182-186`: `createCsrfTokenProtection()` allows unsafe requests with **no `_csrf` token** whenever `sec-fetch-site` is `'same-origin'` or `'none'` — downgrading synchronizer-token enforcement to warning-only.
  - `libs/auth.ts:73`: `authHeader.split(' ')[1]` does not verify the `Bearer` scheme prefix (unlike `hasBearerToken` on line 8).
  - `libs/safeFetch.ts:245-265`: DNS rebinding TOCTOU gap between `lookup()` and `fetch()`, and cross-origin redirects preserve `init.headers` (leaking `Authorization`/`Cookie` headers to redirect destinations).
  - `libs/fieldCrypto.ts:13-75`: Single `INTEGRATION_ENCRYPTION_KEY` with no key-rotation support (`enc:v2:` / previous-key fallback), no AES-GCM AAD (`table:rowId:column`) preventing cross-row ciphertext swapping, and not checked in `validateAllSecrets()` at boot.
  - **CI Supply-Chain Drift**: `README.md:132` claims `Semgrep + OSV-Scanner, SHA-pinned CI actions`, yet `.github/workflows/` has **no** Semgrep or OSV-Scanner workflows, uses mutable tags (`actions/checkout@v5`, `actions/setup-node@v4`), and `infra/docker/Dockerfile` uses unpinned base tags (`node:22-alpine`) and downloads the RDS CA bundle without checksum verification.
- **Recommendation**:
  1. Cache `healthService.readiness()` results for 2–5 seconds with single-flight coalescing so floods never amplify to PostgreSQL/Redis, and apply a lightweight per-IP rate limit on public `/health`.
  2. Use `safeEqual()` for `METRICS_TOKEN`; add social/SSO/B2B paths to `AUTH_RATE_LIMITED_PATHS` + add per-account/email rate limiting (Redis sliding window) for credential-stuffing protection.
  3. Tighten `createCsrfTokenProtection()` to require valid `_csrf` tokens on all cookie-authenticated unsafe requests (remove the `sec-fetch-site: none` bypass immediately, and remove the `same-origin` bypass after auditing form coverage).
  4. Harden `safeFetch` with a custom `undici.Agent` pinning the validated resolved IP (eliminating DNS rebinding) and strip `Authorization`/`Cookie` headers when redirect changes origin.
  5. Add key-ring versioning (`INTEGRATION_ENCRYPTION_KEYS` / `kid` prefix) + AAD binding + boot-time validation to `libs/fieldCrypto.ts`.
  6. Pin all GitHub Actions to full 40-char commit SHAs (managed by Renovate/Dependabot), pin Docker base image digests, and add actual Semgrep + OSV-Scanner + `yarn sec:check` CI jobs.

---

## 4. Performance & Scalability Review

### PERF-01 (P1): Auth Hot-Path Database Amplification

> **Status**: 🟢 Implemented (Dec 2026). `jti` claims were already minted on every access token (`jwtHelpers.ts` `jti: generateUUID()`); `libs/tokenBlacklist.ts` records revocations as `tokenbl:<jti>` in a namespaced `createCache` with TTL = the token's remaining lifetime (dual-written alongside the PG row in `TokenRepository.blacklistToken`, so `identityTokenBlacklist` stays the durable audit store). `isAccessTokenBlacklisted(token, jti, iat, userType, userId)` checks the cache first; when `CACHE_BACKEND=redis` a cache miss is authoritative — **0 Postgres queries on the authenticated hot path** — and with the memory backend (or legacy `jti`-less tokens) it falls back to a PG lookup so cross-replica revocation keeps working. Remaining hardening landed: (a) `realm` + `iss: 'commercefull'` claims are minted on every token, so `boot/graphql.ts` verifies the hinted realm's secret first instead of trial-verifying all three (hint-first-then-fallback, not a hard filter); (b) stored tokens are **SHA-256 hashed at rest** — `identityRefreshTokens.token` + `identityTokenBlacklist.token` write `sha256Token(token)` and every lookup dual-matches `IN ($raw, $hash)` for backward compatibility with pre-existing plaintext rows; (c) **per-principal revocation epoch**: `revokeAllForUserWithType` now writes an `epoch:<userType>:<userId>` sentinel row (`invalidatedAt` = epoch) plus a `tokenbl` cache entry via `recordTokensRevokedBefore`, and the hot-path check treats `iat*1000 <= epoch` as revoked — force-logout-all now kills live access tokens, not just refresh tokens. `SessionService.updateActivity` stays throttled to one write per session per 60s.

- **Evidence**:
  - `libs/auth.ts:43-52`: `isAccessTokenBlacklisted(token)` runs a PostgreSQL `SELECT` against `"identityTokenBlacklist"` comparing the **full raw JWT string** on **every single authenticated REST and GraphQL request**.
  - `libs/auth.ts:129` & `boot/graphql.ts:99`: `SessionService.updateActivity(sessionId)` performs a synchronous DB/Redis **write** on every authenticated web/GraphQL request, even for read-only GETs.
  - `boot/graphql.ts:75-89`: Tries up to 3 JWT secrets sequentially per request (and omits `B2B_JWT_SECRET`).
- **Impact**: At 1,000 req/s, authentication alone adds 1,000 PostgreSQL point lookups on wide unindexed/large-key JWT strings + unnecessary session writes, limiting horizontal scale and consuming a large fraction of the 10-connection default pool (`POSTGRES_POOL_MAX=10`).
- **Recommendation**:
  1. Include a `jti` (UUIDv7) and `realm` (`iss`/`aud`) claim in every minted JWT so verification selects the exact realm secret in O(1) without trial loops.
  2. Store revoked tokens in **Redis** keyed by `revoked:jti:<jti>` with TTL equal to the remaining access-token lifetime (<= 15 min) — and hash tokens (SHA-256) in PostgreSQL if Redis is absent, fronted by a short-TTL cache or `user.tokensRevokedBefore` epoch.
  3. Throttle `SessionService.updateActivity()` so it writes at most once every 60 seconds per session.

---

### PERF-02 (P1): `libs/cache` Memory Leak, Stampede Risk, Serialization Drift & Near-Zero Adoption

> **Status**: 🟡 Partially implemented (Dec 2026). `MemoryCache` is now a bounded LRU (`maxEntries`, default `1000`, configurable via `createCache({ maxEntries })`), which also caps the `?store=<random>` negative-cache OOM vector, and `getOrSet()` is single-flight in both `MemoryCache` and `RedisCache`. Remaining: backend serialization-contract drift (`Date` handling) and broader read-through caching rollout.

- **Evidence**:
  - `libs/cache/memoryCache.ts:13-53`: Backed by an **unbounded `Map`** with no `maxEntries` / LRU eviction and no expiration sweep. Expired keys live in memory forever unless re-requested.
  - `web/storefront/storeResolutionMiddleware.ts:430`: Calls `storeBySlugCache.getOrSet(storeSlug, ...)` where `storeSlug` comes directly from `req.query.store` — an attacker sending random `?store=<uuid>` strings caches `null` entries indefinitely until Node OOMs.
  - Neither `MemoryCache.getOrSet()` nor `RedisCache.getOrSet()` deduplicates concurrent in-flight misses (thundering herd / cache stampede on hot keys like `marketsCache.getOrSet('active', ...)`).
  - `RedisCache` serializes via `JSON.stringify`/`JSON.parse` (converting `Date` → `string`), while `MemoryCache` returns raw JS objects — causing environment-specific bugs when switching from `memory` (dev/CI) to `redis` (prod).
  - Only **5 runtime files** across the entire 45-module platform use `libs/cache` (`storeResolutionMiddleware`, `themeMiddleware`, `ProductSearchService`, `GetRecommendations`, `storefrontCategoryController`, `analyticsBusinessController`). Hot read-heavy catalog, pricing, currency, tax-rate, and configuration lookups hit PostgreSQL on every request.
- **Recommendation**:
  1. Add bounded LRU capacity (`maxEntries`, default e.g. `1_000`) + periodic expired-entry sweep to `MemoryCache`, and never cache negative (`null`) lookups keyed on arbitrary user query params without strict allowlist/cap.
  2. Add single-flight in-flight promise coalescing (`private inflight = new Map<string, Promise<T>>()`) to `getOrSet()` in both backends.
  3. Normalize serialization contracts (e.g., cache plain JSON DTOs only, enforced by a `JsonValue` TypeScript constraint, or use a structured serializer so `MemoryCache` and `RedisCache` behave identically).
  4. Roll out read-through caching with event-driven invalidation for high-read/low-write entities: active currencies, store/market config, navigation/categories, theme definitions, tax zones/rates, and product detail DTOs.

---

### PERF-03 (P1): Query Efficiency, N+1 Patterns, Unbounded Pagination & GraphQL DataLoaders

> **Status**: 🟡 Partially implemented (Dec 2026). `libs/validation` now exists (Zod) with `parsePagination` — every `parseInt(limit as string)`/`parseInt(offset as string)` call site across **31 controllers** + the product/order GraphQL resolvers now routes through the clamp (`limit` ∈ [1, 100], fallback preserved per-endpoint via the `defaultLimit` param). N+1s fixed: `StoreDispatchRepository.findAll` batches item rows via `dispatchId = ANY($1)` + in-memory grouping (was one query per row), and `OrderRepository.findById`/`findByOrderNumber` run the items/shipping/billing fetches in `Promise.all` (list paths were already batched via `hydrateOrders`). Keyset/cursor pagination landed on the orders path as the reference implementation: `PaginationOptions.cursor` + `PaginatedResult.nextCursor` (types), `libs/db/pagination.ts` (`keysetPredicate`/`nextCursorFor` on the UUIDv7 time-ordered PKs — O(1) deep paging, `total=-1` with COUNT skipped), wired through `OrderRepository.findAll`/`findByCustomerId` → `ListOrdersCommand.cursor` → `GET /business/orders?cursor=`. `getOutboxStats` gained a narrow `status` index + a partial `(createdAt) WHERE status='pending'` index (migration `20261201000003`, CONCURRENTLY + transaction-free). **GraphQL DataLoaders are not needed**: audited all 31 resolver modules — every resolver key is `Query`/`Mutation`/`Subscription` with flat delegation to use cases (no nested field resolvers exist, so no field-resolution N+1 is possible; repo-level batching like `hydrateOrders`/`dispatchId = ANY` already covers list hydration). `SELECT *` reduction landed via a column-projection convention: `yarn db:types` regenerates `libs/db/columns.ts` — a `TABLE_COLUMNS` map + per-table `X_COLUMNS` export (`"col"` lists) + `aliasedColumns` helper — and `scripts/convert-select-star.ts` codemodded **~784 sites** (940 → 156). The residual 156 are legitimate full-row reads (generic repos with runtime table names like `${this.tableName}`, multi-table `JOIN` literals, `RETURNING *`) — enforced by a ratchet: `scripts/check-select-star.ts` runs inside `yarn lint` and fails if `SELECT *` sites exceed `scripts/select-star-baseline.txt` (156); `check-sql-schema` also extended so `SELECT ${X_COLUMNS}` projections keep the `query<DbX>` full-row typing requirement. Keyset adoption extended to the remaining hot list paths: `ProductRepository.findAll` (`productId` keyset, `?cursor=` on `GET /business/products` — `ListProductsCommand` now takes a `PaginationOptions` object), `ReturnRepositoryImpl.findByCustomerId`/`findByStatus` (`orderReturnId` keyset, `?cursor=` on the business + admin returns lists), `AuditRepositoryImpl.findAll` (`auditLogId` keyset, `?cursor=` on both audit admin endpoints), and `PaymentTransactionRepositoryImpl.findTransactionsByCustomerId`/`findAllTransactions` (`paymentTransactionId` keyset, `?cursor=` on `listTransactions` + `getMyTransactions` — `ListTransactionsCommand` also converted to `PaginationOptions`).

- **Evidence**:
  - **`926` `SELECT *` queries** in `modules/` fetch wide JSONB columns (`metadata`, `decisionLog`, `customFields`, `settings`, `rawPayload`) even for list/summary views.
  - **N+1 queries in repositories**: e.g., `modules/inventory/infrastructure/repositories/StoreDispatchRepository.ts:55-60` runs `Promise.all(rows.map(r => this.findItems(r.dispatchId)))` (N separate SQL queries per page); `modules/order/infrastructure/repositories/OrderRepository.ts:46-55` executes 4 sequential queries (`order`, `orderItem`, `shippingAddress`, `billingAddress`) instead of 2 parallel queries (1 for order + items/addresses via `Promise.all`).
  - **Unbounded `limit` across REST & GraphQL**: `modules/order/interface/controllers/orderBusinessController.ts:52` (`parseInt(limit) || 50`), `modules/product/interface/graphql/resolvers.ts:36` (`args.limit ?? 20`), `modules/order/interface/graphql/resolvers.ts:61` (`args.limit ?? 50`), and the underlying repositories have **no upper clamp** (`Math.min(limit, 100)`). Passing `limit=1000000` dumps entire tables into memory.
  - **`OFFSET` pagination everywhere**: `OFFSET $N` degrades linearly ($O(\text{offset})$) on large order/audit/product tables — despite every table already using time-ordered **UUIDv7** primary keys, which are tailor-made for $O(1)$ keyset/cursor pagination!
  - **Zero GraphQL DataLoaders** across 31 GraphQL modules (`boot/graphql.ts:122-154`): nested field resolution across lists scales linearly with result count.
  - **`getOutboxStats()` full-table scan** (`outboxDispatcher.ts:296-303`): Runs `COUNT(*) FILTER` across the entire `platformEventOutbox` table (including historical `'processed'` rows).
- **Recommendation**:
  1. Enforce global pagination clamping (`DEFAULT_LIMIT = 20`, `MAX_LIMIT = 100`) in a single shared `parsePagination()` validator used by all REST controllers and GraphQL resolvers.
  2. Add per-request `DataLoader` instances in `boot/graphql.ts` `buildContext()` for core cross-entity lookups (products, variants, prices, customers, orders, categories).
  3. Replace N+1 loops (like `StoreDispatchRepository.findAll`) with `WHERE "dispatchId" = ANY($1::uuid[])` batch loads, and parallelize independent aggregate sub-queries with `Promise.all`.
  4. Introduce cursor/keyset pagination (`WHERE ("createdAt", "orderId") < ($1, $2)`) on high-growth tables (`order`, `auditLog`, `paymentTransaction`, `product`, `platformEventOutbox`), leveraging existing UUIDv7 monotonicity.
  5. Replace `SELECT *` on hot list endpoints with explicit column projections (especially omitting large `jsonb` columns like `decisionLog` / `metadata` from list views).
  6. Add a partial index on `platformEventOutbox("status", "nextRetryAt") WHERE "status" IN ('pending', 'processing', 'dead_letter')` and restrict `getOutboxStats()` to active/non-processed statuses (or approximate counts via `pg_class.reltuples`).

---

### PERF-04 (P2): Startup, Bundling & Production Runtime Hygiene

- **Evidence**:
  - ~~**`package.json:15` production `--watch` bug**~~ — ✅ Fixed (Dec 2026): `prd:run` no longer passes `--watch`.
  - **`infra/docker/Dockerfile:67-70`**: After bundling `app.mjs` and `worker.mjs` with `esbuild`, the production image still `COPY`s raw TypeScript directories (`libs/`, `modules/`, `boot/`, `scripts/`) — including 759 `*.test.ts` files — bloating image size and attack surface.
  - **`boot/routes.ts:10-55` & `boot/graphql.ts:14-44`**: Statically imports all 45 module barrels even when optional modules are disabled via `moduleRegistry`, paying memory and startup cost for disabled features.
  - **`boot/routes.ts:219`**: Synchronous `fs.readFileSync(openApiPath)` at boot.
  - **`app.ts:83-92` & `boot/graphql.ts:281-291`**: Async startup (`initEventTransport`, `apolloServer.start`, `loadOrgRolePolicies`) is fire-and-forget. `healthService.markStarted()` does not wait for Apollo Server; if `initEventTransport` fails in `app.ts`, the process stays alive as a zombie (liveness 200, readiness 503 forever) instead of exiting non-zero for orchestrator restart.
- **Recommendation**:
  1. Remove `--watch` from `package.json` `prd:run` immediately.
  2. Strip `libs/`, `modules/`, `boot/` (and all `*.test.ts`) from the production Docker stage — ship only `app.mjs`, `worker.mjs`, `public/`, `web/**/views` (EJS only), `locales/`, `migrations/`, and `knexfile.js` (keep migrations in a separate migration job image/stage if desired).
  3. Refactor startup into an explicit `async function start()` that `await`s `initEventTransport()`, `apolloServer.start()`, and `loadOrgRolePolicies()` before calling `healthService.markStarted()` and `server.listen()`, exiting `1` on fatal boot failure.

---

## 5. Code Readability, Consistency & Maintainability

### READ-01 (P1): Add a Single Schema-Validation Layer (`zod`) + Schema-Driven OpenAPI

> **Status**: 🟡 Partially implemented (Dec 2026). `libs/validation/` created with Zod 4.6: exports `z`, `parsePagination` (global limit/offset clamp — see PERF-03), `safeValidate(schema, data)`, and `validateRequest({ body, query, params })` Express 5 middleware (mounted on public identity auth & social-provider routes). Remaining: broader endpoint schema rollout and schema-driven OpenAPI generation.

- **Evidence**:
  - `README.md:212` and `ARCHITECTURE.md:36` list `libs/validation/`, yet **the directory does not exist**.
  - Controllers manually cast unvalidated payloads (`req.body as { ... }`, `req.query.limit as string`, `new Date(query.startDate as string)` — which silently produces `Invalid Date`, `parseFloat(...) * 100` → `NaN`).
  - `CreateOrder.ts:63-248` duplicates **38 fields three times** (`CreateOrderCommandProps`, `CreateOrderCommand` field declarations, and a 38-line constructor assigning `this.x = props.x`) — 185 lines of pure boilerplate before a single line of business logic!
- **Recommendation**:
  1. Adopt **Zod** (or Valibot/TypeBox) in `libs/validation/` with an Express middleware `validateRequest({ params, query, body })` that parses, coerces, clamps pagination, strips unknown keys, and throws a structured `ValidationError` (RFC 7807 `errors: [{ field, code, message }]`).
  2. Generate `docs/generated/openapi.json` directly from the Zod route schemas (`@asteasolutions/zod-to-openapi`) so API validation, TypeScript types, and OpenAPI docs can never drift.
  3. Replace verbose Command boilerplate classes with `readonly` DTO interfaces/types (or `Object.assign` / plain `type CreateOrderCommand = z.infer<typeof CreateOrderSchema>`), cutting thousands of lines of noise across 45 modules while improving readability dramatically.

---

### READ-02 (P1): Unlock Type-Aware ESLint Rules & Tighten TypeScript Strictness

- **Evidence**:
  - `eslint.config.mjs:23` sets `parserOptions.project: './tsconfig.json'` — paying 100% of the type-aware lint compilation time — yet enables **none** of the high-value type-aware `@typescript-eslint` rules!
  - `eslint.config.mjs:43` sets `'no-empty': 'off'`, silently allowing empty `catch {}` blocks (contradicting `docs/guidelines/errors-and-logging.md` §6).
  - `modules/` contains **370 `as unknown as` casts** and **74 `throw new Error(`** calls (contradicting `errors-and-logging.md` §2 rule 5: _"No `throw new Error('...')` in `domain/` or `application/`. Lint-enforced."_).
  - `tsconfig.json` has `"strict": true` but omits `noUncheckedIndexedAccess` and `noFallthroughCasesInSwitch`, and retains a stale `"features/*"` path alias.
- **Recommendation**:
  1. Enable type-aware ESLint rules (start as `warn` if needed, ratchet to `error` per module):
     - `@typescript-eslint/no-floating-promises` (would have caught unawaited `eventBus.emit()` bugs!)
     - `@typescript-eslint/no-misused-promises`
     - `@typescript-eslint/await-thenable`
     - `@typescript-eslint/switch-exhaustiveness-check`
     - `no-empty` (`{ allowEmptyCatch: false }`)
     - Custom `no-restricted-syntax` banning `throw new Error(...)` in `modules/*/domain/**` and `modules/*/application/**`.
  2. Enable `noUncheckedIndexedAccess: true` and `noFallthroughCasesInSwitch: true` in `tsconfig.json`, and remove dead `"features/*"` path mappings.
  3. Systematically pay down the `370` `as unknown as` casts — most stem from `query<T>()` returning `unknown` and weak `req.session` typing (add a proper Express `SessionData` module augmentation in `libs/http/expressAugmentation.ts`!).

---

### READ-03 (P1): Close Dependency-Cruiser & Knip Architectural Loopholes

- **Evidence**:
  - `.dependency-cruiser.cjs:58-78` (`application-no-infra-interface`) exempts:
    ```javascript
    pathNot: [
      'modules/[^/]+/infrastructure/index(?:\\.ts|\\.js)?$',
      'modules/[^/]+/infrastructure/acl/',
      'modules/[^/]+/infrastructure/services/',
      'modules/[^/]+/infrastructure/compositionRoot',
      'modules/[^/]+/interface/controllers/', // <-- application can import interface controllers!
    ];
    ```
  - There is **no cross-module boundary rule** preventing `modules/A/application` or `modules/A/domain` from directly importing internals of `modules/B` (the regex `modules/[^/]+/` matches both same-module and cross-module equally).
  - `knip.json:8-11` lists `modules/*/infrastructure/repositories/*Repository.ts` and `web/**/*.ts` as `entry` points — masking dead repository methods and dead web controllers from dead-code analysis.
- **Recommendation**:
  1. Remove `interface/controllers/` and `infrastructure/index` from the `application-no-infra-interface` allowlist, and add a dedicated `no-cross-module-deep-imports` rule using dependency-cruiser's capture-group feature (`from: { path: '^modules/([^/]+)/' }`, `to: { path: '^modules/(?!$1/)[^/]+/', pathNot: ['^modules/[^/]+/index\\.ts$', '^modules/[^/]+/application/useCases/wired\\.ts$'] }`, with an explicit exemption for `infrastructure/acl/`).
  2. Remove `infrastructure/repositories/*` and broad `web/**/*.ts` from `knip.json` `entry` (keep only `app.ts`, `worker.ts`, `boot/**`, and actual route/job entrypoints) so `yarn code:lint` detects true dead code.

---

### READ-04 (P2): Eliminate Documentation, Config & Runtime Drift

- **Evidence**:
  - **Hardcoded demo slugs in production middleware**: `web/storefront/storeResolutionMiddleware.ts:55-74, 151-200` hardcodes `'enterprise-eu-de'`, `'enterprise-eu-fr'`, `'enterprise-us-ny'`, `'enterprise-us-ca'`, `'enterprise-uk'`, `'enterprise-us-digital'`, directly contradicting `ARCHITECTURE.md:154` (_"country-neutral, configuration-driven"_).
  - **Broken i18n helper in `app.ts:329-331`**: `app.locals.t = (key: string) => i18next.t(key)` uses the global singleton language instead of per-request `req.t` — templates falling back to `app.locals.t` ignore the visitor's negotiated locale.
  - **Default port mismatch**: `app.ts:458` defaults to `PORT = 10000`, while `README.md`, `AGENTS.md`, `.env.example`, `Dockerfile`, and `tests/integration/testUtils.ts` all assume `3000`.
  - **Contradictory docs & guidelines**:
    - `docs/guidelines/testing.md:183` recommends `expect([200, 400, 404]).toContain(resp.status)` — which `eslint.config.mjs:103` explicitly **bans as an error**.
    - `docs/guidelines/events.md:73` shows `writeToOutbox(knex, ..., trx)` — wrong signature (it uses `pg`, not Knex).
    - `README.md:13` badge says `7,000+ passing`, table on line 125 says `5,000+ across 630+ files`, and line 318 documents `yarn job:new:business` (which does not exist).
  - **Remaining controller boilerplate**: `383` `catch (` blocks remain in `modules/`; `libs/errorMiddleware.ts:118-125` still emits both RFC 7807 and legacy `{ success, error }` envelopes indefinitely with no sunset date.
- **Recommendation**:
  1. Delete hardcoded `HOST_STORE_MAP` / `regionToStoreSlug` demo slugs in favor of the `Market` & `Store` tables (seeded in `seeds/`, never hardcoded in `web/`).
  2. Bind `res.locals.t = req.t` per request in middleware and remove the buggy global `app.locals.t`.
  3. Align default `PORT` to `3000` in `app.ts` (or document `10000` consistently).
  4. Reconcile `README.md`, `testing.md`, and `events.md` with actual code/ESLint rules, and set a concrete deprecation sunset version (e.g., `v2.0`) for legacy error envelopes.

---

## 6. Testability & Quality Engineering

### TEST-01 (P1): Eliminate Silent False-Green Integration Tests & `--forceExit`

> **Status**: 🟢 Implemented (Dec 2026). `loginTestUser`/`loginTestAdmin` now **throw** on login failure (with `cause`) instead of returning `''` — auth regressions fail loudly in `beforeAll` instead of producing green suites with 0 assertions. All `if (!token) return;` silent-skip guards swept across 69 integration files (legit feature-conditionals like `verificationToken` kept, `return null` guards converted to throws), and `testing.md`'s guard guidance updated. `--forceExit` removed from `test:int` — with the in-process harness, `shutdownTestApp()` tears down app-held handles per file so workers exit cleanly on their own.

- **Evidence**:
  - `tests/integration/testUtils.ts:72-84, 109-120`: `loginTestUser()` and `loginTestAdmin()` catch errors and return `''` instead of throwing. Combined with `docs/guidelines/testing.md:162` (_"Guard tests with `if (!orgToken) return;`"_), an authentication regression or server startup failure causes integration suites to **silently pass green with 0 assertions**.
  - `tests/integration/testUtils.ts:40-41`: Hardcodes `Origin` and `Sec-Fetch-Site: same-origin` on every Axios client, triggering the bypass in `libs/csrfProtection.ts:183` so real CSRF token enforcement is never exercised end-to-end.
  - `package.json:33`: `yarn test:int` runs with `--runInBand --forceExit`, masking unclosed HTTP agents, timers, and DB pools, and serializing 177 integration test files sequentially.
  - `jest.config.js:48-50`: `moduleNameMapper` maps only `^libs/(.*)$`, omitting `modules/*`, `web/*`, and `boot/*` aliases declared in `tsconfig.json`.
- **Recommendation**:
  1. Make `loginTestAdmin()` and `loginTestUser()` **throw immediately** on non-200 responses; ban `if (!orgToken) return;` guards across `tests/integration/`.
  2. Remove `--forceExit` by cleanly closing pooled connections, timers (`cronScheduler.shutdown()`), and Axios keep-alive agents in `afterAll` / `globalTeardown`.
  3. Add explicit CSRF failure tests (missing/invalid `_csrf`, cross-origin `Origin`, missing `Sec-Fetch-Site`) in `tests/integration/`.

---

### TEST-02 (P1): Extract an In-Process `createApp()` Factory

> **Status**: 🟢 Implemented (Dec 2026). `boot/createApp.ts` extracted — `createApp()` returns `{ app, healthService }` with all middleware/locals/routes/jobs wiring but **no listener and no signal handlers**; `app.ts` is now a thin entry (createApp → listen → shutdown hooks). Tests can `import { createApp }` and drive the app in-process via supertest without opening a port. The in-process harness landed: `tests/integration/appClient.ts` (`createInProcessClient()` — a supertest-backed `AxiosInstance`-compatible client dispatching against `createApp()` in the same worker; no port bind). `createTestClient()` in `testUtils` returns the in-process client by default and falls back to axios only when `API_URL` is explicitly set. All ~50 per-file `axios.create` callsites were codemodded to `createTestClient()`, dead `API_URL` consts removed, and `getTestServerUrl()` provides an ephemeral `listen(0)` URL for the one self-referential case (media download-by-URL). `X-Test-Database` is now sent per-request from `global.__testDb` (clients may be built before the setup hook runs), and `shutdownTestApp()` in the jest teardown closes the ephemeral server, cron, job queue, event transport, redis, and DB pools so workers exit without `--forceExit`.

- **Evidence**:
  - `app.ts` executes side effects at module import time (`registerModuleManifestsSync()`, `validateAllSecrets()`, `initEventTransport()`, `initializeScheduledJobs()`, `app.listen(port)`).
  - Because `app.ts` cannot be imported cleanly without binding a port and starting background loops, CI (`.github/workflows/ci.yml:87-103`) must launch `npx tsx app.ts &` in the background, sleep-poll `/health`, and route all 177 integration test files over loopback TCP via `X-Test-Database`.
- **Recommendation**:
  Split `app.ts` into:
  - `boot/createApp.ts` — pure async factory `createApp(options?: { enableCron?: boolean; enableEventConsumer?: boolean }): Promise<{ app, close }>` with zero import-time side effects.
  - `app.ts` — thin 20-line entrypoint that calls `createApp()`, binds the HTTP listener, and wires signal handlers.
    This unlocks fast in-process integration tests (Supertest), deterministic teardown without `--forceExit`, parallel worker execution, and clean unit/integration testing of `boot/` middleware ordering (which currently has **0% coverage**).

---

### TEST-03 (P1): Ratchet Coverage Thresholds & Add High-Signal Test Categories

- **Evidence**:
  - `jest.config.js:32-39`: Global coverage thresholds are `statements: 57`, `branches: 41`, `functions: 53`, `lines: 58`.
  - `web/**/*.ts` is included in `collectCoverageFrom` (`jest.config.js:53`) yet `web/` is not in `roots` (and `boot/` is omitted entirely).
- **Recommendation**:
  1. **Tiered coverage gates**: Enforce **85%+ statements / 80%+ branches** on critical financial & security packages (`libs/auth.ts`, `libs/rbac/`, `libs/money.ts`, `libs/db/`, `modules/checkout/`, `modules/order/`, `modules/payment/`, `modules/tax/`, `modules/pricing/`, `modules/identity/`), while ratcheting global branch coverage from `41%` → `70%+` over two quarters.
  2. **Query-budget (N+1) regression tests**: You already built `libs/db/queryCounter.ts` (`X-Query-Count`)! Add integration assertions capping query counts on key pages/APIs (e.g., `GET /customer/products <= 4 queries`, `GET /business/orders <= 5 queries`, storefront homepage `<= 6 queries`) so N+1 regressions fail CI automatically.
  3. **Concurrency / race-condition tests**: Add `Promise.all` integration tests against real PostgreSQL for simultaneous `CompleteCheckout`, last-unit inventory reservation, single-use coupon redemption, store-credit debit, and partial/full refund limits.
  4. **Property-based testing (`fast-check`)**: Fuzz `libs/money` across 0/2/3-decimal currencies (JPY, USD, BHD), tax inclusive/exclusive rounding invariants (`sum(lines) === total`), promotion stacking rules, and `SamlAssertionParser` / `safeFetch` URL parsing.
  5. **Browser E2E smoke tests (Playwright)**: Cover 5 critical golden journeys under `NODE_ENV=production` (browse → add to cart → checkout → order confirmation, admin login → create product → pagebuilder preview) asserting **0 console errors and 0 CSP violations**.

---

### TEST-04 (P1): Close CI Pipeline Gaps

- **Status**: 🟡 Partially implemented (Dec 2026). `ci.yml` gained blocking jobs: `format-check` (Prettier — repo reformatted to pass), `dead-code` (knip — 5 unused exports fixed/`ignoreIssues`-listed), `storefront-tests`, `production-build` (`yarn prd:build`), `migration-validation` (PR-scoped: `validate-migrations.ts --files <changed>` — historical debt excluded by design), and `dependency-security` (`yarn sec:check` blocking + **OSV-Scanner blocking** — verified clean). `semgrep` SAST now runs **blocking in baseline-ratchet mode** (`--baseline-commit` vs the PR base / pushed head SHA): the 164-finding first-run backlog (41 EJS XSS audit hits — mostly designed-safe `jsonForHtml` encoders semgrep can't see through — plus non-literal-regexp/path-traversal/crypto audit items) doesn't fail the build, but every _new_ finding on changed code does; two real `run-shell-injection` findings were fixed via `env:` indirection (`github.base_ref` no longer interpolated into `run:`). The global jest coverage floor was ratcheted `57/41/53/58` → `79/68/76/80` (measured actual: 80.02/69.31/77.21/81.33 — fails on regression, bump as the floor rises). All GitHub Actions across `ci.yml`, `commit-lint.yml`, `docs.yml`, `release-please.yml` are **SHA-pinned** with version comments. Remaining: in-process integration harness migration (TEST-01).

- **Evidence** (`.github/workflows/ci.yml`):
  CI currently runs `yarn lint`, `yarn test:unit`, `yarn test:int`, and `yarn docs:check`. It does **not** run:
  - `yarn code:lint` (knip dead code)
  - `yarn format:check` (Prettier)
  - `yarn test:storefront` (storefront JS unit tests)
  - `yarn prd:build` (esbuild + Tailwind + asset fingerprinting — broken prod builds can merge to `main`!)
  - `yarn db:migrate:validate` and `yarn db:migrate:smoke` (up + rollback verification!)
  - `yarn sec:check` / Semgrep / OSV-Scanner
  - `infra/aws` CDK tests (`infra/aws/test/*.test.ts`)
- **Recommendation**: Add all of the above as parallel CI jobs (most complete in <30s) and pin every `uses:` action to an immutable commit SHA.

---

## 7. Getting to "Best of the Best" (Principal / L7 Roadmap)

Fixing P0/P1 defects makes Commercefull rock-solid. The five architectural investments below elevate it into the top 1% of production commerce platforms globally:

### 1. First-Class Observability (OpenTelemetry + Structured Telemetry)

- **Structured HTTP logs + PII Redaction (`libs/logger.ts`)**:
  - Add a Winston redaction transform that recursively scrubs `password`, `token`, `authorization`, `cookie`, `secret`, `apiKey`, `creditCard`, `cvv`, `ssn`, and query-string secrets before serialization.
  - Switch `httpAccessLogger` to structured JSON (`{ method, path, statusCode, durationMs, correlationId, userId, surface }`), **never** logging raw `req.url` query strings, and add `correlationFormat` + UTC ISO-8601 timestamps.
  - Default `LOG_FILE_ENABLED` to `'0'` in production (12-factor stdout logging for containers; opt-in file rotation only for bare-metal VPS).
- **OpenTelemetry (`@opentelemetry/sdk-node`)**:
  - Auto-instrument Express, `pg`, `ioredis`, and outbound `fetch`/`safeFetch`; populate `traceId` and `spanId` (already declared on `TransformableInfo` in `libs/logger.ts:20-21`!) automatically on every log line.
  - Propagate W3C `traceparent` inside `platformEventOutbox` rows and outbound webhook headers so a single trace spans `HTTP checkout → PostgreSQL → Outbox Worker → Webhook/Email`.
- **Harden `libs/runtimeMetrics.ts`**:
  - Fix missing `# HELP` / `# TYPE` headers; whitelist `method` label to standard HTTP verbs (eliminating unbounded cardinality); add `surface` categories for `graphql`, `acp`, `webhook`; reset `eventLoopDelay` histogram per scrape window (or expose `p50`/`p95`/`p99`); add `db_query_duration_seconds`, `outbox_pending_count`, `outbox_oldest_age_seconds`, `outbox_dead_letter_count`, and `http_errors_total{code}`.

### 2. Universal Idempotency-Key Layer for Mutating & Financial APIs

- E-commerce networks drop packets constantly (mobile shoppers on spotty LTE, PSP webhook retries, AI agents on `/acp`).
- Add a reusable `idempotencyMiddleware` (`Idempotency-Key` header) backed by PostgreSQL/Redis (`idempotencyKey(key, scopeHash, requestHash, statusCode, responseBody, expiresAt)`) on all payment, checkout, order, refund, and webhook creation endpoints:
  - Concurrent duplicate request → `409 Conflict` (or await completion).
  - Completed duplicate with matching payload hash → replay stored response verbatim.
  - Duplicate key with different payload hash → `422 Unprocessable Entity`.

### 3. True Multi-Tenancy by Construction (PostgreSQL RLS + Tenant Context)

- Relying on every one of 45 modules' controllers and repositories to remember `WHERE "organizationId" = $N` does not scale cleanly with team size — one forgotten predicate leaks cross-tenant data.
- Propagate `TenantContext` (`organizationId`, `storeId`, `actorId`, `role`) via `AsyncLocalStorage`, and for multi-tenant SaaS deployments enable PostgreSQL Row-Level Security (RLS) policies on tenant-owned tables (`SET LOCAL app.organization_id = $1` inside `withTransaction` / pooled query wrapper).

### 4. Zero-Downtime Database Evolution at Scale

- With **299 migrations** already in `migrations/`, enforce **expand-and-contract** safety in `scripts/validate-migrations.ts`:
  - Fail CI on `CREATE INDEX` without `CONCURRENTLY` on existing large tables.
  - Fail CI on `ALTER TABLE ... DROP COLUMN`, `ALTER COLUMN TYPE`, or `ADD COLUMN ... NOT NULL` without a safe default or two-phase backfill.
  - Add a `LOCK_TIMEOUT = '3s'` and `STATEMENT_TIMEOUT = '30s'` guard in `knexfile.js` so a blocked DDL migration never queues behind a long read and stalls all production traffic.

### 5. Supply-Chain & Release Hardening

- Generate SBOMs (`syft` / CycloneDX) and sign container images (`cosign`) in `release-please.yml`.
- Build a minimal distroless or stripped Node 22 production image (no raw `.ts` source, no tests, pinned `@sha256` digests, verified CA certs).
- Automate a staging smoke-test gate (deploy → migrate → k6 smoke + Playwright prod-CSP smoke → promote) before tagging releases.

---

## 8. Sequenced 30 / 60 / 90-Day Execution Plan

### Days 1–30: Stop-Ship Correctness & Security Hardening (P0)

| #   | Deliverable                                                                                                                                                         | Effort | Exit Criterion                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | ✅ Implement `AsyncLocalStorage` transaction propagation + `SAVEPOINT` in `libs/db` (`INT-01`)                                                                      |   M    | All 26 `withTransaction()` sites execute atomically on one connection; integration rollback + pool-concurrency tests pass |
| 2   | ✅ Centralize `sanitizeOrderBy()` + patch all 10+ repositories + add static check in `lint:sql` (`SEC-01`)                                                          |   S    | 0 raw `ORDER BY "${...}"` interpolations; SQLi regression tests pass                                                      |
| 3   | ✅ Fix `DATABASE_URL` checks in `outboxDispatcher.ts` & `app.ts`; decouple `PoolClient` from `dispatchOne` (`INT-03`)                                               |   S    | Outbox & RBAC boot cleanly with `DATABASE_URL`-only env; pool stays unblocked under slow handlers                         |
| 4   | ✅ Enable `@typescript-eslint/no-floating-promises` + await all `eventBus.emit()` + wire ALS transactional outbox (`INT-02`)                                        |   M    | 0 floating promises; `CreateOrder` / `CompleteCheckout` / `ProcessRefund` write outbox rows atomically                    |
| 5   | ✅ Fix PageBuilder stored XSS + add per-request CSP nonces for all 72 inline `<script>` blocks (`SEC-03`)                                                           |   M    | 0 CSP errors on Admin & Storefront under `NODE_ENV=production`; XSS payloads neutralized                                  |
| 6   | ✅ Remove `--watch` from `prd:run`, cache `/health` readiness (3s), use `safeEqual` for `/metrics`, fix `MemoryCache` LRU cap + `?store=` OOM (`PERF-02`, `SEC-04`) |   S    | Load test against `/health` and `/?store=<random>` shows flat memory & bounded DB queries                                 |

### Days 31–60: Authorization, Performance & CI/Test Maturity (P1)

| #   | Deliverable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Effort | Exit Criterion                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | -------------------------------------------------------------------------------------------------------------- |
| 7   | ✅ Enforce RBAC (`requirePermission` / `assertPermission`) + mandatory `organizationId` scoping across all 45 modules (`SEC-02`) — router guards, audit test, full read/mutation scoping, supplier-org migration `20261201000001`, platform-global loyalty (design), 110-route `requirePermission` map, distributed `orgPolicyCache` (Redis version-key + refresher)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |   L    | Automated route-audit test confirms 100% of `/business/*` and `/admin/*` mutations enforce RBAC & tenant scope |
| 8   | ✅ JWT revocation via `jti` + Redis TTL blacklist; throttle `SessionService.updateActivity`; `realm`/`iss` claims, SHA-256 stored tokens, `tokensRevokedBefore` epoch (`PERF-01` — complete)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |   M    | 0 PostgreSQL queries on authenticated API hot path; measurable p95 latency reduction in k6 baseline            |
| 9   | 🟡 Add distributed locking to `CronScheduler`, log failures, fix `runJobNow()`, replace volatile `AsyncJobQueue` (`INT-04`) — advisory lock + jitter + error logging + findLast + queue cap/delay/drain + durable `backgroundJob` backing with boot-time recovery + FOR UPDATE/atomic guards on all audited financial write paths done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |   M    | Multi-replica soak test executes each job exactly once; restart retains queued emails/reports                  |
| 10  | 🟢 Introduce `libs/validation/` (Zod) + clamp pagination globally + fix N+1s (`StoreDispatchRepository`, `OrderRepository`) + GraphQL DataLoaders (`READ-01`, `PERF-03`) — lib + 31-controller clamp sweep + both N+1s + `validateRequest` Zod middleware (400 `{success:false,message,issues}` envelope, parsed values replace `req.body/query/params`; mounted on all public identity auth + social-provider routes — edge shape checks, business rules stay in controllers) + cursor pagination on the remaining hot paths done (`SELECT *` 940→156 with lint ratchet; DataLoaders vacuous; keyset added: `customer`, `promotionCoupon`, `fulfillment`, `storeDispatch`, `inventoryLocation`, `productVariant`, `webhookEndpoint`+`webhookDelivery` — `?cursor=` on the business JSON lists + GraphQL `webhooks(cursor:)` arg) |   L    | `X-Query-Count` budget assertions pass in CI; `limit` clamped <= 100 everywhere                                |
| 11  | 🟢 Extract `boot/createApp.ts`, fail loudly in `loginTestAdmin`/`loginTestUser`, remove `--forceExit`, add missing CI gates + SHA pinning + Semgrep/OSV (`TEST-01..04`) — all done (createApp factory, loud logins, forceExit dropped, 6 new CI jobs, all actions SHA-pinned); guard sweep applied (69 files), OSV+Semgrep ratcheted to blocking (baseline diff + 164-finding backlog documented), coverage floor 79/68/76/80; in-process harness migrated (supertest client + per-file shutdown)                                                                                                                                                                                                                                                                                                                                 |   M    | All CI quality/security/build/migration gates green; 0 silent-skip tests                                       |

### Days 61–90: "Best of the Best" Platform Excellence (L7)

| #   | Deliverable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Effort | Exit Criterion                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | -------------------------------------------------------------------------------------- |
| 12  | 🟡 OpenTelemetry tracing + structured redacted logs + Prometheus cardinality/metrics overhaul — OTel bootstrap (`boot/tracing.ts`, `OTEL_ENABLED=1`) composed from lean instrumentation packages (Express/pg/ioredis/http/undici + OTLP/HTTP exporter) — `sdk-node`/auto-instrumentations meta-packages avoided (they pull protobufjs GHSA-criticals); `traceId`/`spanId` auto-injected into log lines; W3C `traceparent`/`tracestate` columns on `platformEventOutbox` (migration `20261201000005`) with inject-on-publish/extract-on-dispatch for cross-process trace continuity; Winston `redactionFormat` scrubs password/token/authorization/cookie/secret/apiKey/creditCard/cvv/ssn keys + query strings recursively; `expressHttpLogger` emits structured `{method,path,statusCode,durationMs,correlationId,userId,surface}` without raw `req.url`; `LOG_FILE_ENABLED` defaults off outside dev (12-factor stdout); metrics: `# HELP`/`# TYPE` headers, method whitelist (non-verbs → `OTHER`), `graphql`/`acp`/`webhook` surfaces, `http_errors_total{code,surface}`, `db_query_duration_seconds` histogram (pool-instrumented), `outbox_pending_count`/`outbox_oldest_age_seconds`/`outbox_dead_letter_count` gauges, event-loop p50/p95/p99 with per-scrape reset                                                                                                                                                                                                                                                             |   M    | End-to-end traces across HTTP → PG → Outbox → Webhook; 0 PII in logs                   |
| 13  | ✅ Universal `Idempotency-Key` middleware + `FOR UPDATE` / optimistic locking on all financial/quota flows — generic `libs/idempotency.ts` (claim-on-insert `(scope,key)`, 409 in-flight / 422 hash-mismatch / replay on match, tenant-scoped scope, fail-open on store errors, 24h TTL + lazy sweep) wired to payment transactions, payment/order refunds, checkout initiate/payment-intent/complete, order create, webhook register; `FOR UPDATE` locking pass complete (INT-04)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |   M    | Concurrent double-spend & retry chaos tests pass 100%                                  |
| 14  | 🟢 Tighten `dependency-cruiser` (cross-module rules) + `knip` + `noUncheckedIndexedAccess` + ratcheted coverage (80%+ on core commerce) — `application-no-infra-interface` exemptions dropped (analytics handlers now take an injected `AnalyticsWriteBufferPort`); `no-cross-module-deep-imports` promoted to **error** (backlog **27→0**: wired-seam Command re-exports + type-only exemption cleared the bulk; last 5 fixed — bundleRepo takes an injected pricing port, PreviewDraft injects `ThemeRegistry`, tracking/fulfillment handlers went type-only) + `interface-no-cross-module-infra` at error; coverage floor ratcheted 79/68/76/80; `noUncheckedIndexedAccess` ratcheted via `scripts/check-indexed-access.ts` (1,701-site baseline, new violations blocked — separate CI job since it re-runs tsc); **tiered 85% stmts / 80% branches enforced** on `libs/auth.ts`, `libs/rbac`, `libs/money`, `libs/db` + `modules/checkout`, `order`, `payment`, `tax`, `pricing`, `identity` via per-path `coverageThreshold` entries (measured: auth 96.6/90.7, rbac 96.1/91.0, money 100/100, db 93.8/85.9, checkout 94.3/80.3, order 94.2/85.7, payment 93.8/83.4, tax 90.7/83.8, pricing 92.0/80.4, identity 91.4/84.4 — ~200 new tests across PayPal/Klarna/Affirm/ApplePay/Stripe/Adyen adapters, OIDC/SAML/social token verification, identity controllers, Order entity + router, libs/db pool/transaction/search/index/pagination/testDbContext; generated `libs/db/columns.ts` excluded via `coveragePathIgnorePatterns`) |   M    | Zero cross-module leaks; financial/security modules >= 85% branch coverage             |
| 15  | 🟡 Slim distroless production Docker image (no TS/tests) + zero-downtime migration linter + Playwright production E2E suite — `infra/docker/Dockerfile.distroless` added (Debian 12 `node:22-bookworm-slim` builder matching `gcr.io/distroless/nodejs22-debian12:nonroot` glibc ABI for native `sharp`, root-owned read-only code, no shell/package-manager/raw TS/tests, OTLP-ready, exec-form node HEALTHCHECK, digest-pin guidance in header); migration `lock_timeout`/`statement_timeout` guards in `knexfile.js` (`PG_MIGRATION_*_MS` overridable); validator rules already enforced (scoped to `exports.up`); **signed builds landed** — `signed-image.yml` builds `Dockerfile.distroless` on main pushes + `v*` release tags, pushes to GHCR, cosign **keyless** signs the digest (GitHub OIDC→Fulcio, `id-token: write`) and attaches a CycloneDX SBOM attestation + verifies the signature round-trips. Playwright E2E descoped by request (target unmet — golden journeys not covered)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |   M    | Image size reduced >50%; signed builds; golden journeys green in `NODE_ENV=production` |
