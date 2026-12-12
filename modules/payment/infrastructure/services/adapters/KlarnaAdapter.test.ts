import * as crypto from 'crypto';
import { KlarnaAdapter } from './KlarnaAdapter';
import type { PSPConfig } from '../GatewayAdapter';

const config: PSPConfig = { apiKey: 'user', webhookSecret: 'pass', testMode: true };

function jsonResponse(body: unknown, init: { status?: number; ok?: boolean } = {}): Response {
  const status = init.status ?? 200;
  return {
    ok: init.ok ?? (status >= 200 && status < 300),
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

function mockFetch(...responses: Response[]): jest.Mock {
  const mock = jest.fn();
  for (const r of responses) mock.mockResolvedValueOnce(r);
  (global as Record<string, unknown>).fetch = mock;
  return mock;
}

const request = {
  orderId: 'ord-1',
  amountCents: 1000,
  currency: 'usd',
  description: 'Desc',
  returnUrl: 'https://shop/ok',
  cancelUrl: 'https://shop/cancel',
};

describe('KlarnaAdapter', () => {
  let adapter: KlarnaAdapter;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adapter = new KlarnaAdapter();
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('should expose provider and capabilities', () => {
    expect(adapter.provider).toBe('klarna');
    expect(adapter.capabilities.requiresRedirect).toBe(true);
  });

  describe('base URL selection', () => {
    it.each([
      [{ testMode: true, extra: { region: 'us' } }, 'https://api-na.playground.klarna.com'],
      [{ testMode: true }, 'https://api.playground.klarna.com'],
      [{ testMode: false, extra: { region: 'us' } }, 'https://api-na.klarna.com'],
      [{ testMode: false }, 'https://api.klarna.com'],
    ])('should use %s -> %s', async (cfg, expected) => {
      const mock = mockFetch(jsonResponse({ session_id: 's' }));
      await adapter.initiatePayment(request, { ...config, ...cfg });
      expect((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[0]).toBe(
        `${expected}/payments/v1/sessions`,
      );
    });
  });

  describe('verifySignature', () => {
    it('should return false without the klarna-signature header', () => {
      expect(adapter.verifySignature(Buffer.from('b'), {}, 's')).toBe(false);
    });

    it('should return true for a valid base64 hmac', () => {
      const body = Buffer.from('{"x":1}');
      const sig = crypto.createHmac('sha256', 'sec').update(body).digest('base64');
      expect(adapter.verifySignature(body, { 'klarna-signature': sig }, 'sec')).toBe(true);
    });

    it('should return false for a wrong signature', () => {
      expect(adapter.verifySignature(Buffer.from('b'), { 'klarna-signature': 'AAAA' }, 's')).toBe(false);
    });

    it('should return false on length mismatch (timingSafeEqual throw)', () => {
      const long = crypto.randomBytes(128).toString('base64');
      expect(adapter.verifySignature(Buffer.from('b'), { 'klarna-signature': long }, 's')).toBe(false);
    });
  });

  describe('normalize', () => {
    it('should return null without order_id', () => {
      expect(adapter.normalize({ event_type: 'FRAUD_RISK_ACCEPTED' })).toBeNull();
    });

    it.each([
      ['FRAUD_RISK_ACCEPTED', 'payment_succeeded'],
      ['PAYMENT_REMINDER', 'payment_succeeded'],
      ['FRAUD_RISK_REJECTED', 'payment_failed'],
      ['FRAUD_RISK_STOPPED', 'payment_failed'],
    ])('should map %s to %s', (eventType, expected) => {
      const event = adapter.normalize({ event_type: eventType, order_id: 'k-1' });
      expect(event?.type).toBe(expected);
      expect(event?.externalTransactionId).toBe('k-1');
      if (expected === 'payment_failed') expect(event?.errorCode).toBe(eventType);
    });

    it('should return null for unmapped event types', () => {
      expect(adapter.normalize({ event_type: 'OTHER', order_id: 'k-1' })).toBeNull();
    });
  });

  describe('initiatePayment', () => {
    it('should create a session and expose a redirect URL from client_token', async () => {
      const mock = mockFetch(jsonResponse({ session_id: 'sess-1', client_token: 'tok' }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(true);
      expect(res.status).toBe('pending');
      expect(res.externalTransactionId).toBe('sess-1');
      expect(res.redirectUrl).toBe('https://api.playground.klarna.com/payments/v1/authorizations');
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.order_lines[0].name).toBe('Desc');
      expect(body.order_amount).toBe(1000);
      expect(body.purchase_country).toBe('US');
      expect(body.locale).toBe('en-US');
    });

    it('should fall back to a generated line name and omit redirectUrl without client_token', async () => {
      const mock = mockFetch(jsonResponse({ session_id: 'sess-2' }));
      const res = await adapter.initiatePayment({ ...request, description: undefined as unknown as string }, config);
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.order_lines[0].name).toBe('Order ord-1');
      expect(res.redirectUrl).toBeUndefined();
    });

    it('should map API error_messages into the response', async () => {
      mockFetch(jsonResponse({ session_id: 'e', error_messages: ['bad field'] }, { ok: false, status: 400 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('klarna_error');
      expect(res.errorMessage).toBe('bad field');
    });

    it('should fall back to a generic message without error_messages', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.errorMessage).toBe('Klarna API error');
    });
  });

  describe('capturePayment', () => {
    it('should treat 201 as success and send captured_amount', async () => {
      const mock = mockFetch(jsonResponse({}, { status: 201 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'o-1', amountCents: 700 }, config);
      expect(res.success).toBe(true);
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.captured_amount).toBe(700);
    });

    it('should send an empty body without amountCents', async () => {
      const mock = mockFetch(jsonResponse({}, { status: 201 }));
      await adapter.capturePayment({ externalTransactionId: 'o-1' }, config);
      expect(JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string)).toEqual(
        {},
      );
    });

    it('should map failure with error_messages', async () => {
      mockFetch(jsonResponse({ error_messages: ['cannot capture'] }, { ok: false, status: 403 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'o-1' }, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('klarna_capture_error');
      expect(res.errorMessage).toBe('cannot capture');
    });

    it('should fall back to Capture failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'o-1' }, config);
      expect(res.errorMessage).toBe('Capture failed');
    });
  });

  describe('voidPayment', () => {
    it('should treat 204 as success', async () => {
      mockFetch(jsonResponse({}, { status: 204 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'o-1' }, config);
      expect(res.success).toBe(true);
    });

    it('should map failure with error_messages', async () => {
      mockFetch(jsonResponse({ error_messages: ['already captured'] }, { ok: false, status: 409 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'o-1' }, config);
      expect(res.errorCode).toBe('klarna_void_error');
      expect(res.errorMessage).toBe('already captured');
    });

    it('should fall back to Void failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'o-1' }, config);
      expect(res.errorMessage).toBe('Void failed');
    });
  });

  describe('refundPayment', () => {
    it('should treat 201 as success and return the order id as refund id', async () => {
      const mock = mockFetch(jsonResponse({}, { status: 201 }));
      const res = await adapter.refundPayment(
        { externalTransactionId: 'o-1', amountCents: 300, currency: 'usd', reason: 'return' },
        config,
      );
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.refunded_amount).toBe(300);
      expect(body.description).toBe('return');
      expect(res.success).toBe(true);
      expect(res.externalRefundId).toBe('o-1');
    });

    it('should map failure with error_messages', async () => {
      mockFetch(jsonResponse({ error_messages: ['refund denied'] }, { ok: false, status: 400 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'o-1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorCode).toBe('klarna_refund_error');
      expect(res.errorMessage).toBe('refund denied');
    });

    it('should fall back to Refund failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'o-1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorMessage).toBe('Refund failed');
    });
  });

  describe('checkHealth', () => {
    it('should be healthy on 200', async () => {
      mockFetch(jsonResponse({}, { status: 200 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(true);
      expect(res.message).toBeUndefined();
    });

    it('should be healthy on 400 (reachable but rejected)', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 400 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(true);
      expect(res.message).toBe('Klarna API returned 400');
    });

    it('should be unhealthy on other statuses', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 503 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('Klarna API returned 503');
    });

    it('should be unhealthy on fetch throw', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(new Error('dns'));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('dns');
    });

    it('should fall back to a generic message for non-Error throws', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(42);
      const res = await adapter.checkHealth(config);
      expect(res.message).toBe('Klarna health check failed');
    });
  });
});
