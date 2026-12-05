import type { Store, IncrementResponse, ClientRateLimitInfo } from 'express-rate-limit';
import type { Redis } from './redisClient';

/**
 * Atomic fixed-window counter: INCR, set expiry on first hit, report TTL.
 */
const INCR_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
return {current, ttl}
`;

const DECR_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then
  local v = redis.call('DECR', KEYS[1])
  if v < 0 then redis.call('SET', KEYS[1], 0, 'KEEPTTL') return 0 end
  return v
end
return 0
`;

/**
 * Shared Redis store for express-rate-limit (A-03 residual). Without this,
 * each process keeps its own counter map, so the effective limit across N
 * instances is N× the configured value — brute-force protection degrades as
 * the deployment scales out. Fails open to the in-memory store when Redis
 * is unreachable (the edge limiter remains the primary control).
 */
export class RedisRateLimitStore implements Store {
  /** express-rate-limit prefixes keys with this value. */
  readonly prefix = 'rl:';

  constructor(
    private readonly client: Redis,
    private readonly windowMs: number,
  ) {}

  async increment(key: string): Promise<IncrementResponse> {
    const [totalHits, pttl] = (await this.client.eval(INCR_SCRIPT, 1, this.prefix + key, String(this.windowMs))) as [number, number];
    return { totalHits, resetTime: new Date(Date.now() + (pttl > 0 ? pttl : this.windowMs)) };
  }

  async decrement(key: string): Promise<void> {
    await this.client.eval(DECR_SCRIPT, 1, this.prefix + key);
  }

  async resetKey(key: string): Promise<void> {
    await this.client.del(this.prefix + key);
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const [count, pttl] = (await this.client.eval(
      `return {redis.call('GET', KEYS[1]) or '0', redis.call('PTTL', KEYS[1])}`,
      1,
      this.prefix + key,
    )) as [string, number];
    const totalHits = parseInt(count, 10);
    if (!Number.isFinite(totalHits) || totalHits <= 0) return undefined;
    return { totalHits, resetTime: pttl > 0 ? new Date(Date.now() + pttl) : undefined };
  }
}
