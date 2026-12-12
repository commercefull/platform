/**
 * Promotions Landing Controller
 * Displays active promotions and coupons available to customers
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import { query } from '../../../../libs/db';

import { PROMOTION_COLUMNS, PROMOTION_COUPON_COLUMNS } from 'libs/db/columns';
export const getPromotionsPage = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const promotionsResult = await query<Array<Record<string, unknown>>>(
    `SELECT ${PROMOTION_COLUMNS} FROM "promotion" WHERE status = 'active' AND "startDate" <= now() AND "endDate" >= now() ORDER BY priority DESC, "createdAt" DESC LIMIT 20`,
  );

  const couponsResult = await query<Array<Record<string, unknown>>>(
    `SELECT ${PROMOTION_COUPON_COLUMNS} FROM "promotionCoupon" WHERE "isActive" = true AND ("endDate" IS NULL OR "endDate" >= now()) AND ("maxUsage" IS NULL OR "maxUsage" > "usageCount") ORDER BY "createdAt" DESC LIMIT 20`,
  );

  storefrontRespond(req, res, 'page/promotions', {
    pageName: 'Promotions & Coupons',
    promotions: promotionsResult || [],
    coupons: couponsResult || [],
    user: req.user,
  });
};
