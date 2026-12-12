import { redirectResponse } from 'libs/apiResponse';
/**
 * Storefront Order Controller
 * Handles order history and order details for customers
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import { listOrdersUseCase, getOrderUseCase } from '../../application/useCases/wired';
import { ListOrdersCommand } from '../../application/useCases/ListOrders';
import { GetOrderCommand } from '../../application/useCases/GetOrder';
import { parsePagination } from 'libs/validation';

// ============================================================================
// Order History
// ============================================================================

export const orderHistory = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  if (!req.user) {
    return redirectResponse(res, '/signin?redirect=/orders');
  }

  const customerId = req.user.customerId;
  const { page = '1', limit = '10', status } = req.query;

  const filters: { customerId?: string; status?: string } = { customerId };
  if (status && status !== 'all') {
    filters.status = status as string;
  }

  const command = new ListOrdersCommand(filters as Record<string, unknown>, {
    limit: parsePagination({ limit }).limit,
    offset: (parseInt(page as string) - 1) * parsePagination({ limit }).limit,
  });

  const useCase = listOrdersUseCase;
  const result = await useCase.execute(command);

  storefrontRespond(req, res, 'user/order-history', {
    pageName: 'Order History',
    orders: result.orders,
    pagination: {
      currentPage: parseInt(page as string),
      totalPages: Math.ceil(result.total / parsePagination({ limit }).limit),
      totalOrders: result.total,
      hasNext: parseInt(page as string) * parsePagination({ limit }).limit < result.total,
      hasPrev: parseInt(page as string) > 1,
    },
    filters: { status },
    user: req.user,
  });
};

// ============================================================================
// Order Details
// ============================================================================

export const orderDetails = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  if (!req.user) {
    return redirectResponse(res, '/signin?redirect=/orders');
  }

  const { orderId } = req.params;
  const customerId = req.user.customerId;

  const command = new GetOrderCommand(orderId);
  const useCase = getOrderUseCase;
  const order = await useCase.execute(command);

  if (!order) {
    storefrontRespond(req, res, '404', {
      pageName: 'Order Not Found',
      user: req.user,
    });
    return;
  }

  // Verify order belongs to customer — 302 redirect (a 403 status
  // suppresses the Location hop in browsers).
  if (order.customerId !== customerId) {
    return redirectResponse(res, '/orders?error=' + encodeURIComponent('Access denied'));
  }

  // Calculate totals
  const totals = calculateOrderTotals(order as unknown as Record<string, unknown>);

  storefrontRespond(req, res, 'user/order-details', {
    pageName: `Order ${order.orderNumber}`,
    order: { ...order, totals },
    user: req.user,
  });
};

// ============================================================================
// Order Tracking
// ============================================================================

export const orderTracking = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { orderNumber } = req.params;

  const command = new GetOrderCommand(undefined, orderNumber); // Lookup by order number
  const useCase = getOrderUseCase;
  const order = await useCase.execute(command);

  if (!order) {
    storefrontRespond(req, res, '404', {
      pageName: 'Order Not Found',
      user: req.user,
    });
    return;
  }

  const totals = calculateOrderTotals(order as unknown as Record<string, unknown>);
  const timeline = generateOrderTimeline(order as unknown as Record<string, unknown>);

  // BIZ-05: the tracking URL is public, so guests get a projected view —
  // order status/totals/timeline only, never addresses or contact PII.
  // The full record is only returned to the authenticated order owner.
  const isOwner = !!req.user?.customerId && req.user.customerId === order.customerId;
  const visibleOrder = isOwner
    ? order
    : {
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        status: order.status,
        createdAt: order.createdAt,
        trackingNumber: (order as unknown as Record<string, unknown>).trackingNumber,
        carrier: (order as unknown as Record<string, unknown>).carrier,
        trackingUrl: (order as unknown as Record<string, unknown>).trackingUrl,
      };

  storefrontRespond(req, res, 'shop/order-tracking', {
    pageName: `Track Order ${order.orderNumber}`,
    order: { ...visibleOrder, totals, timeline },
    user: req.user,
  });
};

// ============================================================================
// Helper Functions
// ============================================================================

function calculateOrderTotals(order: Record<string, unknown>) {
  // Orders should have tax already calculated and stored
  // Use the order's stored values directly
  const orderItems = order.items as Record<string, unknown>[] | undefined;
  const subtotalCents =
    (order.subtotalCents as number) ??
    orderItems?.reduce((sum: number, item: Record<string, unknown>) => {
      return sum + ((item.lineTotalCents as number) ?? ((item.unitPriceCents as number) || 0) * (item.quantity as number));
    }, 0) ??
    0;

  const taxCents = (order.taxTotalCents as number) || 0;
  const shippingCents = (order.shippingTotalCents as number) || 0;
  const totalCents = (order.totalAmountCents as number) ?? subtotalCents + taxCents + shippingCents;

  return {
    subtotal: (subtotalCents / 100).toFixed(2),
    tax: (taxCents / 100).toFixed(2),
    shipping: (shippingCents / 100).toFixed(2),
    total: (totalCents / 100).toFixed(2),
  };
}

function generateOrderTimeline(order: Record<string, unknown>) {
  const timeline = [
    {
      status: 'ordered',
      title: 'Order Placed',
      description: 'Your order has been received',
      date: order.createdAt as string,
      completed: true,
    },
  ];

  // Add more timeline events based on order status
  if (['processing', 'shipped', 'delivered'].includes(order.status as string)) {
    timeline.push({
      status: 'processing',
      title: 'Processing',
      description: 'Your order is being prepared',
      date: order.updatedAt as string,
      completed: ['processing', 'shipped', 'delivered'].includes(order.status as string),
    });
  }

  if (['shipped', 'delivered'].includes(order.status as string)) {
    timeline.push({
      status: 'shipped',
      title: 'Shipped',
      description: 'Your order has been shipped',
      date: order.shippedAt as string,
      completed: ['shipped', 'delivered'].includes(order.status as string),
    });
  }

  if (order.status === 'delivered') {
    timeline.push({
      status: 'delivered',
      title: 'Delivered',
      description: 'Your order has been delivered',
      date: order.deliveredAt as string,
      completed: true,
    });
  }

  return timeline;
}
