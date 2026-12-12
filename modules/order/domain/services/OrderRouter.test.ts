import { OrderRouter, StoreRepository, InventoryRepository } from './OrderRouter';
import {
  NoEligibleStoresError,
  NoStoresWithInventoryError,
  NoPickupStoresError,
  NoFulfillmentStoresError,
  NoStoresWithInventoryForFulfillmentError,
} from '../errors/OrderErrors';

describe('OrderRouter', () => {
  const mockInventoryRepo: jest.Mocked<InventoryRepository> = {
    getAvailableQuantity: jest.fn(),
  };
  const mockStoreRepo: jest.Mocked<StoreRepository> = {
    findById: jest.fn(),
  };
  let router: OrderRouter;

  beforeEach(() => {
    jest.clearAllMocks();
    router = new OrderRouter(mockStoreRepo, mockInventoryRepo);
  });

  const stores = [
    {
      storeId: 's1',
      name: 'Store 1',
      canFulfillOnline: true,
      canPickupInStore: true,
      localDeliveryEnabled: false,
      priority: 1,
      latitude: 40.7,
      longitude: -74.0,
    },
    {
      storeId: 's2',
      name: 'Store 2',
      canFulfillOnline: true,
      canPickupInStore: false,
      localDeliveryEnabled: true,
      priority: 2,
      latitude: 41.0,
      longitude: -73.0,
    },
  ];

  const order = {
    orderId: 'o1',
    fulfillmentType: 'shipping' as const,
    items: [{ productId: 'p1', quantity: 2 }],
  };

  it('should route order to store with inventory (happy path)', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(order, stores);
    expect(result.storeId).toBe('s1');
    expect(result.reason).toBeDefined();
  });

  it('should throw when no eligible stores', async () => {
    const noMatchStores = [
      { storeId: 's3', name: 'Store 3', canFulfillOnline: false, canPickupInStore: false, localDeliveryEnabled: false },
    ];
    await expect(router.routeOrderToStore(order, noMatchStores)).rejects.toThrow(NoEligibleStoresError);
  });

  it('should throw when no stores with inventory', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(0);
    await expect(router.routeOrderToStore(order, stores)).rejects.toThrow(NoStoresWithInventoryError);
  });

  it('should route pickup to selected store', async () => {
    const pickupOrder = { ...order, fulfillmentType: 'pickup' as const, storeId: 's1' };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(pickupOrder, stores);
    expect(result.storeId).toBe('s1');
    expect(result.reason).toContain('pickup');
  });

  it('should determine pickup store by distance', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.determinePickupStore(order, { latitude: 40.7, longitude: -74.0 }, stores);
    expect(result.storeId).toBe('s1');
  });

  it('should throw when no pickup stores', async () => {
    await expect(router.determinePickupStore(order, {}, [stores[1]])).rejects.toThrow(NoPickupStoresError);
  });

  it('should determine fulfillment store', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.determineFulfillmentStore(order, stores);
    expect(result.storeId).toBeDefined();
    expect(result.reason).toContain('inventory');
  });

  it('should throw when no fulfillment stores', async () => {
    await expect(
      router.determineFulfillmentStore(order, [stores[1].storeId === 's2' ? { ...stores[1], canFulfillOnline: false } : stores[1]]),
    ).rejects.toThrow(NoFulfillmentStoresError);
  });

  it('should throw when no stores with inventory for fulfillment', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(0);
    await expect(router.determineFulfillmentStore(order, stores)).rejects.toThrow(NoStoresWithInventoryForFulfillmentError);
  });

  it('should fall through to ranked routing when the selected pickup store is unavailable', async () => {
    const pickupOrder = { ...order, fulfillmentType: 'pickup' as const, storeId: 's-missing' };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(pickupOrder, stores);
    expect(result.storeId).toBe('s1');
  });

  it('should fall through to ranked routing when the selected store cannot pickup', async () => {
    const pickupOrder = { ...order, fulfillmentType: 'pickup' as const, storeId: 's2' };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(pickupOrder, stores);
    expect(result.storeId).toBe('s1');
  });

  it('should return the nearest pickup store when none has full inventory', async () => {
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(0);
    const result = await router.determinePickupStore(order, { latitude: 40.7, longitude: -74.0 }, stores);
    expect(result.storeId).toBe('s1');
    expect(result.reason).toContain('transfer');
  });

  it('should rank fulfillment stores by inventory score then distance', async () => {
    // s1 gets partial inventory (score < 100 for a 2-item order), s2 gets full.
    const twoItemOrder = {
      ...order,
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    };
    mockInventoryRepo.getAvailableQuantity.mockImplementation((_storeId: string, productId: string) =>
      Promise.resolve(productId === 'p1' ? 5 : 0),
    );
    const result = await router.determineFulfillmentStore(twoItemOrder, stores);
    expect(result.reason).toContain('Best inventory availability');
  });

  it('should prefer the store with the higher inventory score over distance', async () => {
    const twoItemOrder = {
      ...order,
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    };
    // s2 (farther) has both items, s1 (nearer) has only p1.
    mockInventoryRepo.getAvailableQuantity.mockImplementation((storeId: string, productId: string) =>
      Promise.resolve(storeId === 's2' || productId === 'p1' ? 5 : 0),
    );
    const result = await router.determineFulfillmentStore(twoItemOrder, stores);
    expect(result.storeId).toBe('s2');
    expect(result.reason).toBe('Full inventory available at store');
  });

  it('should rank stores by priority before distance', async () => {
    const farLowPriority = {
      ...stores[1]!,
      storeId: 's3',
      name: 'Store 3',
      canPickupInStore: false,
      localDeliveryEnabled: false,
      priority: 9,
      latitude: 40.7,
      longitude: -74.0,
    };
    const nearHighPriority = { ...stores[0]!, storeId: 's4', name: 'Store 4', priority: 1, latitude: 60.0, longitude: 10.0 };
    const shippingOrder = { ...order, customerLocation: { latitude: 40.7, longitude: -74.0 } };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(shippingOrder, [farLowPriority, nearHighPriority]);
    expect(result.storeId).toBe('s4');
  });

  it('should return Infinity distance when coordinates are missing', async () => {
    const noLocationOrder = { ...order, customerLocation: undefined };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.determineFulfillmentStore(noLocationOrder, [
      { ...stores[0]!, latitude: undefined, longitude: undefined },
      { ...stores[1]!, canFulfillOnline: true },
    ]);
    expect(result.distance).toBe(Infinity);
  });

  it('should use the local delivery routing reason', async () => {
    const deliveryOrder = { ...order, fulfillmentType: 'local_delivery' as const };
    mockInventoryRepo.getAvailableQuantity.mockResolvedValue(5);
    const result = await router.routeOrderToStore(deliveryOrder, stores);
    expect(result.storeId).toBe('s2');
    expect(result.reason).toBe('Within local delivery zone');
  });
});
