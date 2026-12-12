import { OidcProvider } from './OidcProvider';
import { SsoValidationError } from '../errors/SsoErrors';

describe('OidcProvider', () => {
  const validParams = {
    providerId: 'p-1',
    organizationId: 'org-1',
    name: 'Azure AD OIDC',
    issuerUrl: 'https://login.microsoftonline.com/tenant/v2.0',
    clientId: 'client-123',
    clientSecret: 'secret-456',
    redirectUri: 'https://commercefull.com/oidc/callback',
  };

  describe('create', () => {
    it('should create a valid OIDC provider', () => {
      const provider = OidcProvider.create(validParams);
      expect(provider.providerId).toBe('p-1');
      expect(provider.organizationId).toBe('org-1');
      expect(provider.name).toBe('Azure AD OIDC');
      expect(provider.isActive).toBe(true);
      expect(provider.usePkce).toBe(true);
      expect(provider.useDiscovery).toBe(true);
      expect(provider.scopes).toEqual(['openid', 'email', 'profile']);
    });

    it('should throw if organizationId is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, organizationId: '' })).toThrow(SsoValidationError);
    });

    it('should throw if issuerUrl is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, issuerUrl: '' })).toThrow(SsoValidationError);
    });

    it('should throw if clientId is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, clientId: '' })).toThrow(SsoValidationError);
    });

    it('should throw if clientSecret is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, clientSecret: '' })).toThrow(SsoValidationError);
    });

    it('should throw if redirectUri is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, redirectUri: '' })).toThrow(SsoValidationError);
    });

    it('should throw if discovery disabled without manual endpoints', () => {
      expect(() => OidcProvider.create({ ...validParams, useDiscovery: false })).toThrow(SsoValidationError);
    });

    it('should create with manual endpoints when discovery disabled', () => {
      const provider = OidcProvider.create({
        ...validParams,
        useDiscovery: false,
        authorizationEndpoint: 'https://idp.com/auth',
        tokenEndpoint: 'https://idp.com/token',
        userinfoEndpoint: 'https://idp.com/userinfo',
      });
      expect(provider.useDiscovery).toBe(false);
      expect(provider.authorizationEndpoint).toBe('https://idp.com/auth');
    });

    it('should use custom claim mapping', () => {
      const provider = OidcProvider.create({
        ...validParams,
        claimMapping: {
          email: 'mail',
          firstName: 'given_name',
          lastName: 'family_name',
          displayName: 'name',
        },
      });
      expect(provider.claimMapping.email).toBe('mail');
    });

    it('should use default scopes when not specified', () => {
      const provider = OidcProvider.create(validParams);
      expect(provider.scopes).toEqual(['openid', 'email', 'profile']);
    });

    it('should use custom scopes', () => {
      const provider = OidcProvider.create({
        ...validParams,
        scopes: ['openid', 'email', 'profile', 'groups'],
      });
      expect(provider.scopes).toContain('groups');
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute from props', () => {
      const provider = OidcProvider.reconstitute({
        providerId: 'p-2',
        organizationId: 'org-2',
        name: 'Okta OIDC',
        issuerUrl: 'https://okta.com',
        clientId: 'client',
        clientSecret: 'secret',
        scopes: ['openid'],
        redirectUri: 'https://app.com/callback',
        usePkce: false,
        useDiscovery: false,
        authorizationEndpoint: 'https://okta.com/auth',
        tokenEndpoint: 'https://okta.com/token',
        userinfoEndpoint: 'https://okta.com/userinfo',
        jwksUri: 'https://okta.com/jwks',
        claimMapping: { email: 'email', firstName: 'fn', lastName: 'ln', displayName: 'dn' },
        isActive: false,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      expect(provider.isActive).toBe(false);
      expect(provider.usePkce).toBe(false);
      expect(provider.jwksUri).toBe('https://okta.com/jwks');
    });
  });

  describe('lifecycle', () => {
    it('should activate and deactivate', () => {
      const provider = OidcProvider.create(validParams);
      expect(provider.isActive).toBe(true);
      provider.deactivate();
      expect(provider.isActive).toBe(false);
      provider.activate();
      expect(provider.isActive).toBe(true);
    });
  });

  describe('updateConfig', () => {
    it('should update config fields', () => {
      const provider = OidcProvider.create(validParams);
      provider.updateConfig({ name: 'New Name', clientId: 'new-client' });
      expect(provider.name).toBe('New Name');
      expect(provider.clientId).toBe('new-client');
    });
  });

  describe('updateClientSecret', () => {
    it('should update client secret', () => {
      const provider = OidcProvider.create(validParams);
      provider.updateClientSecret('new-secret');
      expect(provider.clientSecret).toBe('new-secret');
    });

    it('should throw if secret is empty', () => {
      const provider = OidcProvider.create(validParams);
      expect(() => provider.updateClientSecret('')).toThrow(SsoValidationError);
    });
  });

  describe('toJSON', () => {
    it('should serialize to JSON without exposing client secret', () => {
      const provider = OidcProvider.create(validParams);
      const json = provider.toJSON() as Record<string, unknown>;
      expect(json.providerId).toBe('p-1');
      expect(json.hasClientSecret).toBe(true);
      expect(json.clientSecret).toBeUndefined();
    });
  });

  describe('remaining validation + mutation branches', () => {
    it('should throw if name is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, name: '' })).toThrow(SsoValidationError);
    });

    it('should throw if redirectUri is empty', () => {
      expect(() => OidcProvider.create({ ...validParams, redirectUri: '' })).toThrow(SsoValidationError);
    });

    it('should require manual endpoints when discovery is disabled', () => {
      const noDiscovery = { ...validParams, useDiscovery: false };
      expect(() => OidcProvider.create(noDiscovery)).toThrow(SsoValidationError);
      expect(() => OidcProvider.create({ ...noDiscovery, authorizationEndpoint: 'https://a' })).toThrow(SsoValidationError);
      expect(() => OidcProvider.create({ ...noDiscovery, authorizationEndpoint: 'https://a', tokenEndpoint: 'https://t' })).toThrow(
        SsoValidationError,
      );
      const provider = OidcProvider.create({
        ...noDiscovery,
        authorizationEndpoint: 'https://a',
        tokenEndpoint: 'https://t',
        userinfoEndpoint: 'https://u',
      });
      expect(provider.useDiscovery).toBe(false);
    });

    it('should use provided scopes and explicit usePkce flag', () => {
      const provider = OidcProvider.create({ ...validParams, scopes: ['openid'], usePkce: false });
      expect(provider.scopes).toEqual(['openid']);
      expect(provider.usePkce).toBe(false);
    });

    it('should apply partial claim mappings over defaults', () => {
      const provider = OidcProvider.create({ ...validParams, claimMapping: { email: 'mail' } });
      expect(provider.claimMapping.email).toBe('mail');
      expect(provider.claimMapping.firstName).toBe('given_name');
    });

    it('should expose all getters via reconstitute', () => {
      const provider = OidcProvider.create({ ...validParams, jwksUri: 'https://jwks' });
      const restored = OidcProvider.reconstitute({
        providerId: provider.providerId,
        organizationId: provider.organizationId,
        name: provider.name,
        issuerUrl: provider.issuerUrl,
        clientId: provider.clientId,
        clientSecret: 'secret-456',
        scopes: provider.scopes,
        redirectUri: provider.redirectUri,
        usePkce: provider.usePkce,
        useDiscovery: provider.useDiscovery,
        jwksUri: provider.jwksUri,
        claimMapping: provider.claimMapping,
        isActive: provider.isActive,
        createdAt: provider.createdAt,
        updatedAt: provider.updatedAt,
      });
      expect(restored.providerId).toBe('p-1');
      expect(restored.jwksUri).toBe('https://jwks');
      expect(restored.clientSecret).toBe('secret-456');
      expect(restored.redirectUri).toBe('https://commercefull.com/oidc/callback');
      expect(restored.issuerUrl).toContain('microsoftonline');
      expect(restored.authorizationEndpoint).toBeUndefined();
      expect(restored.tokenEndpoint).toBeUndefined();
      expect(restored.userinfoEndpoint).toBeUndefined();
      expect(restored.createdAt).toBeInstanceOf(Date);
      expect(restored.updatedAt).toBeInstanceOf(Date);
    });

    it('should activate and deactivate', () => {
      const provider = OidcProvider.create(validParams);
      provider.deactivate();
      expect(provider.isActive).toBe(false);
      provider.activate();
      expect(provider.isActive).toBe(true);
    });

    it('should merge claim mapping updates', () => {
      const provider = OidcProvider.create(validParams);
      provider.updateClaimMapping({ firstName: 'fname' });
      expect(provider.claimMapping.firstName).toBe('fname');
      expect(provider.claimMapping.email).toBe('email');
    });

    it('should update only provided config fields', () => {
      const provider = OidcProvider.create(validParams);
      provider.updateConfig({
        issuerUrl: 'https://new-issuer',
        clientSecret: 'new-secret',
        scopes: ['openid', 'custom'],
        redirectUri: 'https://new-callback',
        usePkce: false,
        useDiscovery: false,
        authorizationEndpoint: 'https://a',
        tokenEndpoint: 'https://t',
        userinfoEndpoint: 'https://u',
        jwksUri: 'https://j',
      });
      expect(provider.issuerUrl).toBe('https://new-issuer');
      expect(provider.clientSecret).toBe('new-secret');
      expect(provider.scopes).toEqual(['openid', 'custom']);
      expect(provider.redirectUri).toBe('https://new-callback');
      expect(provider.usePkce).toBe(false);
      expect(provider.useDiscovery).toBe(false);
      expect(provider.authorizationEndpoint).toBe('https://a');
      expect(provider.tokenEndpoint).toBe('https://t');
      expect(provider.userinfoEndpoint).toBe('https://u');
      expect(provider.jwksUri).toBe('https://j');
    });
  });
});
