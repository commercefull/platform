import '../../tests/testUtils';
import { createCoupon, createCouponRepository } from '../../tests/testUtils';
import { ManageCouponsUseCase } from './ManageCoupons';

describe('ManageCouponsUseCase', () => {
  it('should look up coupons by id and code', async () => {
    const coupon = createCoupon({ code: 'SAVE10' });
    const repository = createCouponRepository(coupon);
    const useCase = new ManageCouponsUseCase(repository);

    expect(await useCase.findById('coupon-1')).toBe(coupon);
    expect(repository.findById).toHaveBeenCalledWith('coupon-1');
    expect(await useCase.findByCode('SAVE10')).toBe(coupon);
    expect(repository.findByCode).toHaveBeenCalledWith('SAVE10');
  });

  it('should pass findAll arguments through to the repository', async () => {
    const repository = createCouponRepository();
    const useCase = new ManageCouponsUseCase(repository);
    const filters = { isActive: true } as never;
    const pagination = { limit: 10 } as never;

    await useCase.findAll(filters, pagination);

    expect(repository.findAll).toHaveBeenCalledWith(filters, pagination);
  });

  it('should list active coupons with a limit', async () => {
    const coupon = createCoupon();
    const repository = createCouponRepository(coupon);
    const useCase = new ManageCouponsUseCase(repository);

    const result = await useCase.getActiveCoupons(5);

    expect(result).toEqual([coupon]);
    expect(repository.getActiveCoupons).toHaveBeenCalledWith(5);
  });

  it('should return usage history for a coupon', async () => {
    const repository = createCouponRepository(createCoupon());
    repository.getUsageHistory.mockResolvedValue([{ usageId: 'u1' } as never]);
    const useCase = new ManageCouponsUseCase(repository);

    const result = await useCase.getUsageHistory('coupon-1', 20);

    expect(result).toHaveLength(1);
    expect(repository.getUsageHistory).toHaveBeenCalledWith('coupon-1', 20);
  });

  it('should delete a coupon by id', async () => {
    const repository = createCouponRepository();

    await new ManageCouponsUseCase(repository).delete('coupon-1');

    expect(repository.delete).toHaveBeenCalledWith('coupon-1');
  });
});
