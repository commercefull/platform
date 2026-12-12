/**
 * List Orders Use Case
 * Lists orders with filters and pagination (for admin/business use)
 */

import { OrderRepository, OrderFilters } from '../../domain/repositories/OrderRepository';
import { PaginationOptions } from 'libs/types/pagination';
import { Order } from '../../domain/entities/Order';
import { OrderStatus } from '../../domain/valueObjects/OrderStatus';
import { PaymentStatus } from '../../domain/valueObjects/PaymentStatus';
import { FulfillmentStatus } from '../../domain/valueObjects/FulfillmentStatus';

// ============================================================================
// Command
// ============================================================================

export class ListOrdersCommand {
  public readonly limit: number;
  public readonly offset: number;
  public readonly orderBy: string;
  public readonly orderDirection: 'asc' | 'desc';
  /** Keyset cursor (last row's orderId from the previous page) — O(1) deep paging, skips COUNT. */
  public readonly cursor?: string;

  constructor(
    public readonly filters?: {
      customerId?: string;
      storeId?: string;
      channelId?: string;
      createdByUserId?: string;
      orderSource?: string;
      /** Tenant scope — orders restricted to this organization's stores. */
      organizationId?: string;
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      fulfillmentStatus?: FulfillmentStatus;
      startDate?: Date;
      endDate?: Date;
      minAmountCents?: number;
      maxAmountCents?: number;
      tags?: string[];
      search?: string;
    },
    pagination: PaginationOptions = {},
  ) {
    this.limit = pagination.limit ?? 50;
    this.offset = pagination.offset ?? 0;
    this.orderBy = pagination.orderBy ?? 'createdAt';
    this.orderDirection = pagination.orderDirection ?? 'desc';
    this.cursor = pagination.cursor;
  }
}

// ============================================================================
// Response
// ============================================================================

export interface OrderListItemResponse {
  orderId: string;
  orderNumber: string;
  customerId?: string;
  storeId?: string;
  channelId?: string;
  createdByUserId?: string;
  orderSource: string;
  customerEmail: string;
  customerName?: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  totalAmountCents: number;
  totalItems: number;
  currencyCode: string;
  orderDate: string;
  createdAt: string;
  tags: string[];
}

export interface ListOrdersResponse {
  orders: OrderListItemResponse[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  /** Present in keyset mode when another page exists — pass back as `cursor`. */
  nextCursor?: string;
}

// ============================================================================
// Use Case
// ============================================================================

export class ListOrdersUseCase {
  constructor(private readonly orderRepository: OrderRepository) {}

  async execute(command: ListOrdersCommand): Promise<ListOrdersResponse> {
    const filters: OrderFilters = command.filters || {};

    const pagination: PaginationOptions = {
      limit: command.limit,
      offset: command.offset,
      orderBy: command.orderBy,
      orderDirection: command.orderDirection,
      cursor: command.cursor,
    };

    const result = await this.orderRepository.findAll(filters, pagination);

    return {
      orders: result.data.map(order => this.mapToListItem(order)),
      total: result.total,
      limit: result.limit,
      offset: result.offset,
      hasMore: result.hasMore,
      nextCursor: result.nextCursor,
    };
  }

  private mapToListItem(order: Order): OrderListItemResponse {
    return {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      storeId: order.storeId,
      channelId: order.channelId,
      createdByUserId: order.createdByUserId,
      orderSource: order.orderSource,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      status: order.status,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      totalAmountCents: order.totalAmount.cents,
      totalItems: order.totalItems,
      currencyCode: order.currencyCode,
      orderDate: order.orderDate.toISOString(),
      createdAt: order.createdAt.toISOString(),
      tags: order.tags,
    };
  }
}
