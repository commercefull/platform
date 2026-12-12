import * as crypto from 'crypto';
import { AffirmAdapter } from './AffirmAdapter';
import type { PSPConfig } from '../GatewayAdapter';

const config: PSPConfig = { apiKey: 'priv', publishableKey: 'pub', webhookSecret: 'sec', testMode: true };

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
  amountCents: 2000,
  currency: 'usd',
  description: 'Desc',
  returnUrl: 'https://shop/ok',
  cancelUrl: 'https://shop/cancel',
};

describe('AffirmAdapter', () => {
  let adapter: AffirmAdapter;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adapter = new AffirmAdapter();
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('should expose provider and capabilities', () => {
    expect(adapter.provider).toBe('affirm');
    expect(adapter.capabilities.supportsPartialRefund).toBe(true);
  });

  describe('verifySignature', () => {
    it('should return false without the x-affirm-signature header', () => {
      expect(adapter.verifySignature(Buffer.from('b'), {}, 's')).toBe(false);
    });

    it('should return true for a valid base64 hmac', () => {
      const body = Buffer.from('{"x":1}');
      const sig = crypto.createHmac('sha256', 'sec').update(body).digest('base64');
      expect(adapter.verifySignature(body, { 'x-affirm-signature': sig }, 'sec')).toBe(true);
    });

    it('should return false for a wrong signature', () => {
      expect(adapter.verifySignature(Buffer.from('b'), { 'x-affirm-signature': 'AAAA' }, 's')).toBe(false);
    });

    it('should return false on length mismatch (timingSafeEqual throw)', () => {
      const long = crypto.randomBytes(128).toString('base64');
      expect(adapter.verifySignature(Buffer.from('b'), { 'x-affirm-signature': long }, 's')).toBe(false);
    });
  });

  describe('normalize', () => {
    it('should return null without a transaction id', () => {
      expect(adapter.normalize({ event_type: 'charge.confirmed' })).toBeNull();
    });

    it('should fall back to checkout_id for the transaction id', () => {
      const event = adapter.normalize({ event_type: 'charge.confirmed', checkout_id: 'co-9' });
      expect(event?.externalTransactionId).toBe('co-9');
    });

    it.each([
      ['charge.confirmed', 'payment_succeeded'],
      ['charge.failed', 'payment_failed'],
      ['checkout.declined', 'payment_failed'],
      ['refund.created', 'refund_completed'],
    ])('should map %s to %s', (eventType, expected) => {
      const event = adapter.normalize({ event_type: eventType, transaction_id: 'tx-1' });
      expect(event?.type).toBe(expected);
      if (expected === 'payment_failed') expect(event?.errorCode).toBe(eventType);
    });

    it('should return null for unmapped event types', () => {
      expect(adapter.normalize({ event_type: 'other', transaction_id: 'tx-1' })).toBeNull();
    });
  });

  describe('initiatePayment', () => {
    it('should create a checkout and return its redirect URL', async () => {
      const mock = mockFetch(jsonResponse({ checkout_id: 'co-1', redirect_url: 'https://affirm/checkout' }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(true);
      expect(res.status).toBe('pending');
      expect(res.externalTransactionId).toBe('co-1');
      expect(res.redirectUrl).toBe('https://affirm/checkout');
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.merchant.public_api_key).toBe('pub');
      expect(body.items[0].display_name).toBe('Desc');
      expect(body.amount).toBe(2000);
    });

    it('should fall back to apiKey and a generated display name', async () => {
      const mock = mockFetch(jsonResponse({ checkout_id: 'co-2' }));
      await adapter.initiatePayment({ ...request, description: undefined as unknown as string }, { ...config, publishableKey: undefined });
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.merchant.public_api_key).toBe('priv');
      expect(body.items[0].display_name).toBe('Order ord-1');
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ checkout_id: 'e', message: 'denied' }, { ok: false, status: 400 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('affirm_error');
      expect(res.errorMessage).toBe('denied');
      expect(res.externalTransactionId).toBe('e');
    });

    it('should fall back to a generic message', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.errorMessage).toBe('Affirm API error');
    });

    it('should use the production base URL outside test mode', async () => {
      const mock = mockFetch(jsonResponse({ checkout_id: 'c' }));
      await adapter.initiatePayment(request, { ...config, testMode: false });
      expect((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[0]).toBe(
        'https://api.affirm.com/api/v1/checkout',
      );
    });
  });

  describe('capturePayment', () => {
    it('should succeed', async () => {
      const mock = mockFetch(jsonResponse({ id: 'cap' }));
      const res = await adapter.capturePayment({ externalTransactionId: 'ch-1' }, config);
      expect((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[0]).toContain('/charges/ch-1/capture');
      expect(res.success).toBe(true);
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ message: 'too much' }, { ok: false, status: 400 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'ch-1' }, config);
      expect(res.errorCode).toBe('affirm_capture_error');
      expect(res.errorMessage).toBe('too much');
    });

    it('should fall back to Capture failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'ch-1' }, config);
      expect(res.errorMessage).toBe('Capture failed');
    });
  });

  describe('voidPayment', () => {
    it('should succeed', async () => {
      mockFetch(jsonResponse({}));
      const res = await adapter.voidPayment({ externalTransactionId: 'ch-1' }, config);
      expect(res.success).toBe(true);
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ message: 'cannot void' }, { ok: false, status: 409 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'ch-1' }, config);
      expect(res.errorCode).toBe('affirm_void_error');
      expect(res.errorMessage).toBe('cannot void');
    });

    it('should fall back to Void failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'ch-1' }, config);
      expect(res.errorMessage).toBe('Void failed');
    });
  });

  describe('refundPayment', () => {
    it('should return the refund id on success', async () => {
      const mock = mockFetch(jsonResponse({ id: 're-1' }));
      const res = await adapter.refundPayment(
        { externalTransactionId: 'ch-1', amountCents: 500, currency: 'usd', reason: 'return' },
        config,
      );
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.amount).toBe(500);
      expect(body.reference_id).toBe('return');
      expect(res.success).toBe(true);
      expect(res.externalRefundId).toBe('re-1');
    });

    it('should use a default reference_id without a reason', async () => {
      const mock = mockFetch(jsonResponse({ id: 're-2' }));
      await adapter.refundPayment({ externalTransactionId: 'ch-1', amountCents: 1, currency: 'usd' }, config);
      const body = JSON.parse((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.reference_id).toBe('refund');
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ message: 'refund denied' }, { ok: false, status: 400 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'ch-1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorCode).toBe('affirm_refund_error');
      expect(res.errorMessage).toBe('refund denied');
    });

    it('should fall back to Refund failed', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'ch-1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorMessage).toBe('Refund failed');
    });
  });

  describe('checkHealth', () => {
    it('should be healthy on 200/400/422', async () => {
      for (const status of [200, 400, 422]) {
        mockFetch(jsonResponse({}, { status, ok: status === 200 }));
        const res = await adapter.checkHealth(config);
        expect(res.healthy).toBe(true);
      }
    });

    it('should be unhealthy on other statuses', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 503 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('Affirm API returned 503');
    });

    it('should be unhealthy on fetch throw', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(new Error('dns'));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('dns');
    });
  });
});
