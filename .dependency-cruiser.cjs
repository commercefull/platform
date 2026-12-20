/** @type {import('dependency-cruiser').IConfiguration} */
// Note: `import * as` / `export * as` namespace facades on internal modules are
// forbidden via `no-restricted-syntax` in eslint.config.mjs (dependency-cruiser
// has no specifier-kind restriction — ESLint is the enforcement point).
module.exports = {
  forbidden: [
    // ── DDD Layer Rules ──────────────────────────────────────────────
    // Domain must not depend on application, infrastructure, or interface
    {
      name: 'domain-no-upper-layers',
      severity: 'error',
      comment: 'Domain layer must be pure — no imports from application, infrastructure, or interface',
      from: { path: 'modules/[^/]+/domain/' },
      to: {
        path: 'modules/[^/]+/(application|infrastructure|interface)/',
      },
    },
    // Domain must not depend on the database layer at all — not even
    // libs/db/types. Domain repository ports and services must declare
    // record types in domain/entities (or the port file) matching the schema;
    // infrastructure returns structurally identical DB rows.
    // Baseline: listed files are legacy violations being migrated — remove
    // each entry as its module's domain types are defined.
    {
      name: 'domain-no-db-imports',
      severity: 'error',
      comment: 'Domain layer must not import from libs/db (including libs/db/types) — declare record types in domain instead',
      from: { path: 'modules/[^/]+/domain/' },
      to: { path: 'libs/db/' },
    },
    // Domain must not import I/O infrastructure seams — adapters and
    // transports belong in infrastructure/services, behind domain ports.
    {
      name: 'domain-no-io-libs',
      severity: 'error',
      comment:
        'Domain layer must not import I/O libraries (db, events, redis, http, jobs, sessions, cache, outbound fetch) — keep domain pure',
      from: { path: 'modules/[^/]+/domain/' },
      to: {
        path: 'libs/(db|events|redisClient|safeFetch|http|apiResponse|jobs|session|cache|jwt|auth|tokenBlacklist)(?:/|\\.ts$)',
      },
    },
    // Interface must never execute raw SQL — query/queryOne belong in
    // infrastructure/repositories. Prevents controller DB bypasses.
    {
      name: 'interface-no-db',
      severity: 'error',
      comment: 'Interface layer must not import libs/db — route data access through wired use cases / repository ports',
      from: { path: 'modules/[^/]+/interface/' },
      to: { path: 'libs/db/' },
    },
    // Generated db row types are an infrastructure detail — application and
    // interface consume domain record types from domain/entities/*Model.
    {
      name: 'app-interface-no-db-types',
      severity: 'error',
      comment: 'Generated libs/db/types may only be imported inside infrastructure — use domain record types',
      from: { path: 'modules/[^/]+/(application|interface)/' },
      to: { path: 'libs/db/types' },
    },
    // Infrastructure must not depend on application or interface
    // Exception: infrastructure/acl/ adapters and compositionRoots are allowed
    // to import from other modules' application layer — this is the cross-module
    // ACL/composition pattern for bridging module boundaries.
    {
      name: 'infra-no-application-interface',
      severity: 'error',
      comment:
        'Infrastructure layer must not import from application or interface (except ACL adapters and composition roots bridging modules)',
      from: {
        path: 'modules/[^/]+/infrastructure/',
        pathNot: ['modules/[^/]+/infrastructure/acl/', 'modules/[^/]+/infrastructure/compositionRoot'],
      },
      to: {
        path: 'modules/[^/]+/(application|interface)/',
        pathNot: ['modules/[^/]+/application/ports/'],
      },
    },
    // Cross-module edges must go through sanctioned seams only — see
    // docs/guidelines/module-integration.md. Enforced at error now that the
    // backlog is down to 0.
    {
      name: 'no-cross-module-deep-imports',
      severity: 'error',
      comment: 'Cross-module deep imports must go through index.ts barrels, wired.ts singletons, or infrastructure/acl adapters.',
      from: {
        path: '^modules/([^/]+)/',
        pathNot: [
          '^modules/[^/]+/infrastructure/acl/',
          '^modules/[^/]+/infrastructure/compositionRoot',
          '^modules/[^/]+/application/.*wired\\.ts$',
        ],
      },
      to: {
        path: '^modules/(?!$1/)[^/]+/',
        pathNot: ['^modules/[^/]+/index\\.ts$', '^modules/[^/]+/application/.*wired\\.ts$'],
        // Type-only edges (entity/port types as vocabulary) are erased at
        // runtime — no runtime coupling leak.
        dependencyTypesNot: ['type-only'],
      },
    },
    // Interface layer must never reach into another module's infrastructure —
    // hard error even while the deeper warn backlog exists.
    {
      name: 'interface-no-cross-module-infra',
      severity: 'error',
      comment:
        "Interface layer must never import another module's infrastructure — use the provider's index.ts barrel, wired use-case singletons, or an ACL adapter.",
      from: { path: '^modules/([^/]+)/interface/' },
      to: { path: '^modules/(?!$1/)[^/]+/infrastructure/' },
    },
    // Application must not depend on infrastructure or interface (directly)
    // Exception: wired.ts files are composition roots — they import concrete
    // implementations and inject them into use cases. See:
    // docs/guides/repository-dependency-injection.md
    {
      name: 'application-no-infra-interface',
      severity: 'error',
      comment:
        'Application layer must not import from infrastructure or interface directly — use ports. wired.ts composition roots are exempt.',
      from: {
        path: 'modules/[^/]+/application/',
        pathNot: ['modules/[^/]+/application/wired\\.ts$', 'modules/[^/]+/application/useCases/wired\\.ts$'],
      },
      to: {
        path: 'modules/[^/]+/(infrastructure|interface)/',
        pathNot: [
          'modules/[^/]+/infrastructure/acl/',
          'modules/[^/]+/infrastructure/services/',
          'modules/[^/]+/infrastructure/compositionRoot',
        ],
      },
    },
    // Application (except wired.ts) must not import from infrastructure/repositories
    // Uses baseline during migration — see docs/guides/repository-dependency-injection.md
    {
      name: 'application-no-infra-repos',
      severity: 'error',
      comment:
        'Application layer must not import from infrastructure/repositories — use domain/repositories interfaces. wired.ts composition roots are exempt.',
      from: {
        path: 'modules/[^/]+/application/',
        pathNot: ['modules/[^/]+/application/wired\\.ts$', 'modules/[^/]+/application/useCases/wired\\.ts$'],
      },
      to: {
        path: 'modules/[^/]+/infrastructure/repositories/',
      },
    },
    // Interface must not depend on infrastructure (directly)
    {
      name: 'interface-no-infra',
      severity: 'error',
      comment: 'Interface layer must not import from infrastructure directly — use application or domain',
      from: { path: 'modules/[^/]+/interface/' },
      to: {
        path: 'modules/[^/]+/infrastructure/',
      },
    },

    // ── External layers must import from module barrels only ─────────
    // web/ must import from modules/<name>/index.ts, not deep paths.
    // boot/ is the composition root and is allowed to reach into module internals.
    // Module-to-module communication goes through ports/ACL adapters,
    // enforced by the DDD layer rules above.
    {
      name: 'no-module-deep-imports',
      severity: 'error',
      comment: 'Imports from web/ must go through the module barrel (modules/<name>/index.ts), not deep paths',
      from: { path: 'web/' },
      to: {
        path: 'modules/[^/]+/',
        pathNot: 'modules/[^/]+/index(?:\\.ts|\\.js)?$',
      },
    },

    // ── No external imports to module repositories directly ───────────
    {
      name: 'no-module-repository-import',
      severity: 'error',
      comment: 'Do not import from modules/*/infrastructure/repositories — use the module barrel instead',
      from: { path: 'web/' },
      to: {
        path: 'modules/[^/]+/infrastructure/repositories/',
      },
    },

    // ── Overall project dependency direction: web → modules → libs ──
    // libs must not depend on modules or web
    {
      name: 'libs-no-modules-web',
      severity: 'error',
      comment: 'Shared libraries (libs/) must not depend on modules or web — they are the bottom of the dependency stack',
      from: { path: 'libs/' },
      to: {
        path: '(modules|web)/',
      },
    },
    // modules must not depend on web
    {
      name: 'modules-no-web',
      severity: 'error',
      comment: 'Modules must not depend on the web layer — web depends on modules, not the other way around',
      from: { path: 'modules/' },
      to: {
        path: 'web/',
      },
    },

    // ── Circular dependencies ────────────────────────────────────────
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies detected',
      from: {},
      to: {
        circular: true,
      },
    },

    // ── Orphan modules ───────────────────────────────────────────────
    {
      name: 'no-orphans',
      severity: 'error',
      comment: 'Module is not reachable from any entry point',
      from: {
        orphan: true,
        pathNot:
          '(__mocks__|\\.test\\.|\\.spec\\.|tests/|seeds/|migrations/|scripts/|tailwind\\.config\\.|postcss\\.config\\.|knexfile\\.|jest\\.config\\.|eslint\\.config\\.|\\.dependency-cruiser\\.|pm2\\.config\\.|commitlint\\.config\\.)',
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    moduleSystems: ['es6'],
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    exclude: {
      path: [
        'node_modules/',
        'dist/',
        'build/',
        'coverage/',
        'public/',
        'docs/',
        'infra/',
        '\\.d\\.ts$',
        '\\.test\\.ts$',
        '\\.spec\\.ts$',
        'tests/',
        '__mocks__/',
      ],
    },
    reporterOptions: {
      dot: {
        collapsePattern: 'modules/[^/]+/[^/]+',
      },
      text: {
        highlightFocused: true,
      },
    },
  },
};
