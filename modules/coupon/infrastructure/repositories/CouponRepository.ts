/**
 * Coupon Repository Implementation
 * PostgreSQL implementation for coupon management
 */

import { query, queryOne } from '../../../../libs/db';
import { generateUUID } from '../../../../libs/uuid';
import { Coupon, CouponUsage, DiscountType } from '../../domain/entities/Coupon';
import { PromotionCoupon } from '../../../../libs/db/types';
import { PaginatedResult, PaginationOptions } from 'libs/types/pagination';
import type { PromotionCoupon as DbPromotionCoupon, PromotionCouponUsage as DbPromotionCouponUsage } from '../../../../libs/db/types';
import { buildOrderClause } from '../../../../libs/db/searchHelpers';
import { keysetPredicate, nextCursorFor } from '../../../../libs/db/pagination';

import { PROMOTION_COUPON_COLUMNS, PROMOTION_COUPON_USAGE_COLUMNS } from 'libs/db/columns';
// ORDER BY cannot be parameterized — sort keys must come from this allowlist (SEC-01).
const COUPON_SORTABLE_COLUMNS = ['code', 'name', 'type', 'usageCount', 'startDate', 'endDate', 'createdAt', 'updatedAt'] as const;

export interface CouponFilters {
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

export class CouponRepository {
  async findById(couponId: string): Promise<Coupon | null> {
    const row = await queryOne<DbPromotionCoupon>(
      'SELECT "promotionCouponId", "createdAt", "updatedAt", "code", "promotionId", "name", "description", "type", "discountAmount", "currencyCode", "minOrderAmountCents", "maxDiscountAmountCents", "startDate", "endDate", "isActive", "isOneTimeUse", "maxUsage", "usageCount", "maxUsagePerCustomer", "generationMethod", "isReferral", "referrerId", "isPublic", "organizationId" FROM "promotionCoupon" WHERE "promotionCouponId" = $1',
      [couponId],
    );

    if (!row) return null;
    return this.mapToCoupon(row);
  }

  async findByCode(code: string, organizationId?: string): Promise<Coupon | null> {
    if (!code) return null;
    const params: unknown[] = [code.toUpperCase()];
    let sql = `SELECT ${PROMOTION_COUPON_COLUMNS} FROM "promotionCoupon" WHERE code = $1 AND "isActive" = true`;
    if (organizationId) {
      params.push(organizationId);
      sql += ` AND ("organizationId" IS NULL OR "organizationId" = $2)`;
    }
    sql += ' LIMIT 1';
    const row = await queryOne<DbPromotionCoupon>(sql, params);

    if (!row) return null;
    return this.mapToCoupon(row);
  }

  async findAll(filters?: CouponFilters, pagination?: PaginationOptions): Promise<PaginatedResult<Coupon>> {
    const limit = pagination?.limit || 20;
    const offset = pagination?.offset || 0;
    const orderClause = buildOrderClause(pagination?.orderBy, pagination?.orderDirection, COUPON_SORTABLE_COLUMNS, 'createdAt');

    const { whereClause, params } = this.buildWhereClause(filters);

    if (pagination?.cursor) {
      const rows = await query<DbPromotionCoupon[]>(
        `SELECT ${PROMOTION_COUPON_COLUMNS} FROM "promotionCoupon" ${whereClause}${keysetPredicate('promotionCouponId', params.length + 1)}
         ORDER BY "promotionCouponId" DESC
         LIMIT $${params.length + 2}`,
        [...params, pagination.cursor, limit],
      );
      const coupons = (rows || []).map(row => this.mapToCoupon(row));
      return {
        data: coupons,
        total: -1,
        limit,
        offset: 0,
        hasMore: coupons.length === limit,
        length: coupons.length,
        nextCursor: nextCursorFor(coupons, c => c.couponId, limit),
      };
    }

    const countResult = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "promotionCoupon" ${whereClause}`, params);
    const total = parseInt(countResult?.count || '0');

    const rows = await query<DbPromotionCoupon[]>(
      `SELECT ${PROMOTION_COUPON_COLUMNS} FROM "promotionCoupon" ${whereClause}
       ORDER BY ${orderClause}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );

    const coupons = (rows || []).map(row => this.mapToCoupon(row));

    return {
      data: coupons,
      total,
      limit,
      offset,
      hasMore: offset + coupons.length < total,
      length: total,
    };
  }

  async save(coupon: Coupon): Promise<Coupon> {
    const existing = await queryOne<{ promotionCouponId: string }>(
      'SELECT "promotionCouponId" FROM "promotionCoupon" WHERE "promotionCouponId" = $1',
      [coupon.couponId],
    );

    if (existing) {
      await this.updateCoupon(coupon);
    } else {
      await this.insertCoupon(coupon);
    }

    return coupon;
  }

  private mappedType(coupon: Coupon): string {
    if (coupon.type === 'fixed_amount') return 'fixedAmount';
    if (coupon.type === 'free_shipping') return 'freeShipping';
    return coupon.type;
  }

  private couponRowValues(coupon: Coupon, now: string) {
    return {
      code: coupon.code,
      name: coupon.name,
      description: coupon.description ?? null,
      type: this.mappedType(coupon),
      discountAmount: String(coupon.value),
      currencyCode: coupon.currency ?? 'USD',
      minOrderAmountCents: coupon.minOrderValueCents ?? null,
      maxDiscountAmountCents: coupon.maxDiscountAmountCents ?? null,
      isOneTimeUse: coupon.usageType === 'single_use',
      maxUsage: coupon.usageLimit ?? null,
      usageCount: coupon.usageCount,
      maxUsagePerCustomer: coupon.customerUsageLimit ?? null,
      isActive: coupon.isActive,
      startDate: coupon.startsAt?.toISOString() ?? now,
      endDate: coupon.expiresAt?.toISOString() ?? null,
      promotionId: coupon.promotionId ?? null,
      organizationId: coupon.organizationId ?? null,
    };
  }

  private async updateCoupon(coupon: Coupon): Promise<void> {
    const now = new Date().toISOString();
    const v = this.couponRowValues(coupon, now);
    await query(
      `UPDATE "promotionCoupon" SET
          code = $1, name = $2, description = $3, type = $4, "discountAmount" = $5,
          "currencyCode" = $6, "minOrderAmountCents" = $7, "maxDiscountAmountCents" = $8,
          "isOneTimeUse" = $9, "maxUsage" = $10, "usageCount" = $11,
          "maxUsagePerCustomer" = $12, "isActive" = $13,
          "startDate" = $14, "endDate" = $15,
          "updatedAt" = $16, "promotionId" = $18, "organizationId" = $19
        WHERE "promotionCouponId" = $17`,
      [
        v.code,
        v.name,
        v.description,
        v.type,
        v.discountAmount,
        v.currencyCode,
        v.minOrderAmountCents,
        v.maxDiscountAmountCents,
        v.isOneTimeUse,
        v.maxUsage,
        v.usageCount,
        v.maxUsagePerCustomer,
        v.isActive,
        v.startDate,
        v.endDate,
        now,
        coupon.couponId,
        v.promotionId,
        v.organizationId,
      ],
    );
  }

  private async insertCoupon(coupon: Coupon): Promise<void> {
    const now = new Date().toISOString();
    const v = this.couponRowValues(coupon, now);
    await query(
      `INSERT INTO "promotionCoupon" (
          "promotionCouponId", code, name, description, type, "discountAmount",
          "currencyCode", "minOrderAmountCents", "maxDiscountAmountCents",
          "isOneTimeUse", "maxUsage", "usageCount", "maxUsagePerCustomer",
          "isActive", "startDate", "endDate", "generationMethod", "isReferral", "isPublic",
          "promotionId", "organizationId", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`,
      [
        coupon.couponId,
        v.code,
        v.name,
        v.description,
        v.type,
        v.discountAmount,
        v.currencyCode,
        v.minOrderAmountCents,
        v.maxDiscountAmountCents,
        v.isOneTimeUse,
        v.maxUsage,
        v.usageCount,
        v.maxUsagePerCustomer,
        v.isActive,
        v.startDate,
        v.endDate,
        'manual',
        false,
        false,
        v.promotionId,
        v.organizationId,
        now,
        now,
      ],
    );
  }

  async delete(couponId: string): Promise<void> {
    await query('DELETE FROM "promotionCoupon" WHERE "promotionCouponId" = $1', [couponId]);
  }

  // Coupon Usage tracking
  async recordUsage(
    usage: CouponUsage | { couponId: string; basketId?: string; customerId?: string; discountAmountCents: number; currencyCode?: string },
  ): Promise<CouponUsage> {
    const now = new Date().toISOString();
    const fullUsage: CouponUsage = {
      usageId: 'usageId' in usage ? (usage as CouponUsage).usageId : generateUUID(),
      couponId: usage.couponId,
      orderId: 'orderId' in usage ? (usage as CouponUsage).orderId : '',
      customerId: usage.customerId || '',
      discountAmountCents: usage.discountAmountCents,
      usedAt: 'usedAt' in usage ? (usage as CouponUsage).usedAt : new Date(),
    };

    await query(
      `INSERT INTO "promotionCouponUsage" (
        "promotionCouponUsageId", "promotionCouponId", "orderId", "customerId", "discountAmountCents", "currencyCode", "usedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        fullUsage.usageId,
        fullUsage.couponId,
        fullUsage.orderId || null,
        fullUsage.customerId || null,
        fullUsage.discountAmountCents,
        'currencyCode' in usage && usage.currencyCode ? usage.currencyCode : 'USD',
        now,
      ],
    );

    // Update coupon usage count
    await query('UPDATE "promotionCoupon" SET "usageCount" = "usageCount" + 1, "updatedAt" = $1 WHERE "promotionCouponId" = $2', [
      now,
      fullUsage.couponId,
    ]);

    return fullUsage;
  }

  async createRedemption(redemption: {
    redemptionId: string;
    couponId: string;
    orderId: string;
    customerId?: string;
    discountAmountCents: number;
    currencyCode?: string;
    redeemedAt: Date;
  }): Promise<boolean> {
    const inserted = await queryOne<{ promotionCouponUsageId: string }>(
      `INSERT INTO "promotionCouponUsage" (
        "promotionCouponUsageId", "promotionCouponId", "orderId", "customerId", "discountAmountCents", "currencyCode", "usedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT DO NOTHING
      RETURNING "promotionCouponUsageId"`,
      [
        redemption.redemptionId,
        redemption.couponId,
        redemption.orderId,
        redemption.customerId || null,
        redemption.discountAmountCents,
        redemption.currencyCode || 'USD',
        redemption.redeemedAt.toISOString(),
      ],
    );
    return !!inserted;
  }

  async findRedemptionByOrder(couponId: string, orderId: string): Promise<{ redemptionId: string; redeemedAt: Date } | null> {
    const row = await queryOne<{ promotionCouponUsageId: string; usedAt: string }>(
      'SELECT "promotionCouponUsageId", "usedAt" FROM "promotionCouponUsage" WHERE "promotionCouponId" = $1 AND "orderId" = $2 LIMIT 1',
      [couponId, orderId],
    );
    return row ? { redemptionId: row.promotionCouponUsageId, redeemedAt: new Date(row.usedAt) } : null;
  }

  async incrementUsageCount(couponId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "promotionCoupon" SET "usageCount" = "usageCount" + 1, "updatedAt" = $1 WHERE "promotionCouponId" = $2', [
      now,
      couponId,
    ]);
  }

  async getUsageHistory(couponId: string, limit: number = 50): Promise<CouponUsage[]> {
    const rows = await query<DbPromotionCouponUsage[]>(
      `SELECT ${PROMOTION_COUPON_USAGE_COLUMNS} FROM "promotionCouponUsage" WHERE "promotionCouponId" = $1 ORDER BY "usedAt" DESC LIMIT $2`,
      [couponId, limit],
    );

    return (rows || []).map(row => ({
      usageId: row.promotionCouponUsageId,
      couponId: row.promotionCouponId,
      orderId: row.orderId ?? '',
      customerId: row.customerId ?? '',
      discountAmountCents: Number(row.discountAmountCents),
      usedAt: new Date(row.usedAt),
    }));
  }

  async getCustomerUsageCount(couponId: string, customerId: string): Promise<number> {
    const row = await queryOne<{ count: string }>(
      'SELECT COUNT(*) as count FROM "promotionCouponUsage" WHERE "promotionCouponId" = $1 AND "customerId" = $2',
      [couponId, customerId],
    );

    return parseInt(row?.count || '0');
  }

  async getActiveCoupons(limit: number = 100): Promise<Coupon[]> {
    const rows = await query<DbPromotionCoupon[]>(
      `SELECT ${PROMOTION_COUPON_COLUMNS} FROM "promotionCoupon" WHERE "isActive" = true
      AND ("startDate" IS NULL OR "startDate" <= NOW())
      AND ("endDate" IS NULL OR "endDate" > NOW())
      ORDER BY "createdAt" DESC
      LIMIT $1`,
      [limit],
    );

    return (rows || []).map(row => this.mapToCoupon(row));
  }

  async validateCouponCode(
    code: string,
    orderValueCents: number,
    customerId?: string,
    organizationId?: string,
  ): Promise<{
    valid: boolean;
    coupon?: Coupon;
    discountAmountCents?: number;
    error?: string;
  }> {
    const coupon = await this.findByCode(code, organizationId);

    if (!coupon) {
      return { valid: false, error: 'Coupon not found' };
    }

    // All eligibility rules should be enforced by coupon configuration and domain rules

    if (coupon.status !== 'active') {
      return { valid: false, error: `Coupon is ${coupon.status}` };
    }

    if (!coupon.canBeApplied(orderValueCents, customerId)) {
      return { valid: false, error: 'Coupon cannot be applied to this order' };
    }

    // Check customer usage limit
    if (customerId && coupon.customerUsageLimit) {
      const usageCount = await this.getCustomerUsageCount(coupon.couponId, customerId);
      if (usageCount >= coupon.customerUsageLimit) {
        return { valid: false, error: 'Coupon usage limit exceeded for this customer' };
      }
    }

    const discountAmountCents = coupon.calculateDiscount(orderValueCents);

    return {
      valid: true,
      coupon,
      discountAmountCents,
    };
  }

  // Helper methods
  private buildFilterConditions(filters: CouponFilters | undefined, conditions: string[], params: unknown[]): void {
    if (filters?.code) {
      conditions.push('code = $' + (params.length + 1));
      params.push(filters.code.toUpperCase());
    }

    if (filters?.isActive !== undefined) {
      conditions.push('"isActive" = $' + (params.length + 1));
      params.push(filters.isActive);
    }

    if (filters?.type) {
      conditions.push('type = $' + (params.length + 1));
      params.push(filters.type);
    }

    if (filters?.usageType) {
      conditions.push('"isOneTimeUse" = $' + (params.length + 1));
      params.push(filters.usageType === 'single_use');
    }

    if (filters?.expiresAfter) {
      conditions.push('"endDate" > $' + (params.length + 1));
      params.push(filters.expiresAfter.toISOString());
    }

    if (filters?.expiresBefore) {
      conditions.push('"endDate" < $' + (params.length + 1));
      params.push(filters.expiresBefore.toISOString());
    }
  }

  private buildWhereClause(filters?: CouponFilters): { whereClause: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    // Tenant scope — own org's coupons plus platform-shared (NULL) ones.
    if (filters?.organizationId) {
      conditions.push('("organizationId" IS NULL OR "organizationId" = $' + (params.length + 1) + ')');
      params.push(filters.organizationId);
    }

    this.buildFilterConditions(filters, conditions, params);

    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }

  private mapToCoupon(row: PromotionCoupon): Coupon {
    const type = row.type;
    const mappedType: DiscountType = type === 'fixedAmount' ? 'fixed_amount' : (type as DiscountType);
    return Coupon.reconstitute({
      couponId: row.promotionCouponId,
      code: row.code,
      name: row.name,
      promotionId: row.promotionId ?? undefined,
      organizationId: row.organizationId ?? undefined,
      description: row.description ?? undefined,
      type: mappedType,
      value: parseFloat(String(row.discountAmount ?? 0)),
      currency: row.currencyCode ?? undefined,
      minOrderValueCents: row.minOrderAmountCents != null ? Number(row.minOrderAmountCents) : undefined,
      maxDiscountAmountCents: row.maxDiscountAmountCents != null ? Number(row.maxDiscountAmountCents) : undefined,
      usageType: row.isOneTimeUse ? 'single_use' : 'multi_use',
      usageLimit: row.maxUsage ?? undefined,
      usageCount: row.usageCount,
      customerUsageLimit: row.maxUsagePerCustomer ?? undefined,
      conditions: [],
      isActive: Boolean(row.isActive),
      startsAt: row.startDate ? new Date(row.startDate) : undefined,
      expiresAt: row.endDate ? new Date(row.endDate) : undefined,
      applicableProducts: undefined,
      applicableCategories: undefined,
      applicableCustomerGroups: undefined,
      excludedProducts: undefined,
      excludedCategories: undefined,
      createdBy: '',
      metadata: undefined,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    });
  }
}

export default new CouponRepository();
