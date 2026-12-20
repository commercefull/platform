/**
 * OIDC Login State Store
 *
 * Persists OIDC `state` → { providerId, nonce, codeVerifier } server-side
 * with a short TTL so the authorization callback can verify CSRF `state`
 * and complete the PKCE exchange without trusting client-supplied
 * verifiers. Backed by Redis when configured, otherwise an in-process
 * map (single-node dev/test only).
 */

import { getRedisClient, isRedisConfigured } from '../../../../libs/redisClient';
import type { OidcLoginState, OidcStateStorePort } from '../../domain/services/OidcStateStore';

const KEY_PREFIX = 'ssoidc:state:';
const DEFAULT_TTL_SECONDS = 600; // 10 minutes
const SWEEP_INTERVAL_MS = 60_000;

export class OidcStateStore implements OidcStateStorePort {
  private readonly memory = new Map<string, { entry: OidcLoginState; expiresAt: number }>();
  private lastSweepAt = 0;

  async save(state: string, entry: OidcLoginState, ttlSeconds: number = DEFAULT_TTL_SECONDS): Promise<void> {
    if (isRedisConfigured()) {
      await getRedisClient().set(KEY_PREFIX + state, JSON.stringify(entry), 'EX', ttlSeconds);
      return;
    }
    this.sweep();
    this.memory.set(state, { entry, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  /**
   * Atomically fetch-and-delete a state entry — states are single-use.
   * Returns null when the state is unknown or expired.
   */
  async consume(state: string): Promise<OidcLoginState | null> {
    if (isRedisConfigured()) {
      const client = getRedisClient();
      const key = KEY_PREFIX + state;
      let raw: string | null;
      try {
        raw = await client.getdel(key);
      } catch {
        raw = await client.get(key);
        if (raw !== null) await client.del(key);
      }
      if (!raw) return null;
      try {
        return JSON.parse(raw) as OidcLoginState;
      } catch {
        return null;
      }
    }

    this.sweep();
    const record = this.memory.get(state);
    this.memory.delete(state);
    if (!record || record.expiresAt < Date.now()) return null;
    return record.entry;
  }

  private sweep(): void {
    const now = Date.now();
    if (now - this.lastSweepAt < SWEEP_INTERVAL_MS) return;
    this.lastSweepAt = now;
    for (const [key, record] of this.memory) {
      if (record.expiresAt < now) this.memory.delete(key);
    }
  }
}
