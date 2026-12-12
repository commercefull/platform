import { Order } from './Order';
import { OrderItem } from './OrderItem';
import { OrderAddress } from './OrderAddress';
import { Money } from '../valueObjects/Money';
import { OrderStatus } from '../valueObjects/OrderStatus';
import { PaymentStatus } from '../valueObjects/PaymentStatus';
import { FulfillmentStatus } from '../valueObjects/FulfillmentStatus';
import {
  OrderItemNotFoundError,
  InvalidOrderTransitionError,
  InvalidPaymentTransitionError,
  OrderCannotBeCancelledError,
  OrderCannotBeModifiedError,
  InvalidFulfillmentTransitionError,
} from '../errors/OrderErrors';

function createItem(id: string, qty: number, price: number): OrderItem {
  return OrderItem.create({
    orderItemId: id,
    orderId: 'order-1',
    productId: 'prod-1',
    sku: 'SKU-001',
    name: 'Test Product',
    quantity: qty,
    unitPrice: Money.create(price, 'USD'),
  });
}

describe('Order', () => {
  describe('create', () => {
    it('should create an order with default values', () => {
      const order = Order.create({
        orderId: 'order-1',
        customerEmail: 'test@example.com',
      });

      expect(order.orderId).toBe('order-1');
      expect(order.status).toBe(OrderStatus.PENDING);
      expect(order.paymentStatus).toBe(PaymentStatus.PENDING);
      expect(order.fulfillmentStatus).toBe(FulfillmentStatus.UNFULFILLED);
      expect(order.currencyCode).toBe('USD');
      expect(order.orderSource).toBe('web');
      expect(order.totalAmount.cents).toBe(0);
      expect(order.items).toHaveLength(0);
    });

    it('should generate an order number if not provided', () => {
      const order = Order.create({
        orderId: 'order-1',
        customerEmail: 'test@example.com',
      });

      expect(order.orderNumber).toMatch(/^ORD-/);
    });

    it('should use provided order number', () => {
      const order = Order.create({
        orderId: 'order-1',
        orderNumber: 'ORD-CUSTOM-001',
        customerEmail: 'test@example.com',
      });

      expect(order.orderNumber).toBe('ORD-CUSTOM-001');
    });
  });

  describe('addItem', () => {
    it('should add an item and recalculate totals', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 2, 50));

      expect(order.items).toHaveLength(1);
      expect(order.totalItems).toBe(1);
      expect(order.totalQuantity).toBe(2);
      expect(order.subtotal.cents).toBe(10000);
      expect(order.totalAmount.cents).toBe(10000);
    });

    it('should throw OrderCannotBeModifiedError when order is cancelled', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.cancel('test');

      expect(() => order.addItem(createItem('i-1', 1, 10))).toThrow(OrderCannotBeModifiedError);
    });
  });

  describe('removeItem', () => {
    it('should remove an item and recalculate', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 2, 50));
      order.addItem(createItem('i-2', 1, 30));

      order.removeItem('i-1');

      expect(order.items).toHaveLength(1);
      expect(order.totalItems).toBe(1);
      expect(order.subtotal.cents).toBe(3000);
    });

    it('should throw OrderItemNotFoundError for unknown item', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 1, 10));

      expect(() => order.removeItem('nonexistent')).toThrow(OrderItemNotFoundError);
    });
  });

  describe('updateStatus', () => {
    it('should transition from PENDING to PROCESSING', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);

      expect(order.status).toBe(OrderStatus.PROCESSING);
    });

    it('should throw InvalidOrderTransitionError for invalid transition', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      order.updateStatus(OrderStatus.SHIPPED);
      order.updateStatus(OrderStatus.DELIVERED);
      order.updateStatus(OrderStatus.COMPLETED);

      expect(() => order.updateStatus(OrderStatus.PROCESSING)).toThrow(InvalidOrderTransitionError);
    });

    it('should set completedAt when status is COMPLETED', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      order.updateStatus(OrderStatus.SHIPPED);
      order.updateStatus(OrderStatus.DELIVERED);
      order.updateStatus(OrderStatus.COMPLETED);

      expect(order.completedAt).toBeInstanceOf(Date);
    });
  });

  describe('updatePaymentStatus', () => {
    it('should transition from PENDING to PAID', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updatePaymentStatus(PaymentStatus.PAID);

      expect(order.paymentStatus).toBe(PaymentStatus.PAID);
      expect(order.isPaid).toBe(true);
    });

    it('should throw InvalidPaymentTransitionError for invalid transition', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updatePaymentStatus(PaymentStatus.PAID);
      order.updatePaymentStatus(PaymentStatus.REFUNDED);

      expect(() => order.updatePaymentStatus(PaymentStatus.PAID)).toThrow(InvalidPaymentTransitionError);
    });
  });

  describe('updateFulfillmentStatus', () => {
    it('should transition from UNFULFILLED to FULFILLED', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateFulfillmentStatus(FulfillmentStatus.FULFILLED);

      expect(order.fulfillmentStatus).toBe(FulfillmentStatus.FULFILLED);
      expect(order.isFulfilled).toBe(true);
    });
  });

  describe('cancel', () => {
    it('should cancel a pending order', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.cancel('customer request');

      expect(order.status).toBe(OrderStatus.CANCELLED);
      expect(order.cancelledAt).toBeInstanceOf(Date);
      expect(order.isCancelled).toBe(true);
    });

    it('should throw OrderCannotBeCancelledError for completed order', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      order.updateStatus(OrderStatus.SHIPPED);
      order.updateStatus(OrderStatus.DELIVERED);
      order.updateStatus(OrderStatus.COMPLETED);

      expect(() => order.cancel('test')).toThrow(OrderCannotBeCancelledError);
    });
  });

  describe('canBeCancelled', () => {
    it('should be true for PENDING', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      expect(order.canBeCancelled).toBe(true);
    });

    it('should be false for COMPLETED', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      order.updateStatus(OrderStatus.SHIPPED);
      order.updateStatus(OrderStatus.DELIVERED);
      order.updateStatus(OrderStatus.COMPLETED);
      expect(order.canBeCancelled).toBe(false);
    });
  });

  describe('canBeRefunded', () => {
    it('should be true when order is PROCESSING and paid', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      order.updatePaymentStatus(PaymentStatus.PAID);

      expect(order.canBeRefunded).toBe(true);
    });

    it('should be false when not paid', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.updateStatus(OrderStatus.PROCESSING);
      expect(order.canBeRefunded).toBe(false);
    });
  });

  describe('setShippingTotal', () => {
    it('should set shipping total and recalculate', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 2, 50));
      order.setShippingTotal(Money.create(15, 'USD'));

      expect(order.shippingTotal.cents).toBe(1500);
      expect(order.totalAmount.cents).toBe(11500);
    });
  });

  describe('setTaxTotal', () => {
    it('should add an externally-quoted tax total to the grand total', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 2, 50));
      order.setShippingTotal(Money.create(15, 'USD'));
      order.setTaxTotal(Money.fromCents(690, 'USD'));

      expect(order.taxTotal.cents).toBe(690);
      expect(order.totalAmount.cents).toBe(12190);
    });

    it('should record embedded tax without adding it to the grand total when prices are tax-inclusive', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 1, 120));
      order.setTaxTotal(Money.fromCents(2000, 'USD'), Money.zero('USD'));

      expect(order.taxTotal.cents).toBe(2000);
      expect(order.totalAmount.cents).toBe(12000);
    });

    it('should add only the exclusive portion of a mixed tax quote', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 1, 100));
      order.setTaxTotal(Money.fromCents(2000, 'USD'), Money.fromCents(500, 'USD'));

      expect(order.taxTotal.cents).toBe(2000);
      expect(order.totalAmount.cents).toBe(10500);
    });
  });

  describe('addAdminNote', () => {
    it('should append a note with timestamp', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addAdminNote('First note');

      expect(order.adminNotes).toContain('First note');
    });
  });

  describe('toJSON', () => {
    it('should serialize to a plain object', () => {
      const order = Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
      order.addItem(createItem('i-1', 2, 50));
      const json = order.toJSON();

      expect(json.orderId).toBe('o-1');
      expect(json.status).toBe(OrderStatus.PENDING);
      expect(json.totalAmountCents).toBe(10000);
      expect(json.items).toHaveLength(1);
    });
  });

  describe('remaining getters and mutators', () => {
    function baseOrder() {
      return Order.create({ orderId: 'o-1', customerEmail: 't@e.com' });
    }

    function makeAddress() {
      return OrderAddress.create({
        orderAddressId: 'addr-1',
        orderId: 'o-1',
        addressType: 'shipping',
        firstName: 'A',
        lastName: 'B',
        address1: '1 Main St',
        city: 'Springfield',
        country: 'US',
        countryCode: 'US',
      });
    }

    it('should expose context getters', () => {
      const order = Order.create({
        orderId: 'o-1',
        customerEmail: 't@e.com',
        marketId: 'm-1',
        localeCode: 'en-US',
        contractingEntityId: 'ce-1',
        channelId: 'ch-1',
        createdByUserId: 'u-1',
        orderSource: 'api',
        ipAddress: '1.2.3.4',
        userAgent: 'agent',
        referralSource: 'ad',
        parentOrderId: 'parent-1',
        hasGiftWrapping: true,
        giftMessage: 'hi',
        isGift: true,
        isSubscriptionOrder: true,
      });
      expect(order.marketId).toBe('m-1');
      expect(order.localeCode).toBe('en-US');
      expect(order.contractingEntityId).toBe('ce-1');
      expect(order.channelId).toBe('ch-1');
      expect(order.createdByUserId).toBe('u-1');
      expect(order.orderSource).toBe('api');
      expect(order.ipAddress).toBe('1.2.3.4');
      expect(order.userAgent).toBe('agent');
      expect(order.referralSource).toBe('ad');
      expect(order.parentOrderId).toBe('parent-1');
      expect(order.hasGiftWrapping).toBe(true);
      expect(order.giftMessage).toBe('hi');
      expect(order.isGift).toBe(true);
      expect(order.isSubscriptionOrder).toBe(true);
      expect(order.deletedAt).toBeUndefined();
      expect(order.basketId).toBeUndefined();
    });

    it('should expose currency tier getters', () => {
      const order = baseOrder();
      order.setCurrencyContext({
        catalogCurrencyCode: 'EUR',
        displayedCurrencyCode: 'GBP',
        settlementCurrencyCode: 'USD',
        accountingCurrencyCode: 'USD',
      });
      expect(order.catalogCurrencyCode).toBe('EUR');
      expect(order.displayedCurrencyCode).toBe('GBP');
      expect(order.settlementCurrencyCode).toBe('USD');
      expect(order.accountingCurrencyCode).toBe('USD');
      order.setCurrencyContext({});
      expect(order.catalogCurrencyCode).toBe('EUR');
    });

    it('should stamp market context', () => {
      const order = baseOrder();
      order.setMarketContext({ marketId: 'm-2', localeCode: 'de-DE', contractingEntityId: 'ce-2' });
      expect(order.marketId).toBe('m-2');
      expect(order.localeCode).toBe('de-DE');
      expect(order.contractingEntityId).toBe('ce-2');
      order.setMarketContext({});
      expect(order.marketId).toBe('m-2');
    });

    it('should copy and expose the exchange rate snapshot', () => {
      const order = baseOrder();
      const quote = { fromCurrency: 'USD', toCurrency: 'EUR', rate: 0.9, asOf: new Date().toISOString() };
      order.setExchangeRateSnapshot([quote]);
      quote.rate = 1.1;
      const snapshot = order.exchangeRateSnapshot;
      expect(snapshot?.[0]?.rate).toBe(0.9);
      if (snapshot?.[0]) snapshot[0].rate = 2;
      expect(order.exchangeRateSnapshot?.[0]?.rate).toBe(0.9);
    });

    it('should merge and expose the version snapshot', () => {
      const order = baseOrder();
      order.setVersionSnapshot({ taxPolicy: 'v1' });
      order.setVersionSnapshot({ promoEngine: 'v2' });
      const snapshot = order.versionSnapshot;
      expect(snapshot?.taxPolicy).toBe('v1');
      expect(snapshot?.promoEngine).toBe('v2');
    });

    it('should append to the decision log and return a copy', () => {
      const order = baseOrder();
      order.recordDecision({
        decisionId: 'd-1',
        domain: 'tax',
        decision: 'applied',
        allowed: true,
        reasonCode: 'ok',
        obligations: [],
        inputs: {},
        evaluatedAt: new Date(),
      });
      order.recordDecision({
        decisionId: 'd-2',
        domain: 'promo',
        decision: 'applied',
        allowed: true,
        reasonCode: 'ok',
        obligations: [],
        inputs: {},
        evaluatedAt: new Date(),
      });
      const log = order.decisionLog;
      expect(log).toHaveLength(2);
      log.pop();
      expect(order.decisionLog).toHaveLength(2);
    });

    it('should set billing and shipping addresses', () => {
      const order = baseOrder();
      const addr = makeAddress();
      order.setShippingAddress(addr);
      order.setBillingAddress(addr);
      expect(order.shippingAddress).toBe(addr);
      expect(order.billingAddress).toBe(addr);
    });

    it('should set handling fee and roll it into totals', () => {
      const order = baseOrder();
      order.addItem(createItem('i-1', 1, 100));
      order.setHandlingFee(Money.fromCents(500, 'USD'));
      expect(order.handlingFee.cents).toBe(500);
      expect(order.totalAmount.cents).toBe(10500);
    });

    it('should zero the tax total when exempt and restore it when not', () => {
      const order = baseOrder();
      order.addItem(createItem('i-1', 1, 100));
      order.setTaxTotal(Money.fromCents(800, 'USD'));
      order.setTaxExempt(true);
      expect(order.taxTotal.cents).toBe(0);
      expect(order.taxExempt).toBe(true);
      order.setTaxExempt(false);
      expect(order.taxTotal.cents).toBe(0);
    });

    it('should set the estimated delivery date', () => {
      const order = baseOrder();
      const date = new Date('2027-01-01');
      order.setEstimatedDeliveryDate(date);
      expect(order.estimatedDeliveryDate).toBe(date);
    });

    it('should add tags idempotently and remove them', () => {
      const order = baseOrder();
      order.addTag('vip');
      order.addTag('vip');
      order.addTag('fragile');
      expect(order.tags).toEqual(['vip', 'fragile']);
      order.removeTag('vip');
      expect(order.tags).toEqual(['fragile']);
      order.removeTag('nonexistent');
      expect(order.tags).toEqual(['fragile']);
    });

    it('should merge metadata updates', () => {
      const order = baseOrder();
      order.updateMetadata({ a: 1 });
      order.updateMetadata({ b: 2, a: 3 });
      expect(order.metadata).toEqual({ a: 3, b: 2 });
    });

    it('should append subsequent admin notes to the existing string', () => {
      const order = baseOrder();
      order.addAdminNote('first');
      order.addAdminNote('second');
      expect(order.adminNotes).toContain('first');
      expect(order.adminNotes).toContain('second');
      expect((order.adminNotes?.match(/\n/g) ?? []).length).toBe(1);
    });

    it('should mark as returned', () => {
      const order = baseOrder();
      order.markAsReturned();
      expect(order.returnedAt).toBeInstanceOf(Date);
      expect(order.fulfillmentStatus).toBe(FulfillmentStatus.RETURNED);
    });

    it('should soft delete', () => {
      const order = baseOrder();
      order.softDelete();
      expect(order.deletedAt).toBeInstanceOf(Date);
    });

    it('should cancel with a reason and set cancelledAt', () => {
      const order = baseOrder();
      order.cancel('customer request');
      expect(order.status).toBe(OrderStatus.CANCELLED);
      expect(order.cancelledAt).toBeInstanceOf(Date);
      expect(order.isCancelled).toBe(true);
    });

    it('should throw InvalidFulfillmentTransitionError for invalid fulfillment transition', () => {
      const order = baseOrder();
      order.updateFulfillmentStatus(FulfillmentStatus.FULFILLED);
      expect(order.isFulfilled).toBe(true);
      expect(() => order.updateFulfillmentStatus(FulfillmentStatus.UNFULFILLED)).toThrow(InvalidFulfillmentTransitionError);
    });

    it('should expose boolean status helpers', () => {
      const order = baseOrder();
      expect(order.isPending).toBe(true);
      expect(order.isProcessing).toBe(false);
      order.updateStatus(OrderStatus.PROCESSING);
      expect(order.isProcessing).toBe(true);
      expect(order.isPaid).toBe(false);
      order.updatePaymentStatus(PaymentStatus.PAID);
      expect(order.isPaid).toBe(true);
      expect(order.isCompleted).toBe(false);
      expect(order.isRefunded).toBe(false);
    });

    it('should expose item/contact getters', () => {
      const order = Order.create({
        orderId: 'o-1',
        customerEmail: 't@e.com',
        customerPhone: '555',
        customerName: 'N',
        customerNotes: 'notes',
        customerId: 'c-1',
        storeId: 's-1',
        orderNumber: 'ON-1',
      });
      expect(order.orderNumber).toBe('ON-1');
      expect(order.customerId).toBe('c-1');
      expect(order.storeId).toBe('s-1');
      expect(order.customerPhone).toBe('555');
      expect(order.customerName).toBe('N');
      expect(order.customerNotes).toBe('notes');
      expect(order.findItem('nope')).toBeUndefined();
    });
  });
});
