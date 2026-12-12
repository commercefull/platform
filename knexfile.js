require('dotenv').config({ path: './.env' });

/**
 * Reference data seeds — safe to run in staging.
 * These populate lookup tables the application depends on.
 */
const REFERENCE_DATA_SEEDS = new Set([
  '20240805000201_seedCurrency.js',
  '20240805000204_seedLocale.js',
  '20240805000204_seedProductType.js',
  '20240805000205_seedProductAttributeGroup.js',
  '20240805000206_seedCountry.js',
  '20240805000209_seedTaxCategory.js',
  '20240805000216_seedTaxZone.js',
  '20240805000903_seedContentTypes.js',
  '20240805000904_seedContentBlockTypes.js',
  '20240805000927_seedCurrencyExchangeRates.js',
  '20240805000946_seedInventoryTransactionTypes.js',
  '20240805000957_seedPackagingTypes.js',
  '20240805001204_seedNotificationCategory.js',
  '20241219000014_seedDefaultRoles.js',
  '20241220000011_seedProductDefaults.js',
]);

/**
 * Filter seeds based on environment.
 * - development: all seeds
 * - staging: reference data seeds only
 * - production: no seeds (handled manually)
 */
function getSeedFilter(env) {
  if (env === 'production') {
    return file => false; // No seeds in production
  }
  if (env === 'staging') {
    return file => REFERENCE_DATA_SEEDS.has(file);
  }
  return file => true; // All seeds in development
}

const activeEnv = process.env.NODE_ENV || 'development';

// Mirrors libs/db/pool.ts — TLS for managed databases
const fs = require('fs');

// POSTGRES_SSL_CA holds a PEM bundle inline; POSTGRES_SSL_CA_FILE points at
// one mounted on disk (e.g. the RDS global bundle baked into the image).
const sslCa = (() => {
  if (process.env.POSTGRES_SSL_CA && process.env.POSTGRES_SSL_CA.trim() !== '') return process.env.POSTGRES_SSL_CA;
  if (process.env.POSTGRES_SSL_CA_FILE && process.env.POSTGRES_SSL_CA_FILE.trim() !== '') {
    try {
      return fs.readFileSync(process.env.POSTGRES_SSL_CA_FILE, 'utf-8');
    } catch {
      return undefined;
    }
  }
  return undefined;
})();

const ssl =
  process.env.POSTGRES_SSL === 'true'
    ? {
        rejectUnauthorized: process.env.POSTGRES_SSL_REJECT_UNAUTHORIZED !== 'false',
        ...(sslCa ? { ca: sslCa } : {}),
      }
    : undefined;

// Zero-downtime migration guards (staff review §7.4): a blocked DDL must never
// queue behind a long read. lock_timeout aborts waiting for a lock quickly;
// statement_timeout caps total statement time. Overridable per-env.
const migrationGuards = `-c lock_timeout=${process.env.PG_MIGRATION_LOCK_TIMEOUT_MS || '3000'} -c statement_timeout=${process.env.PG_MIGRATION_STATEMENT_TIMEOUT_MS || '30000'}`;

module.exports = {
  development: {
    client: 'pg',
    connection: {
      host: process.env.POSTGRES_HOST || '127.0.0.1',
      port: process.env.POSTGRES_PORT || 5432,
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD || 'postgres',
      database: process.env.POSTGRES_DB || 'commercefull_dev',
      options: migrationGuards,
    },
    migrations: {
      directory: './migrations',
      tableName: 'knexMigrations',
    },
    seeds: {
      directory: './seeds',
    },
  },

  staging: {
    client: 'pg',
    connection: {
      host: process.env.POSTGRES_HOST || '127.0.0.1',
      port: process.env.POSTGRES_PORT || 5432,
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB || 'commercefull_staging',
      ssl,
      options: migrationGuards,
    },
    migrations: {
      directory: './migrations',
      tableName: 'knexMigrations',
    },
    seeds: {
      directory: './seeds',
      // Filtering happens in scripts/runSeeds.js via getSeedFilter().
      loadExtensions: ['.js'],
    },
  },

  production: {
    client: 'pg',
    connection: {
      host: process.env.POSTGRES_HOST || '127.0.0.1',
      port: process.env.POSTGRES_PORT || 5432,
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB || 'commercefull_prod',
      ssl,
      options: migrationGuards,
    },
    migrations: {
      directory: './migrations',
      tableName: 'knexMigrations',
    },
    // No seeds config in production (INFRA-22): `yarn db:seed` must never
    // run seed files against prod. Use scripts/runSeeds.js, which applies
    // getSeedFilter() — production resolves to no seeds.
  },
};

module.exports.getSeedFilter = getSeedFilter;
