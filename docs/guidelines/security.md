# Security Standards

> Latest application + infrastructure review, findings and mitigations: [Security Review — December 2026](../compliance/security-review-2026-12.md). Earlier review: [September 2026](../compliance/security-review-2026-09.md).

## Edge & Request Controls (`libs/httpSecurity.ts`)

- **Rate limiting** — distributed via `libs/redisRateLimitStore` when Redis is configured (falls back to in-memory); global per-IP budget plus a strict budget on credential endpoints (`AUTH_RATE_LIMITED_PATHS`). Add new login/token/password endpoints to that list.
- **Origin verification** — when `ORIGIN_VERIFY_SECRET` is set, requests without the edge-injected header are rejected (prevents CDN/WAF bypass).
- **Trust proxy** — `TRUST_PROXY` is a hop count, never `true`.
- **Test database header** — `X-Test-Database` is only honoured in `development`/`test` for `test_*` names.
- **JWT** — verify API tokens with `verifyAccessJwt` (HS256 pinned, refresh tokens rejected); never call `jwt.verify` directly. Access tokens are short-lived (15 min) and logout revokes them — `isAccessTokenBlacklisted` checks the blacklist; don't trust expiry alone.

## CSRF Protection (`libs/csrfProtection.ts`)

- **Origin/Fetch-Site checks** — unsafe cookie-authenticated methods (POST/PUT/PATCH/DELETE) on `/` and `/admin` must carry an `Origin` matching the host or `Sec-Fetch-Site: same-origin`. Bearer-authenticated and cookie-free requests pass through.
- **Synchronizer tokens** — state-changing form posts additionally require the per-session token from `createCsrfTokenProtection`; render it via the EJS `csrfToken` helper and submit it with `public/javascripts/csrf.js` (handles header + hidden-field injection). **Every new form that mutates state must include a CSRF token.**
- There is no test bypass header — integration tests simulate real same-origin browser requests (`Origin` + `Sec-Fetch-Site`).

## Server-Side Fetching — SSRF (`libs/safeFetch.ts`)

- **Never call `fetch`/`axios` on a URL derived from user input, stored data, or external config** — use `safeFetch` (or `assertPublicUrl` for validation-only), which validates the URL (https scheme, no embedded credentials, public hostname, no private/loopback/metadata IP ranges) and re-validates each redirect hop (`redirect: 'manual'`).
- `SAFE_FETCH_ALLOWED_PRIVATE_HOSTS` (comma-separated) permits named private hosts for **dev/CI only** — never set it in production.
- Applies to media downloads, webhook dispatch, SSO metadata, and any other outbound call reaching an externally-controlled URL.

## Social Login & SSO

- **Never trust client-supplied provider profiles.** Social logins must go through `SocialTokenVerifier`, which validates the `accessToken`/`idToken` against the provider (Google tokeninfo/userinfo, Facebook, etc.) and returns the verified profile.
- OIDC: state/nonce values are single-use and stored server-side (`OidcStateStore`); provider JWKS are fetched via `safeFetch`. SAML assertions go through the hardened `SamlAssertionParser` (signature + conditions enforced).
- New organization signups start `pending` — do not mint access tokens until an admin approves.

## Helmet Security Headers

- Content Security Policy (CSP) with whitelisted sources
- HSTS enabled in production (1 year, `includeSubDomains`, `preload`)
- Cross-Origin Embedder Policy disabled (to allow external resources)

### CSP nonces for inline scripts

Every request gets a `res.locals.cspNonce` (set before helmet in `app.ts`) and
`script-src` includes a matching `'nonce-…'` directive. **Every inline
`<script>` in an EJS template must declare `nonce="<%= cspNonce %>"`** —
production `script-src` has no `'unsafe-inline'`, so scripts without the
nonce are silently blocked. External `<script src>` tags don't need a nonce.
Inline event handlers (`onclick=` etc.) are always blocked
(`script-src-attr 'none'`); put behavior in `<script>` blocks or JS files
with `addEventListener`. ~180 legacy `onclick=`/`onchange=` attributes in
`web/**/*.ejs` are already dead under this directive — migrate them when
touching those views instead of adding new ones.

### Emitting admin-authored markup safely

Values stored by admins (theme overrides, page-builder content) are untrusted
output. When a template must emit markup instead of escaped text, pass it
through the `libs/htmlSanitize` helpers first (registered as `app.locals`):

- `isSafeHeadTag(tag)` — allowlists `meta`/`link`/`title`/`base` for
  `theme.headTags` / `customHeadTags`.
- `sanitizeInlineCss(css)` — neutralizes `</style` breakouts for `customCss`
  inside `<style>` elements.
- `isSafeBodyAttributeName(name)` — identifier + `on*` rejection for
  `customBodyAttributes` on `<body>`.

In client-side JS that builds HTML (e.g. page-builder preview), escape every
interpolated value (`esc`), whitelist enums (`oneOf`), coerce numbers
(`num`), restrict URLs to `https?/mailto/tel/relative` (`safeUrl`), and
sanitize CSS values (`cssVal`) — see
`web/admin/views/pagebuilder/preview.ejs`.

## CORS Configuration

- **Production**: only origins from `ALLOWED_ORIGINS` env var
- **Development**: `localhost:3000`, `localhost:10000`, `127.0.0.1:3000`
- `credentials: true`
- Methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`

## HTTP Parameter Pollution (HPP)

Enabled with a whitelist for common filter parameters: `ids`, `tags`, `categories`, `status`, `types`, `fields`, `include`, `sort`. Query strings and `application/x-www-form-urlencoded` bodies are deduped to the last value; JSON bodies are untouched (duplicate keys can't survive `JSON.parse`, so arrays are safe). Mounted after the body parsers — do not move it earlier, or `req.body` won't be parsed yet and the protection silently no-ops.

## Input Validation & SQL Injection

- Validate request inputs with the `fieldRule`/`collectErrors` helpers pattern (see `modules/content/validator.ts`).
- **Always** use parameterized SQL queries. Never interpolate user input.
- Body size limits: JSON 1 MB, URL-encoded 10 MB.

```typescript
// ✅ CORRECT — parameterized
const result = await query('SELECT * FROM "product" WHERE "productId" = $1', [productId]);

// ❌ WRONG — SQL injection risk
const result = await query(`SELECT * FROM "product" WHERE "productId" = '${productId}'`);
```

## Password Hashing

- **Algorithm**: scrypt via `node:crypto` (`libs/hash.ts`)
- **Parameters**: N=16384, r=8, p=1, keylen=64 — stored inside each hash so they can be upgraded later

## Session Security

See [authentication.md](./authentication.md) for session cookie settings.

## Security Checklist for New Features

- [ ] SQL queries use parameterized bindings (`$1`, `$2`, …)
- [ ] User input validated before use
- [ ] Auth middleware applied to protected routes
- [ ] All `/business` routes protected with `isOrganizationLoggedIn`
- [ ] Ownership verified on resource access (customerId/sessionId binding, not just path `id`)
- [ ] `optionalCustomerAuth` mounted on routes serving both guests and authenticated users
- [ ] State-changing forms include the CSRF synchronizer token (`csrf.js` handles submission)
- [ ] Outbound HTTP to externally-derived URLs uses `safeFetch` (never raw `fetch`)
- [ ] Provider tokens (social/OIDC/SAML) verified server-side — no client-supplied claims trusted
- [ ] No `console.log` of sensitive data (use Winston logger)
- [ ] No hardcoded secrets — read via `getSecret(name)`
- [ ] New secrets stored encrypted via `encryptField` (`INTEGRATION_ENCRYPTION_KEY`)
- [ ] File uploads go through secure handling (Sharp for images, S3 for storage); SVG/scripts rejected by MIME filter
- [ ] Error responses don't leak stack traces or raw database messages in production

## Secrets Management (`libs/secrets.ts`)

- Read every secret through `getSecret(name)` — it rejects empty values, `.env.example` placeholders (`changeme`, `your-*-here`, etc.) and enforces minimum entropy.
- Each realm has its own secret (`CUSTOMER_JWT_SECRET`, `ORGANIZATION_JWT_SECRET`, `ADMIN_JWT_SECRET`, `B2B_JWT_SECRET`, `INTEGRATION_JWT_SECRET`) — **never reuse one secret across realms**; a token must not cross audience boundaries.
- `COOKIE_SECRET` is required in production; `ALLOWED_ORIGINS` is validated at boot via `validateCorsOrigins`.
- The same env var must be used at seed time and runtime for anything derived from secrets (e.g. seeded encrypted credentials) — a mismatch fails decryption.

## Credential Encryption (`libs/fieldCrypto.ts`)

Integration credentials (API keys, tokens, secrets) are encrypted at rest using **AES-256-GCM** via `libs/fieldCrypto`.

```typescript
import { encryptField, decryptField } from '../../libs/fieldCrypto';

// Encrypt before storing
const ciphertext = encryptField(apiKey); // → base64 blob

// Decrypt when needed
const plaintext = decryptField(ciphertext);
```

- **Key**: `INTEGRATION_ENCRYPTION_KEY` env var (hex-encoded 256-bit key)
- **Algorithm**: AES-256-GCM (authenticated encryption)
- **Never** store plaintext credentials in the database
- **Never** log decrypted credential values

## Resource Ownership

- Endpoints that act on an owned resource (basket, checkout, order, session) must verify the caller's binding — compare `req.user.customerId`/`req.sessionID` against the resource's owner fields, not just `id` in the path. See `InitiateCheckout.assertBasketOwnership` for the pattern.
- Routes that accept both authenticated and guest callers mount `optionalCustomerAuth` so `req.user` is populated when a Bearer token is present — check how `basketCustomerRouter`/`checkoutCustomerRouter` wire it.

## GraphQL (`libs/graphqlSecurity.ts`)

- Queries are limited by **depth** (default 10) and **cost-based complexity** (default 1000), resolved across fragment spreads and inline fragments — cyclic fragments don't bypass the check.
- When the persisted-query store is enabled, every operation — `GET ?query=`, POST bodies, and each entry of a batched array — must be in the allowlist or the request is rejected. New legitimate queries must be registered via `initPersistedQueries`.

## Route Protection Audit

Every business router mounted under `/business` must apply `isOrganizationLoggedIn` middleware. The only exception is `identityBusinessRouter`, which exposes public auth endpoints (login, register, token refresh, password reset) before the middleware is applied.

### Routers verified as protected

| Router                       | Middleware                                                  |
| ---------------------------- | ----------------------------------------------------------- |
| `identityBusinessRouter`     | `isOrganizationLoggedIn` (after public auth routes)         |
| `organizationBusinessRouter` | `isOrganizationLoggedIn`                                    |
| `promotionBusinessRouter`    | `isOrganizationLoggedIn`                                    |
| `productBusinessRouter`      | `isOrganizationLoggedIn`                                    |
| `orderBusinessRouter`        | `isOrganizationLoggedIn`                                    |
| `taxBusinessRouter`          | `isOrganizationLoggedIn`                                    |
| `customerBusinessRouter`     | `isOrganizationLoggedIn`                                    |
| `gdprBusinessRouter`         | `isOrganizationLoggedIn`                                    |
| `subscriptionBusinessRouter` | `isOrganizationLoggedIn`                                    |
| `supportBusinessRouter`      | `isOrganizationLoggedIn`                                    |
| `analyticsBusinessRouter`    | `isOrganizationLoggedIn`                                    |
| `warehouseMerchantRouter`    | `isOrganizationLoggedIn`                                    |
| `supplierMerchantRouter`     | `isOrganizationLoggedIn`                                    |
| `localizationMerchantRouter` | `isOrganizationLoggedIn`                                    |
| `pricingMerchantRouter`      | `isOrganizationLoggedIn`                                    |
| `loyaltyMerchantRouter`      | `isOrganizationLoggedIn`                                    |
| `notificationMerchantRouter` | `isOrganizationLoggedIn`                                    |
| `contentRouterAdmin`         | `isOrganizationLoggedIn`                                    |
| `membershipBusinessRouter`   | `isOrganizationLoggedIn`                                    |
| `shippingBusinessRouter`     | `isOrganizationLoggedIn`                                    |
| `inventoryBusinessRouter`    | `isOrganizationLoggedIn`                                    |
| `paymentBusinessRouter`      | `isOrganizationLoggedIn`                                    |
| `basketBusinessRouter`       | `isOrganizationLoggedIn`                                    |
| `attributeBusinessRouter`    | `isOrganizationLoggedIn`                                    |
| `webhookBusinessRouter`      | `isOrganizationLoggedIn`                                    |
| `reportingBusinessRouter`    | `isOrganizationLoggedIn`                                    |
| `fulfillmentLocationRouter`  | `isOrganizationLoggedIn` (per-route)                        |
| `fulfillmentBusinessRouter`  | `isOrganizationLoggedIn`                                    |
| `storeRouter`                | `isOrganizationLoggedIn`                                    |
| `mediaRouter`                | `isOrganizationLoggedIn`                                    |
| `systemConfigurationRouter`  | `isOrganizationLoggedIn`                                    |
| `couponBusinessRouter`       | `isOrganizationLoggedIn`                                    |
| `userStoreRouter`            | Protected via parent `identityBusinessRouter`               |
| `auditAdminRouter`           | `isOrganizationLoggedIn`                                    |
| `integrationRouter`          | `isOrganizationLoggedIn`                                    |
| `automationRouter`           | `isOrganizationLoggedIn`                                    |
| `returnRouter`               | `isOrganizationLoggedIn`                                    |
| `themeRouter`                | `isOrganizationLoggedIn`                                    |
| `pageBuilderRouter`          | `isOrganizationLoggedIn`                                    |
| `segmentRouter`              | `isOrganizationLoggedIn`                                    |
| `marketplaceRouter`          | `isOrganizationLoggedIn`                                    |
| `trackingRouter`             | `isOrganizationLoggedIn`                                    |
| `ssoRouter`                  | `isOrganizationLoggedIn` (after public SSO login endpoints) |
| `scimRouter`                 | Bearer token auth (`SCIM_BEARER_TOKEN`)                     |
| `b2bBusinessRouter`          | `isOrganizationLoggedIn`                                    |
