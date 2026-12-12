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
  GetProductCommand: jest.fn().mockImplementation(function (this: Record<string, unknown>, ...args: unknown[]) {
    const [productId, organizationId, storeId, includeInactive, includeDraft] = args;
    Object.assign(this, { productId, organizationId, storeId, includeInactive, includeDraft });
  }),
}));

jest.mock('../../../shipping/application/wired', () => ({
  getShippingMethodDetailsUseCase: { getShippingMethod: jest.fn() },
}));

import { createOrder, getMyOrders, getOrder, getOrderByNumber, cancelOrder } from './OrderCustomerController';
import { createOrderUseCase, getCustomerOrdersUseCase, getOrderUseCase, cancelOrderUseCase } from '../../application/useCases/wired';
import { getProductUseCase } from '../../../product/application/useCases/wired';
import { getShippingMethodDetailsUseCase } from '../../../shipping/application/wired';
import { manageSalesChannelsUseCase } from '../../../store/application/useCases/wired';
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
    const command = (createOrderUseCase.execute as jest.Mock).mock.calls.at(-1)![0] as CreateOrderCommand;
    expect(command.createdByUserId).toBe('cust-1');
    expect(command.shippingTotalCents).toBe(1500);
    expect(command.items).toHaveLength(1);
    expect(command.items[0]?.unitPriceCents).toBe(99900);
    expect(command.items[0]?.discountedUnitPriceCents).toBeUndefined();
    expect(command.items[0]?.sku).toBe('REAL-SKU');
    expect(command.items[0]?.name).toBe('Luxury Watch');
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

describe('read + cancel endpoints', () => {
  const authedReq = (overrides: Record<string, unknown> = {}) =>
    ({
      user: { id: 'cust-1', customerId: 'cust-1' },
      params: {},
      query: {},
      body: {},
      get: () => undefined,
      ...overrides,
    }) as unknown as HttpRequest;

  describe('getMyOrders', () => {
    it('should return 401 without a principal', async () => {
      const res = createMockRes();
      await getMyOrders(authedReq({ user: undefined }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should list orders with pagination', async () => {
      (getCustomerOrdersUseCase.execute as jest.Mock).mockResolvedValue({ items: [{ orderId: 'o-1' }] });
      const res = createMockRes();
      await getMyOrders(authedReq({ query: { limit: '5', offset: '10' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      const cmd = (getCustomerOrdersUseCase.execute as jest.Mock).mock.calls.at(-1)![0] as { limit: number };
      expect(cmd.limit).toBe(5);
    });
  });

  describe('getOrder', () => {
    it('should throw OrderNotFoundError for a non-uuid orderId', async () => {
      await expect(getOrder(authedReq({ params: { orderId: 'not-a-uuid' } }), createMockRes())).rejects.toThrow();
    });

    it('should throw OrderNotFoundError when the order does not exist', async () => {
      (getOrderUseCase.execute as jest.Mock).mockResolvedValue(null);
      await expect(getOrder(authedReq({ params: { orderId: '11111111-1111-4111-8111-111111111111' } }), createMockRes())).rejects.toThrow();
    });

    it('should return the order when found', async () => {
      (getOrderUseCase.execute as jest.Mock).mockResolvedValue({ orderId: 'o-1' });
      const res = createMockRes();
      await getOrder(authedReq({ params: { orderId: '11111111-1111-4111-8111-111111111111' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getOrderByNumber', () => {
    it('should 404 when the order number is unknown', async () => {
      (getOrderUseCase.execute as jest.Mock).mockResolvedValue(null);
      const res = createMockRes();
      await getOrderByNumber(authedReq({ params: { orderNumber: 'NOPE' } }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return the order when the number matches', async () => {
      (getOrderUseCase.execute as jest.Mock).mockResolvedValue({ orderId: 'o-1' });
      const res = createMockRes();
      await getOrderByNumber(authedReq({ params: { orderNumber: 'ORD-1' } }), res);
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('cancelOrder', () => {
    it('should return 401 without a principal', async () => {
      const res = createMockRes();
      await cancelOrder(authedReq({ user: undefined, params: { orderId: 'o-1' } }), res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should cancel with a default reason when none is provided', async () => {
      (cancelOrderUseCase.execute as jest.Mock).mockResolvedValue({ orderId: 'o-1', status: 'cancelled' });
      const res = createMockRes();
      await cancelOrder(authedReq({ params: { orderId: 'o-1' }, body: {} }), res);
      const cmd = (cancelOrderUseCase.execute as jest.Mock).mock.calls.at(-1)![0];
      expect(cmd.reason).toBe('Cancelled by customer');
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});

describe('createOrder additional branches', () => {
  const baseBody = {
    customerEmail: 'b@e.com',
    shippingAddress: { firstName: 'A', lastName: 'B', address1: 'x', city: 'c', country: 'US', countryCode: 'US' },
  };
  const authedReq = (body: Record<string, unknown>) =>
    ({
      user: { id: 'cust-1', customerId: 'cust-1' },
      body,
      params: {},
      query: {},
      ip: '1.2.3.4',
      get: () => undefined,
    }) as unknown as HttpRequest;

  beforeEach(() => {
    (getProductUseCase.execute as jest.Mock).mockResolvedValue({
      productId: 'prod-1',
      sku: 'S1',
      name: 'P',
      basePriceCents: 1000,
      salePriceCents: 800,
      effectivePriceCents: 800,
      isOnSale: true,
      isVirtual: false,
      isDownloadable: false,
      variants: [{ variantId: 'v-1', sku: 'S1-V', name: 'P-V', basePriceCents: 1200, salePriceCents: null, isOnSale: false }],
    });
    (getShippingMethodDetailsUseCase.getShippingMethod as jest.Mock).mockResolvedValue({ shippingMethodId: 'sm', costCents: 500 });
    (createOrderUseCase.execute as jest.Mock).mockResolvedValue({ orderId: 'o-1' });
  });

  it('should 400 when items is missing or not an array', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Order must contain at least one item' }));
  });

  it('should 400 when an item has no productId', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ quantity: 1 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should 400 when quantity is not a positive integer', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'p', quantity: 0 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should 400 when shipping address is absent', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ customerEmail: 'b@e.com', items: [{ productId: 'p', quantity: 1 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Shipping address is required' }));
  });

  it('should 400 when customerEmail is absent', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ shippingAddress: baseBody.shippingAddress, items: [{ productId: 'p', quantity: 1 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should 400 when the product is not found', async () => {
    (getProductUseCase.execute as jest.Mock).mockResolvedValue(null);
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'gone', quantity: 1 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Product not found: gone' }));
  });

  it('should 400 when the requested variant does not exist', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'prod-1', quantity: 1, productVariantId: 'v-missing' }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Product variant not found: v-missing' }));
  });

  it('should resolve variant pricing when a valid variant is requested', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'prod-1', quantity: 1, variantId: 'v-1' }] }), res);
    expect(res.status).toHaveBeenCalledWith(201);
    const cmd = (createOrderUseCase.execute as jest.Mock).mock.calls.at(-1)![0] as {
      items: { unitPriceCents: number; sku: string; discountedUnitPriceCents?: number }[];
    };
    expect(cmd.items[0]?.unitPriceCents).toBe(1200);
    expect(cmd.items[0]?.sku).toBe('S1-V');
    expect(cmd.items[0]?.discountedUnitPriceCents).toBeUndefined();
  });

  it('should apply the sale price as discountedUnitPriceCents when the product is on sale', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'prod-1', quantity: 1 }] }), res);
    const cmd = (createOrderUseCase.execute as jest.Mock).mock.calls.at(-1)![0] as { items: { discountedUnitPriceCents?: number }[] };
    expect(cmd.items[0]?.discountedUnitPriceCents).toBe(800);
  });

  it('should 400 when the shipping method is not found', async () => {
    (getShippingMethodDetailsUseCase.getShippingMethod as jest.Mock).mockResolvedValue(null);
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, shippingMethodId: 'sm-x', items: [{ productId: 'prod-1', quantity: 1 }] }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Shipping method not found: sm-x' }));
  });

  it('should assert store/channel access when storeId is provided', async () => {
    const res = createMockRes();
    await createOrder(
      authedReq({ ...baseBody, storeId: 'store-9', channelId: 'ch-2', items: [{ productId: 'prod-1', quantity: 1 }] }),
      res,
    );
    expect(manageSalesChannelsUseCase.assertStoreChannelAccess).toHaveBeenCalledWith({ storeId: 'store-9', channelId: 'ch-2' });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('should default shippingTotalCents to 0 without a shippingMethodId', async () => {
    const res = createMockRes();
    await createOrder(authedReq({ ...baseBody, items: [{ productId: 'prod-1', quantity: 1 }] }), res);
    const cmd = (createOrderUseCase.execute as jest.Mock).mock.calls.at(-1)![0] as { shippingTotalCents: number };
    expect(cmd.shippingTotalCents).toBe(0);
  });
});
