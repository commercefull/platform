import { createSessionBackend, resolveSessionBackendType } from './index';
import { PostgresSessionBackend } from './postgresSessionBackend';
import { RedisSessionBackend } from './redisSessionBackend';
import type { Redis } from '../redisClient';

describe('libs/session createSessionBackend', () => {
  const env = process.env;
  beforeEach(() => {
    process.env = { ...env };
    delete process.env.REDIS_URL;
    delete process.env.REDIS_HOST;
    delete process.env.SESSION_BACKEND;
  });
  afterEach(() => {
    process.env = env;
  });

  it('defaults to postgres when SESSION_BACKEND is unset', () => {
    const backend = createSessionBackend();
    expect(backend.kind).toBe('postgres');
    expect(backend).toBeInstanceOf(PostgresSessionBackend);
  });

  it('throws for SESSION_BACKEND=redis when Redis is unconfigured', () => {
    process.env.SESSION_BACKEND = 'redis';
    expect(() => createSessionBackend()).toThrow('REDIS_URL');
  });

  it('throws for an invalid SESSION_BACKEND value', () => {
    process.env.SESSION_BACKEND = 'auto';
    expect(() => resolveSessionBackendType()).toThrow('Invalid SESSION_BACKEND');
  });

  it('honours explicit postgres selection', () => {
    expect(createSessionBackend('postgres').kind).toBe('postgres');
  });

  it('throws for explicit redis when Redis is unconfigured', () => {
    expect(() => createSessionBackend('redis')).toThrow('REDIS_URL');
  });
});

describe('RedisSessionBackend hardening (AUTH-11)', () => {
  it('uses XX and KEEPTTL in updateActivity so invalidated sessions are never resurrected', async () => {
    const stored = JSON.stringify({
      sessionId: 's-1',
      userId: 'u-1',
      userType: 'admin',
      email: 'a@b.com',
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      createdAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
    });
    const mockClient = {
      get: jest.fn().mockResolvedValue(stored),
      set: jest.fn().mockResolvedValue('OK'),
    } as unknown as Redis;

    const backend = new RedisSessionBackend(mockClient);
    await backend.updateActivity('s-1');

    expect(mockClient.set).toHaveBeenCalledWith('isession:s-1', expect.any(String), 'KEEPTTL', 'XX');
  });
});
