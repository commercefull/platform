import { jsonResponse } from 'libs/apiResponse';
/**
 * Webhook Business Controller
 *
 * HTTP interface for managing webhook endpoints (business/admin side).
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { createHmac } from 'crypto';
import { safeFetch, readBodyWithLimit } from 'libs/safeFetch';
import { SYNC_RELEVANT_EVENTS } from '../../domain/valueObjects/WebhookEventType';
import { DeliveryStatus } from '../../domain/entities/WebhookDelivery';
import { listWebhooksUseCase, registerWebhookUseCase, unregisterWebhookUseCase, manageWebhooksUseCase } from '../../application/wired';
import { parsePagination } from 'libs/validation';

interface RegisterWebhookBody {
  name: string;
  url: string;
  events: string[];
  organizationId?: string;
  headers?: Record<string, string>;
  retryPolicy?: Record<string, unknown>;
}

interface UpdateWebhookBody {
  name?: string;
  url?: string;
  events?: string[];
  isActive?: boolean;
  headers?: Record<string, string>;
  retryPolicy?: Record<string, unknown>;
}

interface _AddShippingMethodBody {
  method: string;
}

/** Caller organization id — org JWTs carry it in `organizationId`/`id`. */
function callerOrganizationId(req: HttpRequest): string | undefined {
  const user = req.user as { organizationId?: string; id?: string } | undefined;
  return user?.organizationId || user?.id;
}

/**
 * Load a webhook endpoint and verify it belongs to the caller's org (BIZ-04).
 * Responds 404 for missing or cross-tenant endpoints alike.
 */
async function requireOwnedEndpoint(req: HttpRequest, res: HttpResponse) {
  const { webhookEndpointId } = req.params;
  const endpoint = await manageWebhooksUseCase.findEndpointById(webhookEndpointId);
  const organizationId = callerOrganizationId(req);
  if (!endpoint || !organizationId || endpoint.organizationId !== organizationId) {
    jsonResponse(res, 404, { success: false, error: 'Webhook endpoint not found' });
    return null;
  }
  return endpoint;
}

/**
 * Register a new webhook endpoint
 * POST /business/webhooks
 */
export const registerWebhook = async (
  req: HttpRequest<Record<string, string>, unknown, RegisterWebhookBody>,
  res: HttpResponse,
): Promise<void> => {
  // BIZ-04: never let a caller register webhooks for a different organization
  const callerOrgId = callerOrganizationId(req);
  if (req.body.organizationId && callerOrgId && req.body.organizationId !== callerOrgId) {
    jsonResponse(res, 403, { success: false, error: 'Cannot register webhooks for another organization' });
    return;
  }

  const useCase = registerWebhookUseCase;
  const result = await useCase.execute({
    name: req.body.name,
    url: req.body.url,
    events: req.body.events,
    organizationId: callerOrgId || req.body.organizationId,
    headers: req.body.headers,
    retryPolicy: req.body.retryPolicy,
  });

  jsonResponse(res, 201, { success: true, data: result });
};

/**
 * Unregister a webhook endpoint
 * DELETE /business/webhooks/:webhookEndpointId
 */
export const unregisterWebhook = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { webhookEndpointId } = req.params;
  const owned = await requireOwnedEndpoint(req, res);
  if (!owned) return;
  const useCase = unregisterWebhookUseCase;
  await useCase.execute(webhookEndpointId);

  jsonResponse(res, 200, { success: true, message: 'Webhook endpoint removed' });
};

/**
 * List webhook endpoints
 * GET /business/webhooks
 */
export const listWebhooks = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { organizationId, isActive, limit, offset, cursor } = req.query;
  // BIZ-04: scope the listing to the caller's organization
  const callerOrgId = callerOrganizationId(req);
  const useCase = listWebhooksUseCase;
  const result = await useCase.execute(
    {
      organizationId: callerOrgId || (organizationId as string),
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    },
    {
      limit: parsePagination({ limit }, 50).limit,
      offset: parsePagination({ offset }).offset,
      cursor: cursor as string | undefined,
    },
  );

  jsonResponse(res, 200, { success: true, data: result.data, total: result.total, nextCursor: result.nextCursor });
};

/**
 * Get a single webhook endpoint
 * GET /business/webhooks/:webhookEndpointId
 */
export const getWebhook = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const endpoint = await requireOwnedEndpoint(req, res);
  if (!endpoint) return;

  // Strip secret from response for security
  const { secret: _secret, ...safeEndpoint } = endpoint as unknown as Record<string, unknown>;
  jsonResponse(res, 200, { success: true, data: safeEndpoint });
};

/**
 * Update a webhook endpoint
 * PUT /business/webhooks/:webhookEndpointId
 */
export const updateWebhook = async (
  req: HttpRequest<Record<string, string>, unknown, UpdateWebhookBody>,
  res: HttpResponse,
): Promise<void> => {
  const { webhookEndpointId } = req.params;
  const owned = await requireOwnedEndpoint(req, res);
  if (!owned) return;

  const updates: Record<string, unknown> = {};

  if (req.body.name !== undefined) updates.name = req.body.name;
  if (req.body.url !== undefined) updates.url = req.body.url;
  if (req.body.events !== undefined) updates.events = req.body.events;
  if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;
  if (req.body.headers !== undefined) updates.headers = req.body.headers;
  if (req.body.retryPolicy !== undefined) updates.retryPolicy = req.body.retryPolicy;

  const result = await manageWebhooksUseCase.updateEndpoint(webhookEndpointId!, updates);

  if (!result) {
    jsonResponse(res, 404, { success: false, error: 'Webhook endpoint not found' });
    return;
  }

  jsonResponse(res, 200, { success: true, data: result });
};

/**
 * Get webhook deliveries for an endpoint
 * GET /business/webhooks/:webhookEndpointId/deliveries
 */
export const getDeliveries = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { webhookEndpointId } = req.params;
  const owned = await requireOwnedEndpoint(req, res);
  if (!owned) return;

  const { status, eventType, limit, offset, cursor } = req.query;

  const result = await manageWebhooksUseCase.findDeliveries(
    {
      webhookEndpointId,
      status: status as DeliveryStatus | undefined,
      eventType: eventType as string,
    },
    {
      limit: parsePagination({ limit }, 50).limit,
      offset: parsePagination({ offset }).offset,
      cursor: cursor as string | undefined,
    },
  );

  jsonResponse(res, 200, { success: true, data: result.data, total: result.total, nextCursor: result.nextCursor });
};

/**
 * Get available event types that can be subscribed to
 * GET /business/webhooks/events
 */
export const getAvailableEvents = async (_req: HttpRequest, res: HttpResponse): Promise<void> => {
  jsonResponse(res, 200, {
    success: true,
    data: {
      events: SYNC_RELEVANT_EVENTS,
      wildcards: ['*', 'product.*', 'order.*', 'inventory.*', 'customer.*', 'payment.*', 'fulfillment.*'],
    },
  });
};

/**
 * Test a webhook endpoint by sending a test event
 * POST /business/webhooks/:webhookEndpointId/test
 */
export const testWebhook = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const endpoint = await requireOwnedEndpoint(req, res);
  if (!endpoint) return;

  // Send a test event to the endpoint
  const testPayload = JSON.stringify({
    event: 'webhook.test',
    data: { message: 'This is a test webhook delivery', timestamp: new Date().toISOString() },
    timestamp: new Date().toISOString(),
    deliveryId: 'test',
  });

  const signature = createHmac('sha256', endpoint.secret).update(testPayload).digest('hex');
  const startTime = Date.now();

  try {
    const response = await safeFetch(
      endpoint.url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': 'webhook.test',
          'X-Webhook-Delivery-Id': 'test',
          ...(typeof endpoint.headers === 'object' && endpoint.headers ? (endpoint.headers as Record<string, string>) : {}),
        },
        body: testPayload,
      },
      { timeoutMs: 10_000 },
    );

    const durationMs = Date.now() - startTime;
    const responseBody = (await readBodyWithLimit(response, 64 * 1024)).toString('utf8');

    jsonResponse(res, 200, {
      success: response.ok,
      data: {
        statusCode: response.status,
        durationMs,
        responseBody: responseBody.substring(0, 1024),
      },
    });
  } catch (fetchError: unknown) {
    jsonResponse(res, 200, {
      success: false,
      data: {
        error: (fetchError as Error).message,
        durationMs: Date.now() - startTime,
      },
    });
  }
};
