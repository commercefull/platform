import PG from 'pg';
import { mapPgError } from './pool';
import { resolvePoolConfig } from './poolConfig';
import { incrementQueryCounter } from './queryCounter';
import { logger } from '../logger';

/**
 * Serverless (SERVERLESS=1) query path: a single `pg` Client shared for the
 * lifetime of the process. Lambda functions freeze between invocations, so
 * the client is created and connected lazily on first use and never closed.
 */
let connectPromise: Promise<PG.Client> | null = null;

const resetClient = (): void => {
  connectPromise = null;
};

const getClient = (): Promise<PG.Client> => {
  if (!connectPromise) {
    // Reuse resolvePoolConfig() so DATABASE_URL, SSL/TLS, and statement/query
    // timeouts apply consistently in serverless mode (INT-05).
    const config = resolvePoolConfig();
    const instance = new PG.Client(config);
    if (typeof instance.on === 'function') {
      instance.on('error', (err: Error) => {
        logger.error('Serverless PostgreSQL client error — resetting connection', { error: err.message });
        resetClient();
      });
    }
    connectPromise = instance
      .connect()
      .then(() => instance)
      .catch(err => {
        resetClient();
        throw err;
      });
  }
  return connectPromise;
};

export const query = async <T>(text: string, params?: Array<unknown>): Promise<T | null> => {
  let res: PG.QueryResult;

  try {
    const c = await getClient();
    incrementQueryCounter(text);
    res = await c.query(text, params);
  } catch (e: unknown) {
    throw mapPgError(e);
  }

  if (res.rows.length > 0) {
    return res.rows as unknown as T;
  }

  return null;
};

export const queryOne = async <T>(text: string, params: Array<unknown>): Promise<T | null> => {
  let res: PG.QueryResult;

  try {
    const c = await getClient();
    incrementQueryCounter(text);
    res = await c.query(text, params);
  } catch (e: unknown) {
    throw mapPgError(e);
  }

  if (res.rows.length === 1) {
    return res.rows[0] as unknown as T;
  }

  return null;
};
