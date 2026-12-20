import { OidcStateStore } from './OidcStateStore';
import { getRedisClient, isRedisConfigured } from '../../../../libs/redisClient';

jest.mock('../../../../libs/redisClient', () => ({
  isRedisConfigured: jest.fn().mockReturnValue(false),
  getRedisClient: jest.fn(),
}));

const mockedIsConfigured = isRedisConfigured as jest.Mock;
const mockedGetClient = getRedisClient as jest.Mock;

describe('OidcStateStore', () => {
  let store: OidcStateStore;
  const entry = { providerId: 'p-1', nonce: 'n-1', codeVerifier: 'cv', createdAt: 1 };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedIsConfigured.mockReturnValue(false);
    store = new OidcStateStore();
  });

  describe('in-memory backend', () => {
    it('should save and consume a state entry once', async () => {
      await store.save('st-1', entry);
      expect(await store.consume('st-1')).toEqual(entry);
      expect(await store.consume('st-1')).toBeNull();
    });

    it('should return null for an unknown state', async () => {
      expect(await store.consume('nope')).toBeNull();
    });

    it('should return null for an expired entry', async () => {
      await store.save('st-2', entry, -1);
      expect(await store.consume('st-2')).toBeNull();
    });

    it('should sweep expired entries during save', async () => {
      await store.save('st-expired', entry, -1);
      // Force the sweep interval to elapse then save again to trigger sweep
      (store as unknown as { lastSweepAt: number }).lastSweepAt = 0;
      await store.save('st-3', entry);
      expect(await store.consume('st-3')).toEqual(entry);
    });
  });

  describe('redis backend', () => {
    const client = { set: jest.fn(), getdel: jest.fn(), get: jest.fn(), del: jest.fn() };

    beforeEach(() => {
      mockedIsConfigured.mockReturnValue(true);
      mockedGetClient.mockReturnValue(client);
    });

    it('should save with an EX ttl', async () => {
      await store.save('st-1', entry, 120);
      expect(client.set).toHaveBeenCalledWith('ssoidc:state:st-1', JSON.stringify(entry), 'EX', 120);
    });

    it('should consume via getdel and parse the payload', async () => {
      client.getdel.mockResolvedValue(JSON.stringify(entry));
      expect(await store.consume('st-1')).toEqual(entry);
    });

    it('should fall back to get+del when getdel is unsupported', async () => {
      client.getdel.mockRejectedValue(new Error('unknown command'));
      client.get.mockResolvedValue(JSON.stringify(entry));
      expect(await store.consume('st-1')).toEqual(entry);
      expect(client.del).toHaveBeenCalledWith('ssoidc:state:st-1');
    });

    it('should not del when the get fallback finds nothing', async () => {
      client.getdel.mockRejectedValue(new Error('unknown command'));
      client.get.mockResolvedValue(null);
      expect(await store.consume('st-1')).toBeNull();
      expect(client.del).not.toHaveBeenCalled();
    });

    it('should return null when getdel finds nothing', async () => {
      client.getdel.mockResolvedValue(null);
      expect(await store.consume('st-1')).toBeNull();
    });

    it('should return null for malformed stored JSON', async () => {
      client.getdel.mockResolvedValue('{bad json');
      expect(await store.consume('st-1')).toBeNull();
    });
  });
});
