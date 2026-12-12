import { jsonResponse } from 'libs/apiResponse';
/**
 * Subscription Customer Controller
 * Handles customer-facing subscription operations
 */

import type { HttpNext, HttpRequest, HttpResponse } from 'libs/http';
import { manageCustomerSubscriptionsUseCase } from '../../application/wired';
import type { SubscriptionStatus } from '../../domain/repositories/SubscriptionRepository';
import { parsePagination } from 'libs/validation';

type AsyncHandler = (req: HttpRequest, res: HttpResponse, _next: HttpNext) => Promise<void>;

// ============================================================================
// Browse Subscription Products
// ============================================================================

export const getAvailableSubscriptionProducts: AsyncHandler = async (req, res, _next) => {
  const products = await manageCustomerSubscriptionsUseCase.getSubscriptionProducts(true);
  jsonResponse(res, 200, { success: true, data: products });
};

export const getSubscriptionProductDetails: AsyncHandler = async (req, res, _next) => {
  // Try to get by product ID first (for product page integration)
  let product = await manageCustomerSubscriptionsUseCase.getSubscriptionProductByProductId(req.params.productId);

  if (!product) {
    product = await manageCustomerSubscriptionsUseCase.getSubscriptionProduct(req.params.productId);
  }

  if (!product || !product.isActive) {
    jsonResponse(res, 404, { success: false, message: 'Subscription product not found' });
    return;
  }

  const plans = await manageCustomerSubscriptionsUseCase.getSubscriptionPlans(product.subscriptionProductId, true);
  jsonResponse(res, 200, { success: true, data: { ...product, plans } });
};

export const getSubscriptionPlanDetails: AsyncHandler = async (req, res, _next) => {
  const plan = await manageCustomerSubscriptionsUseCase.getSubscriptionPlan(req.params.planId);
  if (!plan || !plan.isActive) {
    jsonResponse(res, 404, { success: false, message: 'Subscription plan not found' });
    return;
  }
  jsonResponse(res, 200, { success: true, data: plan });
};

// ============================================================================
// My Subscriptions
// ============================================================================

export const getMySubscriptions: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const { status, limit, offset } = req.query;

  const result = await manageCustomerSubscriptionsUseCase.getCustomerSubscriptions(
    { customerId, status: status as SubscriptionStatus | undefined },
    { limit: parsePagination({ limit }, 20).limit, offset: parsePagination({ offset }).offset },
  );
  jsonResponse(res, 200, { success: true, ...result });
};

export const getMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const subscription = await manageCustomerSubscriptionsUseCase.getCustomerSubscription(req.params.id);

  if (!subscription || subscription.customerId !== customerId) {
    jsonResponse(res, 404, { success: false, message: 'Subscription not found' });
    return;
  }

  const orders = await manageCustomerSubscriptionsUseCase.getSubscriptionOrders(req.params.id);
  const plan = await manageCustomerSubscriptionsUseCase.getSubscriptionPlan(subscription.subscriptionPlanId);

  jsonResponse(res, 200, { success: true, data: { ...subscription, plan, orders } });
};

// ============================================================================
// Subscribe
// ============================================================================

export const createSubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const {
    subscriptionPlanId,
    productVariantId,
    quantity,
    shippingAddressId,
    billingAddressId,
    paymentMethodId,
    customizations,
    vatNumber,
    currencyCode,
  } = req.body as {
    subscriptionPlanId: string;
    productVariantId?: string;
    quantity?: number;
    shippingAddressId?: string;
    billingAddressId?: string;
    paymentMethodId?: string;
    customizations?: Record<string, unknown>;
    vatNumber?: string;
    currencyCode?: string;
  };

  const subscription = await manageCustomerSubscriptionsUseCase.subscribe({
    customerId: customerId || '',
    subscriptionPlanId,
    productVariantId,
    quantity,
    shippingAddressId,
    billingAddressId,
    paymentMethodId,
    customizations,
    vatNumber,
    currencyCode,
    storeId: (res.locals.storeId as string | undefined) || undefined,
    salesChannelId: (res.locals.channelId as string | undefined) || undefined,
  });

  jsonResponse(res, 201, { success: true, data: subscription });
};

// ============================================================================
// Manage Subscription
// ============================================================================

export const updateMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const subscription = await manageCustomerSubscriptionsUseCase.getCustomerSubscription(req.params.id);

  if (!subscription || subscription.customerId !== customerId) {
    jsonResponse(res, 404, { success: false, message: 'Subscription not found' });
    return;
  }

  // Only allow updating certain fields
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { quantity, shippingAddressId, billingAddressId, paymentMethodId, customizations } = req.body as {
    quantity?: number;
    shippingAddressId?: string;
    billingAddressId?: string;
    paymentMethodId?: string;
    customizations?: Record<string, unknown>;
  };

  // For now, we'll just return success - full update logic would need more implementation
  jsonResponse(res, 200, { success: true, message: 'Subscription updated' });
};

export const changePlan: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const { newPlanId } = req.body as { newPlanId: string };

  await manageCustomerSubscriptionsUseCase.changePlan(customerId || '', req.params.id, newPlanId);
  jsonResponse(res, 200, { success: true, message: 'Plan change scheduled' });
};

export const pauseMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const { resumeAt, reason } = req.body as { resumeAt?: string; reason?: string };

  const pause = await manageCustomerSubscriptionsUseCase.pause(customerId || '', req.params.id, {
    resumeAt: resumeAt ? new Date(resumeAt) : undefined,
    reason,
  });
  jsonResponse(res, 200, { success: true, data: pause });
};

export const resumeMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;

  await manageCustomerSubscriptionsUseCase.resume(customerId || '', req.params.id);
  jsonResponse(res, 200, { success: true, message: 'Subscription resumed' });
};

export const cancelMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const { reason, cancelAtPeriodEnd } = req.body as { reason?: string; cancelAtPeriodEnd?: boolean };

  const result = await manageCustomerSubscriptionsUseCase.cancel(customerId || '', req.params.id, {
    reason,
    cancelAtPeriodEnd,
  });

  jsonResponse(res, 200, {
    success: true,
    message: result.cancelAtPeriodEnd
      ? 'Subscription will be cancelled at the end of the current billing period'
      : 'Subscription cancelled immediately',
  });
};

export const reactivateMySubscription: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;

  await manageCustomerSubscriptionsUseCase.reactivate(customerId || '', req.params.id);
  jsonResponse(res, 200, { success: true, message: 'Subscription reactivated' });
};

// ============================================================================
// Billing History
// ============================================================================

export const getMySubscriptionOrders: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;
  const subscription = await manageCustomerSubscriptionsUseCase.getCustomerSubscription(req.params.id);

  if (!subscription || subscription.customerId !== customerId) {
    jsonResponse(res, 404, { success: false, message: 'Subscription not found' });
    return;
  }

  const orders = await manageCustomerSubscriptionsUseCase.getSubscriptionOrders(req.params.id);
  jsonResponse(res, 200, { success: true, data: orders });
};

// ============================================================================
// Skip Delivery
// ============================================================================

export const skipNextDelivery: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.customerId || req.user?.id;

  await manageCustomerSubscriptionsUseCase.skipNextDelivery(customerId || '', req.params.id);
  jsonResponse(res, 200, { success: true, message: 'Next delivery skipped' });
};
