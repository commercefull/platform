import { queryMock } from '../../tests/testUtils';
import { GetStoreSalesSummaryUseCase } from './GetStoreSalesSummary';

describe('GetStoreSalesSummaryUseCase', () => {
  let useCase: GetStoreSalesSummaryUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    queryMock.mockResolvedValue([]);
    useCase = new GetStoreSalesSummaryUseCase();
  });

  it('should return empty array when no data', async () => {
    const result = await useCase.execute({
      dateFrom: new Date('2026-01-01'),
      dateTo: new Date('2026-01-31'),
    });

    expect(result).toEqual([]);
  });

  describe('aggregation branches', () => {
    const input = { dateFrom: new Date('2026-01-01'), dateTo: new Date('2026-01-31') };

    it('should include a store filter and bind storeId when provided', async () => {
      const result = await useCase.execute({ ...input, storeId: 'store-9' });
      expect(result).toEqual([]);
      const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('o."storeId" = $3');
      expect(params).toHaveLength(3);
      expect(params[2]).toBe('store-9');
    });

    it('should skip store rows without a storeId', async () => {
      queryMock.mockResolvedValueOnce([{ storeId: null, storeName: 'X' }]);
      const result = await useCase.execute(input);
      expect(result).toEqual([]);
      expect(queryMock).toHaveBeenCalledTimes(1);
    });

    it('should aggregate populated rows and tolerate null sub-rows', async () => {
      queryMock
        .mockResolvedValueOnce([
          { storeId: 's-1', storeName: 'Store One', totalOrders: '7', totalRevenueCents: 7000, averageOrderValueCents: 1000 },
        ])
        .mockResolvedValueOnce([
          { status: 'paid', count: '5' },
          { status: 'pending', count: '2' },
        ])
        .mockResolvedValueOnce([{ productId: 'p-1', name: 'Prod', quantity: '3', revenueCents: 3000 }])
        .mockResolvedValueOnce([{ date: '2026-01-02', orders: '4', revenueCents: 4000 }]);

      const result = await useCase.execute(input);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        storeId: 's-1',
        storeName: 'Store One',
        totalOrders: 7,
        totalRevenueCents: 7000,
        averageOrderValueCents: 1000,
        ordersByStatus: { paid: 5, pending: 2 },
        topProducts: [{ productId: 'p-1', name: 'Prod', quantity: 3, revenueCents: 3000 }],
        ordersByDate: [{ date: '2026-01-02', orders: 4, revenueCents: 4000 }],
      });
    });

    it('should fall back to zero/empty defaults for null row fields', async () => {
      queryMock
        .mockResolvedValueOnce([
          { storeId: 's-2', storeName: null, totalOrders: null, totalRevenueCents: null, averageOrderValueCents: null },
        ])
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      const result = await useCase.execute(input);
      expect(result[0]).toMatchObject({
        storeId: 's-2',
        totalOrders: 0,
        totalRevenueCents: 0,
        averageOrderValueCents: 0,
        ordersByStatus: {},
        topProducts: [],
        ordersByDate: [],
      });
    });

    it('should default missing numeric strings inside sub-rows', async () => {
      queryMock
        .mockResolvedValueOnce([{ storeId: 's-3', storeName: 'S', totalOrders: '1', totalRevenueCents: 5, averageOrderValueCents: 5 }])
        .mockResolvedValueOnce([{ status: 'paid' }])
        .mockResolvedValueOnce([{ productId: 'p-2', name: 'P' }])
        .mockResolvedValueOnce([{ date: '2026-01-05' }]);

      const result = await useCase.execute(input);
      expect(result[0]?.ordersByStatus).toEqual({ paid: 0 });
      expect(result[0]?.topProducts[0]).toMatchObject({ quantity: 0, revenueCents: 0 });
      expect(result[0]?.ordersByDate[0]).toMatchObject({ orders: 0, revenueCents: 0 });
    });
  });
});
