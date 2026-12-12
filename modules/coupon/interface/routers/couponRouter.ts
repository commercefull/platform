/**
 * Coupon Router
 */

import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import {
  createCoupon,
  validateCoupon,
  applyCoupon,
  redeemCoupon,
  listCoupons,
  getCoupon,
  deleteCoupon,
} from '../controllers/CouponController';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requireStoreAccess } from '../../../../libs/rbac/middleware';

const router = createHttpRouter();

router.use('/coupons', isOrganizationLoggedIn);
router.use('/coupons', requireResourceAccess('coupon'), requireStoreAccess());

router.get('/coupons', asyncHandler(listCoupons));
router.post('/coupons', asyncHandler(createCoupon));
router.post('/coupons/validate', asyncHandler(validateCoupon));
router.get('/coupons/validate/:code', asyncHandler(validateCoupon));
router.post('/coupons/apply', asyncHandler(applyCoupon));
router.post('/coupons/redeem', asyncHandler(redeemCoupon));
router.get('/coupons/:couponId', asyncHandler(getCoupon));
router.delete('/coupons/:couponId', asyncHandler(deleteCoupon));

export const couponBusinessRouter = router;
export default router;
