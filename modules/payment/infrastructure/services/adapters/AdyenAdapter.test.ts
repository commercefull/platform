import * as crypto from 'crypto';
import { AdyenAdapter } from './AdyenAdapter';

describe('AdyenAdapter', () => {
  let adapter: AdyenAdapter;

  beforeEach(() => {
    adapter = new AdyenAdapter();
  });

  it('should have provider "adyen"', () => {
    expect(adapter.provider).toBe('adyen');
  });

  it('should verify signature via X-Webhook-Signature header', () => {
    const secret = 'test_secret';
    const body = Buffer.from('{"test":true}');
    const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');

    const result = adapter.verifySignature(body, { 'x-webhook-signature': sig }, secret);
    expect(result).toBe(true);
  });

  it('should return false when no signature header and invalid body', () => {
    const result = adapter.verifySignature(Buffer.from('not json'), {}, 'secret');
    expect(result).toBe(false);
  });

  it('should normalize successful payment event', () => {
    const result = adapter.normalize({
      notificationItems: [
        {
          NotificationRequestItem: {
            pspReference: 'PSP_123',
            eventCode: 'AUTHORISATION',
            success: 'true',
            amount: { value: 5000, currency: 'USD' },
          },
        },
      ],
    });

    expect(result).not.toBeNull();
    expect(result?.externalTransactionId).toBe('PSP_123');
  });

  it('should return null for empty notification', () => {
    const result = adapter.normalize({ notificationItems: [] });
    expect(result).toBeNull();
  });

  describe('payload-embedded HMAC', () => {
    const secret = crypto.randomBytes(32).toString('hex');

    function item(overrides: Record<string, unknown> = {}): Record<string, unknown> {
      return {
        pspReference: 'PSP_1',
        merchantAccountCode: 'm',
        merchantReference: 'r',
        eventCode: 'AUTHORISATION',
        success: 'true',
        amountCents: { value: '100', currency: 'USD' },
        ...overrides,
      };
    }

    function signingString(i: Record<string, unknown>): string {
      const amt = i.amountCents as Record<string, unknown>;
      return [i.pspReference, '', i.merchantAccountCode, i.merchantReference, String(amt.value), amt.currency, i.eventCode, i.success].join(
        ':',
      );
    }

    function bodyWithHmac(i: Record<string, unknown>, sig: string): Buffer {
      i.additionalData = { hmacSignature: sig };
      return Buffer.from(JSON.stringify({ notificationItems: [{ NotificationRequestItem: i }] }));
    }

    it('should verify a valid payload hmacSignature', () => {
      const i = item();
      const sig = crypto.createHmac('sha256', Buffer.from(secret, 'hex')).update(signingString(i), 'utf8').digest('base64');
      expect(adapter.verifySignature(bodyWithHmac(i, sig), {}, secret)).toBe(true);
    });

    it('should reject a wrong payload signature', () => {
      expect(adapter.verifySignature(bodyWithHmac(item(), 'bogus'), {}, secret)).toBe(false);
    });

    it('should return false when additionalData has no hmacSignature', () => {
      const i = item();
      i.additionalData = {};
      const body = Buffer.from(JSON.stringify({ notificationItems: [{ NotificationRequestItem: i }] }));
      expect(adapter.verifySignature(body, {}, secret)).toBe(false);
    });

    it('should return false when notificationItems is empty', () => {
      expect(adapter.verifySignature(Buffer.from('{"notificationItems":[]}'), {}, secret)).toBe(false);
    });

    it('should return false on malformed JSON', () => {
      expect(adapter.verifySignature(Buffer.from('nope'), {}, secret)).toBe(false);
    });

    it('should prefer the header signature over the payload hmac', () => {
      const sig = crypto.createHmac('sha256', secret).update(Buffer.from('x')).digest('hex');
      expect(adapter.verifySignature(Buffer.from('x'), { 'x-webhook-signature': sig }, secret)).toBe(true);
      expect(adapter.verifySignature(Buffer.from('x'), { 'x-webhook-signature': 'badhexlen' }, secret)).toBe(false);
    });
  });

  describe('normalize variants', () => {
    function payload(item: Record<string, unknown>) {
      return { notificationItems: [{ NotificationRequestItem: item }] };
    }

    it('should map CAPTURE + success to payment_succeeded', () => {
      const event = adapter.normalize(payload({ pspReference: 'p', eventCode: 'CAPTURE', success: 'true' }));
      expect(event?.type).toBe('payment_succeeded');
    });

    it('should map failed AUTHORISATION to payment_failed with reason', () => {
      const event = adapter.normalize(payload({ pspReference: 'p', eventCode: 'AUTHORISATION', success: 'false', reason: 'Refused' }));
      expect(event?.type).toBe('payment_failed');
      expect(event?.errorCode).toBe('Refused');
      expect(event?.errorMessage).toBe('Refused');
    });

    it('should fall back to default error fields on failed authorisation', () => {
      const event = adapter.normalize(payload({ pspReference: 'p', eventCode: 'AUTHORISATION', success: 'false' }));
      expect(event?.errorCode).toBe('authorisation_failed');
      expect(event?.errorMessage).toBe('Authorisation failed');
    });

    it('should map REFUND + success to refund_completed', () => {
      const event = adapter.normalize(payload({ pspReference: 'p', eventCode: 'REFUND', success: 'true' }));
      expect(event?.type).toBe('refund_completed');
    });

    it('should treat boolean success true as truthy', () => {
      const event = adapter.normalize(payload({ pspReference: 'p', eventCode: 'CAPTURE', success: true }));
      expect(event?.type).toBe('payment_succeeded');
    });

    it('should return null for REFUND with success false', () => {
      expect(adapter.normalize(payload({ pspReference: 'p', eventCode: 'REFUND', success: 'false' }))).toBeNull();
    });

    it('should return null for unknown event codes', () => {
      expect(adapter.normalize(payload({ pspReference: 'p', eventCode: 'OTHER', success: 'true' }))).toBeNull();
    });

    it('should return null when pspReference is missing', () => {
      expect(adapter.normalize(payload({ eventCode: 'CAPTURE', success: 'true' }))).toBeNull();
    });

    it('should return null when the NotificationRequestItem is absent', () => {
      expect(adapter.normalize({ notificationItems: [{}] })).toBeNull();
      expect(adapter.normalize({})).toBeNull();
    });
  });
});
