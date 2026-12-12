import * as crypto from 'crypto';
import { PayPalAdapter } from './PayPalAdapter';
import type { PSPConfig } from '../GatewayAdapter';

const config: PSPConfig = {
  apiKey: 'client-id',
  webhookSecret: 'client-secret',
  testMode: true,
};

const prodConfig: PSPConfig = { ...config, testMode: false };

function jsonResponse(body: unknown, init: { status?: number; ok?: boolean } = {}): Response {
  const status = init.status ?? 200;
  return {
    ok: init.ok ?? (status >= 200 && status < 300),
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

function mockFetchSequence(...responses: Response[]): jest.Mock {
  const mock = jest.fn();
  for (const r of responses) mock.mockResolvedValueOnce(r);
  (global as Record<string, unknown>).fetch = mock;
  return mock;
}

const TOKEN_OK = jsonResponse({ access_token: 'tok-1' });

describe('PayPalAdapter', () => {
  let adapter: PayPalAdapter;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adapter = new PayPalAdapter();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('should expose provider and capabilities', () => {
    expect(adapter.provider).toBe('paypal');
    expect(adapter.capabilities.supportsVoid).toBe(true);
    expect(adapter.capabilities.supportedCurrencies).toContain('USD');
  });

  describe('verifySignature', () => {
    const headers = {
      'paypal-transmission-sig': 'sig',
      'paypal-transmission-id': 'tid',
      'paypal-transmission-time': 'ts',
      'paypal-cert-url': 'https://cert',
      'paypal-auth-algo': 'SHA256withRSA',
    };

    it.each([
      ['paypal-transmission-sig'],
      ['paypal-transmission-id'],
      ['paypal-transmission-time'],
      ['paypal-cert-url'],
      ['paypal-auth-algo'],
    ])('should return false when %s header is missing', missing => {
      const h = { ...headers, [missing]: undefined };
      expect(adapter.verifySignature(Buffer.from('body'), h, 'secret')).toBe(false);
    });

    it('should return true for a valid signature', () => {
      const secret = 'whsec';
      const body = Buffer.from('{"a":1}');
      const verificationString = `tid|ts|https://cert|SHA256withRSA|${body.toString('utf8')}`;
      const sig = crypto.createHmac('sha256', secret).update(verificationString).digest('base64');
      expect(adapter.verifySignature(body, { ...headers, 'paypal-transmission-sig': sig }, secret)).toBe(true);
    });

    it('should return false for a wrong signature', () => {
      expect(adapter.verifySignature(Buffer.from('body'), { ...headers, 'paypal-transmission-sig': 'AAAA' }, 's')).toBe(false);
    });

    it('should return false when timingSafeEqual throws on length mismatch', () => {
      const long = crypto.randomBytes(128).toString('base64');
      expect(adapter.verifySignature(Buffer.from('b'), { ...headers, 'paypal-transmission-sig': long }, 's')).toBe(false);
    });
  });

  describe('normalize', () => {
    it('should return null when no transaction id is present', () => {
      expect(adapter.normalize({ event_type: 'X', resource: {} })).toBeNull();
    });

    it('should fall back to resource.parent_payment for the transaction id', () => {
      const event = adapter.normalize({ event_type: 'PAYMENT.CAPTURE.REFUNDED', resource: { parent_payment: 'pp-1' } });
      expect(event?.externalTransactionId).toBe('pp-1');
    });

    it.each([
      ['PAYMENT.CAPTURE.COMPLETED', 'payment_succeeded'],
      ['PAYMENT.AUTHORIZATION.CREATED', 'payment_succeeded'],
      ['PAYMENT.CAPTURE.DENIED', 'payment_failed'],
      ['PAYMENT.AUTHORIZATION.DENIED', 'payment_failed'],
      ['PAYMENT.CAPTURE.REFUNDED', 'refund_completed'],
    ])('should map %s to %s', (eventType, expected) => {
      const event = adapter.normalize({ event_type: eventType, resource: { id: 'tx-1' } });
      expect(event?.type).toBe(expected);
      expect(event?.externalTransactionId).toBe('tx-1');
    });

    it('should include errorCode for denied events', () => {
      const event = adapter.normalize({ event_type: 'PAYMENT.CAPTURE.DENIED', resource: { id: 'tx-1' } });
      expect(event?.errorCode).toBe('PAYMENT.CAPTURE.DENIED');
    });

    it('should return null for unmapped event types', () => {
      expect(adapter.normalize({ event_type: 'CUSTOMER.DISPUTE.CREATED', resource: { id: 'tx-1' } })).toBeNull();
    });
  });

  describe('initiatePayment', () => {
    const request = {
      orderId: 'ord-1',
      amountCents: 1299,
      currency: 'usd',
      description: 'Order ord-1',
      customerEmail: 'buyer@example.com',
      returnUrl: 'https://shop/return',
      cancelUrl: 'https://shop/cancel',
    };

    it('should authorize a COMPLETED order', async () => {
      mockFetchSequence(
        TOKEN_OK,
        jsonResponse({ id: 'PAY-1', status: 'COMPLETED', links: [{ rel: 'approve', href: 'https://pp/approve' }] }),
      );
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(true);
      expect(res.status).toBe('authorized');
      expect(res.externalTransactionId).toBe('PAY-1');
      expect(res.redirectUrl).toBe('https://pp/approve');
    });

    it('should return pending for a non-approved status and omit redirectUrl without an approve link', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({ id: 'PAY-2', status: 'CREATED', links: [{ rel: 'self', href: 'x' }] }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.status).toBe('pending');
      expect(res.redirectUrl).toBeUndefined();
    });

    it('should hit the production base URL when testMode is off', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({ id: 'p', status: 'APPROVED' }));
      await adapter.initiatePayment(request, prodConfig);
      expect((mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[0]).toBe(
        'https://api-m.paypal.com/v1/oauth2/token',
      );
      expect((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[0]).toBe(
        'https://api-m.paypal.com/v2/checkout/orders',
      );
    });

    it('should omit payer email when customerEmail is absent', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({ id: 'p', status: 'APPROVED' }));
      await adapter.initiatePayment({ ...request, customerEmail: undefined }, config);
      const body = JSON.parse((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.payer).toBeUndefined();
      expect(body.purchase_units[0].amount.value).toBe('12.99');
      expect(body.purchase_units[0].amount.currency_code).toBe('USD');
    });

    it('should return mapped error details when the API rejects', async () => {
      mockFetchSequence(
        TOKEN_OK,
        jsonResponse({ id: 'e', error_details: [{ issue: 'INVALID', description: 'bad request' }] }, { ok: false, status: 400 }),
      );
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('INVALID');
      expect(res.errorMessage).toBe('bad request');
    });

    it('should fall back to generic error fields when error_details is absent', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.errorCode).toBe('paypal_error');
      expect(res.errorMessage).toBe('PayPal API error');
    });
  });

  describe('capturePayment', () => {
    it('should include the amount when amountCents is provided', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({ status: 'COMPLETED' }));
      const res = await adapter.capturePayment({ externalTransactionId: 'AUTH-1', amountCents: 500, currency: 'eur' }, config);
      const body = JSON.parse((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.amount.value).toBe('5.00');
      expect(body.amount.currency_code).toBe('EUR');
      expect(res.success).toBe(true);
    });

    it('should default currency to USD and send an empty body without amountCents', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({}));
      await adapter.capturePayment({ externalTransactionId: 'A', amountCents: 100, currency: undefined as unknown as string }, config);
      const body = JSON.parse((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.amount.currency_code).toBe('USD');
    });

    it('should send an empty object when amountCents is absent', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({}));
      await adapter.capturePayment({ externalTransactionId: 'A' }, config);
      const body = JSON.parse((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body).toEqual({});
    });

    it('should map failure responses', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({ name: 'RESOURCE_NOT_FOUND', message: 'nope' }, { ok: false, status: 404 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'A' }, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('RESOURCE_NOT_FOUND');
      expect(res.errorMessage).toBe('nope');
    });

    it('should fall back to default error fields on capture failure', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'A' }, config);
      expect(res.errorCode).toBe('paypal_error');
      expect(res.errorMessage).toBe('Capture failed');
    });
  });

  describe('voidPayment', () => {
    it('should treat a 204 as success', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({}, { status: 204 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'A' }, config);
      expect(res.success).toBe(true);
    });

    it('should map failure responses', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({ name: 'VOID_ERROR', message: 'cannot void' }, { ok: false, status: 422 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'A' }, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('VOID_ERROR');
      expect(res.errorMessage).toBe('cannot void');
    });

    it('should fall back to default error fields on void failure', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'A' }, config);
      expect(res.errorCode).toBe('paypal_error');
      expect(res.errorMessage).toBe('Void failed');
    });
  });

  describe('refundPayment', () => {
    it('should return the external refund id on success', async () => {
      const mock = mockFetchSequence(TOKEN_OK, jsonResponse({ id: 'REF-1' }));
      const res = await adapter.refundPayment(
        { externalTransactionId: 'CAP-1', amountCents: 250, currency: 'usd', reason: 'cancelled' },
        config,
      );
      const body = JSON.parse((mock.mock.calls[1] as [string, { body: string; headers?: Record<string, string> }])[1].body as string);
      expect(body.amount.value).toBe('2.50');
      expect(body.note_to_payer).toBe('cancelled');
      expect(res.success).toBe(true);
      expect(res.externalRefundId).toBe('REF-1');
    });

    it('should map failure responses', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({ name: 'REFUND_FAIL', message: 'too late' }, { ok: false, status: 400 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'C', amountCents: 1, currency: 'USD' }, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('REFUND_FAIL');
      expect(res.errorMessage).toBe('too late');
    });

    it('should fall back to default error fields on refund failure', async () => {
      mockFetchSequence(TOKEN_OK, jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'C', amountCents: 1, currency: 'USD' }, config);
      expect(res.errorCode).toBe('paypal_error');
      expect(res.errorMessage).toBe('Refund failed');
    });
  });

  describe('checkHealth', () => {
    it('should be healthy when a token is returned', async () => {
      mockFetchSequence(TOKEN_OK);
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(true);
      expect(res.message).toBeUndefined();
      expect(res.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('should be unhealthy when no access_token is returned', async () => {
      mockFetchSequence(jsonResponse({}));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('Failed to obtain PayPal access token');
    });

    it('should be unhealthy with the error message when fetch throws', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(new Error('conn refused'));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('conn refused');
    });

    it('should use a fallback message for non-Error throws', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue('string failure');
      const res = await adapter.checkHealth(config);
      expect(res.message).toBe('PayPal health check failed');
    });
  });
});
