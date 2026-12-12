import { SocialAccount } from './SocialAccount';

const baseProps = {
  socialAccountId: 'sa-1',
  userId: 'u-1',
  userType: 'customer' as const,
  provider: 'google' as const,
  providerUserId: 'g-123',
  isActive: true,
  isPrimary: false,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

const fullProps = {
  ...baseProps,
  providerEmail: 'a@b.com',
  displayName: 'Alice',
  firstName: 'Al',
  lastName: 'Ice',
  avatarUrl: 'https://img',
  profileUrl: 'https://prof',
  accessToken: 'at',
  refreshToken: 'rt',
  tokenExpiresAt: new Date('2099-01-01'),
  scopes: ['email', 'profile'],
  providerData: { sub: 'g-123' },
  lastUsedAt: new Date('2026-01-02'),
  lastLoginIp: '1.2.3.4',
};

describe('SocialAccount', () => {
  it('should create via create() and expose all getters', () => {
    const account = SocialAccount.create(fullProps);
    expect(account.socialAccountId).toBe('sa-1');
    expect(account.userId).toBe('u-1');
    expect(account.userType).toBe('customer');
    expect(account.provider).toBe('google');
    expect(account.providerUserId).toBe('g-123');
    expect(account.providerEmail).toBe('a@b.com');
    expect(account.displayName).toBe('Alice');
    expect(account.firstName).toBe('Al');
    expect(account.lastName).toBe('Ice');
    expect(account.avatarUrl).toBe('https://img');
    expect(account.profileUrl).toBe('https://prof');
    expect(account.accessToken).toBe('at');
    expect(account.refreshToken).toBe('rt');
    expect(account.tokenExpiresAt).toEqual(new Date('2099-01-01'));
    expect(account.scopes).toEqual(['email', 'profile']);
    expect(account.isActive).toBe(true);
    expect(account.isPrimary).toBe(false);
    expect(account.providerData).toEqual({ sub: 'g-123' });
    expect(account.lastUsedAt).toEqual(new Date('2026-01-02'));
    expect(account.lastLoginIp).toBe('1.2.3.4');
    expect(account.createdAt).toEqual(new Date('2026-01-01'));
    expect(account.updatedAt).toEqual(new Date('2026-01-01'));
  });

  it('should create via createNew() mapping profile fields with defaults', () => {
    const account = SocialAccount.createNew('u-2', 'organization', 'github', {
      providerUserId: 'gh-9',
      email: 'x@y.com',
      displayName: 'Bob',
      accessToken: 'tok',
      rawData: { id: 9 },
    });
    expect(account.socialAccountId).toBe('');
    expect(account.userId).toBe('u-2');
    expect(account.userType).toBe('organization');
    expect(account.provider).toBe('github');
    expect(account.providerUserId).toBe('gh-9');
    expect(account.providerEmail).toBe('x@y.com');
    expect(account.accessToken).toBe('tok');
    expect(account.isActive).toBe(true);
    expect(account.isPrimary).toBe(false);
    expect(account.providerData).toEqual({ id: 9 });
    expect(account.lastUsedAt).toBeInstanceOf(Date);
  });

  it('should update only provided tokens', () => {
    const account = SocialAccount.create(fullProps);
    account.updateTokens('new-at');
    expect(account.accessToken).toBe('new-at');
    expect(account.refreshToken).toBe('rt');
    account.updateTokens('at2', 'rt2', new Date('2100-06-01'));
    expect(account.refreshToken).toBe('rt2');
    expect(account.tokenExpiresAt).toEqual(new Date('2100-06-01'));
  });

  it('should update only provided profile fields', () => {
    const account = SocialAccount.create(fullProps);
    account.updateProfile({ displayName: 'New Name', email: 'n@e.com' });
    expect(account.displayName).toBe('New Name');
    expect(account.providerEmail).toBe('n@e.com');
    expect(account.firstName).toBe('Al');
    account.updateProfile({ firstName: 'F', lastName: 'L', avatarUrl: 'av', profileUrl: 'pu' });
    expect(account.firstName).toBe('F');
    expect(account.lastName).toBe('L');
    expect(account.avatarUrl).toBe('av');
    expect(account.profileUrl).toBe('pu');
  });

  it('should record login with and without an ip', () => {
    const account = SocialAccount.create(baseProps);
    account.recordLogin('9.9.9.9');
    expect(account.lastLoginIp).toBe('9.9.9.9');
    expect(account.lastUsedAt).toBeInstanceOf(Date);
    account.recordLogin();
    expect(account.lastLoginIp).toBe('9.9.9.9');
  });

  it('should activate, deactivate, and set primary', () => {
    const account = SocialAccount.create({ ...baseProps, isActive: false });
    account.activate();
    expect(account.isActive).toBe(true);
    account.deactivate();
    expect(account.isActive).toBe(false);
    account.setPrimary(true);
    expect(account.isPrimary).toBe(true);
  });

  it('should report token expiry', () => {
    expect(SocialAccount.create(baseProps).isTokenExpired()).toBe(false);
    expect(SocialAccount.create({ ...baseProps, tokenExpiresAt: new Date('2099-01-01') }).isTokenExpired()).toBe(false);
    expect(SocialAccount.create({ ...baseProps, tokenExpiresAt: new Date('2000-01-01') }).isTokenExpired()).toBe(true);
  });

  it('should check scopes', () => {
    expect(SocialAccount.create(baseProps).hasScope('email')).toBe(false);
    expect(SocialAccount.create(fullProps).hasScope('email')).toBe(true);
    expect(SocialAccount.create(fullProps).hasScope('openid')).toBe(false);
  });

  it('should serialize via toJSON', () => {
    const account = SocialAccount.create(fullProps);
    expect(account.toJSON()).toEqual(fullProps);
  });
});
