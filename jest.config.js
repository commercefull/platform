const http = require('node:http');
const https = require('node:https');
http.globalAgent.setMaxListeners(50);
https.globalAgent.setMaxListeners(50);

const swcTransform = {
  '^.+\\.tsx?$': [
    '@swc/jest',
    {
      jsc: {
        target: 'es2022',
        parser: { syntax: 'typescript' },
        transform: {},
      },
    },
  ],
  '^.+\\.js$': [
    '@swc/jest',
    {
      jsc: {
        target: 'es2022',
        parser: { syntax: 'ecmascript' },
        transform: {},
      },
    },
  ],
};

const moduleFileExtensions = ['ts', 'tsx', 'js', 'jsx', 'json', 'node'];

// @apollo/server, @apollo/server-gateway-interface, and connect-redis 11
// ship ESM-only builds; let @swc/jest transpile them to CJS since Jest's
// sandbox cannot require(esm) on Node 22.
const transformIgnorePatterns = ['/node_modules/(?!(@apollo|@as-integrations|connect-redis)/)'];

const moduleNameMapper = {
  // connect-redis 11 exports only an "import" condition — Jest's CJS resolver
  // cannot see it; point it at the ESM dist file (transpiled via swc above).
  '^connect-redis$': '<rootDir>/node_modules/connect-redis/dist/connect-redis.js',
  '^libs/(.*)$': '<rootDir>/libs/$1',
  '^modules/(.*)$': '<rootDir>/modules/$1',
  '^web/(.*)$': '<rootDir>/web/$1',
  '^boot/(.*)$': '<rootDir>/boot/$1',
};

module.exports = {
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'],
  coverageThreshold: {
    // Ratchet: pinned ~1pt below the measured floor (80.02/69.31/77.21/81.33
    // at Dec 2026) — coverage can only regress within the margin before CI
    // fails; bump these as the floor rises.
    global: {
      statements: 79,
      branches: 68,
      functions: 76,
      lines: 80,
    },
    // Per-scope floors for the financial/security surface (REVIEW row 14):
    // 85% statements / 80% branches on libs/auth|rbac|money|db and
    // modules/checkout|order|payment|tax|pricing|identity.
    './libs/auth.ts': { statements: 85, branches: 80 },
    './libs/rbac/': { statements: 85, branches: 80 },
    './libs/money.ts': { statements: 85, branches: 80 },
    './libs/db/': { statements: 85, branches: 80 },
    './modules/checkout/': { statements: 85, branches: 80 },
    './modules/order/': { statements: 85, branches: 80 },
    './modules/payment/': { statements: 85, branches: 80 },
    './modules/tax/': { statements: 85, branches: 80 },
    './modules/pricing/': { statements: 85, branches: 80 },
    './modules/identity/': { statements: 85, branches: 80 },
  },
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      roots: ['<rootDir>/modules', '<rootDir>/libs', '<rootDir>/scripts'],
      testMatch: ['**/*.test.ts'],
      transform: swcTransform,
      transformIgnorePatterns,
      moduleFileExtensions,
      moduleNameMapper,
      testTimeout: 30000,
      collectCoverage: true,
      collectCoverageFrom: [
        'modules/**/*.ts',
        'libs/**/*.ts',
        'web/**/*.ts',
        '!**/*.test.ts',
        '!**/node_modules/**',
        '!**/dist/**',
        '!libs/db/types.ts',
        '!libs/db/columns.ts',
      ],
      coveragePathIgnorePatterns: ['/node_modules/', 'libs/db/types\\.ts', 'libs/db/columns\\.ts'],
    },
    {
      displayName: 'integration',
      testEnvironment: 'node',
      roots: ['<rootDir>/tests/integration'],
      testMatch: ['**/*.test.ts'],
      transform: swcTransform,
      transformIgnorePatterns,
      moduleFileExtensions,
      moduleNameMapper,
      verbose: true,
      testTimeout: 30000,
      detectOpenHandles: false,
      collectCoverage: false,
      globalSetup: '<rootDir>/tests/config/jest.db.global.setup.ts',
      setupFilesAfterEnv: ['<rootDir>/tests/config/jest.db.setup.ts'],
    },
    {
      displayName: 'storefront',
      testEnvironment: 'node',
      roots: ['<rootDir>/public/javascripts/storefront'],
      testMatch: ['**/*.test.js'],
      transform: swcTransform,
      transformIgnorePatterns,
      moduleFileExtensions,
      testTimeout: 10000,
      collectCoverage: false,
      verbose: true,
    },
  ],
};
