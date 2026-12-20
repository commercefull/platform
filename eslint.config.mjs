import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
      },
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
        project: './tsconfig.json',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-console': 'error',
      'no-debugger': globalThis.process?.env?.NODE_ENV === 'production' ? 'warn' : 'off',
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-case-declarations': 'off',
      'no-empty': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'express',
              message:
                'Import HTTP types and router factories from libs/http. Direct express imports are only allowed in the adapter (libs/http) and composition roots (app.ts, boot/).',
            },
            {
              name: 'bcryptjs',
              message: 'Import hashing helpers from libs/hash (hashString, compareString, hashAString).',
            },
            {
              name: 'ioredis',
              message: 'Use the shared client from libs/redisClient instead of creating Redis connections directly.',
            },
            {
              name: 'winston',
              message: 'Import the shared logger from libs/logger instead of creating winston loggers.',
            },
            {
              name: 'jsonwebtoken',
              message:
                'Import JWT helpers from libs/jwt (signToken, verifyToken, decodeToken, decodeTokenHeader). Direct jsonwebtoken imports are only allowed in libs/jwt.ts.',
            },
            {
              name: 'pg',
              message:
                'Import query/queryOne/pool helpers from libs/db. Direct pg imports are only allowed in libs/db/*, libs/session/sessionStoreFactory.ts, and libs/jobs/pgJobLock.ts.',
            },
            {
              name: 'zod',
              message:
                'Import validation helpers from libs/validation (z, validateRequest, safeValidate). Direct zod imports are only allowed in libs/validation.',
            },
            {
              name: 'sharp',
              message:
                'Import image processing through the media domain port. Direct sharp imports are only allowed in modules/media/infrastructure/services/SharpImageProcessingService.ts.',
            },
            {
              name: 'multer',
              message:
                'Multer is the media upload surface only. Direct multer imports are only allowed in modules/media/interface controllers.',
            },
          ],
          patterns: [
            {
              group: ['@aws-sdk/*'],
              message:
                'AWS SDK usage goes through approved adapter files only (S3StorageService, awsSqsProvider) — modules must consume domain ports instead.',
            },
            {
              group: ['**/modules/*/infrastructure/repositories/**'],
              message:
                'Do not import from modules/*/infrastructure/repositories/** — import from modules/<name> (root) or modules/<name>/infrastructure (barrel) instead.',
            },
          ],
        },
      ],
      // Code complexity rules
      complexity: ['error', { max: 15 }],
      'max-lines-per-function': ['error', { max: 150, skipComments: true }],
      'max-params': ['error', { max: 5 }],
      'max-depth': ['error', { max: 5 }],
      'max-lines': ['error', { max: 500, skipComments: true }],
      // Ban expect([array]).toContain(x) and expect([array].includes(x)).toBe(true)
      'no-restricted-syntax': [
        'error',
        {
          selector: "ImportExpression[source.value='express']",
          message:
            'Import HTTP types and router factories from libs/http. Direct express imports are only allowed in the adapter (libs/http) and composition roots (app.ts, boot/).',
        },
        {
          selector: "ImportExpression[source.value='bcryptjs']",
          message: 'Import hashing helpers from libs/hash (hashString, compareString, hashAString).',
        },
        {
          selector: "ImportExpression[source.value='ioredis']",
          message: 'Use the shared client from libs/redisClient instead of creating Redis connections directly.',
        },
        {
          selector: "ImportExpression[source.value='winston']",
          message: 'Import the shared logger from libs/logger instead of creating winston loggers.',
        },
        {
          selector: "ImportExpression[source.value='jsonwebtoken']",
          message:
            'Import JWT helpers from libs/jwt (signToken, verifyToken, decodeToken, decodeTokenHeader). Direct jsonwebtoken imports are only allowed in libs/jwt.ts.',
        },
        {
          selector: "ImportExpression[source.value='pg']",
          message:
            'Import query/queryOne/pool helpers from libs/db. Direct pg imports are only allowed in libs/db/*, libs/session/sessionStoreFactory.ts, and libs/jobs/pgJobLock.ts.',
        },
        {
          selector: "ImportExpression[source.value='zod']",
          message:
            'Import validation helpers from libs/validation (z, validateRequest, safeValidate). Direct zod imports are only allowed in libs/validation.',
        },
        {
          selector: "ImportExpression[source.value='sharp']",
          message:
            'Import image processing through the media domain port. Direct sharp imports are only allowed in modules/media/infrastructure/services/SharpImageProcessingService.ts.',
        },
        {
          selector: "ImportExpression[source.value='multer']",
          message:
            'Multer is the media upload surface only. Direct multer imports are only allowed in modules/media/interface controllers.',
        },
        {
          selector: 'ImportExpression[source.value=/^@aws-sdk\\//]',
          message:
            'AWS SDK usage goes through approved adapter files only (S3StorageService, awsSqsProvider) — modules must consume domain ports instead.',
        },
        {
          selector:
            "CallExpression[callee.type='MemberExpression'][callee.property.name='toContain'][callee.object.type='CallExpression'][callee.object.callee.name='expect'][callee.object.arguments.0.type='ArrayExpression']",
          message: 'Do not use expect([array]).toContain(x). Assert a single expected value with expect(x).toBe(y) instead.',
        },
        // Namespace facades hide per-export usage from knip — use named imports
        // and explicit object literals when a whole-module object must be passed.
        {
          selector:
            'ImportDeclaration[source.value=/^(\\.|libs\\/|modules\\/|boot\\/|web\\/|features\\/|tests\\/)/] > ImportNamespaceSpecifier',
          message:
            'No `import * as` on internal modules — it hides per-export usage from knip. Use named imports; pass an explicit object literal if a namespace object is required.',
        },
        {
          selector: 'ExportAllDeclaration[exported.name]',
          message: 'No `export * as` — it hides per-export usage from knip. Re-export named members with `export *` or `export { ... }`.',
        },
        {
          selector:
            "CallExpression[callee.type='MemberExpression'][callee.property.name='toBe'][callee.object.type='CallExpression'][callee.object.callee.name='expect'][callee.object.arguments.0.type='CallExpression'][callee.object.arguments.0.callee.type='MemberExpression'][callee.object.arguments.0.callee.property.name='includes'][callee.object.arguments.0.callee.object.type='ArrayExpression']",
          message: 'Do not use expect([array].includes(x)).toBe(true). Assert a single expected value with expect(x).toBe(y) instead.',
        },
      ],
    },
  },
  {
    // Floating promises can crash the process via unhandledRejection →
    // shutdown, or outlive a transaction boundary. Enforced strictly in
    // shared infrastructure, scripts, and entrypoints. The `modules/` sweep
    // (mostly fire-and-forget `eventBus.emit`, guarded in libs/events) is
    // tracked in docs/compliance/staff-engineering-review-2026-12.md.
    files: ['libs/**/*.ts', 'boot/**/*.ts', 'web/**/*.ts', 'scripts/**/*.ts', 'app.ts', 'worker.ts'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    files: ['**/interface/jobs/**/*.ts', 'scripts/**/*.ts', 'tests/**/*.ts', '**/*.test.ts'],
    rules: {
      'no-console': 'off',
      // Relax complexity rules for tests and scripts
      complexity: 'off',
      'max-lines-per-function': 'off',
      'max-params': 'off',
      'max-depth': 'off',
      'max-lines': 'off',
    },
  },
  {
    // Approved framework boundaries: the HTTP adapter implementation and composition roots
    files: [
      'boot/**/*.ts',
      'app.ts',
      'libs/http/**/*.ts',
      'libs/hash.ts',
      'libs/redisClient.ts',
      'libs/logger.ts',
      'libs/session/sessionStoreFactory.ts',
      'libs/session/redisSessionBackend.ts',
      'libs/cache/redisCache.ts',
      'libs/jwt.ts',
      'libs/db/**/*.ts',
      'libs/jobs/pgJobLock.ts',
      'scripts/docs/generate-db-docs.ts',
      'libs/validation/**/*.ts',
      'libs/events/providers/awsSqsProvider.ts',
      'modules/media/infrastructure/services/S3StorageService.ts',
      'modules/media/infrastructure/services/SharpImageProcessingService.ts',
      'modules/media/interface/http/MediaController.ts',
      'modules/media/interface/controllers/adminMediaController.ts',
    ],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    ignores: [
      'node_modules/',
      'dist/',
      'build/',
      'coverage/',
      'public/',
      'docs/',
      'migrations/',
      'seeds/',
      'infra/',
      '**/*.d.ts',
      '**/*.js',
      // Generated by `yarn db:types` — regenerated after every migration
      'libs/db/types.ts',
      'libs/db/columns.ts',
      'app.mjs',
      'worker.mjs',
      '!eslint.config.mjs',
      '.env*',
      '!.env.example',
    ],
  },
];
