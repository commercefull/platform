/**
 * In-process integration-test client (TEST-01).
 *
 * Replaces the axios-over-localhost pattern: requests are dispatched by
 * supertest directly against `createApp()` inside the same jest worker — no
 * port bind, no separate server process. The surface mirrors the axios
 * `AxiosInstance` subset the suites actually use (`get/post/put/patch/delete`,
 * `defaults.headers.common`, `config.headers`, `config.params`,
 * `config.maxRedirects`, `config.timeout`) and returns axios-shaped
 * `{ status, statusText, data, headers }` responses, so migrating a suite is
 * just swapping `axios.create(...)` for `createTestClient()`.
 */

import supertest from 'supertest';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { createApp } from '../../boot/createApp';
import { stopGraphQLServer } from '../../boot/graphql';
import { unregisterAllEventHandlers } from '../../boot/registerEventHandlers';
import { cronScheduler } from '../../libs/jobs/cronScheduler';
import { stopEventTransport } from '../../libs/events/transportRegistry';
import { closeRedisClient } from '../../libs/redisClient';
import { closeAllTestPools, closeDatabasePool } from '../../libs/db/pool';
import { runWithTestDb } from '../../libs/db/testDbContext';
import { flushAnalyticsWrites } from '../../modules/analytics/infrastructure';

type App = Awaited<ReturnType<typeof createApp>>['app'];

let cachedApp: App | undefined;

/** Lazily build the app once per jest worker. */
const getTestApp = async (): Promise<App> => {
  if (!cachedApp) {
    cachedApp = (
      await createApp({
        enableCron: false,
        enableEventConsumer: false,
        enablePolicyRefresher: false,
      })
    ).app;
  }
  return cachedApp;
};

/**
 * Ephemeral `listen(0)` URL for the rare test where the app must fetch
 * *itself* over HTTP (e.g. media download-by-URL). Still fully in-process —
 * no external server needed; the port is OS-assigned per worker.
 */
let serverUrl: string | undefined;
let server: import('node:http').Server | undefined;
export const getTestServerUrl = async (): Promise<string> => {
  if (!serverUrl) {
    const { createServer } = await import('node:http');
    server = createServer(await getTestApp());
    await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    serverUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 3000}`;
  }
  return serverUrl;
};

/**
 * Tear down everything `createApp()` started so the jest worker can exit:
 * cron intervals, the async job queue, event transport, redis, and DB pools.
 * Mirrors app.ts's shutdown minus the HTTP listener and process.exit.
 * No-ops for pieces that were never started.
 */
export const shutdownTestApp = async (): Promise<void> => {
  if (server) {
    await new Promise<void>(resolve => server!.close(() => resolve()));
    server = undefined;
    serverUrl = undefined;
  }
  if (!cachedApp) return;
  cachedApp = undefined;
  cronScheduler.shutdown();
  // Let any in-flight event handlers settle before flushing & cancelling timers.
  await new Promise(resolve => setImmediate(resolve));
  const testDb = (global as { __testDb?: { testDatabaseName?: string } }).__testDb?.testDatabaseName;
  const flush = () => flushAnalyticsWrites({ stop: true }).catch(() => {});
  await (testDb ? runWithTestDb(testDb, flush) : flush());
  await Promise.allSettled([
    stopGraphQLServer(),
    unregisterAllEventHandlers(),
    stopEventTransport(),
    closeRedisClient(),
    closeAllTestPools(),
    closeDatabasePool(),
  ]);
};

type Body = unknown;

/** Mutable request shape passed through request interceptors (axios subset). */
type InterceptedRequestConfig = {
  url: string;
  method: string;
  headers: Record<string, unknown>;
  params?: unknown;
  data?: Body;
};

type Interceptor<V> = {
  fulfilled?: (value: V) => V | Promise<V>;
  rejected?: (error: unknown) => unknown;
};

/**
 * Minimal axios `InterceptorManager` — `use` registers a pair and returns its
 * id, `eject` un-registers by id. Iteration order mirrors axios: request
 * handlers run last-registered-first (unshift), response handlers in
 * registration order (push).
 */
class InterceptorManager<V> {
  private handlers: Array<Interceptor<V> | null> = [];

  use(fulfilled?: (value: V) => V | Promise<V>, rejected?: (error: unknown) => unknown): number {
    this.handlers.push({ fulfilled, rejected });
    return this.handlers.length - 1;
  }

  eject(id: number): void {
    this.handlers[id] = null;
  }

  forEach(fn: (handler: Interceptor<V>) => void): void {
    for (const handler of this.handlers) if (handler) fn(handler);
  }
}

const serializeParams = (params: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries((params as Record<string, unknown>) ?? {})) {
    if (value === undefined || value === null) continue;
    out[key] = Array.isArray(value) ? value.map(String).join(',') : String(value);
  }
  return out;
};

const toAxiosResponse = (res: supertest.Response, config: InterceptedRequestConfig): AxiosResponse => {
  const isJson = (res.headers['content-type'] ?? '').includes('json');
  // superagent parses JSON into `body`, text types into `text`, and buffers
  // anything else (images, pdf) into `body` — mirroring axios responseType.
  const data: Body = isJson ? (res.text === '' ? '' : res.body) : (res.text ?? res.body ?? '');
  return {
    status: res.status,
    statusText: '',
    data: data === undefined ? '' : data,
    headers: res.headers as AxiosResponse['headers'],
    config: config as unknown as InternalAxiosRequestConfig,
  };
};

const isFormDataLike = (value: unknown): value is { getBuffer(): Buffer; getHeaders(): Record<string, string> } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { getBuffer?: unknown }).getBuffer === 'function' &&
  typeof (value as { getHeaders?: unknown }).getHeaders === 'function';

class InProcessClient {
  public readonly defaults = { headers: { common: {} as Record<string, string> } };

  public readonly interceptors = {
    request: new InterceptorManager<InterceptedRequestConfig>(),
    response: new InterceptorManager<AxiosResponse>(),
  };

  private async run(
    method: 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head',
    url: string,
    data: Body,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse> {
    // Read the per-file test DB at request time — clients may be constructed
    // before jest.db.setup's beforeAll assigns global.__testDb. Fail fast when
    // it is still unset at request time: dispatching without the header routes
    // queries to the (null) shared pool and surfaces as a misleading 500.
    const testDb = (global as { __testDb?: { testDatabaseName?: string } }).__testDb?.testDatabaseName;
    if (!testDb) {
      throw new Error('InProcessClient: global.__testDb is not set — jest.db.setup beforeAll must create the test DB before any request');
    }

    const intercepted: InterceptedRequestConfig = {
      url,
      method,
      headers: { ...this.defaults.headers.common, ...((config?.headers ?? {}) as Record<string, unknown>) },
      params: config?.params,
      data,
    };
    // axios runs request interceptors last-registered-first.
    let configChain = Promise.resolve(intercepted);
    this.interceptors.request.forEach(handler => {
      configChain = configChain.then(handler.fulfilled, handler.rejected as never);
    });
    const request = await configChain;

    // supertest needs a path — normalize absolute URLs (e.g. media URLs built
    // from MEDIA_BASE_URL) to their path+query; everything routes to the app.
    let requestUrl = request.url;
    if (/^https?:\/\//i.test(requestUrl)) {
      const parsed = new URL(requestUrl);
      requestUrl = parsed.pathname + parsed.search;
    }
    const req = supertest(await getTestApp())[method](requestUrl);
    req.set('X-Test-Database', testDb);
    // Align Host with the conventional `Origin: http://localhost` test header —
    // the CSRF origin check requires origin === request host. The ephemeral
    // supertest listener would otherwise surface a different host:port.
    req.set('Host', 'localhost');
    let hasContentType = false;
    for (const [key, value] of Object.entries(request.headers)) {
      if (value === undefined || value === null) continue;
      if (key.toLowerCase() === 'content-type') hasContentType = true;
      req.set(key, String(value));
    }
    const params = serializeParams(request.params);
    if (Object.keys(params).length > 0) req.query(params);
    // axios follows redirects by default (maxRedirects: 5); 0 → never follow.
    req.redirects((config?.maxRedirects as number | undefined) ?? 5);
    if (config?.timeout) req.timeout(config.timeout as number);
    if (method !== 'get' && method !== 'head' && request.data !== undefined) {
      if (isFormDataLike(request.data)) {
        if (!hasContentType) req.set(request.data.getHeaders());
        req.send(request.data.getBuffer());
      } else {
        const payload = Buffer.isBuffer(request.data) ? request.data.toString('utf8') : request.data;
        req.send(payload as string | object);
      }
    }

    let promise: Promise<AxiosResponse> = req.then(res => toAxiosResponse(res, request));
    this.interceptors.response.forEach(handler => {
      promise = promise.then(handler.fulfilled, handler.rejected as never);
    });
    return promise;
  }

  get(url: string, config?: AxiosRequestConfig) {
    return this.run('get', url, undefined, config);
  }

  head(url: string, config?: AxiosRequestConfig) {
    return this.run('head', url, undefined, config);
  }

  delete(url: string, config?: AxiosRequestConfig) {
    return this.run('delete', url, undefined, config);
  }

  post(url: string, data?: Body, config?: AxiosRequestConfig) {
    return this.run('post', url, data, config);
  }

  put(url: string, data?: Body, config?: AxiosRequestConfig) {
    return this.run('put', url, data, config);
  }

  patch(url: string, data?: Body, config?: AxiosRequestConfig) {
    return this.run('patch', url, data, config);
  }
}

/**
 * Create an in-process API client. `baseURL` is accepted for signature
 * compatibility with the old axios factory — it is ignored because requests
 * never leave the process.
 */
export const createInProcessClient = (): AxiosInstance => new InProcessClient() as unknown as AxiosInstance;
