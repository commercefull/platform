import {
  createCheckoutRepository,
  createBasketSnapshotPort,
  createStoreFulfillmentPort,
  createCheckoutSession,
  createBasketSnapshot,
} from '../../tests/testUtils';
import { SetPickupLocationUseCase } from './SetPickupLocation';
import type { StockAvailabilityPort } from '../ports/StockAvailabilityPort';
import type { PickupLocation } from '../ports/StoreFulfillmentPort';
import type { CheckoutLineSnapshot } from '../ports/BasketSnapshotPort';
import { CheckoutSessionNotFoundError, PickupLocationNotFoundError } from '../../domain/errors/CheckoutErrors';
import { Money } from '../../../../libs/money';

const pickupLocation = (overrides: Partial<PickupLocation> = {}): PickupLocation => ({
  locationId: 'loc-1',
  storeId: 'store-1',
  storeName: 'Downtown Store',
  address: { line1: '1 Main St', city: 'Portland', postalCode: '97201', country: 'US' },
  ...overrides,
});

const line = (overrides: Partial<CheckoutLineSnapshot> = {}): CheckoutLineSnapshot => ({
  productId: 'p1',
  sku: 'SKU-1',
  name: 'Widget',
  quantity: 2,
  unitPrice: Money.create(100, 'USD'),
  itemType: 'physical',
  isDigital: false,
  inventoryPolicy: 'tracked',
  ...overrides,
});

const stockAvailability = (result = { available: true }): jest.Mocked<StockAvailabilityPort> => {
  const port: jest.Mocked<StockAvailabilityPort> = { checkAvailability: jest.fn() };
  port.checkAvailability.mockResolvedValue(result);
  return port;
};

describe('SetPickupLocationUseCase', () => {
  let checkoutRepo: ReturnType<typeof createCheckoutRepository>;
  let storeFulfillment: ReturnType<typeof createStoreFulfillmentPort>;
  let basketSnapshot: ReturnType<typeof createBasketSnapshotPort>;
  let useCase: SetPickupLocationUseCase;
  let stock: jest.Mocked<StockAvailabilityPort>;

  beforeEach(() => {
    checkoutRepo = createCheckoutRepository();
    storeFulfillment = createStoreFulfillmentPort();
    basketSnapshot = createBasketSnapshotPort();
    stock = stockAvailability();
    storeFulfillment.getPickupLocation.mockResolvedValue(pickupLocation());
    checkoutRepo.findById.mockResolvedValue(createCheckoutSession());
    checkoutRepo.save.mockImplementation(async s => s);
    basketSnapshot.getSnapshot.mockResolvedValue(createBasketSnapshot({ items: [line()] }));
    useCase = new SetPickupLocationUseCase(checkoutRepo, storeFulfillment, basketSnapshot, stock);
  });

  it('should mark the session as pickup and persist location metadata', async () => {
    const result = await useCase.execute('ck-1', 'loc-1');

    expect(result.inventoryWarnings).toEqual([]);
    expect(result.session.fulfillmentType).toBe('pickup');
    expect(result.session.metadata).toMatchObject({
      pickupLocationId: 'loc-1',
      pickupLocationName: 'Downtown Store',
      pickupStoreId: 'store-1',
    });
    expect(checkoutRepo.save).toHaveBeenCalled();
  });

  it('should throw PickupLocationNotFoundError when the location does not exist', async () => {
    storeFulfillment.getPickupLocation.mockResolvedValue(null);

    await expect(useCase.execute('ck-1', 'missing')).rejects.toThrow(PickupLocationNotFoundError);
    expect(checkoutRepo.findById).not.toHaveBeenCalled();
    expect(checkoutRepo.save).not.toHaveBeenCalled();
  });

  it('should throw CheckoutSessionNotFoundError when the session does not exist', async () => {
    checkoutRepo.findById.mockResolvedValue(null);

    await expect(useCase.execute('missing', 'loc-1')).rejects.toThrow(CheckoutSessionNotFoundError);
    expect(checkoutRepo.save).not.toHaveBeenCalled();
  });

  it('should collect inventory warnings for unavailable items at the pickup location', async () => {
    basketSnapshot.getSnapshot.mockResolvedValue(createBasketSnapshot({ items: [line({ quantity: 5 })] }));
    stock.checkAvailability.mockResolvedValue({ available: false, stockLevel: 1 });

    const result = await useCase.execute('ck-1', 'loc-1');

    expect(result.inventoryWarnings).toEqual([{ productId: 'p1', available: 1, requested: 5 }]);
    expect(result.session.metadata).toMatchObject({
      pickupInventoryWarnings: [{ productId: 'p1', available: 1, requested: 5 }],
    });
  });

  it('should skip digital and unlimited-inventory items during the stock check', async () => {
    basketSnapshot.getSnapshot.mockResolvedValue(
      createBasketSnapshot({ items: [line({ isDigital: true }), line({ productId: 'p2', inventoryPolicy: 'unlimited' })] }),
    );

    const result = await useCase.execute('ck-1', 'loc-1');

    expect(stock.checkAvailability).not.toHaveBeenCalled();
    expect(result.inventoryWarnings).toEqual([]);
  });

  it('should still save the session when the inventory check fails (best-effort)', async () => {
    basketSnapshot.getSnapshot.mockRejectedValue(new Error('basket service down'));

    const result = await useCase.execute('ck-1', 'loc-1');

    expect(result.inventoryWarnings).toEqual([]);
    expect(checkoutRepo.save).toHaveBeenCalled();
  });
});
