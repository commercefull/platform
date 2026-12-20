import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { GetOrderLinesUseCase } from './GetOrderLines';
import type { OrderLineExportRepository } from '../../domain/repositories/OrderLineExportRepository';

describe('GetOrderLinesUseCase', () => {
  let exportPort: jest.Mocked<OrderLineExportRepository>;
  let useCase: GetOrderLinesUseCase;

  beforeEach(() => {
    exportPort = lazyMock<OrderLineExportRepository>();
    useCase = new GetOrderLinesUseCase(exportPort);
  });

  it('should return line refs for an order', async () => {
    exportPort.getLineRefs.mockResolvedValue([{ productId: 'p1' } as never]);

    const result = await useCase.getLines('order-1');

    expect(result).toHaveLength(1);
    expect(exportPort.getLineRefs).toHaveBeenCalledWith('order-1');
  });

  it('should page paid order ids since a cursor', async () => {
    const since = new Date('2024-06-01');
    exportPort.listPaidOrderIdsSince.mockResolvedValue({ orderIds: ['o1', 'o2'], nextCursor: 'cur-2' });

    const result = await useCase.listPaidOrderIdsSince(since, 'cur-1', 100);

    expect(result).toEqual({ orderIds: ['o1', 'o2'], nextCursor: 'cur-2' });
    expect(exportPort.listPaidOrderIdsSince).toHaveBeenCalledWith(since, 'cur-1', 100);
  });
});
