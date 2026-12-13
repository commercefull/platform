/* eslint-disable @typescript-eslint/no-unused-vars */
import session from 'express-session';
import { Pool } from 'pg';
import connectPgSimple from 'connect-pg-simple';
import { createRedisClient, getSessionRedisClient } from '../redisClient';
import type { Redis } from '../redisClient';
import { resolveSessionBackendType } from './createSessionBackend';

const PgSessionStore = connectPgSimple(session);

export interface SessionStoreConfig {
  /** Explicit backend. Omitted → SESSION_BACKEND env (default 'postgres'). */
  type?: 'postgres' | 'redis';
  postgres?: {
    pool: Pool;
    tableName?: string;
    pruneSessionInterval?: number;
  };
  redis?: {
    host?: string;
    port?: number;
    password?: string;
    db?: number;
    keyPrefix?: string;
    url?: string;
  };
}

export interface SessionStoreResult {
  store: session.Store;
  type: 'postgres' | 'redis';
  client?: Redis;
}

/**
 * Creates a session store based on configuration.
 *
 * Backend is explicit only: pass type, or rely on SESSION_BACKEND env
 * ('postgres' | 'redis', default 'postgres'). 'redis' without
 * REDIS_URL/REDIS_HOST throws instead of silently falling back.
 *
 * @param config - Session store configuration
 * @returns Session store instance and metadata
 */
export async function createSessionStore(config: SessionStoreConfig): Promise<SessionStoreResult> {
  const { postgres, redis } = config;
  const type = config.type ?? resolveSessionBackendType();

  const useRedis = type === 'redis';
  const usePostgres = type === 'postgres';

  if (useRedis) {
    return createRedisStore(redis);
  }

  if (usePostgres) {
    return createPostgresStore(postgres);
  }

  throw new Error('No valid session store configuration provided');
}

/**
 * Creates a Redis session store.
 * Uses the shared ioredis connection from libs/redisClient unless explicit
 * connection overrides are passed via config.
 */
function hasRedisOverrides(config?: SessionStoreConfig['redis']): boolean {
  if (!config) return false;
  return Boolean(config.host || config.port || config.password || config.db !== undefined || config.url);
}

function resolveRedisClient(config: SessionStoreConfig['redis']): { client: Redis; ownsClient: boolean } {
  if (!hasRedisOverrides(config)) {
    return { client: getSessionRedisClient(), ownsClient: false };
  }
  const client = createRedisClient({
    url: config?.url,
    host: config?.host || 'localhost',
    port: config?.port || 6379,
    password: config?.password || undefined,
    db: config?.db || 0,
  });
  return { client, ownsClient: true };
}

async function createRedisStore(config?: SessionStoreConfig['redis']): Promise<SessionStoreResult> {
  const { client, ownsClient } = resolveRedisClient(config);

  // connect-redis 11 is ESM-only — a static import fails under the CJS dev
  // runtime (tsx) before the app can boot. Lazy-load it so the ESM package is
  // only resolved when redis sessions are actually selected.
  const { RedisStore } = await import('connect-redis');
  const store = new RedisStore({
    client,
    prefix: config?.keyPrefix || process.env.REDIS_SESSION_PREFIX || 'sess:',
    ttl: 60 * 60 * 3, // 3 hours (matches session maxAge)
  });

  return {
    store,
    type: 'redis',
    client: ownsClient ? client : undefined,
  };
}

/**
 * Creates a PostgreSQL session store
 */
function createPostgresStore(config?: SessionStoreConfig['postgres']): SessionStoreResult {
  if (!config?.pool) {
    throw new Error('PostgreSQL pool is required for PostgreSQL session store');
  }

  const store = new PgSessionStore({
    pool: config.pool,
    tableName: config.tableName || 'session',
    pruneSessionInterval: config.pruneSessionInterval || 60 * 15, // 15 minutes
    createTableIfMissing: true,
  });

  return {
    store,
    type: 'postgres',
  };
}

/**
 * Gracefully close the session store connection
 */
async function closeSessionStore(result: SessionStoreResult): Promise<void> {
  if (result.type === 'redis' && result.client) {
    await result.client.quit();
  }
  // PostgreSQL pool is managed externally
}
