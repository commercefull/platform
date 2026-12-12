# Security & Bug Review — Application, Infrastructure & Access Control (December 2026)

**Date**: December 5, 2026  
**Scope**: End-to-end review tracing from `app.ts` and `worker.ts` through the HTTP/GraphQL boot layer (`boot/routes.ts`, `boot/graphql.ts`), shared security/auth/session/DB/RBAC libraries (`libs/*`), authentication & identity flows (`modules/identity/*`, `web/admin/*`, `web/storefront/*`), high-risk commerce/integration endpoints (`modules/payment`, `modules/order`, `modules/checkout`, `modules/webhook`, `modules/integration`, `modules/media`, `modules/audit`), and all deployment targets under `infra/` (Docker, AWS CDK, Azure Terraform, GCP Terraform, VPS Ansible/nginx) plus `knexfile.js` and `.env.example`.

**Context**: Follows up on [Security Review — September 2026](./security-review-2026-09.md). This review focuses on **newly discovered vulnerabilities, functional bugs, and residual gaps** across the runtime pipeline, authentication/authorization boundaries, and infrastructure definitions.

---

## 1. Executive Summary

| Severity  | Security Findings | Functional / Reliability Bugs | Total  |
| --------- | ----------------- | ----------------------------- | ------ |
| Critical  | 7                 | 0                             | 7      |
| High      | 12                | 10                            | 22     |
| Medium    | 12                | 7                             | 19     |
| Low/Info  | 2                 | 3                             | 5      |
| **Total** | **33**            | **20**                        | **53** |

### Top Immediate Risks (Fix Before Production Deployment)

1. **Password reset endpoints return the live `resetToken` in HTTP 200 responses** (`AUTH-01`) — unauthenticated account takeover of any customer or organization account in production.
2. **Social login trusts client-supplied profile/email without verifying OAuth tokens** (`AUTH-02`) — unauthenticated account takeover of any customer or organization account.
3. **SAML 2.0 callback does not verify XML digital signatures or enforce issuer/audience** (`AUTH-03`) — forged SAML assertion grants valid organization JWTs for any email.
4. **Cross-tenant privilege escalation via `/business/auth/*` management endpoints & RBAC org-policy cache bug** (`AUTH-04`, `AUTH-05`) — any authenticated organization can force-reset any other user's/org's password, and any org-level custom role policy leaks permissions to _every_ user in that organization regardless of role.
5. **Payment webhook fails open when no webhook secret is configured** (`BIZ-01`) — unauthenticated callers can forge payment-succeeded events (and none of AWS/Azure/GCP IaC templates provision `PAYMENT_WEBHOOK_SECRET`).
6. **Client-controlled prices and shipping totals accepted on `POST /customer/order`** (`BIZ-02`) — authenticated customers can create orders with arbitrary `unitPriceCents` / `shippingTotalCents`.
7. **Deployment-breaking & reliability bugs in IaC and core runtime**: Azure Container App omits `PORT=3000` (app listens on `10000` while ingress targets `3000`, `INFRA-04`); AWS cost-optimized mode lacks API Gateway `/` route and ECS SG ingress rule from VPC Link (`INFRA-01`, `INFRA-02`); `StripeAdapter` sends invalid parameter name `amountCents` and multiplies cents by `100` again (`BIZ-06`); `auditMiddleware` is mounted _after_ business routers and never runs (`APP-02`).

---

## 2. Application Entrypoint & Middleware Pipeline (`app.ts`, `boot/`, `libs/`)

### APP-01 · High (Security) · Internal PostgreSQL error details leaked in production 500 responses

- **Where**: `libs/db/pool.ts:122`, `libs/errorMiddleware.ts:123`, `boot/graphql.ts:155`
- **Issue**: `mapPgError()` constructs `InternalServerError('Database error', { details: { pgCode: code, message: msg }, cause: e })` for SQL/schema errors (`23502`, `23514`, `42601`, `42P01`, `42703`, etc.). Although `buildProblemDetails()` and `formatGraphQLError()` redact `appError.message` when `isProduction && !appError.isExpected`, both unconditionally serialize `appError.details` into the JSON response.
- **Impact**: Leaks PostgreSQL error codes, table/column names, constraint names, and SQL error text to clients in production on both REST and GraphQL 500 errors.
- **Remediation**: Only include `details` in API/GraphQL error responses when `!isProduction || appError.isExpected`.

### APP-02 · High (Bug / Compliance) · `auditMiddleware` is unreachable and misparses paths

- **Where**: `boot/routes.ts:185-190`, `modules/audit/interface/middleware/auditMiddleware.ts:29-79, 164-178`
- **Issues**:
  1. `app.use('/business', auditMiddleware)` is registered **after** `app.use('/business', enabledBusinessRouters)`. Matched route handlers terminate the response without calling `next()`, so `auditMiddleware` never executes for any `/business/*` mutation.
  2. `auditMiddleware` is never mounted on `/admin`, despite its header comment stating it audits `/business` and `/admin`.
  3. Because Express strips the mount prefix (`/business`) from `req.path`, `segments[1]` in `inferAuditConfig()` reads the ID segment (or is `undefined`) rather than the resource segment (`segments[0]`).
  4. `inferAction()` falls back to `'product.create'` / `'product.update'` / `'product.delete'` / `'order.update'` regardless of actual resource type, and `sanitizeBody()` only redacts top-level keys (nested objects like `{ credentials: { apiKey } }` are logged unredacted).
- **Remediation**: Mount `auditMiddleware` **before** `/business` and `/admin` routers (or hook into `res.on('finish')` after auth middleware so `req.user` is populated), parse `req.baseUrl + req.path`, map resource-specific actions cleanly, and recursively redact sensitive keys in `sanitizeBody()`.

### APP-03 · High (Bug) · Custom `cookieParser` fails to verify Express-signed cookies

- **Where**: `libs/cookieParser.ts:8-22, 48-58`, `app.ts:393`
- **Issues**:
  1. Express `res.cookie(..., { signed: true })` URI-encodes `s:...` as `s%3A...`. `cookieParser` checks `value.startsWith('s:')` **before** calling `decodeURIComponent(value)`, so signed cookies set by Express never match `s:` and are never moved to `req.signedCookies`.
  2. `unsignCookie()` computes HMAC digests with `.digest('base64url')`, whereas Express (`cookie-signature`) signs cookies with standard base64 stripped of `=` padding (`base64` uses `+` and `/` instead of `-` and `_`), causing verification failures whenever a signature contains `+` or `/`.
  3. `COOKIE_SECRET` is not listed in `REQUIRED_SECRETS` in `libs/secrets.ts`, so `app.ts` silently passes `undefined` when it is unset.
- **Remediation**: Decode the cookie value before checking the `s:` prefix (matching `cookie-parser` behavior), use `base64` with trailing `=` stripped to match `cookie-signature`, and add `COOKIE_SECRET` to `REQUIRED_SECRETS` (or validate it when signed cookies are used).

### APP-04 · High (Reliability Bug) · Main PostgreSQL `pool` has no `'error'` listener

- **Where**: `libs/db/pool.ts:16`
- **Issue**: `testPools` attaches `p.on('error', ...)`, but the primary `pool = new PG.Pool(resolvePoolConfig())` has no `'error'` event handler. In `node-postgres`, any idle client disconnect (RDS failover, Azure/Cloud SQL maintenance, network reset) emits `'error'` on the pool; without a listener, Node raises an uncaught exception and `app.ts:531` immediately exits the process.
- **Remediation**: Attach `pool.on('error', err => logger.error('Unexpected idle PostgreSQL client error', { error: err.message }))`.

### APP-05 · Medium (Security) · Secret validation accepts committed `.env.example` / `.env.prod.example` placeholders and identical realm secrets

- **Where**: `libs/secrets.ts:16-87`, `.env.example:32-36`, `infra/docker/.env.prod.example:27-31`
- **Issues**:
  1. `.env.example` commits a real-looking 128-char hex `SESSION_SECRET` (`bb90e8b5...`) and 54-char `generate-a-secure-random-string-at-least-32-chars-long` JWT values; `.env.prod.example` uses 32-char `generate_64_char_hex_secret_here`. None of these are in `INSECURE_PLACEHOLDERS`, so an operator copying either template into production passes `validateAllSecrets()`.
  2. `validateAllSecrets()` does not verify that `CUSTOMER_JWT_SECRET`, `ORGANIZATION_JWT_SECRET`, `ADMIN_JWT_SECRET`, `B2B_JWT_SECRET`, and `SESSION_SECRET` are **distinct**. Reusing a secret across realms allows a customer JWT to authenticate as an organization or admin.
  3. `validateCorsOrigins()` does not reject wildcard `*` or non-HTTP(S) origin strings.
- **Remediation**: Add all template strings (including the hex `SESSION_SECRET` from `.env.example`) to `INSECURE_PLACEHOLDERS`, reject substrings matching `generate[-_]` in production, enforce uniqueness across all five secrets in `validateAllSecrets()`, and validate CORS origins with `new URL(origin)` restricting protocols to `https:` (or `http:` in non-prod) and disallowing `*`.

### APP-06 · Medium (Security) · `/metrics` endpoint is unauthenticated and reachable via cloud CDNs if enabled

- **Where**: `app.ts:210-215`, `worker.ts:75-77`, `infra/docker/docker-compose.prod.yml:19, 62`
- **Issue**: When `METRICS_ENABLED=1` is set (which `docker-compose.prod.yml` enables by default), `/metrics` is served on the main application HTTP port without authentication. While VPS nginx restricts `/metrics` to loopback (`nginx.conf.j2:247-255`), AWS CloudFront, Azure Front Door, and GCP Load Balancer proxy `/*` with origin-verify headers intact, exposing Prometheus metrics (memory usage, DB pool counts, traffic rates, job names) publicly if `METRICS_ENABLED=1` is ever set in cloud deployments.
- **Remediation**: Serve `/metrics` on a separate internal-only port (bound to `127.0.0.1` or internal network) or require a dedicated bearer token, and explicitly deny `/metrics` at AWS WAF / Front Door / Cloud Armor.

### APP-07 · Medium (Bug / Performance) · Query counter runs in production and patches `res.end` after `next()`

- **Where**: `app.ts:456-466`, `libs/db/queryCounter.ts:19-23, 48-55`
- **Issues**:
  1. `startQueryCounterContext(() => next())` runs on every request in production too, allocating an `AsyncLocalStorage` store and pushing up to 200 SQL query strings into `state.queries` per request even though `X-Query-Count` is only emitted when `!isProduction`.
  2. In non-production, `res.end` is patched _after_ `startQueryCounterContext(() => next())` has already invoked `next()`, so synchronous handlers miss the patch; additionally, `res.setHeader('X-Query-Count', ...)` is called without checking `if (!res.headersSent)`, which throws `ERR_HTTP_HEADERS_SENT` on streamed responses.
- **Remediation**: Skip `startQueryCounterContext` entirely in production, patch `res.end` before calling `next()`, and guard with `if (!res.headersSent)`.

### APP-08 · Medium (Bug / Security) · GraphQL complexity bypass via fragments & persisted-query bypass via `GET` / batching

- **Where**: `libs/graphqlSecurity.ts:112-152`, `boot/graphql.ts:186-194, 219-222`
- **Issues**:
  1. `createComplexityRule()` only inspects direct `selection.kind === 'Field'` children. Nesting list fields inside named fragments (`...F`) or inline fragments (`... on Product { ... }`) completely bypasses nested multiplication, and spreading a single fragment N times is only counted once when the AST visitor enters the `FragmentDefinition`.
  2. `rejectNonPersistedQuery()` only checks `req.method === 'POST' && req.body?.query`, allowing bypass via `GET /graphql?query=...` or batched JSON arrays (`[{ query: ... }]` where `req.body?.query` is `undefined`).
  3. `parseInt(process.env.GRAPHQL_MAX_DEPTH ?? '10', 10)` does not guard against `NaN` (if an env var is empty/invalid, `depth > NaN` is always `false`, silently disabling the limit).
- **Remediation**: Resolve fragments recursively in `createComplexityRule()` (matching `createDepthLimitRule`), enforce persisted queries for both `GET` (`req.query.query`) and `POST` (including array bodies), and validate numeric env vars with positive-integer fallbacks.

### APP-09 · Low (Reliability Bug) · `worker.ts` lacks crash handlers, shutdown timeout, and loopback bind option

- **Where**: `worker.ts:69-107`
- **Issue**: Unlike `app.ts`, `worker.ts` binds its health/metrics server on all interfaces (`0.0.0.0:3001`), does not register `uncaughtException`/`unhandledRejection` handlers, and has no forced-shutdown timer if `server.close` hangs on keep-alive connections.
- **Remediation**: Bind to `process.env.WORKER_HOST || '127.0.0.1'` (or container interface when needed), add `forceShutdown` timeout + `server.closeIdleConnections()`, and mirror `app.ts` fatal error logging.

---

## 3. Authentication, Sessions, JWT, SSO & Authorization

### AUTH-01 · Critical (Security) · Password reset endpoints leak `resetToken` in production responses

- **Where**: `modules/identity/interface/controllers/identityBusinessController.ts:303-308`, `modules/identity/interface/controllers/identityCustomerController.ts:349-354`
- **Issue**: Both `POST /business/auth/forgot-password` and `POST /customer/identity/forgot-password` return the generated `resetToken` directly in the HTTP 200 JSON body with a comment `// REMOVE IN PRODUCTION - only for development` — with **no `NODE_ENV` guard**. Additionally, non-existent emails return a different message without `resetToken`, enabling user enumeration.
- **Impact**: Any unauthenticated caller knowing a customer's or organization's email address can request a reset token, receive it in the response, and immediately reset the victim's password for full account takeover.
- **Remediation**: Never return `resetToken` in HTTP responses (at most log or return it only when `NODE_ENV === 'test'`, never in `production` or `staging`). Return the exact same status and response body whether or not the email exists. After password reset, invalidate all existing sessions and refresh tokens for the user.

### AUTH-02 · Critical (Security) · Social login does not verify OAuth tokens and trusts client-supplied `profile.email`

- **Where**: `modules/identity/interface/controllers/identitySocialController.ts:139-302`, `modules/identity/application/useCases/SocialLogin.ts:47-109`
- **Issue**: `POST /customer/identity/:provider/customer`, `POST /customer/identity/:provider/merchant`, and `POST /customer/identity/:provider/organization` check only that `accessToken || idToken` is truthy and then trust `req.body.profile.id` and `req.body.profile.email` directly without calling the OAuth provider or verifying an ID token signature. `SocialLoginUseCase` matches existing accounts by `profile.email`, links the attacker-supplied `providerUserId`, and issues a valid `CUSTOMER_JWT_SECRET` or `ORGANIZATION_JWT_SECRET` access token. Furthermore, these routes are mounted under `/customer` and are not listed in `AUTH_RATE_LIMITED_PATHS` or nginx `auth_limit`.
- **Impact**: Trivial, unauthenticated account takeover of any customer or organization account across the platform.
- **Remediation**: Implement server-side OAuth authorization code exchange (or cryptographic `idToken` JWKS verification + provider userinfo lookup) before trusting any email or subject ID. Require verified email claims before auto-linking to an existing account, and add social login paths to `AUTH_RATE_LIMITED_PATHS` and edge rate limits. Disable the endpoints with `501` until server-side verification is implemented.

### AUTH-03 · Critical (Security) · SAML 2.0 callback performs no XML signature verification and ignores issuer mismatch

- **Where**: `modules/identity/domain/services/SamlAssertionParser.ts:38-86`, `modules/identity/application/useCases/SsoLogin.ts:62-71`
- **Issues**:
  1. `SamlAssertionParser.parse()` decodes base64 XML and extracts `<NameID>` and `<Attribute>` values using regexes without verifying any XML Digital Signature against `provider.certificate`.
  2. When `issuer !== provider.entityId` (line 72), it only logs a warning and continues authenticating the user.
  3. It does not validate `AudienceRestriction`, `Recipient`, `Destination`, `InResponseTo`, or replay protection (`Assertion/@ID`).
  4. **Bug**: Lines 55–56 search for `<NotBefore>` / `<NotOnOrAfter>` XML _elements_ instead of attributes on `<saml:Conditions>`, so time-window validation silently falls back to `now` / `now + 1h` on real SAML assertions.
- **Impact**: Any unauthenticated user with an active `providerId` can submit a forged base64 SAML assertion for any email address and obtain a valid `ORGANIZATION_JWT_SECRET` token.
- **Remediation**: Replace the regex parser with a hardened SAML library (`@node-saml/node-saml`), strictly verify XML signatures against the pinned `provider.certificate`, enforce `Issuer`, `Audience`, `Recipient`, `NotBefore`/`NotOnOrAfter` attributes, and track assertion IDs in Redis/PostgreSQL to prevent replay. Reject SAML callbacks when verification is unavailable.

### AUTH-04 · Critical (Security) · Cross-tenant account takeover via `/business/auth/*` management endpoints

- **Where**: `modules/identity/interface/routers/identityBusinessRouter.ts:49-54`, `modules/identity/interface/controllers/identityBusinessController.ts:363-438`
- **Issue**: `GET /business/auth/user/:userId`, `POST /business/auth/revoke-tokens`, `POST /business/auth/force-reset`, and `POST /business/auth/cleanup-tokens` are protected only by `isOrganizationLoggedIn` — with **no admin check, no RBAC permission check, and no tenant/organization ownership verification**.
- **Impact**: Any authenticated organization user (including a low-privilege role or another tenant) can overwrite the password of **any** customer or **any other organization** via `POST /business/auth/force-reset`, revoke any user's tokens, or inspect any user's auth record.
- **Remediation**: Restrict these endpoints to platform administrators (`isAdminLoggedIn` + explicit RBAC permission such as `requirePermission('user', 'manage')`), or scope them strictly to users belonging to `req.user.organizationId` after verifying role permissions.

### AUTH-05 · Critical (Security) · RBAC org policy cache grants all organization role policies to every user in the org; `$user.*` conditions are broken

- **Where**: `libs/rbac/checkPermission.ts:39-57`, `libs/rbac/rolePolicyRepository.ts:30-46`, `libs/rbac/policyEngine.ts:39-72`, `libs/rbac/middleware.ts:32-44, 117-120`
- **Issues**:
  1. **Privilege escalation (`checkPermission.ts:43-48`)**: `orgPolicyCache.get(ctx.organizationId)` stores an array of custom policies for _all_ roles in that organization, and `getApplicablePolicies()` pushes every policy in that array without filtering by `p.roleName === ctx.role`. Consequently, if an organization defines a custom policy for a privileged role (e.g., `MANAGER` or `ADMIN`), **every user in that organization** (including `VIEWER` or `CASHIER`) is evaluated against and granted those permissions.
  2. **Broken condition evaluation (`policyEngine.ts:39-72`)**: `evaluateCondition()` sets `actual = resolveConditionValue(key, expected, ctx)` (which resolves `'$user.organizationId'` to `ctx.organizationId`) and then compares `actual !== expected` (comparing `'org-123'` against the literal string `'$user.organizationId'`), which is always `false` except for the hardcoded `$user.storeId` fallback.
  3. **Store-access bypass (`middleware.ts:118`)**: `if (targetStoreId && user.storeId && ...)` skips store scoping entirely whenever `user.storeId` is unset even if `user.storeIds` is populated.
  4. **Default `userType` (`middleware.ts:37`)**: When `req.user.type` is absent (which is true for all JWT-authenticated users because `generateAccessToken` omits `type`), `buildContextFromRequest()` defaults `userType` to `'system'`.
- **Remediation**: Filter `orgPolicies` by `p.roleName === ctx.role`; in `evaluateCondition()`, resolve `expected` against user/resource fields and compare against `ctx[key]` (or `ctx.resource*`); enforce store scoping whenever `user.storeId || user.storeIds?.length`; never default missing `user.type` to `'system'`.

### AUTH-06 · High (Security) · Cross-tenant IDOR, missing CSRF `state`, and unencrypted secrets in SSO (SAML/OIDC)

- **Where**: `modules/identity/interface/controllers/ssoController.ts:53-97, 127-173, 195-212`, `modules/identity/application/useCases/SsoLogin.ts:76-107`, `modules/identity/infrastructure/repositories/OidcProviderRepositoryImpl.ts:54, 81`, `modules/identity/infrastructure/repositories/SamlProviderRepositoryImpl.ts:61, 88`
- **Issues**:
  1. **Cross-tenant IDOR**: All provider CRUD/activate/deactivate endpoints accept `:providerId` without verifying `provider.organizationId === req.user.organizationId` (or `req.user.id`). Any organization can modify another organization's IdP configuration (e.g., redirecting its SSO to an attacker IdP) or delete it.
  2. **OIDC Login CSRF & missing `id_token` verification**: `initiateOidc` generates `state` but never persists it; `oidcCallback` never validates `state`, never verifies `id_token` signatures/issuer/audience/nonce, does not enforce `codeVerifier` when `usePkce` is true, and ignores `email_verified === false`.
  3. **Plaintext secrets at rest**: `OidcProviderRepositoryImpl` and `SamlProviderRepositoryImpl` persist `clientSecret` and `spPrivateKey` in plaintext in PostgreSQL despite the entity docstring stating `(encrypted at rest)` and `docs/guidelines/security.md` mandating AES-256-GCM encryption.
- **Remediation**: Scope every SSO provider lookup/mutation by the caller's `organizationId` and enforce RBAC (`config.update`). Store OIDC `state`, `nonce`, and PKCE `codeVerifier` server-side (in session/Redis with short TTL) and verify them on callback; validate `id_token` using JWKS and require `email_verified === true`. Encrypt `clientSecret` and `spPrivateKey` with AES-256-GCM (`CredentialCrypto`) before storing.

### AUTH-07 · High (Security) · Access token blacklist is written on logout but never checked on authentication

- **Where**: `modules/identity/application/useCases/token/LogoutSession.ts:31-38`, `libs/auth.ts:25-54`, `boot/graphql.ts:67-77`, `modules/identity/utils/jwtHelpers.ts:75-82`
- **Issues**:
  1. `LogoutSessionUseCase` inserts revoked access tokens into `identityTokenBlacklist`, but **nothing in the codebase ever queries `identityTokenBlacklist`**. Logged-out tokens remain valid for their full lifetime (`JWT_EXPIRES_IN=7d`).
  2. `verifyAccessToken()` in `jwtHelpers.ts` (used by `/business/auth/validate` and `/customer/identity/validate`) does not reject `tokenUse === 'refresh'` (unlike `verifyAccessJwt`).
- **Remediation**: Reduce `JWT_EXPIRES_IN` default to `15m`, store revoked `jti` values in Redis (with TTL matching remaining token lifetime) or PostgreSQL, check the deny-list in `verifyAccessJwt()` and `verifyAccessToken()`, and reject `tokenUse === 'refresh'` in `verifyAccessToken()`.

### AUTH-08 · High (Security & Bug) · `isJsonRequest()` header-based auth switching allows cookie-auth on `/business/*` APIs and breaks `Accept: */*` Bearer requests

- **Where**: `libs/auth.ts:5-7, 117-152`, `libs/rbac/middleware.ts:15-17`
- **Issues**:
  1. `req.headers.accept?.indexOf('json') !== -1` returns **`true` when `Accept` is omitted** (`undefined !== -1`) and **`false` when `Accept: */*`** (common for `curl` / `fetch` API clients). An API client sending `Authorization: Bearer <token>` with `Accept: */*` or `Accept: text/html` ignores the JWT and falls through to session-cookie auth (or redirects to `/organization/login`, which does not exist!).
  2. Conversely, any `/business/*` REST API endpoint can be invoked with `Accept: text/html` using the `cf_session` cookie — opening `/business/*` endpoints to cookie-based CSRF alongside `express.urlencoded` parsing.
  3. `authenticateSession` clears `cf_session` without matching cookie options (`httpOnly`, `secure`, `sameSite`, `domain`), and `adminAdminController.ts:118` sets `cf_session` without `domain: process.env.COOKIE_DOMAIN`, causing inconsistencies across subdomains.
- **Remediation**: Check `req.headers.authorization?.startsWith('Bearer ')` first for API auth, or separate JWT-only API middleware (`/business/*`, `/customer/*`) from session-only portal middleware (`/admin/*`, storefront). Never switch `/business/*` JSON APIs to cookie auth based on `Accept`. Fix the nonexistent `/organization/login` redirect target, and pass identical cookie options to `res.cookie` and `res.clearCookie`.

### AUTH-09 · High (Bug / Security) · GraphQL authentication mismatches JWT claims and omits `ADMIN_JWT_SECRET`

- **Where**: `boot/graphql.ts:51-77`, `libs/graphqlAuth.ts:38-63`, `modules/identity/utils/jwtHelpers.ts:57-67`
- **Issues**:
  1. `boot/graphql.ts` tries only `[CUSTOMER_JWT_SECRET, ORGANIZATION_JWT_SECRET]` — `ADMIN_JWT_SECRET` is never checked, so admin JWTs cannot authenticate to GraphQL.
  2. `generateAccessToken()` produces `{ id, email, role: 'organization', tokenUse: 'access', jti }` without `type` or `organizationId`, whereas `requireBusinessAuth()` checks `user.type === 'organization' || user.type === 'admin' || user.role === 'ADMIN' || user.role === 'MERCHANT' || !!user.organizationId`. Every organization JWT issued by `/business/auth/login` or `/business/auth/token` is **rejected with 403 FORBIDDEN** on GraphQL business queries/mutations.
  3. `requireCustomerAuth()` extracts `user.customerId || user._id || user.userId` without checking `user.type === 'customer'`, permitting organization/admin sessions to pass as customers using their `userId`.
  4. When `buildContext` falls back to `cf_session` cookie, GraphQL mutations are callable via cookies (relying solely on Apollo's CSRF header check and `SameSite=Lax`).
- **Remediation**: Include `ADMIN_JWT_SECRET` in GraphQL verification and tag `context.user.type` explicitly based on _which_ realm secret succeeded (never trusting an untagged claim). Align JWT claims (`type`, `role`, `organizationId`) between `generateAccessToken`, `libs/auth.ts`, `libs/graphqlAuth.ts`, and `libs/rbac/`. Enforce `user.type === 'customer'` in `requireCustomerAuth()`.

### AUTH-10 · High (Security) · Open redirect, session fixation, and broken logout in storefront auth

- **Where**: `modules/customer/interface/controllers/storefrontAuthController.ts:70, 86-98, 142-151, 222-237`
- **Issues**:
  1. **Open Redirect**: `signIn()` redirects directly to client-supplied `req.body.redirectTo` (populated from `?redirect=...`) without validating that it is a safe relative path (allowing `https://attacker.tld` or `//attacker.tld`).
  2. **Session Fixation**: `signIn()` and `signUp()` write `req.session.user` directly to the pre-login guest session without calling `req.session.regenerate()`. Because `persistGuestSession` sets `sesId` on `GET /signin` and `GET /signup`, a fixated session ID survives authentication.
  3. **Broken Sign Out**: `signOut()` calls `req.session.destroy(() => {})` asynchronously without awaiting it, immediately calls `req.flash(...)` on the destroyed session, and never clears the `sesId` cookie.
- **Remediation**: Validate `redirectTo` strictly (`typeof redirectTo === 'string' && redirectTo.startsWith('/') && !redirectTo.startsWith('//') && !redirectTo.includes('\\')`). Call `req.session.regenerate()` before storing `session.user` (carrying over the guest basket ID explicitly beforehand for `mergeGuestBasket`). Await `req.session.destroy()` in `signOut()`, clear the `sesId` cookie with matching options, and avoid calling `req.flash()` after destroying the session.

### AUTH-11 · Medium (Security & Bug) · Redis session `updateActivity` race can resurrect invalidated sessions with no TTL; Postgres `extendSession` interpolates SQL

- **Where**: `libs/session/redisSessionBackend.ts:74-108`, `libs/session/postgresSessionBackend.ts:97-114`
- **Issues**:
  1. **Redis zombie session race (`redisSessionBackend.ts:91-98`)**: `updateActivity()` performs non-atomic `GET` → `SET ... KEEPTTL`. If `invalidateSession()` deletes the key between `GET` and `SET`, Redis `SET key val KEEPTTL` on a non-existent key creates a new key **with no expiration (`TTL = -1`)**, permanently resurrecting a logged-out session.
  2. **Unbounded Redis user-session set (`redisSessionBackend.ts:77`)**: `isession:user:<type>:<id>` never expires and expired session IDs are never pruned from it.
  3. **Non-parameterized SQL (`postgresSessionBackend.ts:109`)**: `INTERVAL '${additionalHours} hours'` interpolates directly into SQL instead of `($2 * INTERVAL '1 hour')`.
  4. **Broken cleanup return count (`postgresSessionBackend.ts:102-103`)**: `query()` returns `res.rows` (or `null` when no `RETURNING` clause is used), never `{ rowCount }`, so `cleanupExpiredSessions()` always returns `0`.
- **Remediation**: In Redis `updateActivity()`, use a Lua script or `SET key value XX KEEPTTL` (`XX` ensures the key is updated _only_ if it still exists and never resurrects a deleted session), and prune stale IDs from `isession:user:*` during `getUserSessions`/`createSession`. In Postgres `extendSession()`, parameterize `($2::int * INTERVAL '1 hour')` and validate `Number.isFinite(additionalHours)`; in `cleanupExpiredSessions()`, add `RETURNING "sessionId"` and return `rows?.length ?? 0`.

### AUTH-12 · Low (Bug) · Admin login returns HTTP 500 on validation/auth failures

- **Where**: `modules/identity/interface/controllers/adminAdminController.ts:61, 72, 82, 91`
- **Issue**: Invalid credentials, missing fields, and inactive admin accounts call `setStatus(res, 500)` instead of `400`/`401`/`403`, polluting 5xx SLO alerts and runtime metrics on normal failed logins.
- **Remediation**: Return `400` for missing fields, `401` for invalid credentials, and `403` for inactive accounts. Also add failed-login lockout/tracking consistent with customer auth.

---

## 4. Business Logic, API Security & Data Integrity

### BIZ-01 · Critical (Security) · Payment webhook fails open when no webhook secret is configured

- **Where**: `modules/payment/interface/controllers/webhookController.ts:49-61`
- **Issue**: If neither the DB default gateway row nor `process.env.PAYMENT_WEBHOOK_SECRET` has a non-empty secret, `handleGatewayWebhook()` logs a warning and **skips signature verification completely**, proceeding to process the webhook payload and transition payment/order state (e.g., marking orders as paid). Compounding this, none of the AWS CDK, Azure Terraform, or GCP Terraform templates provision `PAYMENT_WEBHOOK_SECRET`, and `.env.example` sets `PAYMENT_WEBHOOK_SECRET=test-secret-key`.
- **Impact**: Unauthenticated remote attacker can forge `payment_intent.succeeded` / `payment_succeeded` webhooks to mark unpaid orders as paid.
- **Remediation**: Fail closed — reject webhooks with HTTP `503` / `401` when no secret is configured (except possibly when `NODE_ENV === 'test'` and an explicit opt-in flag is set). Reject weak placeholder secrets in production, and provision `PAYMENT_WEBHOOK_SECRET` in all cloud IaC templates.

### BIZ-02 · Critical (Security) · Client-controlled unit prices and shipping totals accepted on `POST /customer/order`

- **Where**: `modules/order/interface/controllers/OrderCustomerController.ts:144-167, 169-204`, `modules/order/application/useCases/CreateOrder.ts:365-380`
- **Issue**: `POST /customer/order` accepts `body.items` (including `unitPriceCents`, `discountedUnitPriceCents`, `taxRate`), `body.shippingTotalCents`, and `body.createdByUserId` directly from the customer's HTTP request and passes them verbatim into `CreateOrderUseCase`, which trusts `Money.fromCents(itemInput.unitPriceCents, currency)` without verifying catalog prices or shipping rates server-side.
- **Impact**: Any authenticated customer can place orders for arbitrary products at `$0.00` or `$0.01` with `$0.00` shipping.
- **Remediation**: In customer-facing order creation, resolve authoritative unit prices, discounts, tax, and shipping costs server-side from the product catalog, pricing engine, and shipping method configuration (or require orders to be created strictly from a server-validated checkout session). Never accept `unitPriceCents`, `discountedUnitPriceCents`, `taxRate`, `shippingTotalCents`, or `createdByUserId` from untrusted customer payloads.

### BIZ-03 · High (Security) · Server-Side Request Forgery (SSRF) in 4 outbound `fetch` code paths

- **Where**:
  - `modules/webhook/interface/controllers/WebhookBusinessController.ts:199` (full-read SSRF: returns up to 1024 bytes of `responseBody` + accepts custom `endpoint.headers`)
  - `modules/webhook/application/services/WebhookDispatchService.ts:141`
  - `modules/integration/application/services/IntegrationEventDispatcher.ts:86` (stores `responseBody` in `integrationLog`, no timeout, custom `sub.headers`)
  - `modules/media/application/useCases/DownloadImage.ts:61-96` (`redirect: 'follow'`, no timeout, buffers entire response before size check when `Content-Length` is omitted → OOM DoS)
  - `modules/identity/domain/services/OidcTokenExchange.ts:106, 142, 189` (no URL validation, no timeout, leaks error response body)
- **Impact**: Authenticated business users can probe internal VPC services, Redis/Postgres ports, or cloud instance metadata endpoints (`169.254.169.254`, `169.254.170.2` ECS task credentials, `metadata.google.internal` GCP tokens) — and exfiltrate response bodies via `testWebhook` or `integrationLog`.
- **Remediation**: Build a shared `libs/safeFetch.ts` helper used by all outbound user-URL requests that:
  1. Requires `https:` in production.
  2. Resolves DNS _before_ connecting and blocks loopback (`127.0.0.0/8`, `::1`), RFC 1918 private ranges (`10/8`, `172.16/12`, `192.168/16`), link-local/metadata (`169.254.0.0/16`, `fe80::/10`, `fc00::/7`), and `0.0.0.0/8`.
  3. Disables automatic redirects (`redirect: 'manual'`) or re-validates every redirect hop against the IP blocklist (defeating DNS rebinding / 302-to-metadata).
  4. Enforces strict timeouts (`AbortSignal.timeout`) and streaming byte limits before buffering.

### BIZ-04 · High (Security) · Unauthenticated Checkout IDOR & Cross-Tenant Webhook IDOR

- **Where**: `modules/checkout/interface/controllers/CheckoutController.ts:128-240`, `modules/checkout/interface/routers/checkoutRouter.ts:39`, `modules/webhook/interface/controllers/WebhookBusinessController.ts:61-183`
- **Issues**:
  1. **Checkout IDOR**: All `/customer/checkout/:checkoutId/*` endpoints use `optionalCustomerAuth` and never verify that the target checkout session belongs to `req.user.customerId` or `req.sessionID`. Anyone with a `checkoutId` can view PII (shipping/billing addresses, email, phone), modify shipping/billing/VAT/coupons, abandon, or complete another shopper's checkout.
  2. **Webhook Cross-Tenant IDOR**: `getWebhook`, `updateWebhook`, `unregisterWebhook`, `getDeliveries`, `testWebhook`, and `listWebhooks` never filter or authorize by `req.user.organizationId` (`listWebhooks` accepts `organizationId` from `req.query`).
- **Remediation**: Bind every checkout session to `customerId` (if logged in) or a signed/session-bound guest token (`req.sessionID`), and verify ownership in every `CheckoutController` action before reading or mutating. Scope all `WebhookBusinessController` queries and mutations to `req.user.organizationId`.

### BIZ-05 · High (Security) · Public guest order tracking exposes full order PII without verification

- **Where**: `modules/order/interface/controllers/storefrontOrderController.ts:97-126`, `web/storefront/storefrontRouter.ts:345`
- **Issue**: `GET /track/:orderNumber` requires neither authentication nor secondary verification (e.g., matching billing email or postal code) and passes the entire `order` object (customer name, email, addresses, line items, totals) to the template.
- **Remediation**: Require email + postal code verification (or a high-entropy signed tracking token emailed to the customer) before displaying order details on `/track/:orderNumber`, and project only non-sensitive tracking fields for unauthenticated lookups.

### BIZ-06 · High (Bug) · `StripeAdapter` sends invalid API parameter `amountCents` and multiplies cents by `100` (100× overcharge)

- **Where**: `modules/payment/infrastructure/services/adapters/StripeAdapter.ts:25, 64-86, 161, 229`
- **Issues**:
  1. `buildPaymentIntentBody()` (line 25) and `refundPayment()` (line 229) send `amountCents` instead of Stripe's required `amount` parameter — causing Stripe API requests to fail with `unknown parameter`.
  2. Lines 25, 161 (`amount_to_capture`), and 229 compute `Math.round(request.amountCents * 100)` even though `request.amountCents` is **already in integer cents** — multiplying capture/payment/refund amounts by **100×** (e.g., `$10.00` becomes `$1,000.00`).
  3. `verifySignature()` (lines 64-86) never enforces a timestamp freshness window on `t` (allowing indefinite webhook replay) and overwrites earlier `v1` values in `parts[k] = v`, breaking Stripe webhook secret rotation when multiple `v1=` signatures are sent.
- **Remediation**: Pass `amount: String(Math.round(request.amountCents))` (and `amount_to_capture: String(Math.round(request.amountCents))`) without `* 100`. In `verifySignature()`, enforce `Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300` and collect all `v1` values into an array, accepting if any matches in constant time. Audit `ApplePayAdapter` (which mirrors Stripe) for the same issue.

### BIZ-07 · Medium (Security) · Stored XSS sinks in Admin EJS views & permissive SVG upload MIME filter

- **Where**: `web/admin/views/products/view.ejs:142`, `web/admin/views/pagebuilder/builder.ejs:109-111`, `modules/media/interface/http/MediaController.ts:65, 133-167`, `modules/media/application/useCases/ProcessImage.ts:56-57`
- **Issues**:
  1. `web/admin/views/products/view.ejs:142` renders `<%- product.description %>` unescaped — any merchant/import supplying HTML/script in a product description can inject arbitrary HTML into the admin portal (mitigated partially in production by CSP `script-src`, but full XSS in non-prod and HTML/form/phishing injection in prod).
  2. `web/admin/views/pagebuilder/builder.ejs:109-111` interpolates `<%- draftJson %>` directly inside `<script>` without escaping `<` / `</script>` sequences (`\u003c`).
  3. `MediaController` `fileFilter` checks `file.mimetype.startsWith('image/')`, which allows `image/svg+xml` (and trusts the client-supplied `Content-Type` header rather than magic bytes). Additionally, `uploadImages()` lacks `try/catch` error handling for malformed `JSON.parse(body.tags)`.
- **Remediation**: Sanitize rich HTML with DOMPurify/sanitize-html before rendering (or escape with `<%= %>`); escape `</` as `<\/` (or `<` as `\u003c`) when embedding JSON inside `<script>` tags; allowlist specific raster MIME types (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`) and verify magic bytes via Sharp metadata before storing.

### BIZ-08 · Medium (Bug) · Duplicate `/returns` route shadows customer returns list; invalid `403` status on redirect

- **Where**: `web/storefront/storefrontRouter.ts:192, 400`, `modules/order/interface/controllers/storefrontOrderController.ts:80`
- **Issues**:
  1. `router.get('/returns', asyncHandler(getReturnsPage))` (line 192) is registered before `router.get('/returns', asyncHandler(listReturns))` (line 400), making the authenticated customer's returns list permanently unreachable.
  2. `redirectResponse(res, '/orders?error=...', 403)` sends HTTP status `403` with a `Location` header; browsers do not follow redirects on `403` responses.
- **Remediation**: Move the static policy page to `/pages/returns` (consistent with `/pages/about-us` and `/pages/shipping-policy`) or move customer returns to `/account/returns`. Render the `403` view directly (or redirect with `302` + flash message) on unauthorized order access.

---

## 5. Infrastructure & Deployment Review (`infra/`, `knexfile.js`)

### 5.1 AWS (`infra/aws`)

| ID       | Severity | Type     | Location                                                                           | Finding & Remediation                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------- | -------- | -------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INFRA-01 | High     | Bug      | `infra/aws/lib/constructs/apigateway-construct.ts:81-85`                           | Cost-optimized mode (default) defines only `/{proxy+}` and `/health` on HTTP API v2. In API Gateway v2, `/{proxy+}` does **not** match the root path `/`, so the storefront homepage returns `404`. **Fix**: Add an explicit `/` route or `$default`.                                                                                                                                                                                                                    |
| INFRA-02 | High     | Bug      | `infra/aws/lib/constructs/vpc-construct.ts:77-81`, `apigateway-construct.ts:58-61` | In cost-optimized mode (no ALB), `ecsSecurityGroup` has **no ingress rule** allowing TCP `3000` from the API Gateway `VpcLink` security group, causing all requests to time out. **Fix**: Pass an explicit SG to `VpcLink` and allow TCP `3000` from it on `ecsSecurityGroup`.                                                                                                                                                                                           |
| INFRA-03 | High     | Bug      | `infra/aws/lib/constructs/cloudfront-construct.ts:118-125`                         | Distribution `errorResponses` rewrites **every** `404` (including JSON API 404s) to `/404.html` (which does not exist) and caches it for 30 minutes. **Fix**: Remove the custom 404 override so app/API 404 responses pass through untouched.                                                                                                                                                                                                                            |
| INFRA-04 | Medium   | Bug      | `infra/aws/lib/constructs/ecs-construct.ts:121-140, 163`                           | Production defaults to `desiredCount = 3` without setting `CRON_DISABLED=1`, `EVENT_CONSUMER_DISABLED=1`, or a dedicated worker service (and `eventBusProvider` defaults to `memory`). All 3 tasks run duplicate cron jobs and cannot share in-memory events. **Fix**: Run a separate singleton worker service (`worker.mjs`), set `CRON_DISABLED=1` and `EVENT_CONSUMER_DISABLED=1` on the web service, and default prod `eventBusProvider` to `postgres` or `aws-sqs`. |
| INFRA-05 | Medium   | Security | `infra/aws/lib/constructs/messaging-construct.ts:26-41`                            | SQS main queue and DLQ do not set `enforceSSL: true` (no TLS-only queue policy). **Fix**: Set `enforceSSL: true` on both queues.                                                                                                                                                                                                                                                                                                                                         |
| INFRA-06 | Medium   | Bug      | `infra/aws/lib/commercefull-stack.ts:171, 247-256`                                 | (1) When `enableCloudFront && enableApiGateway && enableAlb` are all true, there are 3 proxy hops, not `2`. (2) Route 53 only creates an `ARecord` for `domainName`, omitting `www.${domainName}` even though ACM and CloudFront serve both. **Fix**: Compute hops from actual layers enabled, and add the `www` alias record.                                                                                                                                           |
| INFRA-07 | Medium   | Security | `infra/aws/lib/constructs/cloudfront-construct.ts:172-200`                         | CloudFront WAF does not block `/metrics` at the edge, and `RateLimitAuthEndpoints` omits `/profile/change-password`. Also, `POSTGRES_SSL_REJECT_UNAUTHORIZED=false` remains open from the Sept 2026 review (`W-14`). **Fix**: Add a WAF deny rule for `/metrics`, include `/profile/change-password`, and bundle the RDS CA cert into `POSTGRES_SSL_CA`.                                                                                                                 |

### 5.2 Azure (`infra/azure/terraform/main.tf`)

| ID       | Severity | Type      | Location                                         | Finding & Remediation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | -------- | --------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INFRA-08 | High     | Bug       | `infra/azure/terraform/main.tf:259-405`          | Container App ingress routes to `target_port = 3000`, but **`PORT=3000` is never set** in `env` (and `Dockerfile` does not set `ENV PORT=3000`). `app.ts:484` falls back to port `10000`, causing total startup/routing failure. **Fix**: Set `PORT=3000` in both `Dockerfile` and Azure Container App `env`.                                                                                                                                                                                                                                                                                                                                              |
| INFRA-09 | High     | Bug / Sec | `infra/azure/terraform/main.tf:46-64`            | PostgreSQL Flexible Server is created on a public endpoint with **no VNet integration (`delegated_subnet_id`) and no firewall rules**, so the Container App cannot reach PostgreSQL without manual portal rules (which typically enable overly broad `AllowAllWindowsAzureIps`). **Fix**: Deploy PostgreSQL into a delegated private subnet with Private DNS and VNet-integrated Container Apps (`Z-08`).                                                                                                                                                                                                                                                  |
| INFRA-10 | Medium   | Security  | `infra/azure/terraform/main.tf:331-340, 398-405` | `ORIGIN_VERIFY_SECRET` is set to the Front Door profile `resource_guid` (`X-Azure-FDID`), which is an identifier rather than a high-entropy secret, while Container Apps ingress remains publicly reachable (`external_enabled = true`) with no IP restrictions. **Fix**: Restrict Container App ingress `ip_security_restriction` to the `AzureFrontDoor.Backend` service tag (or use Private Link on Front Door Premium).                                                                                                                                                                                                                                |
| INFRA-11 | Medium   | Bug / Sec | `infra/azure/terraform/main.tf:187-222, 407-436` | (1) Key Vault has an access policy only for the app identity, not the Terraform deployer (`data.azurerm_client_config.current.object_id`), so creating Key Vault secrets fails on fresh apply. (2) App secrets are stored inline in Container App `secret` blocks (plaintext in Terraform state) instead of Key Vault secret references (`key_vault_secret_id` + `identity`). (3) `www.${var.domain}` custom domain is missing from Front Door even though `ALLOWED_ORIGINS` lists it. (4) Multi-replica scaling duplicates cron jobs (`CRON_DISABLED` unset). **Fix**: Use Key Vault RBAC/references, add `www` domain, and split out a singleton worker. |

### 5.3 GCP (`infra/gcp/terraform/main.tf`)

| ID       | Severity | Type     | Location                              | Finding & Remediation                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------- | -------- | -------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INFRA-12 | Medium   | Bug      | `infra/gcp/terraform/main.tf:81-114`  | `google_sql_database_instance.postgres` uses `private_network` without `depends_on = [google_service_networking_connection.private_service_access]`, causing race-condition failures on fresh `terraform apply`. **Fix**: Add explicit `depends_on`.                                                                                                                                                                                                             |
| INFRA-13 | Medium   | Security | `infra/gcp/terraform/main.tf:553-631` | Cloud Armor policy enables `sqli`, `lfi`, `rce`, and `scannerdetection`, but omits `xss-v33-stable` and `protocolattack-v33-stable`, does not deny `/metrics`, and its auth rate-limit regex misses `/profile/change-password`. Also `POSTGRES_SSL_REJECT_UNAUTHORIZED=false` remains open (`G-12`). **Fix**: Add XSS/protocol-attack rules, deny `/metrics`, expand auth regex, and supply the Cloud SQL server CA via `POSTGRES_SSL_CA`.                       |
| INFRA-14 | Medium   | Bug      | `infra/gcp/terraform/main.tf:496-504` | Cloud Run scales `minScale = 0` to `maxScale = 10` with in-process cron enabled (`CRON_DISABLED` unset) and `EVENT_BUS_PROVIDER` defaulting to `memory`. Scaling to 0 stops cron; scaling >1 duplicates cron and fragments in-memory events. **Fix**: Set `CRON_DISABLED=1` and `EVENT_CONSUMER_DISABLED=1` on the web Cloud Run service, run a dedicated worker (`minScale = 1`, `maxScale = 1`) or Cloud Scheduler, and use `postgres`/`gcp-pubsub` event bus. |
| INFRA-15 | Low      | Security | `infra/gcp/terraform/main.tf:149-154` | Cloud Storage bucket CORS allows `response_header = ["*"]` and omits `https://www.${var.domain}`. **Fix**: Narrow `response_header` to `["Content-Type", "ETag"]` and include `www`.                                                                                                                                                                                                                                                                             |

### 5.4 Docker (`infra/docker`, `.dockerignore`)

| ID       | Severity | Type     | Location                                                                                                 | Finding & Remediation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------- | -------- | -------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INFRA-16 | High     | Bug      | `infra/docker/docker-compose.prod.yml:117`, `infra/vps/roles/redis/defaults/main.yml:5`                  | Redis is shared by `SESSION_BACKEND=redis` and `CACHE_BACKEND=redis` on DB `0` with **`--maxmemory-policy allkeys-lru`**. Under cache pressure, Redis evicts active sessions and `isession:user:*` index keys — causing mass logouts and breaking `invalidateUserSessions()` on password reset/forced logout. **Fix**: Use separate Redis instances for cache (`allkeys-lru`) and sessions (`noeviction`), or at minimum `volatile-lru` with a sufficient memory ceiling (noting `isession:user:*` has no TTL). |
| INFRA-17 | Medium   | Security | `infra/docker/docker-compose.prod.yml:42-90`                                                             | The `worker` service is newly declared in `docker-compose.prod.yml` and omits `security_opt: [no-new-privileges:true]` and `cap_drop: [ALL]` (present on `app` in base `docker-compose.yml`). **Fix**: Add both hardening directives to `worker`.                                                                                                                                                                                                                                                               |
| INFRA-18 | Medium   | Bug      | `infra/docker/deploy.sh:39-47`, `infra/docker/docker-compose.yml:23-24`, `docker-compose.prod.yml:21-22` | `deploy.sh` checks for root `.env`, whereas `docker-compose.yml` resolves `env_file: .env` relative to `infra/docker/`. Furthermore, Compose **merges** `env_file` arrays across override files, so `app` loads both `.env` and `.env.prod` (risking dev values leaking into prod). **Fix**: Use `env_file: !reset [.env.prod]` in `docker-compose.prod.yml` and align paths in `deploy.sh`.                                                                                                                    |
| INFRA-19 | Low      | Security | `infra/docker/Dockerfile:52-63`, `.dockerignore:149-152`                                                 | Production image copies full TypeScript source trees (`libs`, `modules`, `boot`, `scripts`, including co-located `*.test.ts` and `modules/*/tests/` since `.dockerignore` only ignores root `tests/`), increasing attack surface and image size. Also `Dockerfile` does not set `ENV PORT=3000`. **Fix**: Exclude `**/*.test.ts` and `**/tests/` in `.dockerignore`, set `ENV PORT=3000`, and copy only runtime-required assets (migrations, views, locales, public, bundles).                                  |

### 5.5 VPS (`infra/vps` — Ansible, nginx) & Database/Knex

| ID       | Severity | Type      | Location                                                                        | Finding & Remediation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | -------- | --------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INFRA-20 | High     | Security  | `infra/vps/roles/nginx/templates/nginx.conf.j2:143`                             | Auth rate-limit location uses case-sensitive `~` and end-anchor `$` (`^/(signin\|...\|admin/login\|...)$`). Because Express routes are case-insensitive and ignore trailing slashes by default, requests like `/admin/login/` or `/Admin/Login` **bypass nginx `auth_limit`** completely. Also omits `/profile/change-password` and social/SSO endpoints. **Fix**: Use case-insensitive `~*` with optional trailing slash `/?$` and include `/profile/change-password`, `/customer/identity/`, and `/business/sso/`. |
| INFRA-21 | High     | Security  | `infra/vps/roles/redis/defaults/main.yml:7`, `roles/redis/tasks/main.yml:35-43` | `redis_password` defaults to `''` and the `requirepass` task is skipped when empty, leaving Redis unauthenticated on TCP `127.0.0.1:6379` (any local user/process can access sessions). **Fix**: Require a non-empty `redis_password` via `ansible.builtin.assert` or bind exclusively to a `0770` Unix socket (`port 0`).                                                                                                                                                                                           |
| INFRA-22 | Medium   | Bug / Sec | `knexfile.js:31-39, 91-108`                                                     | `getSeedFilter()` (meant to prevent running dev seeds in production) is **defined but never called**. Running `yarn db:seed` with `NODE_ENV=production` executes all seeds under `./seeds/`. **Fix**: Wire seed filtering into the seed runner or omit `seeds` config in `production` (and guard seed scripts against `NODE_ENV === 'production'`).                                                                                                                                                                  |
| INFRA-23 | Low      | Bug       | `libs/db/poolConfig.ts:26-39`, `libs/redisClient.ts:38`                         | (1) `resolvePoolConfig()` ignores `DATABASE_URL` even though `.env.example`, Azure, and GCP set it. (2) `redisClient.ts` sets `reconnectOnError: () => true`, reconnecting on every Redis command error (e.g., `WRONGTYPE`, `NOAUTH`, `OOM`) instead of only `READONLY`/failover errors. **Fix**: Support `connectionString: env.DATABASE_URL` fallback in `poolConfig.ts`, and restrict `reconnectOnError` to `err.message.includes('READONLY')`.                                                                   |
| INFRA-24 | High     | Security  | `infra/vps/group_vars/all.yml:8-9` _(open from Sept 2026)_                      | Application still runs as `ubuntu` (which typically has passwordless `sudo` on Ubuntu cloud images), escalating any app compromise to root (`V-09`). **Fix**: Provision a dedicated `commercefull` system user with no shell and no `sudo`.                                                                                                                                                                                                                                                                          |

---

## 6. September 2026 Review — Residual Status

Cross-checked against [security-review-2026-09.md](./security-review-2026-09.md); the following architectural items are now addressed:

- ~~**CSRF tokens (`A-13`)**~~ → **[FIXED]** `libs/csrfProtection.ts` enforces `Origin`/`Referer` host matching on all unsafe requests carrying a session cookie (`cf_session`/`sesId`), mounted on the storefront and `/admin` cookie surfaces (Bearer API calls, SAML ACS callbacks, and webhooks are unaffected). `SameSite=Lax` remains as a second layer. Per-form synchronizer tokens are now layered on top: `createCsrfTokenProtection()` issues an HMAC token bound to the session id (or a minted `cf_csrfid` binding cookie for anonymous requests), exposed via `res.locals.csrfToken` → `<meta name="csrf-token">`; `public/javascripts/csrf.js` injects a hidden `_csrf` field + `_csrf` action param into POST forms and `x-csrf-token` into same-origin `fetch`/`XHR`. Unsafe session-cookie requests without a valid token are rejected unless `Sec-Fetch-Site` already proves same-origin intent (non-JS form posts).
- ~~**Body HPP (`A-14`)**~~ → **[FIXED]** `hpp()` in `app.ts` is now mounted **after** `express.urlencoded`/`express.json`, so `req.body` arrays are normalized as well as `req.query`.
- ~~**Unhandled rejection DoS (`A-15`)**~~ → **[FIXED]** `app.ts` `unhandledRejection` now performs the graceful `shutdown()` drain instead of an immediate `process.exit(1)`.
- ~~**Same-origin uploads (`A-17`)**~~ → **[FIXED]** `MEDIA_BASE_URL` now points upload URLs at a dedicated cookieless media origin (`LocalStorageService` base URL); when set, the app origin stops serving `/uploads` entirely. Without it, `public/uploads` is served through a dedicated mount that sets `Content-Security-Policy: sandbox` + `X-Content-Type-Options: nosniff`, so uploaded HTML/SVG cannot execute script in the site origin; `image/svg+xml` is also rejected by the upload filter.
- ~~**Multi-instance app rate limiting (`A-03` residual)**~~ → **[FIXED]** `libs/redisRateLimitStore.ts` + `createRateLimiters()` now use a shared Redis counter (`REDIS_CACHE_*`/`REDIS_*`) when Redis is configured, making limits exact across instances; in-memory fallback retained for single-node dev.
- ~~**Encrypted offsite VPS backups (`V-08`)**~~ → **[FIXED]** `infra/vps/roles/backup` now gpg-encrypts (AES-256 symmetric) DB and file archives before fetching when `backup_gpg_passphrase` is set, warns loudly when unset, and keeps owner-only perms.
- ~~**Secret provisioning (`W-15`)**~~ → **[FIXED]** AWS stack generates `INTEGRATION_ENCRYPTION_KEY`, `PAYMENT_WEBHOOK_SECRET`, and `SCIM_BEARER_TOKEN` Secrets Manager entries wired into the ECS task; Azure container secrets are `key_vault_secret_id` references resolved by the app identity (no plaintext in the app definition); GCP `app_secrets` now provisions the same three keys in Secret Manager. Scheduled secret rotation remains **[OPEN]** (operational follow-up).
- ~~**Dedicated VPS user (`V-09` / `INFRA-24`)**~~ → **[FIXED]** `group_vars/all.yml` now defaults to a `commercefull` system user/group (nologin, no home, no sudo) with `app_base_dir: /srv/commercefull`, and `roles/common` provisions the user + removes any sudoers entry.
- ~~**DB server-cert verification (`W-14` / `G-12`)**~~ → **[FIXED]** `poolConfig.ts` + `knexfile.js` load a CA bundle from `POSTGRES_SSL_CA` (PEM string or file path) and use `verify-full` semantics when present; the Dockerfile bakes the RDS global CA bundle to `/app/certs/rds-ca-bundle.pem`, AWS ECS sets `POSTGRES_SSL_CA` + `REJECT_UNAUTHORIZED=true` on web and worker, and GCP provisions the Cloud SQL server CA (`google_sql_ssl_cert`) into Secret Manager → `POSTGRES_SSL_CA` on web and worker. Azure needs no bundle (public CA verifies by default).
- **Access-token lifetime (`A-16` residual)** → **[FIXED]** `ACCESS_TOKEN_DURATION` default reduced `7d` → `15m`; revocation via `identityTokenBlacklist` is enforced on every request, and refresh tokens rotate.
- ~~**4xx error details (`A-18`)**~~ → **[FIXED]** `mapPgError` (`libs/db/pool.ts`) no longer embeds raw PostgreSQL error text in the `22P02` → `400` message; details remain on `cause` for server-side logs.
- ~~**ALB open to the world (`W-04` residual)**~~ → **[FIXED]** `VpcConstructProps.cloudFrontPrefixListId` (new stack prop) restricts ALB SG ingress on 80/443 to the CloudFront origin-facing managed prefix list when supplied; app-layer `x-origin-verify` remains the second control.
- ~~**`db_password` via `-e` (`V-11`)**~~ → **[FIXED]** docs/tasks now require `group_vars/vault.yml` (ansible-vault); the `-e` path is discouraged in the fail message and `group_vars/all.yml`.
- ~~**azurerm provider version (`Z-09`)**~~ → **[FIXED]** `infra/azure/terraform` now pins `azurerm ~> 4.0` (lock: 4.81.0); PostgreSQL `"18"` is accepted.
- **GCP secret env suffix (`G-11`)** → **[OPEN]** `DATABASE_URL`/`SESSION_SECRET` secret IDs still lack an environment suffix (renaming collides with existing references — needs a migration); all newly added secrets are suffixed.
- **Immutable tags / digest pinning / CI image scanning (`W-09`, `D-04`); secret rotation schedules (`W-15`); tfstate storage lockdown (`Z-08` residual); immutable offsite backup copy (`V-08` residual)** → **[OPEN — operational]** CI/CD and lifecycle tasks outside this codebase's IaC.

---

## 7. Prioritized Remediation Roadmap

### Priority 0 — Immediate (Critical Blockers) — All Fixed

1. **[FIXED]** Remove `resetToken` from `forgot-password` responses in `identityBusinessController.ts` and `identityCustomerController.ts` (`AUTH-01`).
2. **[FIXED]** Implement server-side OAuth/OIDC provider token verification (`SocialTokenVerifier`) in `identitySocialController.ts` and block active tokens for pending orgs (`AUTH-02`).
3. **[FIXED]** Implement cryptographic XML Digital Signature verification, XXE/DTD rejection, anti-XSW assertion isolation, strict Issuer/Audience/Recipient/Conditions attribute checks, and replay protection in `SamlAssertionParser.ts` (`AUTH-03`).
4. **[FIXED]** Enforce RBAC & cross-tenant organization isolation on `/business/auth/{user,revoke-tokens,force-reset,cleanup-tokens}` (`AUTH-04`).
5. **[FIXED]** Fix `libs/rbac/checkPermission.ts` (filter org policies by `ctx.role`), `libs/rbac/policyEngine.ts` (fix `$user.*` condition comparison), and `libs/rbac/middleware.ts` (`storeIds` scoping & default `userType`) (`AUTH-05`).
6. **[FIXED]** Fail closed in `webhookController.ts` when no payment webhook secret is configured or when a placeholder secret is used in production (`BIZ-01`).
7. **[FIXED]** Enforce server-side catalog pricing and shipping method cost resolution in `OrderCustomerController.ts` (`BIZ-02`).

### Priority 1 — Short-Term (High Security & Functional Bugs) — All Fixed

8. **[FIXED]** Strip `appError.details` on unexpected 5xx errors in `errorMiddleware.ts` and `boot/graphql.ts` (`APP-01`).
9. **[FIXED]** `StripeAdapter.ts` / `ApplePayAdapter.ts` now send `amount` (not `amountCents`), no longer multiply cents by `100`, and `verifySignature` enforces a 300s timestamp window with multi-`v1` signature support; the same `* 100` bug was fixed in `KlarnaAdapter` / `AffirmAdapter` / `PayPalAdapter` (`BIZ-06`).
10. **[FIXED]** Added shared `libs/safeFetch.ts` SSRF guard (scheme/credential/hostname allow-list, DNS-resolved IP blocking for private/loopback/link-local/metadata/tunnel ranges, per-hop redirect re-validation, timeout, capped body reads) applied across `WebhookDispatchService`, `WebhookBusinessController`, `IntegrationEventDispatcher`, `DownloadImage`, `OidcTokenExchange`, MetaCAPIAdapter, GTMServerAdapter, and payment adapters (`BIZ-03`).
11. **[FIXED]** Enforced ownership/tenant scoping: `requireOwnedCheckout` binds sessions to `customerId`/guest `sessionId` across `CheckoutController` + `checkoutFulfillmentController` + basket ownership in `InitiateCheckout` (`BIZ-04`); `WebhookBusinessController` org-scopes register/list/get/update/unregister/deliveries/test (`BIZ-04`); `ssoController` org-scopes all SAML/OIDC CRUD + `OidcStateStore` server-side `state`/`nonce`/PKCE + JWKS `id_token` verification + `email_verified=false` rejection (`AUTH-06`); guest `/track/:orderNumber` projects a PII-free order view (`BIZ-05`).
12. **[FIXED]** Wire `identityTokenBlacklist` into `libs/auth.ts`, `boot/graphql.ts`, and token validation endpoints; reject `tokenUse === 'refresh'` in `/validate`; access-token default lifetime `7d` → `15m` (`AUTH-07`, `A-16` residual).
13. **[FIXED]** Fix `libs/auth.ts` `isJsonRequest()` / JWT-vs-session separation (Bearer-first, no cookie fallback on `/business/*` or `/customer/*`, consistent cookie options), GraphQL `ADMIN_JWT_SECRET` + JWT claims/realm tagging, and storefront open redirect / session fixation / signOut (`AUTH-08`, `AUTH-09`, `AUTH-10`).
14. **[FIXED]** Fix `auditMiddleware` mount order (before `/business` & `/admin`) & path/action/recursive-redaction (`APP-02`), `cookieParser` URI-decode & standard base64 signed cookies (`APP-03`), `pool.on('error')` (`APP-04`), and Redis `SET ... KEEPTTL XX` + stale-set pruning & Postgres parameterized `extendSession` + `cleanupExpiredSessions` RETURNING count (`AUTH-11`).
15. **[FIXED]** IaC bugs: Azure `PORT=3000` env + PostgreSQL delegated-subnet/private-DNS (`INFRA-08`, `INFRA-09`), AWS API Gateway `ANY /` route, dedicated `vpcLinkSecurityGroup` → ECS SG ingress on `3000`, and CloudFront 404 passthrough (`INFRA-01`, `INFRA-02`, `INFRA-03`), Redis session (`noeviction`) vs cache (`allkeys-lru`) instance split via `REDIS_SESSION_*`/`REDIS_CACHE_*` (`INFRA-16`), and VPS nginx `~*` `/?$` auth regex + `redis_password` enforced non-empty (`INFRA-20`, `INFRA-21`).

### Priority 2 — Hardening & Defense in Depth — All Addressed

16. **[FIXED]** Encrypt SSO `clientSecret` and `spPrivateKey` at rest via `libs/fieldCrypto.ts` (AES-256-GCM, `INTEGRATION_ENCRYPTION_KEY`, plaintext read-back fallback for legacy rows) in `OidcProviderRepositoryImpl` / `SamlProviderRepositoryImpl` (`AUTH-06`).
17. **[FIXED]** GraphQL fragment complexity — `createComplexityRule` now expands each fragment spread at its use site (ignoring unreferenced fragment definitions), and `rejectNonPersistedQuery` covers GET `?query=`, batched array bodies, and APQ hash-only operations (`APP-08`).
18. **[FIXED]** CSRF Origin/Referer enforcement + per-form synchronizer tokens bound to the session (`libs/csrfProtection.ts` + `public/javascripts/csrf.js`, `A-13`); all `JSON.stringify` sinks in `<script>`/`<pre>` EJS contexts now route through `jsonForHtml()` (escapes `<` → `c`), `product.description` and the `content` attribute sink are escaped, and `image/svg+xml` is rejected in `MediaController` (`BIZ-07`); duplicate `/returns` route resolved by moving the policy page to `/returns-policy` and the invalid `403` status on the `/orders` redirect removed (`BIZ-08`).
19. **[FIXED]** `libs/secrets.ts` rejects committed `.env.example` placeholder values, enforces distinct realm secrets, requires + validates `COOKIE_SECRET` in production, and rejects `*` / non-HTTPS / placeholder CORS origins (`APP-05`).
20. **[FIXED]** `/metrics` gated on `METRICS_TOKEN` Bearer or private/loopback TCP peer on web + worker (`APP-06`); dedicated singleton worker services in AWS ECS, Azure Container Apps, and GCP Cloud Run with `CRON_DISABLED=1`/`EVENT_CONSUMER_DISABLED=1` on the web tier and `eventBusProvider` default `postgres` (`INFRA-04`, `INFRA-11`, `INFRA-14`); Docker `worker` got `no-new-privileges`/`cap_drop`, prod `env_file` uses `!reset`, `Dockerfile` sets `ENV PORT=3000`, `.dockerignore` excludes test sources (`INFRA-17`, `INFRA-18`, `INFRA-19`); SQS `enforceSSL` (`INFRA-05`); computed trust-proxy hops + `www` Route53 alias (`INFRA-06`); CloudFront WAF denies `/metrics` + rate-limits `/profile/change-password` (`INFRA-07`); GCP `depends_on` private peering + Cloud Armor XSS/protocol-attack/metrics/auth-regex + narrowed GCS CORS (`INFRA-12`, `INFRA-13`, `INFRA-15`); Azure KV deployer access policy + `www` Front Door custom domain (`INFRA-11`); knexfile seed filter wired through `scripts/runSeeds.js` (`INFRA-22`); `DATABASE_URL` honored + Redis `reconnectOnError` restricted to `READONLY`/`LOADING` (`INFRA-23`); `worker.ts` crash handlers + 10s shutdown timeout + `WORKER_BIND_HOST` (`APP-09`); `cross-spawn` pinned `^7.1.1` via yarn resolutions (audit clean). **`INFRA-24`/`V-09`** — dedicated `commercefull` system user **[FIXED]**.

### Still Open

- ~~**`APP-07`**~~ **[FIXED]** — query counter middleware is skipped entirely in production (no ALS context, no `res.end` patch).
- ~~**`A-17` residual**~~ **[FIXED]** — `MEDIA_BASE_URL` routes upload URLs to a dedicated cookieless media origin and disables the app-origin `/uploads` mount; without it, uploads stay sandboxed via CSP (`Content-Security-Policy: sandbox` + `nosniff`).
- ~~**`INFRA-10` residual**~~ **[FIXED]** — on Front Door Premium (`Premium_AzureFrontDoor` SKU) the Container Apps environment goes internal-only (`internal_load_balancer_enabled`, `external_enabled = false`) and the Front Door origin connects over Private Link (`private_link_target_id` on `managedEnvironments`); the Private Endpoint connection must be approved once after first apply. On Standard SKU ingress stays external with the `X-Azure-FDID` origin check.
- ~~**`W-14` / `G-12`**~~ **[FIXED]** — provider CA bundles are now mounted into `POSTGRES_SSL_CA` (RDS global bundle baked into the image at `/app/certs/rds-ca-bundle.pem` for AWS; Cloud SQL server CA via Secret Manager for GCP) with `POSTGRES_SSL_REJECT_UNAUTHORIZED=true` on web and worker.
- ~~**`W-15` residual**~~ **[FIXED]** — GCP `app_secrets` provisions `INTEGRATION_ENCRYPTION_KEY`, `PAYMENT_WEBHOOK_SECRET`, and `SCIM_BEARER_TOKEN` in Secret Manager. **Open**: scheduled secret rotation (operational follow-up across all clouds).
- ~~**Per-form synchronizer CSRF tokens**~~ **[FIXED]** — `createCsrfTokenProtection()` issues `res.locals.csrfToken` (HMAC-bound to session/`cf_csrfid` binding cookie); `csrf.js` injects `_csrf` into forms and `x-csrf-token` into fetch/XHR; session-cookie mutations without a valid token are rejected unless `Sec-Fetch-Site` proves same-origin intent.
- ~~**`A-18`**~~ **[FIXED]** — `mapPgError` no longer echoes raw pg error text in `22P02` → 400 responses.
- ~~**`V-11`**~~ **[FIXED]** — `db_password` provisioning now directs operators to ansible-vault (`group_vars/vault.yml`) instead of `-e`.
- ~~**`W-04` residual**~~ **[FIXED]** — optional `cloudFrontPrefixListId` stack prop restricts ALB ingress to the CloudFront origin-facing prefix list.
- **Operational-only residuals (no in-repo fix)**: `G-11` legacy GCP secret IDs without env suffix (needs a migration), `W-09`/`D-04` immutable tags + digest pinning + CI image scanning, `W-15` secret rotation schedules, `Z-08` tfstate backend lockdown, `V-08` immutable offsite backup copy.
