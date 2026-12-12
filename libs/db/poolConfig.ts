import type PG from 'pg';
import { readFileSync } from 'fs';

/** PEM text from POSTGRES_SSL_CA, or read from POSTGRES_SSL_CA_FILE when a
 * CA bundle is mounted on disk (e.g. the RDS global bundle baked into the
 * production image). */
const resolveSslCa = (env: NodeJS.ProcessEnv): string | undefined => {
  if (env.POSTGRES_SSL_CA && env.POSTGRES_SSL_CA.trim() !== '') return env.POSTGRES_SSL_CA;
  if (env.POSTGRES_SSL_CA_FILE && env.POSTGRES_SSL_CA_FILE.trim() !== '') {
    try {
      return readFileSync(env.POSTGRES_SSL_CA_FILE, 'utf-8');
    } catch {
      return undefined;
    }
  }
  return undefined;
};

const envInteger = (env: NodeJS.ProcessEnv, name: string, fallback: number, minimum: number, maximum: number): number => {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum} (got "${raw}")`);
  }
  return value;
};

/**
 * TLS for managed databases (RDS / Cloud SQL / Azure Flexible Server).
 * POSTGRES_SSL=true enables TLS; certificates are verified unless
 * POSTGRES_SSL_REJECT_UNAUTHORIZED=false. POSTGRES_SSL_CA may hold a PEM CA
 * bundle; POSTGRES_SSL_CA_FILE points to one on disk.
 */
const resolveSsl = (env: NodeJS.ProcessEnv): PG.PoolConfig['ssl'] => {
  if (env.POSTGRES_SSL !== 'true') return undefined;
  const ca = resolveSslCa(env);
  return {
    rejectUnauthorized: env.POSTGRES_SSL_REJECT_UNAUTHORIZED !== 'false',
    ...(ca ? { ca } : {}),
  };
};

/**
 * True when a database is configured — either via `DATABASE_URL` (Azure/GCP
 * IaC, Heroku-style) or via the discrete `POSTGRES_*` variables. Gate every
 * "does the platform have a database" decision on this instead of checking
 * `POSTGRES_HOST` directly, or `DATABASE_URL` deployments silently skip
 * boot-time work (outbox dispatcher, RBAC policy loading, …).
 */
export const isDatabaseConfigured = (env: NodeJS.ProcessEnv = process.env): boolean =>
  Boolean(env.DATABASE_URL?.trim() || env.POSTGRES_HOST?.trim());

export const resolvePoolConfig = (env: NodeJS.ProcessEnv = process.env): PG.PoolConfig => {
  // DATABASE_URL (set by Azure/GCP IaC) wins over discrete vars — a single
  // connection string can't drift from individual POSTGRES_* values.
  if (env.DATABASE_URL && env.DATABASE_URL.trim() !== '') {
    return {
      connectionString: env.DATABASE_URL,
      ssl: resolveSsl(env),
      max: envInteger(env, 'POSTGRES_POOL_MAX', 10, 1, 100),
      idleTimeoutMillis: envInteger(env, 'POSTGRES_IDLE_TIMEOUT_MS', 30_000, 1_000, 600_000),
      connectionTimeoutMillis: envInteger(env, 'POSTGRES_CONNECTION_TIMEOUT_MS', 2_000, 100, 60_000),
      statement_timeout: envInteger(env, 'POSTGRES_STATEMENT_TIMEOUT_MS', 30_000, 100, 600_000),
      query_timeout: envInteger(env, 'POSTGRES_QUERY_TIMEOUT_MS', 35_000, 100, 600_000),
      application_name: env.POSTGRES_APPLICATION_NAME || 'commercefull-web',
    };
  }

  return {
    port: envInteger(env, 'POSTGRES_PORT', 5432, 1, 65_535),
    host: env.POSTGRES_HOST,
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DB,
    ssl: resolveSsl(env),
    max: envInteger(env, 'POSTGRES_POOL_MAX', 10, 1, 100),
    idleTimeoutMillis: envInteger(env, 'POSTGRES_IDLE_TIMEOUT_MS', 30_000, 1_000, 600_000),
    connectionTimeoutMillis: envInteger(env, 'POSTGRES_CONNECTION_TIMEOUT_MS', 2_000, 100, 60_000),
    statement_timeout: envInteger(env, 'POSTGRES_STATEMENT_TIMEOUT_MS', 30_000, 100, 600_000),
    query_timeout: envInteger(env, 'POSTGRES_QUERY_TIMEOUT_MS', 35_000, 100, 600_000),
    application_name: env.POSTGRES_APPLICATION_NAME || 'commercefull-web',
  };
};
