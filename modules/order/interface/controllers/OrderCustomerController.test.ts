import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../application/useCases/wired', () => ({
  getCustomerOrdersUseCase: { execute: jest.fn() },
  getOrderUseCase: { execute: jest.fn() },
  createOrderUseCase: { execute: jest.fn() },
  cancelOrderUseCase: { execute: jest.fn() },
}));

jest.mock('../../../store/application/useCases/wired', () => ({
  manageSalesChannelsUseCase: { assertStoreChannelAccess: jest.fn() },
}));

jest.mock('../../../product/application/useCases/wired', () => ({
  getProductUseCase: { execute: jest.fn() },
}));

jest.mock('../../../shipping/application/wired', () => ({
  getShippingMethodDetailsUseCase: { getShippingMethod: jest.fn() },
}));

import { createOrder } from './OrderCustomerController';
import { createOrderUseCase } from '../../application/useCases/wired';
import { getProductUseCase } from '../../../product/application/useCases/wired';
import { getShippingMethodDetailsUseCase } from '../../../shipping/application/wired';
import { CreateOrderCommand } from '../../application/useCases/CreateOrder';

function createMockRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & { status: jest.Mock; json: jest.Mock };
}

describe('OrderCustomerController.createOrder security controls (BIZ-02)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should ignore client-supplied unitPriceCents, shippingTotalCents, and createdByUserId and resolve prices from catalog', async () => {
    (getProductUseCase.execute as jest.Mock).mockResolvedValue({
      productId: 'prod-1',
      sku: 'REAL-SKU',
      name: 'Luxury Watch',
      description: 'Real desc',
      basePriceCents: 99900,
      salePriceCents: null,
      effectivePriceCents: 99900,
      isOnSale: false,
      isVirtual: false,
      isDownloadable: false,
      variants: [],
    });
    (getShippingMethodDetailsUseCase.getShippingMethod as jest.Mock).mockResolvedValue({
      shippingMethodId: 'ship-express',
      costCents: 1500,
    });
    (createOrderUseCase.execute as jest.Mock).mockResolvedValue({ orderId: 'order-1', orderNumber: 'ORD-1' });

    const req = {
      user: { id: 'cust-1', customerId: 'cust-1' },
      body: {
        customerEmail: 'buyer@example.com',
        shippingAddress: { firstName: 'A', lastName: 'B', address1: '1 Main', city: 'NY', country: 'US', countryCode: 'US' },
        shippingMethodId: 'ship-express',
        shippingTotalCents: 0, // tampered!
        createdByUserId: 'admin-spoof', // tampered!
        items: [
          {
            productId: 'prod-1',
            sku: 'FAKE-SKU',
            name: 'Free Watch',
            quantity: 2,
            unitPriceCents: 1, // tampered!
            discountedUnitPriceCents: 0, // tampered!
            taxRate: 0, // tampered!
          },
        ],
      },
      ip: '127.0.0.1',
      get: jest.fn().mockReturnValue('test-agent'),
    } as unknown as HttpRequest;
    const res = createMockRes();

    await createOrder(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const command = (createOrderUseCase.execute as jest.Mock).mock.calls[0][0] as CreateOrderCommand;
    expect(command.createdByUserId).toBe('cust-1');
    expect(command.shippingTotalCents).toBe(1500);
    expect(command.items).toHaveLength(1);
    expect(command.items[0].unitPriceCents).toBe(99900);
    expect(command.items[0].discountedUnitPriceCents).toBeUndefined();
    expect(command.items[0].sku).toBe('REAL-SKU');
    expect(command.items[0].name).toBe('Luxury Watch');
  });

  it('should reject orders referencing nonexistent products or invalid quantities', async () => {
    (getProductUseCase.execute as jest.Mock).mockResolvedValue(null);

    const req = {
      user: { id: 'cust-1', customerId: 'cust-1' },
      body: {
        customerEmail: 'buyer@example.com',
        shippingAddress: { firstName: 'A', lastName: 'B', address1: '1 Main', city: 'NY', country: 'US', countryCode: 'US' },
        items: [{ productId: 'missing-prod', quantity: 1, unitPriceCents: 1 }],
      },
      ip: '127.0.0.1',
      get: jest.fn(),
    } as unknown as HttpRequest;
    const res = createMockRes();

    await createOrder(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(createOrderUseCase.execute).not.toHaveBeenCalled();

    const negQtyRes = createMockRes();
    await createOrder(
      {
        ...req,
        body: {
          ...(req.body as Record<string, unknown>),
          items: [{ productId: 'prod-1', quantity: -5 }],
        },
      } as unknown as HttpRequest,
      negQtyRes,
    );
    expect(negQtyRes.status).toHaveBeenCalledWith(400);
  });
});
