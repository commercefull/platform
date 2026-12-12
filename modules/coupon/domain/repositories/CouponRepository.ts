/**
 * Coupon Repository Port
 *
 * Domain interface for coupon data access.
 */

import { Coupon, CouponUsage } from '../entities/Coupon';
import { PaginatedResult, PaginationOptions } from 'libs/types/pagination';

interface CouponFilters {
  code?: string;
  isActive?: boolean;
  type?: string;
  usageType?: string;
  status?: string;
  expiresAfter?: Date;
  expiresBefore?: Date;
  /** Tenant scope — own org's coupons plus platform-shared (NULL) ones. */
  organizationId?: string;
}

export interface CouponRepository {
  findById(couponId: string): Promise<Coupon | null>;
  findByCode(code: string): Promise<Coupon | null>;
  findAll(filters?: CouponFilters, pagination?: PaginationOptions): Promise<PaginatedResult<Coupon>>;
  save(coupon: Coupon): Promise<Coupon>;
  delete(couponId: string): Promise<void>;
  recordUsage(
    usage: CouponUsage | { couponId: string; basketId?: string; customerId?: string; discountAmountCents: number },
  ): Promise<CouponUsage>;
  createRedemption(redemption: {
    redemptionId: string;
    couponId: string;
    orderId: string;
    customerId?: string;
    /** Discount amount in integer cents. */
    discountAmountCents: number;
    redeemedAt: Date;
  }): Promise<boolean>;
  /** Existing redemption for (coupon, order) — idempotent-retry guard. */
  findRedemptionByOrder(couponId: string, orderId: string): Promise<{ redemptionId: string; redeemedAt: Date } | null>;
  incrementUsageCount(couponId: string): Promise<void>;
  getUsageHistory(couponId: string, limit?: number): Promise<CouponUsage[]>;
  getCustomerUsageCount(couponId: string, customerId: string): Promise<number>;
  getActiveCoupons(limit?: number): Promise<Coupon[]>;
  validateCouponCode(
    code: string,
    orderValueCents: number,
    customerId?: string,
    organizationId?: string,
  ): Promise<{ valid: boolean; coupon?: Coupon; discountAmountCents?: number; error?: string }>;
}
