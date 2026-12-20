import { createBasket, createBasketItem, createBasketRepository, createDiscountQuotePort } from '../../tests/testUtils';
import { ApplyCouponAdminOverrideUseCase, type CouponOverrideLookupPort } from './ApplyCouponAdminOverride';
import { BasketNotFoundError } from '../../domain/errors/BasketErrors';

const couponLookup = (coupon: { type: string; discountValue: number } | null = null): jest.Mocked<CouponOverrideLookupPort> => {
  const port: jest.Mocked<CouponOverrideLookupPort> = { findActiveCoupon: jest.fn() };
  port.findActiveCoupon.mockResolvedValue(coupon);
  return port;
};

describe('ApplyCouponAdminOverrideUseCase', () => {
  it('should apply the discount returned by the validation port when valid', async () => {
    const basket = createBasket({ items: [createBasketItem({ quantity: 2 })] });
    const repository = createBasketRepository(basket);
    const discountQuotePort = createDiscountQuotePort({
      valid: true,
      discount: { code: 'SAVE20', type: 'percentage', value: 20, discountAmountCents: 2000 },
    });
    const useCase = new ApplyCouponAdminOverrideUseCase(repository, discountQuotePort, couponLookup());

    const result = await useCase.execute('basket-1', 'SAVE20');

    expect(result.coupon?.couponCode).toBe('SAVE20');
    expect(result.coupon?.discountType).toBe('percentage');
    expect(result.coupon?.discountValue).toBe(20);
    expect(result.discountAmountCents).toBe(2000); // 20% of 10000 (2 x 5000)
    expect(repository.save).toHaveBeenCalledWith(basket);
  });

  it('should map a fixed_amount validation discount to the fixed discount type', async () => {
    const basket = createBasket({ items: [createBasketItem()] });
    const repository = createBasketRepository(basket);
    const discountQuotePort = createDiscountQuotePort({
      valid: true,
      discount: { code: 'FLAT5', type: 'fixed_amount', value: 500, discountAmountCents: 500 },
    });
    const useCase = new ApplyCouponAdminOverrideUseCase(repository, discountQuotePort, couponLookup());

    const result = await useCase.execute('basket-1', 'FLAT5');

    expect(result.coupon?.discountType).toBe('fixed');
    expect(result.coupon?.discountValue).toBe(500);
    expect(result.discountAmountCents).toBe(500);
  });

  it('should fall back to the coupon lookup when the validation port throws', async () => {
    const basket = createBasket({ items: [createBasketItem()] });
    const repository = createBasketRepository(basket);
    const discountQuotePort = createDiscountQuotePort();
    discountQuotePort.validateDiscount.mockRejectedValue(new Error('promotion service down'));
    const lookup = couponLookup({ type: 'fixedAmount', discountValue: 300 });
    const useCase = new ApplyCouponAdminOverrideUseCase(repository, discountQuotePort, lookup);

    const result = await useCase.execute('basket-1', 'FLAT3');

    expect(lookup.findActiveCoupon).toHaveBeenCalledWith('FLAT3');
    expect(result.coupon?.discountType).toBe('fixed');
    expect(result.coupon?.discountValue).toBe(300);
  });

  it('should apply a default 10% discount when no coupon can be resolved', async () => {
    const basket = createBasket({ items: [createBasketItem()] });
    const repository = createBasketRepository(basket);
    const discountQuotePort = createDiscountQuotePort({ valid: false });
    const useCase = new ApplyCouponAdminOverrideUseCase(repository, discountQuotePort, couponLookup());

    const result = await useCase.execute('basket-1', 'UNKNOWN');

    expect(result.coupon?.discountType).toBe('percentage');
    expect(result.coupon?.discountValue).toBe(10);
    expect(result.discountAmountCents).toBe(500); // 10% of 5000
  });

  it('should throw BasketNotFoundError when the basket does not exist', async () => {
    const repository = createBasketRepository(null);
    const discountQuotePort = createDiscountQuotePort();
    const useCase = new ApplyCouponAdminOverrideUseCase(repository, discountQuotePort, couponLookup());

    await expect(useCase.execute('missing', 'SAVE10')).rejects.toThrow(BasketNotFoundError);
    expect(discountQuotePort.validateDiscount).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });
});
