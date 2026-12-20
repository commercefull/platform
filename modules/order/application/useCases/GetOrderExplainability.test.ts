import '../../tests/testUtils';
import { createOrder, lazyMock } from '../../tests/testUtils';
import { GetOrderExplainabilityCommand, GetOrderExplainabilityUseCase } from './GetOrderExplainability';
import type { OrderRepository } from '../../domain/repositories/OrderRepository';
import type { OrderQueryRepository } from '../../domain/repositories/OrderQueryRepository';
import { OrderNotFoundError } from '../../domain/errors/OrderErrors';

describe('GetOrderExplainabilityUseCase', () => {
  let orderRepository: jest.Mocked<OrderRepository>;
  let orderQueryRepository: jest.Mocked<OrderQueryRepository>;
  let useCase: GetOrderExplainabilityUseCase;

  beforeEach(() => {
    orderRepository = lazyMock<OrderRepository>();
    orderQueryRepository = lazyMock<OrderQueryRepository>();
    useCase = new GetOrderExplainabilityUseCase(orderRepository, orderQueryRepository);
  });

  it('should return the explainability payload with discounts and taxes', async () => {
    const order = createOrder({ marketId: 'market-1', localeCode: 'en-US' } as never);
    orderRepository.findById.mockResolvedValue(order);
    orderQueryRepository.findDiscountsByOrder.mockResolvedValue([{ orderDiscountId: 'd-1' } as never]);
    orderQueryRepository.findTaxesByOrder.mockResolvedValue([{ orderTaxId: 't-1' } as never]);

    const result = await useCase.execute(new GetOrderExplainabilityCommand('order-1', 'org-1'));

    expect(orderRepository.findById).toHaveBeenCalledWith('order-1', 'org-1');
    expect(orderQueryRepository.findDiscountsByOrder).toHaveBeenCalledWith('order-1');
    expect(orderQueryRepository.findTaxesByOrder).toHaveBeenCalledWith('order-1');
    expect(result.orderId).toBe(order.orderId);
    expect(result.orderNumber).toBe(order.orderNumber);
    expect(result.marketId).toBe('market-1');
    expect(result.localeCode).toBe('en-US');
    expect(result.decisionLog).toEqual(order.decisionLog);
    expect(result.discounts).toHaveLength(1);
    expect(result.taxes).toHaveLength(1);
  });

  it('should throw OrderNotFoundError when the order does not exist', async () => {
    orderRepository.findById.mockResolvedValue(null);

    await expect(useCase.execute(new GetOrderExplainabilityCommand('missing'))).rejects.toThrow(OrderNotFoundError);
    expect(orderQueryRepository.findDiscountsByOrder).not.toHaveBeenCalled();
  });
});
