import type { Cache } from './types';
import { observeCache } from '../runtimeMetrics';

const DEFAULT_MAX_ENTRIES = 1_000;

/**
 * In-process cache backed by a Map with per-entry expiry. Suitable for
 * single-instance deployments and as the automatic fallback when Redis
 * isn't configured.
 *
 * TTL-only invalidation — entries go stale for at most `defaultTtlMs`
 * (or the per-call `ttlMs` override). Falsy values like `null`/`false`
 * are cached normally; only `undefined` means "miss".
 *
 * Bounded: `maxEntries` (default 1000) caps the Map with LRU eviction, so
 * attacker-controlled keys (`?store=<random>`) can't grow it without
 * bound. `getOrSet` is single-flight — concurrent misses on the same key
 * share one in-flight loader call instead of stampeding the database.
 */
export class MemoryCache<T = unknown> implements Cache<T> {
  readonly kind = 'memory' as const;
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly defaultTtlMs: number,
    private readonly maxEntries: number = DEFAULT_MAX_ENTRIES,
  ) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new Error(`MemoryCache maxEntries must be a positive integer (got ${maxEntries})`);
    }
  }

  async get(key: string): Promise<T | undefined> {
    const entry = this.entries.get(key);
    if (!entry) {
      observeCache('memory', 'miss');
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      observeCache('memory', 'miss');
      return undefined;
    }
    // Refresh LRU position: delete + re-set moves the entry to the end.
    this.entries.delete(key);
    this.entries.set(key, entry);
    observeCache('memory', 'hit');
    return entry.value;
  }

  async set(key: string, value: T, ttlMs?: number): Promise<void> {
    if (this.entries.has(key)) this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs) });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  async getOrSet(key: string, loader: () => Promise<T>, ttlMs?: number): Promise<T> {
    const cached = await this.get(key);
    if (cached !== undefined) return cached;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const promise = (async () => {
      const value = await loader();
      await this.set(key, value, ttlMs);
      return value;
    })();
    this.inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key);
  }

  async clear(): Promise<void> {
    this.entries.clear();
  }
}
