/**
 * Promotions Landing Controller
 * Displays active promotions and coupons available to customers
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import { manageCouponsUseCase, managePromotionsUseCase } from '../../application/wired';
export const getPromotionsPage = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const promotionsResult = (await managePromotionsUseCase.findActive())
    .sort((a, b) => b.priority - a.priority || b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 20);

  const couponsResult = (
    await manageCouponsUseCase.findActiveCoupons(undefined, { limit: 20, orderBy: 'createdAt', direction: 'DESC' })
  )
    .filter(c => c.maxUsage == null || c.maxUsage > c.usageCount)
    .map(c => ({
      ...c,
      discountAmount: c.discountAmountCents,
      maxDiscountAmount: c.maxDiscountAmountCents,
      minOrderAmount: c.minOrderAmountCents,
    }));

  storefrontRespond(req, res, 'page/promotions', {
    pageName: 'Promotions & Coupons',
    promotions: promotionsResult || [],
    coupons: couponsResult || [],
    user: req.user,
  });
};
