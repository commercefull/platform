import express, { Request, Response } from 'express';
import path from 'path';
import { cookieParser } from '../libs/cookieParser';
import { flashMiddleware, popFlashMessages } from '../libs/flash';
import i18next from 'i18next';
import Backend from 'i18next-fs-backend';
import i18nextMiddleware from 'i18next-http-middleware';
import helmet from 'helmet';
import compression from 'compression';
import session from 'express-session';
import cors from 'cors';
import { hpp } from '../libs/hpp';
import { getActivePool, getPoolStats, pool } from '../libs/db/pool';
import { isDatabaseConfigured } from '../libs/db/poolConfig';
import { resolveTestDatabase, runWithTestDb } from '../libs/db/testDbContext';
import { startQueryCounterContext } from '../libs/db/queryCounter';
import {
  formCheckbox,
  formHidden,
  formInput,
  formLegend,
  formMultiSelect,
  formSelect,
  formSubmit,
  formText,
  jsonForHtml,
} from '../libs/form';
import { isSafeBodyAttributeName, isSafeHeadTag, sanitizeInlineCss } from '../libs/htmlSanitize';
import { randomBytes } from 'crypto';
import { createSessionStore } from '../libs/session/sessionStoreFactory';
import { configureRoutes } from './routes';
import { configureStaticFiles } from './staticFiles';
import { expressHttpLogger, logger } from '../libs/logger';
import { errorMiddleware } from '../libs/errorMiddleware';
import { correlationIdMiddleware } from '../libs/correlationId';
import { registerAllEventHandlers } from './registerEventHandlers';
import { startEventSubscriber } from '../libs/events/transportRegistry';
import { initEventTransport } from '../libs/events/providers';
import { eventBus } from '../libs/events/eventBus';
import { initializeScheduledJobs } from './scheduledJobs';
import { loadOrgRolePolicies, startOrgPolicyRefresher } from '../libs/rbac/rolePolicyRepository';
import { registerModuleManifestsSync } from './moduleManifests';
import { themeRegistry } from '../modules/theme/domain/services/ThemeRegistry';
import { blockSchemaRegistry } from '../modules/pagebuilder/domain/services/BlockSchemaRegistry';
import { validateAllSecrets, validateCorsOrigins, getSecret } from '../libs/secrets';
import {
  AUTH_RATE_LIMITED_PATHS,
  createOriginVerifyMiddleware,
  createRateLimiters,
  resolveTrustProxy,
  safeEqual,
} from '../libs/httpSecurity';
import { getRedisClient } from '../libs/redisClient';
import { createHealthService } from '../libs/health';
import { jsonResponse, sendResponse, setHeader } from '../libs/apiResponse';
import { loadAssetManifest } from '../libs/assets';
import { observeHttpRequest, renderRuntimeMetrics } from '../libs/runtimeMetrics';
import type { OutboxMetrics } from '../libs/runtimeMetrics';
import { getOutboxStats } from '../libs/events/providers/postgres/outboxDispatcher';
import { isBlockedIp } from '../libs/safeFetch';

export interface CreateAppOptions {
  enableCron?: boolean;
  enableEventConsumer?: boolean;
  enablePolicyRefresher?: boolean;
  sessionStore?: session.Store;
}

const resolveAppFlags = (options: CreateAppOptions) => ({
  enableCron: options.enableCron ?? process.env.CRON_DISABLED !== '1',
  enableEventConsumer: options.enableEventConsumer ?? process.env.EVENT_CONSUMER_DISABLED !== '1',
  enablePolicyRefresher: options.enablePolicyRefresher ?? (isDatabaseConfigured() && Boolean(pool)),
  redisRequired: process.env.CACHE_BACKEND === 'redis' || process.env.SESSION_BACKEND === 'redis',
});

const resolveSessionStore = async (options: CreateAppOptions): Promise<session.Store> => {
  if (options.sessionStore) return options.sessionStore;
  // In Jest in-process tests `pool` is intentionally null (requests route to per-file test DBs),
  // so fall back to an in-memory store unless Redis sessions are explicitly enabled.
  if (!pool && process.env.SESSION_BACKEND !== 'redis') return new session.MemoryStore();
  return createSessionStore({
    postgres: {
      pool: pool,
      tableName: 'session',
      pruneSessionInterval: 60 * 15, // 15 minutes
    },
    redis: {
      keyPrefix: 'sess:',
    },
  }).then(result => result.store);
};

/**
 * Build the Express application: middleware, locals, routes, health, jobs,
 * event transport — everything except the HTTP listener and process signal
 * handlers, which stay in app.ts so tests can `createApp()` without binding
 * a port (TEST-02: no --forceExit needed when handles are never opened).
 */
// eslint-disable-next-line max-lines-per-function -- sequential boot wiring; splitting is cosmetic churn
export const createApp = async (options: CreateAppOptions = {}) => {
  const { enableCron, enableEventConsumer, enablePolicyRefresher, redisRequired } = resolveAppFlags(options);
  const PRODUCTION_CDN_SCRIPTS = [
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/',
    'https://cdn.jsdelivr.net/npm/@tabler/core@1.4.0/',
    'https://cdn.jsdelivr.net/npm/@tabler/core@1.0.0-beta17/',
  ];

  const SUPPORTED_LANGUAGES = ['en', 'de', 'es', 'fr', 'it', 'el', 'sq', 'pt', 'zh', 'hi', 'ru', 'id', 'ja', 'tr', 'ko', 'vi'];

  // Register module manifests and initialize registry (sync, env-var based)
  registerModuleManifestsSync();

  // Register built-in themes in the in-memory theme registry
  themeRegistry.registerBuiltInThemes();

  // Register built-in block types in the block schema registry
  blockSchemaRegistry.registerBuiltIns();

  // Validate all required secrets before any service starts
  validateAllSecrets();

  // Initialize event handlers (module-gated; analytics included) and event transport
  registerAllEventHandlers();

  const healthService = createHealthService({
    checkDatabase: async () => {
      await getActivePool().query('SELECT 1');
    },
    checkRedis: async () => {
      await getRedisClient().ping();
    },
    requiresRedis: redisRequired,
    timeoutMs: Number(process.env.HEALTH_CHECK_TIMEOUT_MS || 2_000),
  });

  // Install the configured event transport and start its subscriber.
  // EVENT_BUS_PROVIDER=memory|postgres|gcp-pubsub|aws-sqs|azure-servicebus
  // (default: memory — in-process dispatch). OUTBOX_DISABLED=1 is a legacy
  // override that forces the memory provider.
  initEventTransport(eventBus.dispatch.bind(eventBus))
    .then(async () => {
      if (enableEventConsumer) await startEventSubscriber();
      healthService.markStarted();
    })
    .catch((err: unknown) => {
      logger.error('Event transport init failed', {
        error: (err as Error).message,
      });
    });

  // Start scheduled jobs (cron)
  if (enableCron) {
    initializeScheduledJobs();
  }

  // Load per-organization role policies into RBAC cache. DATABASE_URL counts
  // too — Azure/GCP deployments don't set POSTGRES_HOST (INT-03).
  if (enablePolicyRefresher) {
    loadOrgRolePolicies().catch(() => {
      // Non-fatal — system defaults will be used
    });
    // Converge per-replica org-policy caches on the shared version key (and,
    // on the memory backend, on Postgres itself) — covers use-case-level
    // checkPermission calls that bypass the middleware freshness check.
    startOrgPolicyRefresher();
  }

  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';
  const rootDir = path.resolve();
  const assetManifest = loadAssetManifest();
  app.locals.storefrontJsPath = isProduction ? assetManifest.storefrontJs : '/javascripts/storefront/main.js';
  app.locals.storefrontCssPath = isProduction ? assetManifest.storefrontCss : '/stylesheets/storefront/compiled.css';

  // ============================================================================
  // Security Middleware (applied in ALL environments)
  // ============================================================================

  // Trust exactly TRUST_PROXY hops (default 1 in production) so req.ip cannot be
  // spoofed through X-Forwarded-For
  app.set('trust proxy', resolveTrustProxy(process.env.TRUST_PROXY, isProduction));

  // Reject requests that bypass the CDN/WAF (active when ORIGIN_VERIFY_SECRET is set)
  app.use(createOriginVerifyMiddleware());

  // Per-request CSP nonce — must run before helmet so the script-src
  // directive function can read it. res.locals flows into every EJS render;
  // inline scripts must declare nonce="<%= cspNonce %>" to execute (SEC-03).
  app.use((req, res, next) => {
    res.locals.cspNonce = randomBytes(16).toString('base64');
    next();
  });

  // Helmet security headers - always enabled
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'default-src': ["'self'"],
          'style-src': [
            "'self'",
            'https://fonts.googleapis.com',
            'https://cdnjs.cloudflare.com',
            'https://cdn.jsdelivr.net',
            'https://code.ionicframework.com',
            "'unsafe-inline'",
          ],
          'script-src': [
            "'self'",
            'https://www.google-analytics.com',
            'https://ssl.google-analytics.com',
            'https://www.googletagmanager.com',
            // Per-request nonce for the inline <script> blocks in EJS views.
            // CSP3 browsers ignore 'unsafe-inline' once a nonce is present, so
            // scripts without the nonce are blocked in every environment.
            (_req, res) => `'nonce-${(res as Response).locals.cspNonce}'`,
            // Whole-host CDN allowances let an attacker load any npm package (CSP bypass) —
            // production pins only the packages the templates actually use.
            ...(isProduction
              ? PRODUCTION_CDN_SCRIPTS
              : ['https://unpkg.com', 'https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net', "'unsafe-inline'"]),
          ],
          'img-src': [
            "'self'",
            'data:',
            'https:',
            'https://www.google-analytics.com',
            'https://www.googletagmanager.com',
            'https://preview.tabler.io',
          ],
          'connect-src': [
            "'self'",
            'https://www.google-analytics.com',
            'https://api.stripe.com',
            'https://cdnjs.cloudflare.com',
            'https://cdn.jsdelivr.net',
            'https://code.ionicframework.com',
            ...(isProduction ? [] : ['ws:', 'wss:']),
          ],
          'font-src': [
            "'self'",
            'https://fonts.gstatic.com',
            'https://cdnjs.cloudflare.com',
            'https://cdn.jsdelivr.net',
            'https://code.ionicframework.com',
            'data:',
          ],
          'base-uri': ["'self'"],
          'form-action': ["'self'"],
          'frame-ancestors': ["'self'"],
          'object-src': ["'none'"],
          'script-src-attr': ["'none'"],
          'upgrade-insecure-requests': isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false, // May need adjustment for external resources
      hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    }),
  );

  // CORS configuration — validated origins (fail-fast in production)
  const corsOptions: cors.CorsOptions = {
    origin: validateCorsOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    maxAge: 86400, // 24 hours
  };
  app.use(cors(corsOptions));
  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => observeHttpRequest(req.method, req.path, res.statusCode, Date.now() - startedAt));
    next();
  });

  app.get('/live', (_req, res) => jsonResponse(res, 200, healthService.liveness()));
  app.get('/ready', async (_req, res) => {
    const report = await healthService.readiness();
    jsonResponse(res, report.status === 'ok' ? 200 : 503, report);
  });
  app.get('/health', async (_req, res) => {
    const report = await healthService.readiness();
    jsonResponse(res, report.status === 'ok' ? 200 : 503, report);
  });
  if (process.env.METRICS_ENABLED === '1') {
    // APP-06: keep /metrics off the public internet. Allow when the caller
    // presents METRICS_TOKEN or when the TCP peer is a private/loopback
    // address (in-cluster Prometheus, VPN). socket.remoteAddress is used
    // rather than req.ip so a spoofed X-Forwarded-For cannot bypass it.
    const metricsToken = process.env.METRICS_TOKEN;
    app.get('/metrics', async (req, res) => {
      const bearer = req.headers.authorization;
      const authorized =
        typeof metricsToken === 'string' &&
        metricsToken.length > 0 &&
        typeof bearer === 'string' &&
        safeEqual(bearer, `Bearer ${metricsToken}`);
      const peer = req.socket.remoteAddress ?? '';
      if (!authorized && !isBlockedIp(peer)) {
        jsonResponse(res, 404, { error: 'Not found' });
        return;
      }
      setHeader(res, 'Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      let outboxStats: OutboxMetrics | undefined;
      try {
        const stats = await getOutboxStats();
        outboxStats = { pending: stats.pending, deadLetter: stats.deadLetter, oldestPending: stats.oldestPending };
      } catch {
        // Outbox gauges are best-effort — never take /metrics down with them.
      }
      sendResponse(res, 200, renderRuntimeMetrics(getPoolStats(), outboxStats));
    });
  }

  // Static file serving — after helmet so assets also carry security headers.
  // Also configures the view dir and returns the i18next locale loadPath.
  const loadPath = configureStaticFiles(app, rootDir, isProduction);

  // Rate limiting — global per-IP budget + strict budget on credential endpoints
  const { globalLimiter, authLimiter } = createRateLimiters();
  app.use(globalLimiter);
  app.use(AUTH_RATE_LIMITED_PATHS, authLimiter);

  // Compression (production only for performance)
  if (isProduction) {
    app.use(
      compression({
        filter: (req: Request, res: Response) => {
          if (req.headers['x-no-compression']) {
            return false;
          }
          return compression.filter(req, res);
        },
        level: 6,
      }),
    );
  }

  // ============================================================================
  // View Engine & Static Files
  // ============================================================================

  void i18next
    .use(Backend)
    .use(i18nextMiddleware.LanguageDetector)
    .init({
      debug: false,
      backend: {
        loadPath,
      },
      fallbackLng: 'en',
      preload: SUPPORTED_LANGUAGES,
      // Only allow known languages — the ?lang= value is otherwise used to build a filesystem load path
      supportedLngs: SUPPORTED_LANGUAGES,
      nonExplicitSupportedLngs: true,
      ns: [
        'shared',
        'auth',
        'basket',
        'checkout',
        'content',
        'customer',
        'distribution',
        'merchant',
        'order',
        'product',
        'promotion',
        'tax',
        'storefront',
        'analytics',
        'operations',
        'platform',
        'marketing',
        'notifications',
        'payment',
        'inventory',
        'users',
        'settings',
        'support',
        'b2b',
        'loyalty',
        'subscription',
        'membership',
        'gdpr',
        'reporting',
        'salesSegment',
        'auditLog',
        'organization',
        'market',
        'recommendation',
      ],
      defaultNS: 'shared',
      detection: {
        order: ['querystring', 'cookie'],
        caches: ['cookie'],
        lookupQuerystring: 'lang',
        lookupCookie: 'lang',
        ignoreCase: true,
        cookieSecure: isProduction,
        cookieSameSite: 'lax',
      },
    });

  app.use(
    i18nextMiddleware.handle(i18next, {
      ignoreRoutes: ['/css', '/fonts', '/images', '/js', '/vendors', '/webfonts'],
      removeLngFromUrl: false,
    }),
  );

  // Bind per-request translator so EJS views honor the visitor's negotiated locale (READ-04).
  app.use((req, res, next) => {
    const reqWithT = req as Request & { t?: typeof i18next.t };
    if (typeof reqWithT.t === 'function') {
      res.locals.t = reqWithT.t;
    }
    next();
  });

  app.use(express.urlencoded({ limit: '10mb', extended: true, parameterLimit: 1000 }));

  app.set('view engine', 'ejs');
  app.locals.t = function (key: string) {
    return i18next.t(key);
  };

  // Correlation ID — must be early so all downstream middleware/logs have it
  app.use(correlationIdMiddleware);

  app.use(expressHttpLogger);
  // Skip JSON parsing for webhook/ACP routes — needs raw Buffer for signature verification
  app.use((req, res, next) => {
    if (req.path === '/payment/webhook' || req.path.startsWith('/acp')) {
      next();
    } else {
      express.json({ limit: '1mb' })(req, res, next);
    }
  });
  // HTTP Parameter Pollution protection (A-14) — mounted AFTER the body
  // parsers so req.body is populated; it collapses repeated query and
  // urlencoded body parameters to their last value unless whitelisted.
  app.use(
    hpp({
      whitelist: [
        // Allow arrays for these common filter parameters
        'ids',
        'tags',
        'categories',
        'status',
        'types',
        'fields',
        'include',
        'sort',
      ],
    }),
  );

  app.use(cookieParser(process.env.COOKIE_SECRET));

  // Test database isolation middleware — routes DB queries to a per-test database.
  // Must run BEFORE session() so session-store reads and writes share the same
  // database context as the request's business queries.
  // Only honoured in development/test for test_* names (see resolveTestDatabase).
  app.use((req, res, next) => {
    const testDb = resolveTestDatabase(req.headers['x-test-database']);
    if (testDb) {
      return runWithTestDb(testDb, () => next());
    }
    next();
  });

  // Session configuration — secret validated via libs/secrets (fail-fast in production)
  const sessionSecret = getSecret('SESSION_SECRET');

  // Create session store - uses Redis if REDIS_URL/REDIS_HOST is set, otherwise PostgreSQL
  const sessionStore = await resolveSessionStore(options);

  app.use(
    session({
      secret: sessionSecret,
      name: 'sesId', // Don't use default 'connect.sid' - reveals tech stack
      store: sessionStore,
      resave: false, // Don't save session if unmodified
      saveUninitialized: false, // Don't create session until something stored (GDPR)
      rolling: true, // Reset expiry on each request
      cookie: {
        maxAge: 60 * 1000 * 60 * 3, // 3 hours
        secure: isProduction, // HTTPS only in production
        httpOnly: true, // Prevent XSS access to cookie
        sameSite: 'lax', // CSRF protection
        domain: isProduction ? process.env.COOKIE_DOMAIN : undefined,
      },
    }),
  );
  app.use(flashMiddleware());

  // Make session data available in templates
  app.use((req, res, next) => {
    res.locals.session = req.session;
    // popFlashMessages guards on existing flash content — req.flash() on a fresh
    // session would dirty it and force a store write + cookie per request.
    const { successMsg, errorMsg } = popFlashMessages(req);
    res.locals.successMsg = successMsg;
    res.locals.errorMsg = errorMsg;
    next();
  });

  // Query-count middleware — dev/test only (APP-07). In production the ALS
  // context adds per-request overhead and buffers SQL text for no benefit.
  app.use((req, res, next) => {
    if (isProduction) {
      next();
      return;
    }

    startQueryCounterContext(state => {
      const originalEnd = res.end.bind(res);
      res.end = ((...args: Parameters<typeof res.end>) => {
        if (!res.headersSent) {
          res.setHeader('X-Query-Count', String(state.count));
        }
        return originalEnd(...args);
      }) as typeof res.end;
      next();
    });
  });

  // Configure all routes
  configureRoutes(app);

  // Global error handler — central error middleware
  // Maps AppError.statusCode, logs at declared severity, emits RFC 7807 problem+json
  app.use(errorMiddleware);

  app.locals.formText = formText;
  app.locals.formInput = formInput;
  app.locals.formSelect = formSelect;
  app.locals.formLegend = formLegend;
  app.locals.formCheckbox = formCheckbox;
  app.locals.formMultiSelect = formMultiSelect;
  app.locals.formHidden = formHidden;
  app.locals.formSubmit = formSubmit;
  app.locals.jsonForHtml = jsonForHtml;
  app.locals.sanitizeInlineCss = sanitizeInlineCss;
  app.locals.isSafeHeadTag = isSafeHeadTag;
  app.locals.isSafeBodyAttributeName = isSafeBodyAttributeName;

  return { app, healthService };
};
