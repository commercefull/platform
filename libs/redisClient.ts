import Redis, { RedisOptions } from 'ioredis';
import { logger } from './logger';

/** Consumers import the client type from here — `ioredis` stays confined to this file. */
export type { default as Redis } from 'ioredis';

export interface RedisConnectionConfig {
  url?: string;
  path?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
}

/**
 * Shared ioredis connection for cache/session backends.
 * Connection env convention: REDIS_URL, or REDIS_HOST/REDIS_PORT/REDIS_PASSWORD/REDIS_DB.
 */
let sharedClient: Redis | undefined;
let sessionClient: Redis | undefined;
let cacheClient: Redis | undefined;
let errorLogged = false;

export function isRedisConfigured(): boolean {
  return !!(process.env.REDIS_URL || process.env.REDIS_SOCKET || process.env.REDIS_HOST);
}

/**
 * Common resilience options: capped exponential backoff reconnect,
 * offline queue while reconnecting, TCP keepalive.
 */
function redisClientOptions(): RedisOptions {
  return {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    connectTimeout: 5000,
    keepAlive: 10_000,
    retryStrategy: (times: number) => Math.min(times * 200, 5000),
    // Only reconnect on failover-style errors — reconnecting on every
    // command error (WRONGTYPE, NOAUTH, OOM) just amplifies the failure.
    reconnectOnError: (err: Error) => err.message.includes('READONLY') || err.message.includes('LOADING'),
  };
}

function attachErrorLogging(client: Redis): void {
  client.on('error', err => {
    // Log once per outage instead of on every reconnect attempt
    if (!errorLogged) {
      errorLogged = true;
      logger.error('Redis connection error', { error: err.message });
    }
  });
  client.on('ready', () => {
    if (errorLogged) logger.info('Redis connection restored');
    errorLogged = false;
  });
}

/**
 * Create a new (unshared) client for callers that need an explicit
 * connection rather than the shared one.
 */
export function createRedisClient(config: RedisConnectionConfig = {}): Redis {
  const client = config.url
    ? new Redis(config.url, redisClientOptions())
    : config.path
      ? new Redis(config.path, {
          password: config.password || undefined,
          db: config.db || 0,
          ...redisClientOptions(),
        })
      : new Redis({
          host: config.host || 'localhost',
          port: config.port || 6379,
          password: config.password || undefined,
          db: config.db || 0,
          ...redisClientOptions(),
        });
  attachErrorLogging(client);
  return client;
}

export function getRedisClient(): Redis {
  if (!sharedClient) {
    sharedClient = createRedisClient({
      url: process.env.REDIS_URL,
      path: process.env.REDIS_SOCKET,
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    });
  }
  return sharedClient;
}

/** Build a connection config from a purpose-prefixed env family (e.g. REDIS_SESSION_*). */
function prefixedEnvConfig(prefix: string): RedisConnectionConfig | undefined {
  const url = process.env[`${prefix}_URL`];
  const path = process.env[`${prefix}_SOCKET`];
  const host = process.env[`${prefix}_HOST`];
  if (!url && !path && !host) return undefined;
  return {
    url,
    path,
    host,
    port: parseInt(process.env[`${prefix}_PORT`] || '6379', 10),
    // Purpose-specific password wins; otherwise inherit the shared credential
    password: process.env[`${prefix}_PASSWORD`] || process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env[`${prefix}_DB`] || '0', 10),
  };
}

/**
 * Session-dedicated client (INFRA-16). Sessions must never share an
 * LRU-evicting instance with cache keys — an allkeys-lru cache instance
 * silently drops live sessions under memory pressure. Honors REDIS_SESSION_*
 * env vars; falls back to the shared REDIS_* client when unset.
 */
export function getSessionRedisClient(): Redis {
  const config = prefixedEnvConfig('REDIS_SESSION');
  if (!config) return getRedisClient();
  if (!sessionClient) sessionClient = createRedisClient(config);
  return sessionClient;
}

/**
 * Cache-dedicated client (INFRA-16). Honors REDIS_CACHE_* env vars; falls
 * back to the shared REDIS_* client when unset. Point this at a separate
 * instance running allkeys-lru in production.
 */
export function getCacheRedisClient(): Redis {
  const config = prefixedEnvConfig('REDIS_CACHE');
  if (!config) return getRedisClient();
  if (!cacheClient) cacheClient = createRedisClient(config);
  return cacheClient;
}

export async function closeRedisClient(): Promise<void> {
  const clients = [sharedClient, sessionClient, cacheClient];
  sharedClient = undefined;
  sessionClient = undefined;
  cacheClient = undefined;
  await Promise.all(clients.filter((c): c is Redis => !!c).map(c => c.quit()));
}
