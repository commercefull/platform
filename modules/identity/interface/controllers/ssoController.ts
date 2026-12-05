import { jsonResponse } from 'libs/apiResponse';
/**
 * SSO Business Controller
 *
 * Manages SAML/OIDC provider configurations and handles SSO login flows.
 * Config routes require organization auth. SSO login routes are public.
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { manageSamlUseCase, manageOidcUseCase, ssoLoginUseCase, listProvidersUseCase } from '../../application/wired';

/** Resolve the caller's organization id (org JWTs carry it in `id`). */
function callerOrganizationId(req: HttpRequest): string | undefined {
  const user = req.user as { organizationId?: string; id?: string } | undefined;
  return user?.organizationId || user?.id;
}

/**
 * Load an SSO provider and verify it belongs to the caller's organization.
 * Returns null and sends 404 when the provider is missing or owned by a
 * different organization (404 avoids cross-tenant existence probing).
 */
async function loadOwnedProvider<T extends { organizationId: string }>(
  req: HttpRequest,
  res: HttpResponse,
  loader: (providerId: string) => Promise<T | null>,
  providerId: string,
): Promise<T | null> {
  const organizationId = callerOrganizationId(req);
  if (!organizationId) {
    jsonResponse(res, 401, { success: false, message: 'Authentication required' });
    return null;
  }
  const provider = await loader(providerId);
  if (!provider || provider.organizationId !== organizationId) {
    jsonResponse(res, 404, { success: false, message: 'SSO provider not found' });
    return null;
  }
  return provider;
}

class SsoController {
  // ── List Providers ────────────────────────────────────────────

  listProviders = async (req: HttpRequest, res: HttpResponse) => {
    const organizationId = callerOrganizationId(req);
    if (!organizationId) {
      jsonResponse(res, 401, { success: false, message: 'Authentication required' });
      return;
    }
    const providers = await listProvidersUseCase.execute(organizationId);
    jsonResponse(res, 200, { success: true, data: providers });
  };

  // ── SAML Config CRUD ──────────────────────────────────────────

  createSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const organizationId = callerOrganizationId(req);
    if (!organizationId) {
      jsonResponse(res, 401, { success: false, message: 'Authentication required' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const provider = await manageSamlUseCase.create({
      organizationId,
      name: body.name as string,
      entityId: body.entityId as string,
      ssoUrl: body.ssoUrl as string,
      certificate: body.certificate as string,
      spEntityId: body.spEntityId as string,
      acsUrl: body.acsUrl as string,
      binding: body.binding as 'redirect' | 'post' | undefined,
      nameIdFormat: body.nameIdFormat as 'unspecified' | 'emailAddress' | 'persistent' | 'transient' | undefined,
      signAuthnRequest: body.signAuthnRequest as boolean | undefined,
      sloUrl: body.sloUrl as string | undefined,
      spPrivateKey: body.spPrivateKey as string | undefined,
      spCertificate: body.spCertificate as string | undefined,
      attributeMapping: body.attributeMapping as Record<string, string> | undefined,
    });
    jsonResponse(res, 201, { success: true, data: provider.toJSON() });
  };

  updateSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageSamlUseCase.getById(id), providerId);
    if (!owned) return;
    const body = req.body as Record<string, unknown>;
    const provider = await manageSamlUseCase.update(providerId, {
      name: body.name as string | undefined,
      entityId: body.entityId as string | undefined,
      ssoUrl: body.ssoUrl as string | undefined,
      sloUrl: body.sloUrl as string | undefined,
      certificate: body.certificate as string | undefined,
      spEntityId: body.spEntityId as string | undefined,
      acsUrl: body.acsUrl as string | undefined,
      binding: body.binding as 'redirect' | 'post' | undefined,
      nameIdFormat: body.nameIdFormat as 'unspecified' | 'emailAddress' | 'persistent' | 'transient' | undefined,
      signAuthnRequest: body.signAuthnRequest as boolean | undefined,
    });
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  getSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const provider = await loadOwnedProvider(req, res, id => manageSamlUseCase.getById(id), providerId);
    if (!provider) return;
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  deleteSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageSamlUseCase.getById(id), providerId);
    if (!owned) return;
    await manageSamlUseCase.delete(providerId);
    jsonResponse(res, 200, { success: true, message: 'SAML provider deleted' });
  };

  activateSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageSamlUseCase.getById(id), providerId);
    if (!owned) return;
    const provider = await manageSamlUseCase.activate(providerId);
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  deactivateSamlProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageSamlUseCase.getById(id), providerId);
    if (!owned) return;
    const provider = await manageSamlUseCase.deactivate(providerId);
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  // ── OIDC Config CRUD ──────────────────────────────────────────

  createOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const organizationId = callerOrganizationId(req);
    if (!organizationId) {
      jsonResponse(res, 401, { success: false, message: 'Authentication required' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const provider = await manageOidcUseCase.create({
      organizationId,
      name: body.name as string,
      issuerUrl: body.issuerUrl as string,
      clientId: body.clientId as string,
      clientSecret: body.clientSecret as string,
      scopes: body.scopes as string[] | undefined,
      redirectUri: body.redirectUri as string,
      usePkce: body.usePkce as boolean | undefined,
      useDiscovery: body.useDiscovery as boolean | undefined,
      authorizationEndpoint: body.authorizationEndpoint as string | undefined,
      tokenEndpoint: body.tokenEndpoint as string | undefined,
      userinfoEndpoint: body.userinfoEndpoint as string | undefined,
      jwksUri: body.jwksUri as string | undefined,
      claimMapping: body.claimMapping as Record<string, string> | undefined,
    });
    jsonResponse(res, 201, { success: true, data: provider.toJSON() });
  };

  updateOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageOidcUseCase.getById(id), providerId);
    if (!owned) return;
    const body = req.body as Record<string, unknown>;
    const provider = await manageOidcUseCase.update(providerId, {
      name: body.name as string | undefined,
      issuerUrl: body.issuerUrl as string | undefined,
      clientId: body.clientId as string | undefined,
      clientSecret: body.clientSecret as string | undefined,
      scopes: body.scopes as string[] | undefined,
      redirectUri: body.redirectUri as string | undefined,
      usePkce: body.usePkce as boolean | undefined,
      useDiscovery: body.useDiscovery as boolean | undefined,
      authorizationEndpoint: body.authorizationEndpoint as string | undefined,
      tokenEndpoint: body.tokenEndpoint as string | undefined,
      userinfoEndpoint: body.userinfoEndpoint as string | undefined,
      jwksUri: body.jwksUri as string | undefined,
    });
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  getOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const provider = await loadOwnedProvider(req, res, id => manageOidcUseCase.getById(id), providerId);
    if (!provider) return;
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  deleteOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageOidcUseCase.getById(id), providerId);
    if (!owned) return;
    await manageOidcUseCase.delete(providerId);
    jsonResponse(res, 200, { success: true, message: 'OIDC provider deleted' });
  };

  activateOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageOidcUseCase.getById(id), providerId);
    if (!owned) return;
    const provider = await manageOidcUseCase.activate(providerId);
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  deactivateOidcProvider = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const owned = await loadOwnedProvider(req, res, id => manageOidcUseCase.getById(id), providerId);
    if (!owned) return;
    const provider = await manageOidcUseCase.deactivate(providerId);
    jsonResponse(res, 200, { success: true, data: provider.toJSON() });
  };

  // ── SSO Login Flows (public) ──────────────────────────────────

  initiateSamlLogin = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const result = await ssoLoginUseCase.initiateSamlAsync(providerId);
    jsonResponse(res, 200, { success: true, redirectUrl: result.redirectUrl, requestId: result.requestId });
  };

  samlCallback = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const body = req.body as Record<string, unknown>;
    const samlResponse = (body.SAMLResponse as string) || (req.query.SAMLResponse as string);
    if (!samlResponse) {
      jsonResponse(res, 400, { success: false, message: 'SAMLResponse is required' });
      return;
    }
    const result = await ssoLoginUseCase.handleSamlCallback(providerId, samlResponse, req.ip);
    jsonResponse(res, 200, { success: true, ...result });
  };

  initiateOidcLogin = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const result = await ssoLoginUseCase.initiateOidc(providerId);
    jsonResponse(res, 200, { success: true, authUrl: result.authUrl, state: result.state });
  };

  oidcCallback = async (req: HttpRequest, res: HttpResponse) => {
    const { providerId } = req.params;
    const body = req.body as Record<string, unknown>;
    const code = (body.code as string) || (req.query.code as string);
    const state = (body.state as string) || (req.query.state as string);
    if (!code) {
      jsonResponse(res, 400, { success: false, message: 'Authorization code is required' });
      return;
    }
    if (!state) {
      jsonResponse(res, 400, { success: false, message: 'State parameter is required' });
      return;
    }
    const result = await ssoLoginUseCase.handleOidcCallback(providerId, code, state, req.ip);
    jsonResponse(res, 200, { success: true, ...result });
  };
}

export const ssoController = new SsoController();
