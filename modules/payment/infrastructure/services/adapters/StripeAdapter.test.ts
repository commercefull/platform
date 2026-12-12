import * as crypto from 'crypto';
import { StripeAdapter } from './StripeAdapter';

describe('StripeAdapter', () => {
  let adapter: StripeAdapter;

  beforeEach(() => {
    adapter = new StripeAdapter();
  });

  it('should have provider "stripe"', () => {
    expect(adapter.provider).toBe('stripe');
  });

  it('should return false when no stripe-signature header', () => {
    const result = adapter.verifySignature(Buffer.from('body'), {}, 'secret');
    expect(result).toBe(false);
  });

  it('should return false when signature header missing t or v1', () => {
    const result = adapter.verifySignature(Buffer.from('body'), { 'stripe-signature': 't=123' }, 'secret');
    expect(result).toBe(false);
  });

  it('should verify valid signature', () => {
    const secret = 'whsec_test';
    const body = '{"type":"test"}';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signed = `${timestamp}.${body}`;
    const sig = crypto.createHmac('sha256', secret).update(signed).digest('hex');
    const header = `t=${timestamp},v1=${sig}`;

    const result = adapter.verifySignature(Buffer.from(body), { 'stripe-signature': header }, secret);
    expect(result).toBe(true);
  });

  it('should accept when any of multiple v1 signatures matches (secret rotation)', () => {
    const secret = 'whsec_new';
    const body = '{"type":"test"}';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signed = `${timestamp}.${body}`;
    const sig = crypto.createHmac('sha256', secret).update(signed).digest('hex');
    const staleSig = crypto.createHmac('sha256', 'whsec_old').update(signed).digest('hex');
    const header = `t=${timestamp},v1=${staleSig},v1=${sig},v0=ignored`;

    const result = adapter.verifySignature(Buffer.from(body), { 'stripe-signature': header }, secret);
    expect(result).toBe(true);
  });

  it('should reject a correctly signed but stale webhook (replay window)', () => {
    const secret = 'whsec_test';
    const body = '{"type":"test"}';
    const timestamp = String(Math.floor(Date.now() / 1000) - 3600);
    const signed = `${timestamp}.${body}`;
    const sig = crypto.createHmac('sha256', secret).update(signed).digest('hex');
    const header = `t=${timestamp},v1=${sig}`;

    const result = adapter.verifySignature(Buffer.from(body), { 'stripe-signature': header }, secret);
    expect(result).toBe(false);
  });

  it('should normalize payment_intent.succeeded event', () => {
    const result = adapter.normalize({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_123' } },
    });

    expect(result).not.toBeNull();
    expect(result?.type).toBe('payment_succeeded');
    expect(result?.externalTransactionId).toBe('pi_123');
  });

  it('should normalize payment_intent.payment_failed event', () => {
    const result = adapter.normalize({
      type: 'payment_intent.payment_failed',
      data: { object: { id: 'pi_456', last_payment_error: { code: 'card_declined', message: 'Card declined' } } },
    });

    expect(result).not.toBeNull();
    expect(result?.type).toBe('payment_failed');
    expect(result?.errorCode).toBe('card_declined');
    expect(result?.errorMessage).toBe('Card declined');
  });

  it('should return null for unknown event type', () => {
    const result = adapter.normalize({
      type: 'unknown.event',
      data: { object: { id: 'x' } },
    });

    expect(result).toBeNull();
  });

  it('should return null when no externalTransactionId', () => {
    const result = adapter.normalize({ type: 'payment_intent.succeeded', data: {} });
    expect(result).toBeNull();
  });

  describe('initiatePayment', () => {
    const config = { apiKey: 'sk_test_xxx', webhookSecret: 'whsec_xxx', testMode: true };
    const request = { orderId: 'order-1', amountCents: 48.18, currency: 'USD' };

    function lastRequestBody(): URLSearchParams {
      const call = jest.mocked(fetch).mock.calls[0];
      return call[1]?.body as URLSearchParams;
    }

    beforeEach(() => {
      global.fetch = jest.fn(async () => ({
        ok: true,
        json: async () => ({ id: 'pi_123', status: 'succeeded' }),
      })) as unknown as typeof fetch;
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should send cents as integer Stripe `amount` (BIZ-06)', async () => {
      await adapter.initiatePayment({ ...request, amountCents: 4818 }, config);

      const body = lastRequestBody();
      expect(body.get('amount')).toBe('4818');
      expect(body.get('amountCents')).toBeNull();
    });

    it('should send the delegated token as payment_method with confirm=true', async () => {
      await adapter.initiatePayment({ ...request, paymentMethodToken: 'spt_token_123' }, config);

      const body = lastRequestBody();
      expect(body.get('payment_method')).toBe('spt_token_123');
      expect(body.get('confirm')).toBe('true');
    });

    it('should not send payment_method or confirm for regular intents', async () => {
      await adapter.initiatePayment(request, config);

      const body = lastRequestBody();
      expect(body.get('payment_method')).toBeNull();
      expect(body.get('confirm')).toBeNull();
    });

    it('should map a succeeded response to captured', async () => {
      const result = await adapter.initiatePayment({ ...request, paymentMethodToken: 'spt_token_123' }, config);

      expect(result.success).toBe(true);
      expect(result.status).toBe('captured');
      expect(result.externalTransactionId).toBe('pi_123');
    });

    it('should map a Stripe error response to a failed result', async () => {
      global.fetch = jest.fn(async () => ({
        ok: false,
        json: async () => ({ error: { code: 'card_declined', message: 'Card declined' } }),
      })) as unknown as typeof fetch;

      const result = await adapter.initiatePayment({ ...request, paymentMethodToken: 'spt_bad' }, config);

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.errorCode).toBe('card_declined');
    });
  });

  describe('normalize', () => {
    it('should return null without an object id', () => {
      expect(adapter.normalize({ type: 'payment_intent.succeeded', data: { object: {} } })).toBeNull();
    });

    it.each([
      ['payment_intent.succeeded', 'payment_succeeded'],
      ['payment_intent.payment_failed', 'payment_failed'],
      ['charge.refunded', 'refund_completed'],
    ])('should map %s to %s', (type, expected) => {
      const event = adapter.normalize({ type, data: { object: { id: 'pi_1' } } });
      expect(event?.type).toBe(expected);
      expect(event?.externalTransactionId).toBe('pi_1');
    });

    it('should map last_payment_error fields on failed payments', () => {
      const event = adapter.normalize({
        type: 'payment_intent.payment_failed',
        data: { object: { id: 'pi_2', last_payment_error: { code: 'card_declined', message: 'No funds' } } },
      });
      expect(event?.errorCode).toBe('card_declined');
      expect(event?.errorMessage).toBe('No funds');
    });

    it('should fall back to default error fields when last_payment_error is absent', () => {
      const event = adapter.normalize({ type: 'payment_intent.payment_failed', data: { object: { id: 'pi_3' } } });
      expect(event?.errorCode).toBe('payment_failed');
      expect(event?.errorMessage).toBe('Payment failed');
    });

    it('should return null for unmapped event types', () => {
      expect(adapter.normalize({ type: 'customer.created', data: { object: { id: 'c_1' } } })).toBeNull();
    });
  });

  describe('HTTP operations', () => {
    const cfg = { apiKey: 'sk_test', webhookSecret: 'whsec', testMode: true };
    const req = { orderId: 'o-1', amountCents: 1000, currency: 'usd' };
    const jsonRes = (body: unknown, ok = true, status = 200) => ({ ok, status, json: () => Promise.resolve(body) }) as unknown as Response;
    const mockFetch = (r: Response) => {
      global.fetch = jest.fn(async () => r) as unknown as typeof fetch;
      return global.fetch as jest.Mock;
    };

    it('should report pending for non-authorized statuses and surface next_action url', async () => {
      mockFetch(jsonRes({ id: 'pi_1', status: 'requires_action', next_action: { url: 'https://3ds' } }));
      const res = await adapter.initiatePayment(req, cfg);
      expect(res.status).toBe('pending');
      expect(res.redirectUrl).toBe('https://3ds');
    });

    it('should report authorized for requires_capture', async () => {
      mockFetch(jsonRes({ id: 'pi_2', status: 'requires_capture' }));
      const res = await adapter.initiatePayment(req, cfg);
      expect(res.status).toBe('authorized');
    });

    it('should fall back to generic error fields on initiate failure', async () => {
      mockFetch(jsonRes({}, false, 500));
      const res = await adapter.initiatePayment(req, cfg);
      expect(res.errorCode).toBe('stripe_error');
      expect(res.errorMessage).toBe('Stripe API error');
    });

    it('should capture with amount_to_capture', async () => {
      const m = mockFetch(jsonRes({}));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1', amountCents: 300 }, cfg);
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('amount_to_capture')).toBe('300');
      expect(res.success).toBe(true);
    });

    it('should capture without amount_to_capture when absent', async () => {
      const m = mockFetch(jsonRes({}));
      await adapter.capturePayment({ externalTransactionId: 'pi_1' }, cfg);
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('amount_to_capture')).toBeNull();
    });

    it('should map capture failures', async () => {
      mockFetch(jsonRes({ error: { code: 'exp', message: 'gone' } }, false, 400));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1' }, cfg);
      expect(res.errorCode).toBe('exp');
      expect(res.errorMessage).toBe('gone');
    });

    it('should fall back to generic capture error fields', async () => {
      mockFetch(jsonRes({}, false, 500));
      const res = await adapter.capturePayment({ externalTransactionId: 'pi_1' }, cfg);
      expect(res.errorMessage).toBe('Capture failed');
    });

    it('should void with the provided cancellation reason', async () => {
      const m = mockFetch(jsonRes({}));
      const res = await adapter.voidPayment({ externalTransactionId: 'pi_1', reason: 'fraudulent' }, cfg);
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('cancellation_reason')).toBe('fraudulent');
      expect(res.success).toBe(true);
    });

    it('should default the void cancellation reason', async () => {
      const m = mockFetch(jsonRes({}));
      await adapter.voidPayment({ externalTransactionId: 'pi_1' }, cfg);
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('cancellation_reason')).toBe('requested_by_customer');
    });

    it('should map void failures', async () => {
      mockFetch(jsonRes({ error: { code: 'v', message: 'no' } }, false, 400));
      const res = await adapter.voidPayment({ externalTransactionId: 'pi_1' }, cfg);
      expect(res.errorCode).toBe('v');
    });

    it('should refund with reason and return the refund id', async () => {
      const m = mockFetch(jsonRes({ id: 're_1' }));
      const res = await adapter.refundPayment(
        { externalTransactionId: 'pi_1', amountCents: 200, currency: 'usd', reason: 'duplicate' },
        cfg,
      );
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('reason')).toBe('duplicate');
      expect(body.get('amount')).toBe('200');
      expect(res.externalRefundId).toBe('re_1');
    });

    it('should omit reason when absent', async () => {
      const m = mockFetch(jsonRes({ id: 're_2' }));
      await adapter.refundPayment({ externalTransactionId: 'pi_1', amountCents: 1, currency: 'usd' }, cfg);
      const body = (m.mock.calls[0] as [string, { body?: string; headers?: Record<string, string> }])[1].body as unknown as URLSearchParams;
      expect(body.get('reason')).toBeNull();
    });

    it('should map refund failures', async () => {
      mockFetch(jsonRes({ error: { code: 'r', message: 'no' } }, false, 400));
      const res = await adapter.refundPayment({ externalTransactionId: 'pi_1', amountCents: 1, currency: 'usd' }, cfg);
      expect(res.errorCode).toBe('r');
    });

    it.each([200, 500])('checkHealth should reflect res.ok for status %s', async status => {
      mockFetch(jsonRes({}, status === 200, status));
      const res = await adapter.checkHealth(cfg);
      expect(res.healthy).toBe(status === 200);
      expect(res.message).toBe(status === 200 ? undefined : `Stripe API returned ${status}`);
    });

    it('checkHealth should be unhealthy on fetch throw', async () => {
      global.fetch = jest.fn(async () => {
        throw new Error('dns');
      }) as unknown as typeof fetch;
      const res = await adapter.checkHealth(cfg);
      expect(res.healthy).toBe(false);
      expect(res.message).toBe('dns');
    });

    it('checkHealth should fall back to a generic message for non-Error throws', async () => {
      global.fetch = jest.fn(async () => {
        throw 'string';
      }) as unknown as typeof fetch;
      const res = await adapter.checkHealth(cfg);
      expect(res.message).toBe('Stripe health check failed');
    });
  });
});
