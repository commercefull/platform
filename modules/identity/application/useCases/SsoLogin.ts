import { generateUUID } from '../../../../libs/uuid';
import { eventBus } from '../../../../libs/events/eventBus';
import { SamlProviderRepository, OidcProviderRepository } from '../../domain/repositories/SsoProviderRepository';
import { SamlAssertionParser, SamlUserInfo } from '../../domain/services/SamlAssertionParser';
import type { OidcTokenExchangePort, OidcUserInfo } from '../../domain/services/OidcTokenExchange';
import type { OidcStateStorePort } from '../../domain/services/OidcStateStore';
import { SsoProviderNotFoundError, SsoValidationError } from '../../domain/errors/SsoErrors';
import { NotImplementedError } from '../../domain/errors/IdentityErrors';
import type { CredentialSubjectPort } from '../../application/ports/CredentialSubjectPort';
import { generateAccessToken } from '../../utils/jwtHelpers';
import { logger } from '../../../../libs/logger';

export interface SsoLoginResult {
  isNewUser: boolean;
  userId: string;
  email: string;
  provider: 'saml' | 'oidc';
  providerId: string;
  accessToken: string;
  tokenType: string;
  expiresIn: string;
}

export interface SsoLoginUseCaseDeps {
  oidcExchange: OidcTokenExchangePort;
  oidcStateStore: OidcStateStorePort;
  jwtSecret: string;
  tokenDuration?: string;
}

export class SsoLoginUseCase {
  private readonly samlParser = new SamlAssertionParser();

  constructor(
    private readonly samlRepo: SamlProviderRepository,
    private readonly oidcRepo: OidcProviderRepository,
    private readonly credentialPort: CredentialSubjectPort,
    private readonly deps: SsoLoginUseCaseDeps,
  ) {}

  /**
   * Initiate SAML SSO — returns the redirect URL to the IdP.
   */
  initiateSaml(providerId: string): { redirectUrl: string; requestId: string } {
    return this.initiateSamlWithParser(providerId, this.samlParser);
  }

  /** Testable variant with injectable parser — not used, kept for future testing */
  initiateSamlWithParser(_providerId: string, _parser: SamlAssertionParser): { redirectUrl: string; requestId: string } {
    // SAML provider lookup is async in real usage, but for redirect generation
    // we need a sync path. In practice the controller fetches the provider first.
    throw new NotImplementedError('Use initiateSamlAsync instead');
  }

  async initiateSamlAsync(providerId: string): Promise<{ redirectUrl: string; requestId: string }> {
    const provider = await this.samlRepo.findById(providerId);
    if (!provider) throw new SsoProviderNotFoundError(providerId);
    if (!provider.isActive) throw new SsoValidationError('SAML provider is not active');

    const requestId = generateUUID();
    const redirectUrl = this.samlParser.createRedirectUrl(provider, requestId);
    return { redirectUrl, requestId };
  }

  /**
   * Handle SAML ACS callback — parse assertion, find-or-create user, issue JWT.
   */
  async handleSamlCallback(providerId: string, samlResponse: string, ip?: string): Promise<SsoLoginResult> {
    const provider = await this.samlRepo.findById(providerId);
    if (!provider) throw new SsoProviderNotFoundError(providerId);
    if (!provider.isActive) throw new SsoValidationError('SAML provider is not active');

    const assertion = this.samlParser.parse(samlResponse, provider);
    const userInfo = this.samlParser.mapToUserInfo(assertion, provider.attributeMapping);

    return this.findOrCreateAndIssueToken(userInfo, 'saml', providerId, ip);
  }

  /**
   * Initiate OIDC SSO — returns the authorization URL.
   * The CSRF `state`, `nonce`, and PKCE `codeVerifier` are stored
   * server-side and verified on callback — never trust client echoes.
   */
  async initiateOidc(providerId: string): Promise<{ authUrl: string; state: string }> {
    const provider = await this.oidcRepo.findById(providerId);
    if (!provider) throw new SsoProviderNotFoundError(providerId);
    if (!provider.isActive) throw new SsoValidationError('OIDC provider is not active');

    const state = this.deps.oidcExchange.generateState();
    const nonce = this.deps.oidcExchange.generateState();
    let codeVerifier: string | undefined;
    let codeChallenge: string | undefined;

    if (provider.usePkce) {
      const pkce = this.deps.oidcExchange.generatePkcePair();
      codeVerifier = pkce.verifier;
      codeChallenge = pkce.challenge;
    }

    await this.deps.oidcStateStore.save(state, {
      providerId,
      nonce,
      codeVerifier,
      createdAt: Date.now(),
    });

    const authUrl = this.deps.oidcExchange.buildAuthorizationUrl(provider, state, codeChallenge, nonce);
    return { authUrl, state };
  }

  /**
   * Handle OIDC callback — verify server-side state, exchange code for
   * tokens, verify id_token via JWKS, fetch userinfo, issue JWT.
   */
  async handleOidcCallback(providerId: string, code: string, state: string, ip?: string): Promise<SsoLoginResult> {
    const provider = await this.oidcRepo.findById(providerId);
    if (!provider) throw new SsoProviderNotFoundError(providerId);
    if (!provider.isActive) throw new SsoValidationError('OIDC provider is not active');

    if (!state) {
      throw new SsoValidationError('OIDC state parameter is required');
    }

    // Single-use server-side state — binds this callback to the login we initiated
    const entry = await this.deps.oidcStateStore.consume(state);
    if (!entry || entry.providerId !== providerId) {
      throw new SsoValidationError('Invalid or expired OIDC state');
    }

    if (provider.usePkce && !entry.codeVerifier) {
      throw new SsoValidationError('PKCE verifier missing for OIDC login');
    }

    const tokens = await this.deps.oidcExchange.exchangeCodeForTokens(provider, code, entry.codeVerifier);

    // Verify id_token signature/issuer/audience/nonce via JWKS when present
    if (tokens.idToken) {
      await this.deps.oidcExchange.verifyIdToken(provider, tokens.idToken, entry.nonce);
    }

    const userInfo = await this.deps.oidcExchange.fetchUserInfo(provider, tokens.accessToken);

    if (userInfo.emailVerified === false) {
      throw new SsoValidationError('OIDC account email is not verified');
    }

    return this.findOrCreateAndIssueToken(userInfo, 'oidc', providerId, ip);
  }

  private async findOrCreateAndIssueToken(
    userInfo: SamlUserInfo | OidcUserInfo,
    providerType: 'saml' | 'oidc',
    providerId: string,
    ip?: string,
  ): Promise<SsoLoginResult> {
    const email = userInfo.email;
    const firstName = 'firstName' in userInfo ? userInfo.firstName : undefined;
    const lastName = 'lastName' in userInfo ? userInfo.lastName : undefined;

    // Find existing user by email
    const existing = await this.credentialPort.findByEmail(email);
    let userId: string;
    let isNewUser = false;

    if (existing) {
      userId = existing.id;
    } else {
      // Create new user (SSO users don't have a password)
      const created = await this.credentialPort.createWithPassword({
        email,
        password: '',
        firstName: firstName || '',
        lastName: lastName || '',
        isActive: true,
        isVerified: true,
      });
      userId = created.id;
      isNewUser = true;
    }

    // Issue JWT
    const accessToken = generateAccessToken({
      userId,
      userEmail: email,
      userRole: 'organization',
      jwtSecret: this.deps.jwtSecret,
      expiresIn: this.deps.tokenDuration ?? '7d',
    });

    // Emit event
    eventBus.emit('identity.sso.login', {
      userId,
      email,
      provider: providerType,
      providerId,
      isNewUser,
      ipAddress: ip,
      timestamp: new Date(),
    });

    logger.info('SSO login successful', { userId, provider: providerType, providerId, isNewUser });

    return {
      isNewUser,
      userId,
      email,
      provider: providerType,
      providerId,
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.deps.tokenDuration ?? '7d',
    };
  }
}

// ============================================================================
// List SSO Providers
// ============================================================================
