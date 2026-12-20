import '../../tests/testUtils';
import { createProductDiscount, lazyMock } from '../../tests/testUtils';
import {
  ManagePromotionTargetsUseCase,
  type ProductDiscountPort,
  type PromotionCartPort,
  type PromotionCategoryPort,
} from './ManagePromotionTargets';

describe('ManagePromotionTargetsUseCase', () => {
  let carts: jest.Mocked<PromotionCartPort>;
  let categories: jest.Mocked<PromotionCategoryPort>;
  let discounts: jest.Mocked<ProductDiscountPort>;
  let useCase: ManagePromotionTargetsUseCase;

  beforeEach(() => {
    carts = lazyMock<PromotionCartPort>();
    categories = lazyMock<PromotionCategoryPort>();
    discounts = lazyMock<ProductDiscountPort>();
    useCase = new ManagePromotionTargetsUseCase(carts, categories, discounts);
  });

  it('should delegate cart promotion CRUD', async () => {
    const record = { promotionCartId: 'pc-1' };
    carts.create.mockResolvedValue(record as never);
    carts.update.mockResolvedValue(record as never);
    carts.getById.mockResolvedValue(record as never);
    carts.getByBasketId.mockResolvedValue([record] as never);
    carts.delete.mockResolvedValue(true);

    const createParams = { basketId: 'b-1', promotionId: 'pr-1', discountAmountCents: 500, status: 'applied' } as never;
    expect(await useCase.createCartPromotion(createParams)).toBe(record);
    expect(carts.create).toHaveBeenCalledWith(createParams);

    expect(await useCase.updateCartPromotion('pc-1', { status: 'removed' } as never)).toBe(record);
    expect(carts.update).toHaveBeenCalledWith('pc-1', { status: 'removed' });

    expect(await useCase.getCartPromotionById('pc-1')).toBe(record);
    expect(await useCase.getCartPromotionsByBasketId('b-1')).toEqual([record]);
    expect(carts.getByBasketId).toHaveBeenCalledWith('b-1');

    expect(await useCase.deleteCartPromotion('pc-1')).toBe(true);
    expect(carts.delete).toHaveBeenCalledWith('pc-1');
  });

  it('should delegate category promotion CRUD and lookups', async () => {
    const record = { promotionCategoryId: 'pcat-1' };
    categories.create.mockResolvedValue(record as never);
    categories.update.mockResolvedValue(record as never);
    categories.getById.mockResolvedValue(record as never);
    categories.getByCategoryId.mockResolvedValue([record] as never);
    categories.getByPromotionId.mockResolvedValue([record] as never);
    categories.getActivePromotions.mockResolvedValue([record] as never);
    categories.delete.mockResolvedValue(true);

    const createParams = { productCategoryId: 'cat-1', promotionId: 'pr-1', displayOrder: 1 } as never;
    expect(await useCase.createCategoryPromotion(createParams)).toBe(record);
    expect(await useCase.updateCategoryPromotion('pcat-1', { displayOrder: 2 } as never)).toBe(record);
    expect(await useCase.getCategoryPromotionById('pcat-1')).toBe(record);
    expect(await useCase.getCategoryPromotionsByCategoryId('cat-1')).toEqual([record]);
    expect(await useCase.getCategoryPromotionsByPromotionId('pr-1')).toEqual([record]);
    expect(await useCase.getActiveCategoryPromotions()).toEqual([record]);
    expect(await useCase.deleteCategoryPromotion('pcat-1')).toBe(true);
  });

  it('should delegate product discount CRUD and scoped lookups', async () => {
    const record = createProductDiscount() as never;
    discounts.create.mockResolvedValue(record);
    discounts.update.mockResolvedValue(record);
    discounts.findById.mockResolvedValue(record);
    discounts.findActive.mockResolvedValue([record]);
    discounts.delete.mockResolvedValue(true);
    discounts.findDiscountsForProduct.mockResolvedValue([record]);
    discounts.findDiscountsForCategory.mockResolvedValue([record]);

    const createParams = { name: 'Sale', discountType: 'percentage', discountValue: 10 } as never;
    expect(await useCase.createProductDiscount(createParams)).toBe(record);
    expect(await useCase.updateProductDiscount('d-1', { discountValue: 20 })).toBe(record);
    expect(discounts.update).toHaveBeenCalledWith('d-1', { discountValue: 20 });
    expect(await useCase.findProductDiscountById('d-1')).toBe(record);
    expect(await useCase.findActiveProductDiscounts('org-1')).toEqual([record]);
    expect(discounts.findActive).toHaveBeenCalledWith('org-1');
    expect(await useCase.deleteProductDiscount('d-1')).toBe(true);
    expect(await useCase.findDiscountsForProduct('p-1', 'org-1')).toEqual([record]);
    expect(await useCase.findDiscountsForCategory('cat-1')).toEqual([record]);
  });
});
