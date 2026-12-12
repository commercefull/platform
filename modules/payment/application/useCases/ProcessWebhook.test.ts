import { emitMock } from '../../tests/testUtils';
import { ProcessWebhookUseCase } from './ProcessWebhook';
import { InvalidWebhookSignatureError } from '../../domain/errors/PaymentErrors';

const mockPaymentRepo = {
  findByProviderTransactionId: jest.fn().mockResolvedValue({
    transactionId: 't1',
    orderId: 'o1',
    amount: 100,
  }),
  updateStatus: jest.fn().mockResolvedValue(undefined),
  findRefundByProviderRefundId: jest.fn().mockResolvedValue(null),
  updateRefundStatus: jest.fn().mockResolvedValue(undefined),
  createDispute: jest.fn().mockResolvedValue(undefined),
};

describe('ProcessWebhookUseCase', () => {
  let useCase: ProcessWebhookUseCase;

  beforeEach(() => {
    emitMock.mockClear();
    jest.clearAllMocks();
    useCase = new ProcessWebhookUseCase(mockPaymentRepo as unknown as ConstructorParameters<typeof ProcessWebhookUseCase>[0], {});
  });

  it('should process payment completed webhook', async () => {
    const result = await useCase.execute({
      provider: 'stripe',
      eventType: 'payment_intent.succeeded',
      payload: { data: { object: { id: 'pi_1' } } },
    });

    expect(result.processed).toBe(true);
    expect(result.action).toBe('payment_completed');
    expect(result.transactionId).toBe('t1');
  });

  it('should process payment failed webhook', async () => {
    const result = await useCase.execute({
      provider: 'stripe',
      eventType: 'payment_intent.payment_failed',
      payload: { data: { object: { id: 'pi_1' } } },
    });

    expect(result.processed).toBe(true);
    expect(result.action).toBe('payment_failed');
  });

  it('should throw InvalidWebhookSignatureError for bad signature', async () => {
    await expect(
      useCase.execute({
        provider: 'stripe',
        eventType: 'payment_intent.succeeded',
        payload: {},
        signature: 'bad_sig',
      }),
    ).rejects.toThrow(InvalidWebhookSignatureError);
  });

  it('should handle unknown event type', async () => {
    const result = await useCase.execute({
      provider: 'stripe',
      eventType: 'unknown.event',
      payload: {},
    });

    expect(result.processed).toBe(true);
    expect(result.action).toBeUndefined();
  });

  describe('extended coverage', () => {
    const base = { provider: 'stripe' as const };

    it('should accept a valid signature when a secret exists for the provider', async () => {
      const uc = new ProcessWebhookUseCase(mockPaymentRepo as never, { stripe: 'whsec' });
      const result = await uc.execute({
        ...base,
        eventType: 'payment_intent.succeeded',
        signature: 'sig',
        payload: { data: { object: { id: 'pi_1' } } },
      });
      expect(result.processed).toBe(true);
    });

    it('should return the provider transaction id when no matching transaction exists', async () => {
      mockPaymentRepo.findByProviderTransactionId.mockResolvedValueOnce(null);
      const result = await useCase.execute({
        ...base,
        eventType: 'payment_intent.succeeded',
        payload: { data: { object: { id: 'pi_x' } } },
      });
      expect(result.transactionId).toBe('pi_x');
      expect(mockPaymentRepo.updateStatus).not.toHaveBeenCalled();
    });

    it('should fall back to payload.id for stripe when data.object is absent', async () => {
      mockPaymentRepo.findByProviderTransactionId.mockResolvedValueOnce(null);
      const result = await useCase.execute({ ...base, eventType: 'payment_intent.succeeded', payload: { id: 'pi_top' } });
      expect(result.transactionId).toBe('pi_top');
    });

    it('should extract the resource id for paypal events', async () => {
      mockPaymentRepo.findByProviderTransactionId.mockResolvedValueOnce(null);
      const result = await useCase.execute({
        provider: 'paypal',
        eventType: 'PAYMENT.CAPTURE.COMPLETED',
        payload: { resource: { id: 'pp_1' } },
      });
      expect(result.action).toBe('payment_completed');
      expect(result.transactionId).toBe('pp_1');
    });

    it('should extract transactionId field for unknown providers', async () => {
      mockPaymentRepo.findByProviderTransactionId.mockResolvedValueOnce(null);
      const result = await useCase.execute({
        provider: 'braintree',
        eventType: 'payment_intent.succeeded',
        payload: { transactionId: 'bt_1' },
      });
      expect(result.transactionId).toBe('bt_1');
    });

    it('should record the failure reason from last_payment_error', async () => {
      await useCase.execute({
        ...base,
        eventType: 'payment_intent.payment_failed',
        payload: { data: { object: { id: 'pi_1' } }, last_payment_error: { message: 'insufficient' } },
      });
      expect(mockPaymentRepo.updateStatus).toHaveBeenCalledWith('t1', 'failed', { failureReason: 'insufficient' });
      expect(emitMock).toHaveBeenCalledWith('payment.failed', expect.objectContaining({ reason: 'insufficient' }));
    });

    it('should default the failure reason when last_payment_error is absent', async () => {
      await useCase.execute({ ...base, eventType: 'payment_intent.payment_failed', payload: { data: { object: { id: 'pi_1' } } } });
      expect(mockPaymentRepo.updateStatus).toHaveBeenCalledWith('t1', 'failed', { failureReason: 'Payment failed' });
    });

    it('should return the provider id when no transaction matches a failed payment', async () => {
      mockPaymentRepo.findByProviderTransactionId.mockResolvedValueOnce(null);
      const result = await useCase.execute({
        ...base,
        eventType: 'payment_intent.payment_failed',
        payload: { data: { object: { id: 'pi_y' } } },
      });
      expect(result.transactionId).toBe('pi_y');
    });

    it('should complete a matching refund and emit payment.refunded', async () => {
      mockPaymentRepo.findRefundByProviderRefundId.mockResolvedValueOnce({ refundId: 'r1', transactionId: 't1', amountCents: 500 });
      const result = await useCase.execute({ ...base, eventType: 'charge.refunded', payload: { data: { object: { id: 're_1' } } } });
      expect(result.action).toBe('refund_completed');
      expect(result.transactionId).toBe('t1');
      expect(mockPaymentRepo.updateRefundStatus).toHaveBeenCalledWith('r1', 'completed');
      expect(emitMock).toHaveBeenCalledWith('payment.refunded', expect.objectContaining({ refundId: 'r1' }));
    });

    it('should return the provider refund id when no refund matches', async () => {
      const result = await useCase.execute({
        provider: 'paypal',
        eventType: 'PAYMENT.CAPTURE.REFUNDED',
        payload: { resource: { id: 're_pp' } },
      });
      expect(result.transactionId).toBe('re_pp');
      expect(mockPaymentRepo.updateRefundStatus).not.toHaveBeenCalled();
    });

    it('should create a dispute and emit payment.disputed', async () => {
      const result = await useCase.execute({
        ...base,
        eventType: 'charge.dispute.created',
        payload: { data: { object: { id: 'dp_1' } }, id: 'dp_1', amountCents: 999, reason: 'fraudulent' },
      });
      expect(result.action).toBe('dispute_created');
      expect(mockPaymentRepo.createDispute).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'stripe', providerDisputeId: 'dp_1', status: 'open' }),
      );
      expect(emitMock).toHaveBeenCalledWith('payment.disputed', expect.objectContaining({ provider: 'stripe' }));
    });

    it('should handle subscription.updated without a transaction lookup', async () => {
      const result = await useCase.execute({ ...base, eventType: 'customer.subscription.updated', payload: {} });
      expect(result.action).toBe('subscription_updated');
      expect(result.transactionId).toBeUndefined();
    });
  });
});
