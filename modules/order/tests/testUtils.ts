/**
 * Shared test utilities for order use-case tests.
 * Mocks module boundaries (eventBus, uuid, libs/db) once and provides
 * typed repository factories plus record/entity factories.
 */

import { eventBus } from '../../../libs/events/eventBus';
import { query } from '../../../libs/db';
import { Order } from '../domain/entities/Order';
import { OrderItem } from '../domain/entities/OrderItem';
import { Money } from '../domain/valueObjects/Money';
import type { OrderFulfillment } from '../domain/repositories/OrderFulfillmentRepository';
import type { OrderFulfillmentPackage } from '../domain/repositories/OrderFulfillmentPackageRepository';
import type { OrderNote } from '../domain/repositories/OrderNoteRepository';
import type { OrderPaymentRefund } from '../domain/repositories/OrderPaymentRefundRepository';

jest.mock('../../../libs/events/eventBus', () => ({
  eventBus: { emit: jest.fn() },
}));

jest.mock('../../../libs/uuid', () => ({
  generateUUID: jest.fn(() => 'order-uuid-123'),
  isUuid: jest.fn(() => true),
}));

jest.mock('../../../libs/logger', () => ({
  logger: { warn: jest.fn(), warning: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../../libs/db', () => ({
  query: jest.fn(),
  queryOne: jest.fn(),
  withTransaction: async (fn: (client?: unknown) => Promise<unknown>) => fn(),
}));

export const emitMock = jest.mocked(eventBus.emit);
export const queryMock = jest.mocked(query);

export function lazyMock<T extends object>(): jest.Mocked<T> {
  const cache = new Map<string | symbol, jest.Mock>();
  return new Proxy({} as jest.Mocked<T>, {
    get(target, prop) {
      if (prop === 'then') return undefined;
      // Lock-read doubles (e.g. findByIdForUpdate) share the base mock —
      // in-memory test doubles have no row locking (INT-04).
      const base = typeof prop === 'string' && prop.endsWith('ForUpdate') ? prop.slice(0, -'ForUpdate'.length) : prop;
      if (!cache.has(base)) cache.set(base, jest.fn());
      return cache.get(base);
    },
    // `in` checks must see every port method
    has(target, prop) {
      return typeof prop === 'string' && prop !== 'then';
    },
  });
}

// ============================================================================
// Entity factories
// ============================================================================

export function createOrder(overrides: Partial<Parameters<typeof Order.create>[0]> = {}): Order {
  return Order.create({
    orderId: 'order-1',
    customerEmail: 'customer@test.com',
    ...overrides,
  });
}

export function createOrderItem(overrides: Partial<Parameters<typeof OrderItem.create>[0]> = {}): OrderItem {
  return OrderItem.create({
    orderItemId: 'item-1',
    orderId: 'order-1',
    productId: 'prod-1',
    sku: 'SKU-1',
    name: 'Test Item',
    quantity: 1,
    unitPrice: Money.create(100, 'USD'),
    ...overrides,
  });
}

// ============================================================================
// Record factories
// ============================================================================

export function createOrderFulfillment(overrides: Partial<OrderFulfillment> = {}): OrderFulfillment {
  return {
    orderFulfillmentId: 'ful-1',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    orderId: 'order-1',
    fulfillmentNumber: 'FUL-1',
    type: 'shipping',
    status: 'pending',
    ...overrides,
  } as OrderFulfillment;
}

export function createOrderFulfillmentPackage(overrides: Partial<OrderFulfillmentPackage> = {}): OrderFulfillmentPackage {
  return {
    orderFulfillmentPackageId: 'pkg-1',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    orderFulfillmentId: 'ful-1',
    packageNumber: 'PKG-1',
    ...overrides,
  } as OrderFulfillmentPackage;
}

export function createOrderNote(overrides: Partial<OrderNote> = {}): OrderNote {
  return {
    orderNoteId: 'note-1',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    orderId: 'order-1',
    content: 'note',
    isCustomerVisible: false,
    ...overrides,
  } as OrderNote;
}

export function createOrderPaymentRefund(overrides: Partial<OrderPaymentRefund> = {}): OrderPaymentRefund {
  return {
    orderPaymentRefundId: 'ref-1',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    orderPaymentId: 'pay-1',
    amountCents: 10,
    status: 'pending',
    ...overrides,
  } as OrderPaymentRefund;
}
