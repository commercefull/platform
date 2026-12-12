import { getTestDbName, resolveTestDatabase, runWithTestDb } from './testDbContext';

describe('runWithTestDb / getTestDbName', () => {
  it('returns undefined outside a test-db context', () => {
    expect(getTestDbName()).toBeUndefined();
  });

  it('exposes the database name inside the context', () => {
    const result = runWithTestDb('test_platform_abc', () => getTestDbName());
    expect(result).toBe('test_platform_abc');
  });
});

describe('resolveTestDatabase', () => {
  it('returns undefined when nodeEnv is unset or outside dev/test', () => {
    expect(resolveTestDatabase('test_platform_abc', '')).toBeUndefined();
    expect(resolveTestDatabase('test_platform_abc', 'production')).toBeUndefined();
  });

  it('returns undefined for non-string or malformed header values', () => {
    expect(resolveTestDatabase(42, 'test')).toBeUndefined();
    expect(resolveTestDatabase('platform', 'test')).toBeUndefined();
    expect(resolveTestDatabase('test_' + 'x'.repeat(60), 'test')).toBeUndefined();
  });

  it('returns the database name for a valid test db header in dev/test', () => {
    expect(resolveTestDatabase('test_platform_abc', 'test')).toBe('test_platform_abc');
    expect(resolveTestDatabase('test_platform_abc', 'development')).toBe('test_platform_abc');
  });
});
