import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { GetOrderHistoryUseCase } from './GetOrderHistory';
import type { OrderRepository } from '../../domain/repositories/OrderRepository';

describe('GetOrderHistoryUseCase', () => {
  let orderRepo: jest.Mocked<OrderRepository>;
  let useCase: GetOrderHistoryUseCase;

  beforeEach(() => {
    orderRepo = lazyMock<OrderRepository>();
    useCase = new GetOrderHistoryUseCase(orderRepo);
  });

  it('should return order stats with filters', async () => {
    orderRepo.getOrderStats.mockResolvedValue({ totalOrders: 10 } as never);
    const filters = { status: 'completed' } as never;

    const result = await useCase.getStats(filters);

    expect(result).toEqual({ totalOrders: 10 });
    expect(orderRepo.getOrderStats).toHaveBeenCalledWith(filters);
  });

  it('should return status history for an order', async () => {
    orderRepo.getStatusHistory.mockResolvedValue([{ status: 'pending' }] as never);

    const result = await useCase.getStatusHistory('order-1');

    expect(result).toHaveLength(1);
    expect(orderRepo.getStatusHistory).toHaveBeenCalledWith('order-1');
  });

  it('should return payment and fulfillment status history', async () => {
    orderRepo.getPaymentStatusHistory.mockResolvedValue([{ status: 'paid' }] as never);
    orderRepo.getFulfillmentStatusHistory.mockResolvedValue([{ status: 'shipped' }] as never);

    expect(await useCase.getPaymentStatusHistory('order-1')).toHaveLength(1);
    expect(orderRepo.getPaymentStatusHistory).toHaveBeenCalledWith('order-1');
    expect(await useCase.getFulfillmentStatusHistory('order-1')).toHaveLength(1);
    expect(orderRepo.getFulfillmentStatusHistory).toHaveBeenCalledWith('order-1');
  });
});
