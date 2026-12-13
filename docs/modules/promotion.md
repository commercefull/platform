# Promotion Feature

## Overview

The Promotion feature manages discounts, coupons, gift cards, and promotional campaigns. It supports various discount types including percentage, fixed amount, buy-X-get-Y, and cart-level promotions.

---

## Use Cases

| ID         | Use Case                | Actor          | Purpose                                                                                             |
| ---------- | ----------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| UC-PRO-001 | List Promotions         | Merchant/Admin | List all promotional campaigns with optional status/type filtering                                  |
| UC-PRO-002 | Create Promotion        | Merchant/Admin | Create a promotion (percentage, fixed, buy_x_get_y, free_shipping) with conditions and usage limits |
| UC-PRO-003 | Get Promotion           | Merchant/Admin | Retrieve a specific promotion by ID                                                                 |
| UC-PRO-004 | Update Promotion        | Merchant/Admin | Update an existing promotion's configuration                                                        |
| UC-PRO-005 | Delete Promotion        | Merchant/Admin | Permanently delete a promotion                                                                      |
| UC-PRO-006 | Activate Promotion      | Merchant/Admin | Activate a paused or inactive promotion                                                             |
| UC-PRO-007 | Pause Promotion         | Merchant/Admin | Pause an active promotion                                                                           |
| UC-PRO-008 | List Gift Cards         | Merchant/Admin | List all gift cards with optional status filtering                                                  |
| UC-PRO-009 | Get Gift Card           | Merchant/Admin | Retrieve a specific gift card by ID                                                                 |
| UC-PRO-010 | Create Gift Card        | Merchant/Admin | Create a gift card with initial balance, optional expiration, and optional recipient email delivery |
| UC-PRO-011 | Activate Gift Card      | Merchant/Admin | Activate an inactive gift card so it can be used for purchases                                      |
| UC-PRO-012 | Refund to Gift Card     | Merchant/Admin | Increase a gift card's balance as part of a return/refund                                           |
| UC-PRO-013 | Cancel Gift Card        | Merchant/Admin | Cancel a gift card with a reason                                                                    |
| UC-PRO-014 | Apply Coupon            | Customer       | Apply a valid coupon code to the cart at checkout                                                   |
| UC-PRO-015 | Remove Coupon           | Customer       | Remove an applied coupon from the cart                                                              |
| UC-PRO-016 | Check Gift Card Balance | Customer/Guest | Check the current balance of a gift card by code                                                    |
| UC-PRO-017 | Apply Gift Card         | Customer       | Apply a gift card balance to the order at checkout with partial redemption support                  |

## Events Emitted

| Event                 | Trigger                    | Payload                        |
| --------------------- | -------------------------- | ------------------------------ |
| `promotion.created`   | Promotion created          | promotionId, type              |
| `promotion.activated` | Promotion activated        | promotionId                    |
| `promotion.paused`    | Promotion paused           | promotionId                    |
| `promotion.used`      | Promotion applied to order | promotionId, orderId, discount |
| `coupon.created`      | Coupon created             | couponId, code                 |
| `coupon.redeemed`     | Coupon used                | couponId, orderId              |
| `giftcard.created`    | Gift card created          | giftCardId                     |
| `giftcard.activated`  | Gift card activated        | giftCardId                     |
| `giftcard.redeemed`   | Gift card used             | giftCardId, amount, orderId    |
| `giftcard.refunded`   | Refund to gift card        | giftCardId, amount             |

---

## Integration Test Coverage

| Use Case                 | Test File                              | Status |
| ------------------------ | -------------------------------------- | ------ |
| UC-PRO-001 to UC-PRO-007 | `promotion/cartPromotion.skip.test.ts` | 🟡     |
| UC-PRO-008 to UC-PRO-013 | `promotion/giftcard.test.ts`           | ✅     |
| UC-PRO-014 to UC-PRO-015 | `promotion/coupon.test.ts`             | ✅     |
| UC-PRO-016 to UC-PRO-017 | `promotion/couponExpanded.test.ts`     | ✅     |
| UC-PRO-018 to UC-PRO-020 | `promotion/giftcard-customer.test.ts`  | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                             | Controller                                  | Description                                                                                                                                             |
| ------ | ---------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/admin/promotions`                                  | `asyncHandler(listPromotions)`              | —                                                                                                                                                       |
| POST   | `/admin/promotions`                                  | `asyncHandler(createPromotion)`             | —                                                                                                                                                       |
| GET    | `/admin/promotions/:promotionId`                     | `asyncHandler(viewPromotion)`               | :promotionId catch-alls must come last — they would otherwise shadow the literal /promotions/coupons, /promotions/gift-cards, /promotions/preview paths |
| POST   | `/admin/promotions/:promotionId`                     | `asyncHandler(updatePromotion)`             | —                                                                                                                                                       |
| PUT    | `/admin/promotions/:promotionId`                     | `asyncHandler(updatePromotion)`             | —                                                                                                                                                       |
| DELETE | `/admin/promotions/:promotionId`                     | `asyncHandler(deletePromotion)`             | —                                                                                                                                                       |
| GET    | `/admin/promotions/:promotionId/edit`                | `asyncHandler(editPromotionForm)`           | —                                                                                                                                                       |
| GET    | `/admin/promotions/coupons`                          | `asyncHandler(listCoupons)`                 | —                                                                                                                                                       |
| POST   | `/admin/promotions/coupons`                          | `asyncHandler(createCoupon)`                | —                                                                                                                                                       |
| GET    | `/admin/promotions/coupons/:couponId`                | `asyncHandler(viewCoupon)`                  | —                                                                                                                                                       |
| POST   | `/admin/promotions/coupons/:couponId`                | `asyncHandler(updateCoupon)`                | —                                                                                                                                                       |
| DELETE | `/admin/promotions/coupons/:couponId`                | `asyncHandler(deleteCoupon)`                | —                                                                                                                                                       |
| GET    | `/admin/promotions/coupons/:couponId/edit`           | `asyncHandler(editCouponForm)`              | —                                                                                                                                                       |
| GET    | `/admin/promotions/coupons/create`                   | `asyncHandler(createCouponForm)`            | —                                                                                                                                                       |
| POST   | `/admin/promotions/coupons/validate`                 | `asyncHandler(validateCoupon)`              | —                                                                                                                                                       |
| GET    | `/admin/promotions/create`                           | `asyncHandler(createPromotionForm)`         | —                                                                                                                                                       |
| GET    | `/admin/promotions/gift-cards`                       | `asyncHandler(listGiftCards)`               | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards`                       | `asyncHandler(createGiftCard)`              | —                                                                                                                                                       |
| GET    | `/admin/promotions/gift-cards/:giftCardId`           | `asyncHandler(viewGiftCard)`                | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards/:giftCardId/activate`  | `asyncHandler(activateGiftCardAction)`      | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards/:giftCardId/assign`    | `asyncHandler(assignGiftCardAction)`        | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards/:giftCardId/cancel`    | `asyncHandler(cancelGiftCardAction)`        | —                                                                                                                                                       |
| GET    | `/admin/promotions/gift-cards/:giftCardId/edit`      | `asyncHandler(editGiftCardForm)`            | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards/:giftCardId/refund`    | `asyncHandler(refundToGiftCardAction)`      | —                                                                                                                                                       |
| POST   | `/admin/promotions/gift-cards/:giftCardId/reload`    | `asyncHandler(reloadGiftCardAction)`        | —                                                                                                                                                       |
| GET    | `/admin/promotions/gift-cards/balance/:code`         | `asyncHandler(checkGiftCardBalance)`        | —                                                                                                                                                       |
| GET    | `/admin/promotions/gift-cards/create`                | `asyncHandler(createGiftCardForm)`          | —                                                                                                                                                       |
| POST   | `/admin/promotions/preview`                          | `asyncHandler(previewPromotion)`            | —                                                                                                                                                       |
| POST   | `/business/cart-promotions`                          | `asyncHandler(applyPromotion)`              | —                                                                                                                                                       |
| GET    | `/business/cart-promotions/:id`                      | `asyncHandler(getCartPromotionById)`        | Cart Promotion routes                                                                                                                                   |
| PUT    | `/business/cart-promotions/:id`                      | `asyncHandler(updateCartPromotion)`         | —                                                                                                                                                       |
| DELETE | `/business/cart-promotions/:id`                      | `asyncHandler(removePromotion)`             | —                                                                                                                                                       |
| GET    | `/business/cart-promotions/cart/:cartId`             | `asyncHandler(getPromotionsByCartId)`       | —                                                                                                                                                       |
| POST   | `/business/category-promotions`                      | `asyncHandler(createCategoryPromotion)`     | —                                                                                                                                                       |
| GET    | `/business/category-promotions/:id`                  | `asyncHandler(getCategoryPromotionById)`    | —                                                                                                                                                       |
| PUT    | `/business/category-promotions/:id`                  | `asyncHandler(updateCategoryPromotion)`     | —                                                                                                                                                       |
| DELETE | `/business/category-promotions/:id`                  | `asyncHandler(deleteCategoryPromotion)`     | —                                                                                                                                                       |
| GET    | `/business/category-promotions/active`               | `asyncHandler(getActiveCategoryPromotions)` | Category Promotion routes                                                                                                                               |
| GET    | `/business/category-promotions/category/:categoryId` | `asyncHandler(getPromotionsByCategoryId)`   | —                                                                                                                                                       |
| GET    | `/business/coupons`                                  | `asyncHandler(getActiveCoupons)`            | Coupon routes                                                                                                                                           |
| POST   | `/business/coupons`                                  | `asyncHandler(createCoupon)`                | —                                                                                                                                                       |
| GET    | `/business/coupons/:id`                              | `asyncHandler(getCouponById)`               | —                                                                                                                                                       |
| PUT    | `/business/coupons/:id`                              | `asyncHandler(updateCoupon)`                | —                                                                                                                                                       |
| DELETE | `/business/coupons/:id`                              | `asyncHandler(deleteCoupon)`                | —                                                                                                                                                       |
| GET    | `/business/coupons/:id/usage`                        | `asyncHandler(getCouponUsage)`              | —                                                                                                                                                       |
| POST   | `/business/coupons/calculate`                        | `asyncHandler(calculateCouponDiscount)`     | —                                                                                                                                                       |
| GET    | `/business/coupons/code/:code`                       | `asyncHandler(getCouponByCode)`             | —                                                                                                                                                       |
| POST   | `/business/coupons/validate`                         | `asyncHandler(validateCoupon)`              | —                                                                                                                                                       |
| GET    | `/business/discounts`                                | `asyncHandler(getActiveDiscounts)`          | Discount routes                                                                                                                                         |
| POST   | `/business/discounts`                                | `asyncHandler(createDiscount)`              | —                                                                                                                                                       |
| GET    | `/business/discounts/:id`                            | `asyncHandler(getDiscountById)`             | —                                                                                                                                                       |
| PUT    | `/business/discounts/:id`                            | `asyncHandler(updateDiscount)`              | —                                                                                                                                                       |
| DELETE | `/business/discounts/:id`                            | `asyncHandler(deleteDiscount)`              | —                                                                                                                                                       |
| GET    | `/business/discounts/category/:categoryId`           | `asyncHandler(getDiscountsByCategoryId)`    | —                                                                                                                                                       |
| GET    | `/business/discounts/product/:productId`             | `asyncHandler(getDiscountsByProductId)`     | —                                                                                                                                                       |
| GET    | `/business/gift-cards`                               | `asyncHandler(getGiftCards)`                | Gift Card routes                                                                                                                                        |
| POST   | `/business/gift-cards`                               | `asyncHandler(createGiftCard)`              | —                                                                                                                                                       |
| GET    | `/business/gift-cards/:id`                           | `asyncHandler(getGiftCard)`                 | —                                                                                                                                                       |
| POST   | `/business/gift-cards/:id/activate`                  | `requirePermission('promotion', 'update')`  | —                                                                                                                                                       |
| POST   | `/business/gift-cards/:id/assign`                    | `requirePermission('promotion', 'update')`  | —                                                                                                                                                       |
| POST   | `/business/gift-cards/:id/cancel`                    | `requirePermission('promotion', 'update')`  | —                                                                                                                                                       |
| POST   | `/business/gift-cards/:id/refund`                    | `requirePermission('promotion', 'refund')`  | —                                                                                                                                                       |
| GET    | `/business/promotions`                               | `asyncHandler(getPromotions)`               | Promotion routes                                                                                                                                        |
| POST   | `/business/promotions`                               | `asyncHandler(createPromotion)`             | —                                                                                                                                                       |
| GET    | `/business/promotions/:id`                           | `asyncHandler(getPromotionById)`            | —                                                                                                                                                       |
| PUT    | `/business/promotions/:id`                           | `asyncHandler(updatePromotion)`             | —                                                                                                                                                       |
| DELETE | `/business/promotions/:id`                           | `asyncHandler(deletePromotion)`             | —                                                                                                                                                       |
| POST   | `/business/promotions/:id/activate`                  | `requirePermission('promotion', 'update')`  | —                                                                                                                                                       |
| POST   | `/business/promotions/:id/pause`                     | `asyncHandler(pausePromotion)`              | —                                                                                                                                                       |
| GET    | `/business/promotions/active`                        | `asyncHandler(getActivePromotions)`         | —                                                                                                                                                       |
| GET    | `/customer/gift-cards/balance/:code`                 | `asyncHandler(checkGiftCardBalance)`        | Gift Card routes                                                                                                                                        |
| GET    | `/customer/gift-cards/mine`                          | `isCustomerLoggedIn`                        | —                                                                                                                                                       |
| POST   | `/customer/gift-cards/redeem`                        | `isCustomerLoggedIn`                        | —                                                                                                                                                       |
| POST   | `/customer/gift-cards/reload`                        | `isCustomerLoggedIn`                        | —                                                                                                                                                       |

<!-- GENERATED:ENDPOINTS:END -->
