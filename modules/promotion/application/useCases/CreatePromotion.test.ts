import '../../tests/testUtils';
import { CreatePromotionUseCase, CreatePromotionCommand } from './CreatePromotion';
import { PromotionCodeAlreadyExistsError, PromotionValidationError } from '../../domain/errors/PromotionErrors';
import { createPromotionRepository, createCouponRepository, createPromotion, createPromotionCoupon } from '../../tests/testUtils';

describe('CreatePromotionUseCase', () => {
  const promotionRepository = createPromotionRepository();
  const couponRepository = createCouponRepository();
  const useCase = new CreatePromotionUseCase(promotionRepository, couponRepository);

  beforeEach(() => {
    jest.clearAllMocks();
    promotionRepository.findById.mockResolvedValue(null);
    promotionRepository.create.mockResolvedValue(createPromotion());
    couponRepository.findByCode.mockResolvedValue(null);
  });

  it('should create an active promotion with a percentage action', async () => {
    const result = await useCase.execute(new CreatePromotionCommand({ name: 'Summer Sale', type: 'percentage', value: 10 }));

    expect(result.promotionId).toBe('promo-1');
    expect(result.status).toBe('active');
    expect(promotionRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Summer Sale',
        status: 'active',
        scope: 'cart',
        actions: [{ type: 'discountByPercentage', value: 10 }],
      }),
    );
  });

  it('should create a scheduled promotion when the start date is in the future', async () => {
    promotionRepository.create.mockResolvedValue(createPromotion({ status: 'scheduled' }));

    await useCase.execute(
      new CreatePromotionCommand({ name: 'Future Sale', type: 'fixed_amount', value: 20, startsAt: new Date('2999-01-01') }),
    );

    expect(promotionRepository.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'scheduled' }));
  });

  it('should map fixed_amount to discountByAmount and free_shipping to discountShipping', async () => {
    await useCase.execute(new CreatePromotionCommand({ name: 'Fixed', type: 'fixed_amount', value: 5 }));
    expect(promotionRepository.create).toHaveBeenCalledWith(expect.objectContaining({ actions: [{ type: 'discountByAmount', value: 5 }] }));

    await useCase.execute(new CreatePromotionCommand({ name: 'Shipping', type: 'free_shipping', value: 0 }));
    expect(promotionRepository.create).toHaveBeenCalledWith(expect.objectContaining({ actions: [{ type: 'discountShipping', value: 0 }] }));
  });

  it('should throw PromotionValidationError when the name is empty', async () => {
    await expect(useCase.execute(new CreatePromotionCommand({ name: '', type: 'percentage', value: 10 }))).rejects.toThrow(
      PromotionValidationError,
    );
    expect(promotionRepository.create).not.toHaveBeenCalled();
  });

  it('should throw PromotionValidationError when the value is negative', async () => {
    await expect(useCase.execute(new CreatePromotionCommand({ name: 'Sale', type: 'percentage', value: -10 }))).rejects.toThrow(
      PromotionValidationError,
    );
    expect(promotionRepository.create).not.toHaveBeenCalled();
  });

  it('should throw PromotionCodeAlreadyExistsError when the code is taken', async () => {
    couponRepository.findByCode.mockResolvedValue(createPromotionCoupon({ code: 'EXISTING' }));

    await expect(
      useCase.execute(new CreatePromotionCommand({ name: 'Sale', type: 'percentage', value: 10, code: 'EXISTING' })),
    ).rejects.toThrow(PromotionCodeAlreadyExistsError);
    expect(promotionRepository.create).not.toHaveBeenCalled();
  });

  it('should persist a linked coupon when a code is provided', async () => {
    await useCase.execute(new CreatePromotionCommand({ name: 'Sale', type: 'percentage', value: 10, code: 'NEW-CODE' }));

    expect(couponRepository.findByCode).toHaveBeenCalledWith('NEW-CODE');
    expect(couponRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'NEW-CODE', promotionId: 'promo-1' }),
    );
  });

  it('should skip the duplicate check when no code is provided', async () => {
    await useCase.execute(new CreatePromotionCommand({ name: 'Sale', type: 'percentage', value: 10 }));

    expect(couponRepository.findByCode).not.toHaveBeenCalled();
    expect(couponRepository.create).not.toHaveBeenCalled();
  });
});
