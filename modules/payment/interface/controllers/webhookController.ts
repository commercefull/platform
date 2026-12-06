import { jsonResponse } from 'libs/apiResponse';
/**
 * Gateway Webhook Controller
 *
 * Handles inbound payment gateway events for any provider (Stripe, Adyen, …).
 * Provider detection → adapter lookup → signature verification → JSON parse
 * → delegates to ApplyGatewayWebhookEventUseCase for provider-agnostic
 * core logic (order + session state transitions).
 *
 * Authenticated by HMAC signature only — no session middleware.
 * Mount with express.raw({ type: 'application/json' }) so rawBody is available.
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { logger } from '../../../../libs/logger';
import type { GatewayWebhookPort } from '../../application/ports/GatewayWebhookPort';
import { gatewayWebhookPort } from '../../application/wired';
import { applyGatewayWebhookEventUseCase, managePaymentRecordsUseCase } from '../../application/useCases/wired';
import { logCaughtError } from '../../../../libs/errors';

// ============================================================================
// Helpers
// ============================================================================

/**
 * Detect the provider from the request.
 * Priority: explicit `?provider=` query param → header hints → fallback 'generic'.
 */
function detectProvider(req: HttpRequest): string {
  if (req.query.provider) return String(req.query.provider).toLowerCase();
  if (req.headers['stripe-signature']) return 'stripe';
  if (req.headers['x-adyen-hmac-key'] || req.headers['x-adyen-notification']) return 'adyen';
  return 'generic';
}

// ============================================================================
// Handler
// ============================================================================

const INSECURE_WEBHOOK_SECRETS = new Set(['test-secret-key', 'change-me', 'secret', 'generate_secure_webhook_secret']);

export async function handleGatewayWebhook(req: HttpRequest, res: HttpResponse): Promise<void> {
  try {
    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody)) {
      jsonResponse(res, 400, { error: 'Raw request body is required' });
      return;
    }

    // 1. Detect provider
    const provider = detectProvider(req);
    const gatewayWebhooks: GatewayWebhookPort = gatewayWebhookPort;

    // 2. Look up the webhook secret for this gateway from the DB (or env fallback)
    const gatewayRow = await managePaymentRecordsUseCase.getDefaultGateway('default').catch(() => null);
    const secret: string = (gatewayRow as { webhookSecret?: string } | null)?.webhookSecret || process.env.PAYMENT_WEBHOOK_SECRET || '';

    // 3. Fail closed when no valid webhook secret is configured
    if (!secret || (process.env.NODE_ENV === 'production' && INSECURE_WEBHOOK_SECRETS.has(secret))) {
      logger.error(`[webhook] Webhook secret is missing or insecure for provider "${provider}" — rejecting request`);
      jsonResponse(res, 503, { error: 'Webhook signature verification is not configured' });
      return;
    }

    // 4. Verify signature
    const valid = gatewayWebhooks.verifySignature(provider, rawBody, req.headers as Record<string, string | undefined>, secret);
    if (!valid) {
      jsonResponse(res, 400, { error: 'Invalid signature' });
      return;
    }

    // 5. Parse body
    let rawPayload: Record<string, unknown>;
    try {
      rawPayload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      jsonResponse(res, 400, { error: 'Invalid JSON body' });
      return;
    }

    // 6. Apply the event — recording, normalization, transaction state,
    //    order/checkout sync, and event emission all live in the use case.
    //    It never throws; every outcome acknowledges the webhook.
    await applyGatewayWebhookEventUseCase.execute(provider, rawPayload);

    jsonResponse(res, 200, { received: true });
  } catch (error: unknown) {
    logCaughtError('[webhook] Unhandled error:', error);
    jsonResponse(res, 200, { received: true });
  }
}
