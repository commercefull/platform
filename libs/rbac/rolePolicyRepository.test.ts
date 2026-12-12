jest.mock('../db', () => ({
  query: jest.fn(),
}));

jest.mock('./checkPermission', () => ({
  setOrgPolicyCache: jest.fn(),
  clearOrgPolicyCache: jest.fn(),
}));

jest.mock('../logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const versionStore = new Map<string, string>();
const backendType = jest.fn((): 'memory' | 'redis' => 'memory');

jest.mock('../cache', () => ({
  createCache: () => ({
    get: (key: string) => Promise.resolve(versionStore.get(key)),
    set: (key: string, value: string) => {
      versionStore.set(key, value);
      return Promise.resolve();
    },
  }),
  resolveCacheBackendType: () => backendType(),
}));

import { loadOrgRolePolicies, refreshOrgPoliciesIfStale, startOrgPolicyRefresher, invalidateOrgRolePolicies } from './rolePolicyRepository';
import { setOrgPolicyCache, clearOrgPolicyCache } from './checkPermission';
import { query } from '../db';

function row(orgId: string, roleName = 'manager', extras: Record<string, unknown> = {}) {
  return {
    rolePolicyId: `rp-${orgId}-${roleName}`,
    organizationId: orgId,
    roleName,
    description: 'desc',
    permissions: [{ resource: 'orders', actions: ['read'] }],
    isSystem: false,
    isActive: true,
    ...extras,
  };
}

describe('rolePolicyRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    versionStore.clear();
    backendType.mockReturnValue('memory');
    (query as jest.Mock).mockResolvedValue([]);
  });

  describe('loadOrgRolePolicies', () => {
    it('should group active org policies by organizationId', async () => {
      (query as jest.Mock).mockResolvedValue([row('org-1'), row('org-1', 'viewer'), row('org-2')]);
      await loadOrgRolePolicies();
      const cache = (setOrgPolicyCache as jest.Mock).mock.calls[0][0] as Map<string, unknown[]>;
      expect(cache.get('org-1')).toHaveLength(2);
      expect(cache.get('org-2')).toHaveLength(1);
    });

    it('should normalize rows via rowToPolicy (non-array permissions -> [])', async () => {
      (query as jest.Mock).mockResolvedValue([row('org-1', 'r', { permissions: 'not-an-array', description: null })]);
      await loadOrgRolePolicies();
      const cache = (setOrgPolicyCache as jest.Mock).mock.calls[0][0] as Map<string, { permissions: unknown[]; description?: string }[]>;
      expect(cache.get('org-1')?.[0]?.permissions).toEqual([]);
      expect(cache.get('org-1')?.[0]?.description).toBeUndefined();
    });

    it('should cache an empty map when no org policies exist', async () => {
      (query as jest.Mock).mockResolvedValue(null);
      await loadOrgRolePolicies();
      const cache = (setOrgPolicyCache as jest.Mock).mock.calls[0][0] as Map<string, unknown[]>;
      expect(cache.size).toBe(0);
    });

    it('should clear the cache and warn when the query fails', async () => {
      (query as jest.Mock).mockRejectedValue(new Error('db down'));
      await loadOrgRolePolicies();
      expect(clearOrgPolicyCache).toHaveBeenCalled();
      expect(setOrgPolicyCache).not.toHaveBeenCalled();
    });
  });

  describe('refreshOrgPoliciesIfStale', () => {
    it('should reload when the shared version drifts', async () => {
      versionStore.set('version', 'v-1');
      await refreshOrgPoliciesIfStale(true);
      expect(query).toHaveBeenCalled();
    });

    it('should not reload when the version is unchanged and force is off on memory backend', async () => {
      versionStore.set('version', 'v-1');
      await refreshOrgPoliciesIfStale(true); // establishes lastSeenVersion = v-1
      (query as jest.Mock).mockClear();
      await refreshOrgPoliciesIfStale(false);
      expect(query).not.toHaveBeenCalled();
    });

    it('should reload on force even without version drift when the backend is memory', async () => {
      await refreshOrgPoliciesIfStale(true);
      expect(query).toHaveBeenCalled();
    });

    it('should skip the unconditional reload on force when the backend is redis', async () => {
      backendType.mockReturnValue('redis');
      await refreshOrgPoliciesIfStale(true);
      expect(query).not.toHaveBeenCalled();
    });

    it('should fail open when the version cache read throws', async () => {
      const spy = jest.spyOn(versionStore, 'get').mockImplementation(() => {
        throw new Error('cache down');
      });
      await expect(refreshOrgPoliciesIfStale(true)).resolves.toBeUndefined();
      spy.mockRestore();
    });

    it('should throttle repeated non-forced checks', async () => {
      versionStore.set('version', 'v-1');
      await refreshOrgPoliciesIfStale(true);
      (query as jest.Mock).mockClear();
      versionStore.set('version', 'v-2');
      await refreshOrgPoliciesIfStale(false); // throttled — no version read
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('invalidateOrgRolePolicies', () => {
    it('should bump the shared policy version and reload policies', async () => {
      await invalidateOrgRolePolicies();
      expect(versionStore.get('version')).toBeDefined();
      expect(query).toHaveBeenCalled();
    });
  });

  describe('startOrgPolicyRefresher', () => {
    it('should return a cancellable unref-ed timer', () => {
      const timer = startOrgPolicyRefresher(60_000);
      expect(timer).toBeDefined();
      clearInterval(timer);
    });
  });
});
