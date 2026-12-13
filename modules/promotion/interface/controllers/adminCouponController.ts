import { jsonResponse, redirectResponse } from 'libs/apiResponse';
/**
 * Coupon Controller
 * Handles coupon management for the Admin Hub
 */

import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { adminRespond } from '../../../../libs/adminRespond';
import { adminOrgId } from '../../../../libs/adminOrg';
import { toMinorUnits } from '../../../../libs/money';
import { manageCouponsUseCase } from '../../application/wired';
import { parsePagination } from 'libs/validation';

// ============================================================================
// Coupon Management
// ============================================================================

export const listCoupons = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const status = req.query.status as string;
  const isActive = req.query.isActive ? req.query.isActive === 'true' : undefined;
  const limit = parsePagination(req.query, 50).limit;
  const offset = parsePagination(req.query, 20).offset;

  const coupons = await manageCouponsUseCase.findAll(adminOrgId(req), {
    isActive,
    limit,
    offset,
  });

  // Get active coupons count for stats
  const activeCoupons = await manageCouponsUseCase.findActiveCoupons(adminOrgId(req));

  adminRespond(req, res, 'promotions/coupons/index', {
    pageName: 'Coupon Management',
    coupons,
    activeCoupons: activeCoupons.length,
    filters: { status, isActive },
    pagination: { limit, offset },

    success: req.query.success || null,
  });
};

export const createCouponForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'promotions/coupons/create', {
    pageName: 'Create Coupon',
  });
};

export const createCoupon = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const {
      code,
      name,
      description,
      type,
      discountAmount,
      currencyCode,
      minOrderAmount,
      maxDiscountAmount,
      startDate,
      endDate,
      isActive,
      isOneTimeUse,
      maxUsage,
      maxUsagePerCustomer,
    } = body as {
      code: string;
      name: string;
      description?: string;
      type: 'percentage' | 'fixedAmount' | 'freeShipping' | 'buyXGetY' | 'firstOrder' | 'giftCard';
      discountAmount?: string;
      currencyCode?: string;
      minOrderAmount?: string;
      maxDiscountAmount?: string;
      startDate?: string;
      endDate?: string;
      isActive?: string;
      isOneTimeUse?: string;
      maxUsage?: string;
      maxUsagePerCustomer?: string;
    };

    const couponCurrency = currencyCode || 'USD';
    const coupon = await manageCouponsUseCase.create({
      code,
      name,
      description: description || undefined,
      type: type as Parameters<typeof manageCouponsUseCase.create>[0]['type'],
      discountAmountCents: discountAmount
        ? type === 'percentage'
          ? parseFloat(discountAmount)
          : toMinorUnits(parseFloat(discountAmount), couponCurrency)
        : undefined,
      currencyCode: couponCurrency,
      minOrderAmountCents: minOrderAmount ? toMinorUnits(parseFloat(minOrderAmount), couponCurrency) : undefined,
      maxDiscountAmountCents: maxDiscountAmount ? toMinorUnits(parseFloat(maxDiscountAmount), couponCurrency) : undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      isActive: isActive === 'true',
      isOneTimeUse: isOneTimeUse === 'true',
      maxUsage: maxUsage ? parseInt(maxUsage) : undefined,
      maxUsagePerCustomer: maxUsagePerCustomer ? parseInt(maxUsagePerCustomer) : 1,
      organizationId: adminOrgId(req),
    });

    redirectResponse(res, `/admin/promotions/coupons/${coupon.promotionCouponId}?success=Coupon created successfully`);
  } catch (error: unknown) {
    logger.warn('Error:', error);

    adminRespond(req, res, 'promotions/coupons/create', {
      pageName: 'Create Coupon',
      error: (error as Error).message || 'Failed to create coupon',
      formData: req.body as HttpRequestBody,
    });
  }
};

export const viewCoupon = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { couponId } = req.params;

  const coupon = await manageCouponsUseCase.findById(couponId);

  if (!coupon) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Coupon not found',
    });
    return;
  }

  // Get usage records
  const usage = await manageCouponsUseCase.getUsage(couponId);

  adminRespond(req, res, 'promotions/coupons/view', {
    pageName: `Coupon: ${coupon.name}`,
    coupon,
    usage,

    success: req.query.success || null,
  });
};

export const editCouponForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { couponId } = req.params;

  const coupon = await manageCouponsUseCase.findById(couponId);

  if (!coupon) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Coupon not found',
    });
    return;
  }

  adminRespond(req, res, 'promotions/coupons/edit', {
    pageName: `Edit: ${coupon.name}`,
    coupon,
  });
};

interface CouponFormFields {
  name?: string;
  description?: string;
  type?: string;
  discountAmount?: string;
  currencyCode?: string;
  minOrderAmount?: string;
  maxDiscountAmount?: string;
  startDate?: string;
  endDate?: string;
  isActive?: string;
  isOneTimeUse?: string;
  maxUsage?: string;
  maxUsagePerCustomer?: string;
}

function buildCouponUpdates(body: CouponFormFields): Record<string, unknown> {
  const updates: Record<string, unknown> = {};
  const verbatim = (field: keyof CouponFormFields, key: string): void => {
    const value = body[field];
    if (value !== undefined) updates[key] = value;
  };
  const orUndefined = (field: keyof CouponFormFields, key: string): void => {
    const value = body[field];
    if (value !== undefined) updates[key] = value || undefined;
  };
  const convert = <T>(field: keyof CouponFormFields, key: string, fn: (v: string) => T): void => {
    const value = body[field];
    if (value !== undefined) updates[key] = value ? fn(value) : undefined;
  };
  const boolFlag = (field: keyof CouponFormFields, key: string): void => {
    const value = body[field];
    if (value !== undefined) updates[key] = value === 'true';
  };

  verbatim('name', 'name');
  orUndefined('description', 'description');
  verbatim('type', 'type');
  convert('discountAmount', 'discountAmount', parseFloat);
  verbatim('currencyCode', 'currencyCode');
  convert('minOrderAmount', 'minOrderAmount', parseFloat);
  convert('maxDiscountAmount', 'maxDiscountAmount', parseFloat);
  convert('startDate', 'startDate', v => new Date(v));
  convert('endDate', 'endDate', v => new Date(v));
  boolFlag('isActive', 'isActive');
  boolFlag('isOneTimeUse', 'isOneTimeUse');
  convert('maxUsage', 'maxUsage', v => parseInt(v));
  convert('maxUsagePerCustomer', 'maxUsagePerCustomer', v => parseInt(v));
  return updates;
}

export const updateCoupon = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { couponId } = req.params;
  const body = req.body as HttpRequestBody;
  const updates = buildCouponUpdates(body as CouponFormFields);

  const _coupon = await manageCouponsUseCase.update(couponId, updates);

  redirectResponse(res, `/admin/promotions/coupons/${couponId}?success=Coupon updated successfully`);
};

export const deleteCoupon = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { couponId } = req.params;

  const success = await manageCouponsUseCase.delete(couponId);

  if (!success) {
    throw new Error('Failed to delete coupon');
  }

  jsonResponse(res, 200, { success: true, message: 'Coupon deleted successfully' });
};

export const validateCoupon = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const body = req.body as HttpRequestBody;
  const { code, orderTotalCents, customerId } = body as { code: string; orderTotalCents: number; customerId: string };

  const result = await manageCouponsUseCase.validate(code, orderTotalCents, customerId, adminOrgId(req));

  jsonResponse(res, 200, {
    valid: result.valid,
    coupon: result.coupon,
    message: result.message,
    discountAmountCents: result.coupon ? manageCouponsUseCase.calculateDiscount(result.coupon, orderTotalCents) : 0,
  });
};
