/**
 * Role Policy Repository
 *
 * Loads and caches per-organization role policies from the identityRolePolicy table.
 * Falls back to system default policies when no org-specific policy exists.
 */

import { query } from '../db';
import { logger } from '../logger';
import type { RolePolicy, PermissionRule } from './types';
import { setOrgPolicyCache, clearOrgPolicyCache } from './checkPermission';
import { createCache, resolveCacheBackendType } from '../cache';
import type { IdentityRolePolicy as DbIdentityRolePolicy } from '../db/types';

function rowToPolicy(row: DbIdentityRolePolicy): RolePolicy {
  return {
    roleName: row.roleName,
    description: row.description ?? undefined,
    permissions: Array.isArray(row.permissions) ? (row.permissions as PermissionRule[]) : [],
    isSystem: row.isSystem,
    isActive: row.isActive,
  };
}

/**
 * Load all org-specific role policies from the database and populate the cache.
 * Called on app boot and can be refreshed on-demand.
 */
// Cross-replica invalidation: writers bump `version` in the shared cache;
// replicas compare it against `lastSeenVersion` (throttled) and reload on drift.
// On the memory backend the version is process-local, so the periodic refresher
// below reloads unconditionally — Postgres is the only cross-replica channel.
const policyVersionCache = createCache<string>({ namespace: 'orgpolicy', ttlMs: 24 * 60 * 60 * 1000 });
let lastSeenVersion: string | undefined;
let lastFreshnessCheckAt = 0;
const FRESHNESS_CHECK_INTERVAL_MS = 10_000;
const REFRESHER_INTERVAL_MS = 60_000;

export async function loadOrgRolePolicies(): Promise<void> {
  try {
    const rows = await query<DbIdentityRolePolicy[]>(
      'SELECT "rolePolicyId", "createdAt", "updatedAt", "organizationId", "storeId", "roleName", "description", "permissions", "isSystem", "isActive" FROM "identityRolePolicy" WHERE "isActive" = true AND "organizationId" IS NOT NULL',
    );

    const cache = new Map<string, RolePolicy[]>();

    for (const row of rows ?? []) {
      const orgId = row.organizationId!;
      if (!cache.has(orgId)) {
        cache.set(orgId, []);
      }
      cache.get(orgId)!.push(rowToPolicy(row));
    }

    setOrgPolicyCache(cache);
    // Align lastSeenVersion so a version-diff-triggered reload doesn't retrigger.
    lastSeenVersion = (await policyVersionCache.get('version')) ?? lastSeenVersion;
    logger.info('Organization role policies loaded', { orgCount: cache.size });
  } catch (err: unknown) {
    logger.warn('Failed to load org role policies, using defaults only', {
      error: (err as Error).message,
    });
    clearOrgPolicyCache();
  }
}

/**
 * Reload org policies when the shared version has drifted. Throttled to one
 * cache lookup per `FRESHNESS_CHECK_INTERVAL_MS` per process — call freely on
 * the request hot path. `force` (periodic refresher) also reloads on the
 * memory backend, where version bumps never cross replica boundaries.
 */
export async function refreshOrgPoliciesIfStale(force = false): Promise<void> {
  if (!force && Date.now() - lastFreshnessCheckAt < FRESHNESS_CHECK_INTERVAL_MS) return;
  lastFreshnessCheckAt = Date.now();
  try {
    const version = await policyVersionCache.get('version');
    if (version !== undefined && version !== lastSeenVersion) {
      await loadOrgRolePolicies();
      return;
    }
    lastSeenVersion = version ?? lastSeenVersion;
    if (force && resolveCacheBackendType() !== 'redis') {
      await loadOrgRolePolicies();
    }
  } catch {
    // Fail open — a stale policy cache is better than a failed request.
  }
}

/**
 * Bump the shared org-policy cache version and reload locally so all replicas
 * converge on the next freshness check (SEC-02). Call after mutating
 * `identityRolePolicy` rows.
 */
export async function invalidateOrgRolePolicies(): Promise<void> {
  const nextVersion = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    await policyVersionCache.set('version', nextVersion);
  } catch {
    // Best-effort — local reload still runs below.
  }
  await loadOrgRolePolicies();
}

/**
 * Periodic convergence for callers that never pass through the async
 * middleware (use-case-level `checkPermission`). Returns the timer so tests
 * and shutdown can cancel it.
 */
export function startOrgPolicyRefresher(intervalMs = REFRESHER_INTERVAL_MS): NodeJS.Timeout {
  const timer = setInterval(() => {
    void refreshOrgPoliciesIfStale(true);
  }, intervalMs);
  timer.unref();
  return timer;
}
