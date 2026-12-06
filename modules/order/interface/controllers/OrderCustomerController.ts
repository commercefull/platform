import { jsonResponse } from 'libs/apiResponse';
/**
 * Order Customer Controller
 * HTTP interface for customer-facing order operations with content negotiation
 */

import type { HttpRequest, HttpResponse } from 'libs/http';

import { CreateOrderCommand, OrderItemInput, AddressInput } from '../../application/useCases/CreateOrder';
import { GetOrderCommand } from '../../application/useCases/GetOrder';
import { GetCustomerOrdersCommand } from '../../application/useCases/GetCustomerOrders';
import { CancelOrderCommand } from '../../application/useCases/CancelOrder';
import { getCustomerOrdersUseCase, getOrderUseCase, createOrderUseCase, cancelOrderUseCase } from '../../application/useCases/wired';
import { manageSalesChannelsUseCase } from '../../../store/application/useCases/wired';
import { getProductUseCase } from '../../../product/application/useCases/wired';
import { GetProductCommand } from '../../../product/application/useCases/GetProduct';
import { getShippingMethodDetailsUseCase } from '../../../shipping/application/wired';
import { isUuid } from '../../../../libs/uuid';
import { OrderNotFoundError } from '../../domain/errors/OrderErrors';

// ============================================================================
// Content Negotiation Helpers
// ============================================================================

function respond(req: HttpRequest, res: HttpResponse, data: unknown, statusCode: number = 200): void {
  jsonResponse(res, statusCode, { success: true, data });
}

function respondError(req: HttpRequest, res: HttpResponse, message: string, statusCode: number = 500): void {
  jsonResponse(res, statusCode, { success: false, error: message });
}

// ============================================================================
// Controller Actions
// ============================================================================

/**
 * Get customer's orders
 * GET /orders
 */
export const getMyOrders = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id || req.user?.id;

  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const limit = parseInt(req.query.limit as string) || 20;
  const offset = parseInt(req.query.offset as string) || 0;

  const command = new GetCustomerOrdersCommand(customerId, limit, offset);
  const useCase = getCustomerOrdersUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result, 200);
};

/**
 * Get order by ID
 * GET /orders/:orderId
 */
export const getOrder = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { orderId } = req.params;
  const customerId = req.user?.customerId || req.user?.id || req.user?._id || req.user?.id;

  if (!isUuid(orderId)) {
    throw new OrderNotFoundError();
  }

  const command = new GetOrderCommand(orderId, undefined, customerId);
  const useCase = getOrderUseCase;
  const order = await useCase.execute(command);

  if (!order) {
    throw new OrderNotFoundError();
  }

  respond(req, res, order, 200);
};

/**
 * Get order by order number
 * GET /orders/number/:orderNumber
 */
export const getOrderByNumber = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { orderNumber } = req.params;
  const customerId = req.user?.customerId || req.user?.id || req.user?._id || req.user?.id;

  const command = new GetOrderCommand(undefined, orderNumber, customerId);
  const useCase = getOrderUseCase;
  const order = await useCase.execute(command);

  if (!order) {
    respondError(req, res, 'Order not found', 404);
    return;
  }

  respond(req, res, order, 200);
};

/**
 * Create a new order
 * POST /orders
 */
interface CustomerOrderItemRequest {
  productId?: string;
  productVariantId?: string;
  variantId?: string;
  quantity?: number;
  options?: Record<string, unknown>;
  attributes?: Record<string, unknown>;
  subscriptionInfo?: Record<string, unknown>;
}

interface CreateOrderRequestBody {
  items: CustomerOrderItemRequest[];
  shippingAddress: unknown;
  billingAddress?: unknown;
  basketId?: string;
  storeId?: string;
  channelId?: string;
  shippingMethodId?: string;
  orderSource?: string;
  currencyCode?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  customerNotes?: string;
  hasGiftWrapping?: boolean;
  giftMessage?: string;
  isGift?: boolean;
}

/** Returns the first validation error message, or null when the body is acceptable. */
function validateCreateOrderBody(body: CreateOrderRequestBody): string | null {
  if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return 'Order must contain at least one item';
  }
  for (const item of body.items) {
    if (!item || typeof item.productId !== 'string' || !item.productId.trim()) {
      return 'Each order item must specify a valid productId';
    }
    if (!Number.isInteger(item.quantity) || (item.quantity ?? 0) < 1) {
      return 'Each order item must specify a positive integer quantity';
    }
  }
  if (!body.shippingAddress) {
    return 'Shipping address is required';
  }
  if (!body.customerEmail) {
    return 'Customer email is required';
  }
  return null;
}

function resolveSalePriceCents(priceSource: { isOnSale: boolean; salePriceCents: number | null }): number | undefined {
  return priceSource.isOnSale && priceSource.salePriceCents != null ? priceSource.salePriceCents : undefined;
}

/**
 * Build a single authoritative OrderItemInput from a catalog product (and optional variant).
 */
function buildAuthoritativeOrderItem(
  raw: CustomerOrderItemRequest,
  product: NonNullable<Awaited<ReturnType<typeof getProductUseCase.execute>>>,
): OrderItemInput | { error: string; status: number } {
  const requestedVariantId = raw.productVariantId ?? raw.variantId;
  const variant = requestedVariantId ? product.variants?.find(v => v.variantId === requestedVariantId) : undefined;
  if (requestedVariantId && !variant) {
    return { error: `Product variant not found: ${requestedVariantId}`, status: 400 };
  }

  const priceSource = variant ?? product;
  const sku = variant?.sku ?? product.sku ?? product.productId;
  const name = variant?.name ?? product.name;

  return {
    productId: product.productId,
    productVariantId: variant?.variantId,
    sku,
    name,
    description: product.shortDescription ?? product.description,
    quantity: raw.quantity!,
    unitPriceCents: priceSource.basePriceCents,
    discountedUnitPriceCents: resolveSalePriceCents(priceSource),
    options: raw.options,
    attributes: raw.attributes,
    isDigital: product.isVirtual || product.isDownloadable,
    subscriptionInfo: raw.subscriptionInfo,
  };
}

/**
 * Resolve authoritative product/variant prices, names, and SKUs from the catalog.
 * Never trusts client-supplied unitPriceCents, discountedUnitPriceCents, or taxRate.
 */
async function resolveAuthoritativeOrderItems(
  rawItems: CustomerOrderItemRequest[],
): Promise<{ items: OrderItemInput[] } | { error: string; status: number }> {
  const resolved: OrderItemInput[] = [];

  for (const raw of rawItems) {
    const product = await getProductUseCase.execute(new GetProductCommand(raw.productId!, undefined, undefined, true, false));
    if (!product) {
      return { error: `Product not found: ${raw.productId}`, status: 400 };
    }
    const item = buildAuthoritativeOrderItem(raw, product);
    if ('error' in item) return item;
    resolved.push(item);
  }

  return { items: resolved };
}

async function resolveAuthoritativeShippingCents(
  shippingMethodId?: string,
): Promise<{ shippingTotalCents: number } | { error: string; status: number }> {
  if (!shippingMethodId) {
    return { shippingTotalCents: 0 };
  }
  const shippingMethod = await getShippingMethodDetailsUseCase.getShippingMethod(shippingMethodId);
  if (!shippingMethod) {
    return { error: `Shipping method not found: ${shippingMethodId}`, status: 400 };
  }
  return { shippingTotalCents: Number(shippingMethod.costCents || 0) };
}

function getRequestCustomerId(req: HttpRequest): string | undefined {
  return req.user?.customerId || req.user?.id || req.user?._id;
}

interface ResolvedOrderScope {
  customerId?: string;
  storeId?: string;
  channelId?: string;
  orderSource: string;
  items: OrderItemInput[];
  shippingTotalCents: number;
}

function buildCreateOrderCommand(req: HttpRequest, body: CreateOrderRequestBody, scope: ResolvedOrderScope): CreateOrderCommand {
  return new CreateOrderCommand({
    customerId: scope.customerId,
    customerEmail: body.customerEmail,
    items: scope.items,
    shippingAddress: body.shippingAddress as AddressInput,
    billingAddress: body.billingAddress as AddressInput,
    basketId: body.basketId,
    storeId: scope.storeId,
    channelId: scope.channelId,
    createdByUserId: scope.customerId,
    orderSource: scope.orderSource,
    currencyCode: body.currencyCode,
    customerPhone: body.customerPhone,
    customerName: body.customerName,
    customerNotes: body.customerNotes,
    shippingTotalCents: scope.shippingTotalCents,
    hasGiftWrapping: body.hasGiftWrapping,
    giftMessage: body.giftMessage,
    isGift: body.isGift,
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
  });
}

export const createOrder = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = getRequestCustomerId(req);
  const body = req.body as CreateOrderRequestBody;
  const _channelCodeHeader = req.get('x-channel-code');

  const bodyError = validateCreateOrderBody(body);
  if (bodyError) {
    respondError(req, res, bodyError, 400);
    return;
  }

  // Resolve authoritative prices from the catalog — never trust client-supplied prices
  const itemResolution = await resolveAuthoritativeOrderItems(body.items);
  if ('error' in itemResolution) {
    respondError(req, res, itemResolution.error, itemResolution.status);
    return;
  }

  // Resolve shipping cost server-side from shippingMethodId when provided — never trust client shippingTotalCents
  const shippingResolution = await resolveAuthoritativeShippingCents(body.shippingMethodId);
  if ('error' in shippingResolution) {
    respondError(req, res, shippingResolution.error, shippingResolution.status);
    return;
  }

  const resolvedStoreId = body.storeId || req.user?.storeId;
  const resolvedChannelId = body.channelId;

  // A customer may attribute an order to a store/channel, but only to one
  // that exists, is active, and — when both are given — is assigned.
  if (resolvedStoreId || resolvedChannelId) {
    await manageSalesChannelsUseCase.assertStoreChannelAccess({
      storeId: resolvedStoreId,
      channelId: resolvedChannelId,
    });
  }

  const command = buildCreateOrderCommand(req, body, {
    customerId,
    storeId: resolvedStoreId,
    channelId: resolvedChannelId,
    orderSource: body.orderSource || 'web',
    items: itemResolution.items,
    shippingTotalCents: shippingResolution.shippingTotalCents,
  });

  const order = await createOrderUseCase.execute(command);
  respond(req, res, order, 201);
};

/**
 * Cancel an order
 * POST /orders/:orderId/cancel
 */
export const cancelOrder = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { orderId } = req.params;
  const body = req.body as { reason?: string };
  const { reason } = body;
  const customerId = req.user?.customerId || req.user?.id || req.user?._id || req.user?.id;

  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const cancelReason = reason || 'Cancelled by customer';

  const command = new CancelOrderCommand(orderId, cancelReason, customerId);
  const useCase = cancelOrderUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result, 200);
};
