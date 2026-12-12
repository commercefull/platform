import { isDatabaseConfigured, resolvePoolConfig } from './poolConfig';
import { writeFileSync, unlinkSync } from 'fs';

describe('resolvePoolConfig', () => {
  it('should use bounded production-safe defaults when optional settings are unset', () => {
    expect(resolvePoolConfig({ POSTGRES_PORT: '5432' })).toMatchObject({
      port: 5432,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 2_000,
      statement_timeout: 30_000,
      query_timeout: 35_000,
      application_name: 'commercefull-web',
    });
  });

  it('should resolve explicit pool and timeout settings', () => {
    expect(
      resolvePoolConfig({
        POSTGRES_PORT: '5433',
        POSTGRES_POOL_MAX: '6',
        POSTGRES_IDLE_TIMEOUT_MS: '12000',
        POSTGRES_CONNECTION_TIMEOUT_MS: '1500',
        POSTGRES_STATEMENT_TIMEOUT_MS: '9000',
        POSTGRES_QUERY_TIMEOUT_MS: '10000',
        POSTGRES_APPLICATION_NAME: 'commercefull-worker',
      }),
    ).toMatchObject({
      port: 5433,
      max: 6,
      idleTimeoutMillis: 12_000,
      connectionTimeoutMillis: 1_500,
      statement_timeout: 9_000,
      query_timeout: 10_000,
      application_name: 'commercefull-worker',
    });
  });

  it('should reject invalid numeric settings instead of silently accepting them', () => {
    expect(() => resolvePoolConfig({ POSTGRES_POOL_MAX: '0' })).toThrow('POSTGRES_POOL_MAX');
    expect(() => resolvePoolConfig({ POSTGRES_CONNECTION_TIMEOUT_MS: 'nope' })).toThrow('POSTGRES_CONNECTION_TIMEOUT_MS');
  });

  describe('resolveSslCa / resolveSsl', () => {
    it('should use inline PEM from POSTGRES_SSL_CA', () => {
      const cfg = resolvePoolConfig({ POSTGRES_SSL: 'true', POSTGRES_SSL_CA: 'PEM-DATA' });
      expect(cfg.ssl).toMatchObject({ rejectUnauthorized: true, ca: 'PEM-DATA' });
    });

    it('should read the CA bundle from POSTGRES_SSL_CA_FILE', () => {
      writeFileSync('/tmp/test-ca.pem', 'FILE-CA');
      const cfg = resolvePoolConfig({ POSTGRES_SSL: 'true', POSTGRES_SSL_CA_FILE: '/tmp/test-ca.pem' });
      expect(cfg.ssl).toMatchObject({ ca: 'FILE-CA' });
      unlinkSync('/tmp/test-ca.pem');
    });

    it('should tolerate an unreadable CA file', () => {
      const cfg = resolvePoolConfig({ POSTGRES_SSL: 'true', POSTGRES_SSL_CA_FILE: '/nonexistent.pem' });
      expect(cfg.ssl).toEqual({ rejectUnauthorized: true });
    });

    it('should honor POSTGRES_SSL_REJECT_UNAUTHORIZED=false and skip ssl when disabled', () => {
      expect(resolvePoolConfig({ POSTGRES_SSL: 'true', POSTGRES_SSL_REJECT_UNAUTHORIZED: 'false' }).ssl).toMatchObject({
        rejectUnauthorized: false,
      });
      expect(resolvePoolConfig({ POSTGRES_SSL: 'false' }).ssl).toBeUndefined();
    });
  });

  describe('DATABASE_URL + isDatabaseConfigured', () => {
    it('should prefer DATABASE_URL over discrete vars', () => {
      const cfg = resolvePoolConfig({ DATABASE_URL: 'postgres://u:p@h:5432/d', POSTGRES_HOST: 'ignored' });
      expect(cfg).toMatchObject({ connectionString: 'postgres://u:p@h:5432/d', max: 10 });
    });

    it('should report configured via DATABASE_URL or POSTGRES_HOST', () => {
      expect(isDatabaseConfigured({ DATABASE_URL: 'postgres://x' })).toBe(true);
      expect(isDatabaseConfigured({ POSTGRES_HOST: 'h' })).toBe(true);
      expect(isDatabaseConfigured({})).toBe(false);
      expect(isDatabaseConfigured({ DATABASE_URL: '  ', POSTGRES_HOST: '' })).toBe(false);
    });
  });

  it('should reject out-of-range and non-integer values', () => {
    expect(() => resolvePoolConfig({ POSTGRES_PORT: '70000' })).toThrow('POSTGRES_PORT');
    expect(() => resolvePoolConfig({ POSTGRES_PORT: '1.5' })).toThrow('POSTGRES_PORT');
    expect(() => resolvePoolConfig({ POSTGRES_IDLE_TIMEOUT_MS: '500' })).toThrow('POSTGRES_IDLE_TIMEOUT_MS');
  });
});
