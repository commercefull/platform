/**
 * jti-keyed access-token blacklist (PERF-01).
 *
 * Every issued access token carries a `jti` claim (see
 * modules/identity/utils/jwtHelpers.ts). Revocation writes `jti -> 1` into a
 * namespaced cache with TTL = the token's remaining lifetime, so the
 * authenticated hot path performs a single cache lookup instead of a
 * PostgreSQL query per request.
 *
 * Backend semantics:
 * - `CACHE_BACKEND=redis`: the cache is the source of truth — lookups never
 *   hit Postgres. PG rows in `identityTokenBlacklist` are still written on
 *   revoke for durability/audit.
 * - `CACHE_BACKEND=memory` (default): per-replica cache — revocation entries
 *   written through the API are visible locally, and the caller falls back to
 *   the PG lookup so cross-replica revocation keeps working.
 */

import { createHash } from 'crypto';
import jwt from 'jsonwebtoken';
import { createCache, resolveCacheBackendType } from './cache';

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const blacklist = createCache<string>({ namespace: 'tokenbl', ttlMs: DEFAULT_TTL_MS, maxEntries: 10_000 });

/**
 * Record a revoked access token by its `jti`. No-op for tokens without `jti`
 * (legacy) or already-expired tokens.
 */
export const recordRevokedAccessToken = (token: string): void => {
  const decoded = jwt.decode(token) as { jti?: string; exp?: number } | null;
  const jti = decoded?.jti;
  if (!jti) return;
  const ttlMs = typeof decoded?.exp === 'number' ? decoded.exp * 1000 - Date.now() : undefined;
  if (ttlMs !== undefined && ttlMs <= 0) return;
  void blacklist.set(jti, '1', ttlMs);
};

/** Cache hit = revoked. A miss does NOT prove not-revoked unless the cache is distributed. */
export const isJtiRevoked = async (jti?: string): Promise<boolean> => Boolean(jti && (await blacklist.get(jti)));

/**
 * Whether the blacklist cache is shared across replicas (Redis). Only then is
 * a cache miss authoritative and the Postgres fallback unnecessary.
 */
export const isBlacklistDistributed = (): boolean => resolveCacheBackendType() === 'redis';

/**
 * SHA-256 hex digest of a token as stored at rest (PERF-01). Raw JWTs are
 * bearer credentials — storing hashes means a database read can't replay them.
 */
export const sha256Token = (token: string): string => createHash('sha256').update(token).digest('hex');

// --- tokensRevokedBefore epoch -------------------------------------------------
// "Revoke all tokens for user X" can't blacklist jtis it never saw. Instead we
// record an epoch: any token for that principal issued BEFORE the epoch is
// revoked. The epoch lives in the same cache (hot path, 0 PG on redis) plus a
// sentinel row in `identityTokenBlacklist` for durability and for the
// non-distributed PG fallback (token value `epoch:<userType>:<userId>`).

const epochKey = (userType: string, userId: string): string => `epoch:${userType}:${userId}`;

export const epochSentinelToken = (userType: string, userId: string): string => epochKey(userType, userId);

/** Record that all access tokens for the principal issued before `epochMs` are revoked. */
export const recordTokensRevokedBefore = (userType: string, userId: string, epochMs: number): void => {
  void blacklist.set(epochKey(userType, userId), String(epochMs));
};

/**
 * Whether a token with issued-at `iatSec` (seconds) is revoked by the cached
 * epoch. Returns undefined when no epoch is cached — callers on a
 * non-distributed backend must fall back to Postgres.
 */
export const revokedByCachedEpoch = async (
  userType: string | undefined,
  userId: string | undefined,
  iatSec: number | undefined,
): Promise<boolean | undefined> => {
  if (!userType || !userId) return undefined;
  const epoch = await blacklist.get(epochKey(userType, userId));
  if (epoch === undefined) return undefined;
  if (typeof iatSec !== 'number') return true; // epoch exists, token predates iat — fail closed
  return iatSec * 1000 <= Number(epoch);
};
