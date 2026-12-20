import { createCheckoutRepository, createCheckoutSession } from '../../tests/testUtils';
import { ManageCheckoutSessionUseCase } from './ManageCheckoutSession';

describe('ManageCheckoutSessionUseCase', () => {
  it('should look up a checkout session by id', async () => {
    const checkoutRepo = createCheckoutRepository();
    const session = createCheckoutSession({ id: 'ck-9' });
    checkoutRepo.findById.mockResolvedValue(session);

    const result = await new ManageCheckoutSessionUseCase(checkoutRepo).findById('ck-9');

    expect(result).toBe(session);
    expect(checkoutRepo.findById).toHaveBeenCalledWith('ck-9');
  });

  it('should save the session through the repository', async () => {
    const checkoutRepo = createCheckoutRepository();
    const session = createCheckoutSession();
    checkoutRepo.save.mockResolvedValue(session);

    const result = await new ManageCheckoutSessionUseCase(checkoutRepo).save(session);

    expect(result).toBe(session);
    expect(checkoutRepo.save).toHaveBeenCalledWith(session);
  });

  it('should return the available payment methods', async () => {
    const checkoutRepo = createCheckoutRepository();
    const methods = [
      { id: 'pm-1', name: 'Card', type: 'credit_card', isDefault: true },
      { id: 'pm-2', name: 'PayPal', type: 'paypal', isDefault: false },
    ] as const;
    checkoutRepo.getAvailablePaymentMethods.mockResolvedValue([...methods]);

    const result = await new ManageCheckoutSessionUseCase(checkoutRepo).getAvailablePaymentMethods();

    expect(result).toHaveLength(2);
    expect(checkoutRepo.getAvailablePaymentMethods).toHaveBeenCalled();
  });
});
