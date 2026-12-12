import * as crypto from 'crypto';
import { ApplePayAdapter } from './ApplePayAdapter';
import type { PSPConfig } from '../GatewayAdapter';

const config: PSPConfig = { apiKey: 'sk_test', webhookSecret: 'whsec', testMode: true };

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
  amountCents: 1500,
  currency: 'USD',
  paymentMethodToken: 'pm_apple_pay_1',
  customerEmail: 'buyer@example.com',
};

describe('ApplePayAdapter', () => {
  let adapter: ApplePayAdapter;
  const originalFetch = global.fetch;

  beforeEach(() => {
    adapter = new ApplePayAdapter();
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('should expose provider and capabilities', () => {
    expect(adapter.provider).toBe('apple_pay');
    expect(adapter.capabilities.requiresRedirect).toBe(false);
  });

  describe('verifySignature', () => {
    it('should return false without the signature header', () => {
      expect(adapter.verifySignature(Buffer.from('b'), {}, 's')).toBe(false);
    });

    it('should return true for a valid hex hmac', () => {
      const body = Buffer.from('{"x":1}');
      const sig = crypto.createHmac('sha256', 'sec').update(body).digest('hex');
      expect(adapter.verifySignature(body, { 'x-apple-pay-signature': sig }, 'sec')).toBe(true);
    });

    it('should return false for a wrong signature', () => {
      expect(adapter.verifySignature(Buffer.from('b'), { 'x-apple-pay-signature': 'aa' }, 's')).toBe(false);
    });

    it('should return false on malformed hex / length mismatch', () => {
      const long = crypto.randomBytes(128).toString('hex');
      expect(adapter.verifySignature(Buffer.from('b'), { 'x-apple-pay-signature': long }, 's')).toBe(false);
      expect(adapter.verifySignature(Buffer.from('b'), { 'x-apple-pay-signature': 'zz' }, 's')).toBe(false);
    });
  });

  describe('normalize', () => {
    it('should return null without externalTransactionId', () => {
      expect(adapter.normalize({ notificationType: 'PAYMENT_SUCCESS', payment: {} })).toBeNull();
    });

    it.each([
      ['PAYMENT_SUCCESS', 'payment_succeeded'],
      ['PAYMENT_FAILURE', 'payment_failed'],
      ['REFUND_SUCCESS', 'refund_completed'],
    ])('should map %s to %s', (notificationType, expected) => {
      const event = adapter.normalize({ notificationType, payment: { externalTransactionId: 'tx-1' } });
      expect(event?.type).toBe(expected);
      expect(event?.externalTransactionId).toBe('tx-1');
      if (expected === 'payment_failed') expect(event?.errorCode).toBe('apple_pay_failure');
    });

    it('should return null for unmapped notification types', () => {
      expect(adapter.normalize({ notificationType: 'OTHER', payment: { externalTransactionId: 't' } })).toBeNull();
    });
  });

  describe('initiatePayment', () => {
    it('should fail fast without a payment method token', async () => {
      const res = await adapter.initiatePayment({ ...request, paymentMethodToken: undefined }, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('missing_apple_pay_token');
      expect(res.status).toBe('failed');
    });

    it('should report captured on a succeeded payment intent', async () => {
      const mock = mockFetch(jsonResponse({ id: 'pi_1', status: 'succeeded' }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(true);
      expect(res.status).toBe('captured');
      expect(res.externalTransactionId).toBe('pi_1');
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('amount')).toBe('1500');
      expect(body.get('receipt_email')).toBe('buyer@example.com');
      expect(body.get('payment_method')).toBe('pm_apple_pay_1');
    });

    it('should report authorized on a non-succeeded status and omit receipt_email', async () => {
      const mock = mockFetch(jsonResponse({ id: 'pi_2', status: 'requires_capture' }));
      const res = await adapter.initiatePayment({ ...request, customerEmail: undefined }, config);
      expect(res.status).toBe('authorized');
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('receipt_email')).toBeNull();
    });

    it('should map stripe error fields on failure', async () => {
      mockFetch(jsonResponse({ id: 'pi_e', error: { code: 'card_declined', message: 'no' } }, { ok: false, status: 402 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.success).toBe(false);
      expect(res.errorCode).toBe('card_declined');
      expect(res.errorMessage).toBe('no');
    });

    it('should fall back to generic error fields', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.initiatePayment(request, config);
      expect(res.errorCode).toBe('apple_pay_error');
      expect(res.errorMessage).toBe('Apple Pay payment failed');
    });
  });

  describe('capturePayment', () => {
    it('should send amount_to_capture when provided', async () => {
      const mock = mockFetch(jsonResponse({}));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1', amountCents: 500 }, config);
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('amount_to_capture')).toBe('500');
      expect(res.success).toBe(true);
    });

    it('should omit amount_to_capture when absent', async () => {
      const mock = mockFetch(jsonResponse({}));
      await adapter.capturePayment({ externalTransactionId: 'pi_1' }, config);
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('amount_to_capture')).toBeNull();
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ error: { code: 'cap_err', message: 'no' } }, { ok: false, status: 400 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1' }, config);
      expect(res.errorCode).toBe('cap_err');
      expect(res.errorMessage).toBe('no');
    });

    it('should fall back to generic capture error fields', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1' }, config);
      expect(res.errorCode).toBe('apple_pay_capture_error');
      expect(res.errorMessage).toBe('Capture failed');
    });
  });

  describe('voidPayment', () => {
    it('should send the provided cancellation reason', async () => {
      const mock = mockFetch(jsonResponse({}));
      const res = await adapter.voidPayment({ externalTransactionId: 'pi_1', reason: 'fraud' }, config);
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('cancellation_reason')).toBe('fraud');
      expect(res.success).toBe(true);
    });

    it('should default the cancellation reason', async () => {
      const mock = mockFetch(jsonResponse({}));
      await adapter.voidPayment({ externalTransactionId: 'pi_1' }, config);
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('cancellation_reason')).toBe('requested_by_customer');
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ error: { code: 'void_err', message: 'no' } }, { ok: false, status: 400 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'pi_1' }, config);
      expect(res.errorCode).toBe('void_err');
      expect(res.errorMessage).toBe('no');
    });

    it('should fall back to generic void error fields', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.voidPayment({ externalTransactionId: 'pi_1' }, config);
      expect(res.errorCode).toBe('apple_pay_void_error');
      expect(res.errorMessage).toBe('Void failed');
    });
  });

  describe('refundPayment', () => {
    it('should return the refund id and forward the reason', async () => {
      const mock = mockFetch(jsonResponse({ id: 're_1' }));
      const res = await adapter.refundPayment(
        { externalTransactionId: 'pi_1', amountCents: 300, currency: 'usd', reason: 'requested_by_customer' },
        config,
      );
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('amount')).toBe('300');
      expect(body.get('reason')).toBe('requested_by_customer');
      expect(res.success).toBe(true);
      expect(res.externalRefundId).toBe('re_1');
    });

    it('should omit reason when absent', async () => {
      const mock = mockFetch(jsonResponse({ id: 're_2' }));
      await adapter.refundPayment({ externalTransactionId: 'pi_1', amountCents: 1, currency: 'usd' }, config);
      const body = (mock.mock.calls[0] as [string, { body: string; headers?: Record<string, string> }])[1]
        .body as unknown as URLSearchParams;
      expect(body.get('reason')).toBeNull();
    });

    it('should map failure responses', async () => {
      mockFetch(jsonResponse({ error: { code: 'ref_err', message: 'no' } }, { ok: false, status: 400 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'pi_1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorCode).toBe('ref_err');
      expect(res.errorMessage).toBe('no');
    });

    it('should fall back to generic refund error fields', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 500 }));
      const res = await adapter.refundPayment({ externalTransactionId: 'pi_1', amountCents: 1, currency: 'usd' }, config);
      expect(res.errorCode).toBe('apple_pay_refund_error');
      expect(res.errorMessage).toBe('Refund failed');
    });
  });

  describe('checkHealth', () => {
    it('should be healthy when the stripe balance call succeeds', async () => {
      mockFetch(jsonResponse({}, { status: 200 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(true);
      expect(res.message).toBeUndefined();
    });

    it('should be unhealthy on a non-ok status', async () => {
      mockFetch(jsonResponse({}, { ok: false, status: 401 }));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('Stripe (Apple Pay) API returned 401');
    });

    it('should be unhealthy on fetch throw', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(new Error('dns'));
      const res = await adapter.checkHealth(config);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('dns');
    });

    it('should fall back to a generic message for non-Error throws', async () => {
      (global as Record<string, unknown>).fetch = jest.fn().mockRejectedValue(null);
      const res = await adapter.checkHealth(config);
      expect(res.message).toBe('Apple Pay health check failed');
    });
  });
});
