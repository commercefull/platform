/**
 * Get Order Use Case
 * Retrieves order details by ID or order number
 */

import { OrderRepository } from '../../domain/repositories/OrderRepository';
import { Order } from '../../domain/entities/Order';
import { OrderIdOrNumberRequiredError, OrderPermissionError } from '../../domain/errors/OrderErrors';

// ============================================================================
// Command
// ============================================================================

export class GetOrderCommand {
  constructor(
    public readonly orderId?: string,
    public readonly orderNumber?: string,
    public readonly customerId?: string, // For authorization check
    public readonly organizationId?: string, // Tenant scope — order's store must belong to this org
  ) {
    if (!orderId && !orderNumber) {
      throw new OrderIdOrNumberRequiredError();
    }
  }
}

// ============================================================================
// Response
// ============================================================================

interface OrderItemResponse {
  orderItemId: string;
  productId: string;
  productVariantId?: string;
  sku: string;
  name: string;
  description?: string;
  quantity: number;
  unitPriceCents: number;
  discountedUnitPrice?: number;
  lineTotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  fulfillmentStatus: string;
  giftWrapped: boolean;
  giftMessage?: string;
  isDigital: boolean;
}

interface OrderAddressResponse {
  orderAddressId: string;
  addressType: string;
  firstName: string;
  lastName: string;
  fullName: string;
  company?: string;
  address1: string;
  address2?: string;
  addressLines?: string[];
  city: string;
  dependentLocality?: string;
  state?: string;
  postalCode?: string;
  sortingCode?: string;
  country: string;
  countryCode: string;
  phone?: string;
  email?: string;
  fullAddress: string;
}

export interface OrderDetailResponse {
  orderId: string;
  orderNumber: string;
  customerId?: string;
  basketId?: string;
  storeId?: string;
  channelId?: string;
  createdByUserId?: string;
  orderSource: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  currencyCode: string;
  subtotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  shippingTotalCents: number;
  handlingFeeCents: number;
  totalAmountCents: number;
  totalItems: number;
  totalQuantity: number;
  taxExempt: boolean;
  orderDate: string;
  completedAt?: string;
  cancelledAt?: string;
  returnedAt?: string;
  customerEmail: string;
  customerPhone?: string;
  customerName?: string;
  customerNotes?: string;
  estimatedDeliveryDate?: string;
  hasGiftWrapping: boolean;
  giftMessage?: string;
  isGift: boolean;
  isSubscriptionOrder: boolean;
  items: OrderItemResponse[];
  shippingAddress?: OrderAddressResponse;
  billingAddress?: OrderAddressResponse;
  tags: string[];
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Use Case
// ============================================================================

export class GetOrderUseCase {
  constructor(private readonly orderRepository: OrderRepository) {}

  async execute(command: GetOrderCommand): Promise<OrderDetailResponse | null> {
    let order: Order | null = null;

    if (command.orderId) {
      order = await this.orderRepository.findById(command.orderId, command.organizationId);
    } else if (command.orderNumber) {
      order = await this.orderRepository.findByOrderNumber(command.orderNumber, command.organizationId);
    }

    if (!order) {
      return null;
    }

    // Authorization check - if customerId is provided, ensure order belongs to customer
    if (command.customerId && order.customerId !== command.customerId) {
      throw new OrderPermissionError();
    }

    return this.mapToResponse(order);
  }

  private mapToResponse(order: Order): OrderDetailResponse {
    return {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      basketId: order.basketId,
      storeId: order.storeId,
      channelId: order.channelId,
      createdByUserId: order.createdByUserId,
      orderSource: order.orderSource,
      status: order.status,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      currencyCode: order.currencyCode,
      subtotalCents: order.subtotal.cents,
      discountTotalCents: order.discountTotal.cents,
      taxTotalCents: order.taxTotal.cents,
      shippingTotalCents: order.shippingTotal.cents,
      handlingFeeCents: order.handlingFee.cents,
      totalAmountCents: order.totalAmount.cents,
      totalItems: order.totalItems,
      totalQuantity: order.totalQuantity,
      taxExempt: order.taxExempt,
      orderDate: order.orderDate.toISOString(),
      completedAt: order.completedAt?.toISOString(),
      cancelledAt: order.cancelledAt?.toISOString(),
      returnedAt: order.returnedAt?.toISOString(),
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      customerName: order.customerName,
      customerNotes: order.customerNotes,
      estimatedDeliveryDate: order.estimatedDeliveryDate?.toISOString(),
      hasGiftWrapping: order.hasGiftWrapping,
      giftMessage: order.giftMessage,
      isGift: order.isGift,
      isSubscriptionOrder: order.isSubscriptionOrder,
      items: order.items.map(item => ({
        orderItemId: item.orderItemId,
        productId: item.productId,
        productVariantId: item.productVariantId,
        sku: item.sku,
        name: item.name,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPrice.cents,
        discountedUnitPriceCents: item.discountedUnitPrice?.cents,
        lineTotalCents: item.lineTotal.cents,
        discountTotalCents: item.discountTotal.cents,
        taxTotalCents: item.taxTotal.cents,
        fulfillmentStatus: item.fulfillmentStatus,
        giftWrapped: item.giftWrapped,
        giftMessage: item.giftMessage,
        isDigital: item.isDigital,
      })),
      shippingAddress: order.shippingAddress
        ? {
            orderAddressId: order.shippingAddress.orderAddressId,
            addressType: order.shippingAddress.addressType,
            firstName: order.shippingAddress.firstName,
            lastName: order.shippingAddress.lastName,
            fullName: order.shippingAddress.fullName,
            company: order.shippingAddress.company,
            address1: order.shippingAddress.address1,
            address2: order.shippingAddress.address2,
            addressLines: order.shippingAddress.addressLines,
            city: order.shippingAddress.city,
            dependentLocality: order.shippingAddress.dependentLocality,
            state: order.shippingAddress.state,
            postalCode: order.shippingAddress.postalCode,
            sortingCode: order.shippingAddress.sortingCode,
            country: order.shippingAddress.country,
            countryCode: order.shippingAddress.countryCode,
            phone: order.shippingAddress.phone,
            email: order.shippingAddress.email,
            fullAddress: order.shippingAddress.fullAddress,
          }
        : undefined,
      billingAddress: order.billingAddress
        ? {
            orderAddressId: order.billingAddress.orderAddressId,
            addressType: order.billingAddress.addressType,
            firstName: order.billingAddress.firstName,
            lastName: order.billingAddress.lastName,
            fullName: order.billingAddress.fullName,
            company: order.billingAddress.company,
            address1: order.billingAddress.address1,
            address2: order.billingAddress.address2,
            addressLines: order.billingAddress.addressLines,
            city: order.billingAddress.city,
            dependentLocality: order.billingAddress.dependentLocality,
            state: order.billingAddress.state,
            postalCode: order.billingAddress.postalCode,
            sortingCode: order.billingAddress.sortingCode,
            country: order.billingAddress.country,
            countryCode: order.billingAddress.countryCode,
            phone: order.billingAddress.phone,
            email: order.billingAddress.email,
            fullAddress: order.billingAddress.fullAddress,
          }
        : undefined,
      tags: order.tags,
      metadata: order.metadata,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }
}
