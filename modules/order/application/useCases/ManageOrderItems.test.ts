import '../../tests/testUtils';
import { createOrderItem, lazyMock } from '../../tests/testUtils';
import { ManageOrderItemsUseCase } from './ManageOrderItems';
import type { OrderRepository } from '../../domain/repositories/OrderRepository';

describe('ManageOrderItemsUseCase', () => {
  let orderRepo: jest.Mocked<OrderRepository>;
  let useCase: ManageOrderItemsUseCase;

  beforeEach(() => {
    orderRepo = lazyMock<OrderRepository>();
    useCase = new ManageOrderItemsUseCase(orderRepo);
  });

  it('should list items for an order', async () => {
    const item = createOrderItem();
    orderRepo.getOrderItems.mockResolvedValue([item]);

    const result = await useCase.listItems('order-1');

    expect(result).toEqual([item]);
    expect(orderRepo.getOrderItems).toHaveBeenCalledWith('order-1');
  });

  it('should look up a single item by id', async () => {
    const item = createOrderItem();
    orderRepo.findOrderItemById.mockResolvedValue(item);

    expect(await useCase.getItem('item-1')).toBe(item);
    expect(orderRepo.findOrderItemById).toHaveBeenCalledWith('item-1');
  });

  it('should build an order item with default values and persist it', async () => {
    const result = await useCase.addItem({ orderId: 'order-1', productId: 'p1', name: 'Widget', quantity: 2, unitPriceCents: 500 });

    expect(result.orderItemId).toBe('order-uuid-123');
    expect(result.orderId).toBe('order-1');
    expect(result.quantity).toBe(2);
    expect(result.unitPrice.cents).toBe(500);
    expect(result.lineTotal.cents).toBe(1000);
    expect(orderRepo.addOrderItem).toHaveBeenCalledWith('order-1', result);
  });

  it('should honor discounted price, line total and optional fields', async () => {
    const result = await useCase.addItem({
      orderId: 'order-1',
      productId: 'p1',
      variantId: 'v1',
      name: 'Widget',
      quantity: 2,
      unitPriceCents: 500,
      discountedUnitPriceCents: 400,
      lineTotalCents: 800,
      discountTotalCents: 200,
      taxTotalCents: 80,
      taxRate: 10,
      isDigital: true,
    });

    expect(result.discountedUnitPrice?.cents).toBe(400);
    expect(result.lineTotal.cents).toBe(800);
    expect(result.discountTotal.cents).toBe(200);
    expect(result.taxTotal.cents).toBe(80);
    expect(result.productVariantId).toBe('v1');
    expect(result.isDigital).toBe(true);
  });

  it('should update item quantity and persist', async () => {
    const item = createOrderItem({ quantity: 1 });
    orderRepo.findOrderItemById.mockResolvedValue(item);

    const result = await useCase.updateItem('item-1', { quantity: 5 });

    expect(result?.quantity).toBe(5);
    expect(orderRepo.updateOrderItem).toHaveBeenCalledWith(item);
  });

  it('should return null when updating a missing item', async () => {
    orderRepo.findOrderItemById.mockResolvedValue(null);

    expect(await useCase.updateItem('missing', { quantity: 5 })).toBeNull();
    expect(orderRepo.updateOrderItem).not.toHaveBeenCalled();
  });

  it('should remove an item by id', async () => {
    await useCase.removeItem('item-1');

    expect(orderRepo.removeOrderItem).toHaveBeenCalledWith('item-1');
  });
});
