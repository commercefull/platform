import { jsonResponse } from 'libs/apiResponse';
import type { HttpRequest, HttpResponse } from 'libs/http';
import { manageIntegrations, manageSubscriptions, manageIntegrationLogs } from '../../application/useCases/wired';
import type { IntegrationProvider } from '../../domain/entities/Integration';
import type { CredentialType } from '../../domain/entities/IntegrationCredential';
import { parsePagination } from 'libs/validation';

class IntegrationController {
  createIntegration = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const organizationId = (req.user as { id?: string })?.id;
    if (!organizationId) {
      jsonResponse(res, 401, { success: false, error: 'Organization not found' });
      return;
    }
    const { name, provider, description, webhookUrl, config } = req.body as Record<string, unknown>;
    const integration = await manageIntegrations.createIntegration({
      organizationId,
      name: name as string,
      provider: provider as IntegrationProvider,
      description: description as string | undefined,
      webhookUrl: webhookUrl as string | undefined,
      config: config as Record<string, unknown> | undefined,
    });
    jsonResponse(res, 201, { success: true, data: integration.toJSON() });
  };

  getIntegration = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const integration = await manageIntegrations.getIntegration(req.params.integrationId);
    jsonResponse(res, 200, { success: true, data: integration.toJSON() });
  };

  listIntegrations = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const organizationId = (req.user as { id?: string })?.id;
    if (!organizationId) {
      jsonResponse(res, 401, { success: false, error: 'Organization not found' });
      return;
    }
    const { provider, status } = req.query;
    const integrations = await manageIntegrations.listIntegrations(organizationId, {
      provider: provider as string | undefined,
      status: status as string | undefined,
    });
    jsonResponse(res, 200, { success: true, data: integrations.map(i => i.toJSON()) });
  };

  updateIntegration = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const { name, description, webhookUrl, config } = req.body as Record<string, unknown>;
    const integration = await manageIntegrations.updateIntegration(req.params.integrationId, {
      name: name as string | undefined,
      description: description as string | null | undefined,
      webhookUrl: webhookUrl as string | null | undefined,
      config: config as Record<string, unknown> | undefined,
    });
    jsonResponse(res, 200, { success: true, data: integration.toJSON() });
  };

  activateIntegration = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const integration = await manageIntegrations.activateIntegration(req.params.integrationId);
    jsonResponse(res, 200, { success: true, data: integration.toJSON() });
  };

  deactivateIntegration = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const integration = await manageIntegrations.deactivateIntegration(req.params.integrationId);
    jsonResponse(res, 200, { success: true, data: integration.toJSON() });
  };

  deleteIntegration = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    await manageIntegrations.deleteIntegration(req.params.integrationId);
    jsonResponse(res, 200, { success: true });
  };

  // Credentials
  addCredential = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const { type, label, credentials, expiresAt } = req.body as Record<string, unknown>;
    const credential = await manageIntegrations.addCredential({
      integrationId: req.params.integrationId,
      type: type as CredentialType,
      label: label as string,
      credentials: credentials as Record<string, unknown>,
      expiresAt: expiresAt ? new Date(expiresAt as string) : undefined,
    });
    jsonResponse(res, 201, { success: true, data: credential.toJSON() });
  };

  listCredentials = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const credentials = await manageIntegrations.getCredentials(req.params.integrationId);
    jsonResponse(res, 200, { success: true, data: credentials.map(c => c.toJSON()) });
  };

  updateCredential = async (req: HttpRequest<{ integrationId: string; credentialId: string }>, res: HttpResponse): Promise<void> => {
    const { credentials } = req.body as { credentials: Record<string, unknown> };
    const credential = await manageIntegrations.updateCredential(req.params.credentialId, credentials);
    jsonResponse(res, 200, { success: true, data: credential.toJSON() });
  };

  deleteCredential = async (req: HttpRequest<{ integrationId: string; credentialId: string }>, res: HttpResponse): Promise<void> => {
    await manageIntegrations.deleteCredential(req.params.credentialId);
    jsonResponse(res, 200, { success: true });
  };

  // Subscriptions
  createSubscription = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const { eventType, targetAction, description, payloadMapping, headers } = req.body as Record<string, unknown>;
    const subscription = await manageSubscriptions.createSubscription({
      integrationId: req.params.integrationId,
      eventType: eventType as string,
      targetAction: targetAction as string,
      description: description as string | undefined,
      payloadMapping: payloadMapping as Record<string, unknown> | undefined,
      headers: headers as Record<string, string> | undefined,
    });
    jsonResponse(res, 201, { success: true, data: subscription.toJSON() });
  };

  listSubscriptions = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const subscriptions = await manageSubscriptions.listSubscriptions(req.params.integrationId);
    jsonResponse(res, 200, { success: true, data: subscriptions.map(s => s.toJSON()) });
  };

  updateSubscription = async (req: HttpRequest<{ integrationId: string; subscriptionId: string }>, res: HttpResponse): Promise<void> => {
    const { targetAction, payloadMapping, headers, isActive } = req.body as Record<string, unknown>;
    const subscription = await manageSubscriptions.updateSubscription(req.params.subscriptionId, {
      targetAction: targetAction as string | undefined,
      payloadMapping: payloadMapping as Record<string, unknown> | undefined,
      headers: headers as Record<string, string> | null | undefined,
      isActive: isActive as boolean | undefined,
    });
    jsonResponse(res, 200, { success: true, data: subscription.toJSON() });
  };

  deleteSubscription = async (req: HttpRequest<{ integrationId: string; subscriptionId: string }>, res: HttpResponse): Promise<void> => {
    await manageSubscriptions.deleteSubscription(req.params.subscriptionId);
    jsonResponse(res, 200, { success: true });
  };

  // Logs
  listLogs = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    const { status, limit, offset } = req.query;
    const result = await manageIntegrationLogs.listLogs(req.params.integrationId, {
      status: status as string | undefined,
      limit: limit ? parsePagination({ limit }).limit : undefined,
      offset: offset ? parsePagination({ offset }).offset : undefined,
    });
    jsonResponse(res, 200, { success: true, data: result.data.map(l => l.toJSON()), total: result.total });
  };

  deleteLogs = async (req: HttpRequest<{ integrationId: string }>, res: HttpResponse): Promise<void> => {
    await manageIntegrationLogs.deleteLogs(req.params.integrationId);
    jsonResponse(res, 200, { success: true });
  };
}

export const integrationController = new IntegrationController();
