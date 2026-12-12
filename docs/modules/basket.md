# Basket Feature

## Overview

The Basket (Shopping Cart) feature manages customer shopping sessions, allowing items to be added, modified, and removed before checkout. Supports both authenticated customers and anonymous sessions.

---

## Use Cases

| ID         | Use Case                                | Actor           | Purpose                                                                            |
| ---------- | --------------------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| UC-BSK-001 | Get or Create Basket                    | Customer/Guest  | Return an existing basket or create a new one for authenticated or anonymous users |
| UC-BSK-002 | Get My Basket                           | Customer        | Retrieve the authenticated customer's active basket with all items and totals      |
| UC-BSK-003 | Get Basket by ID                        | Customer/Guest  | Retrieve a specific basket by ID with real-time pricing calculations               |
| UC-BSK-004 | Get Basket Summary                      | Customer/Guest  | Retrieve a lightweight basket summary (item count, totals) for header cart widgets |
| UC-BSK-005 | Add Item to Basket                      | Customer/Guest  | Add a product/variant to the basket, merging duplicates and recalculating totals   |
| UC-BSK-006 | Update Item Quantity                    | Customer/Guest  | Change the quantity of a basket item and recalculate line and basket totals        |
| UC-BSK-007 | Remove Item from Basket                 | Customer/Guest  | Completely remove an item from the basket and recalculate totals                   |
| UC-BSK-008 | Clear Basket                            | Customer/Guest  | Remove all items from the basket while keeping the basket itself active            |
| UC-BSK-009 | Merge Guest Basket with Customer Basket | Customer        | Merge anonymous guest basket items into the customer's basket upon login           |
| UC-BSK-010 | Assign Basket to Customer               | System/Customer | Associate an anonymous basket with a customer after registration or login          |

## Events Emitted

| Event                         | Trigger                  | Payload                         |
| ----------------------------- | ------------------------ | ------------------------------- |
| `basket.created`              | New basket created       | basketId, customerId, sessionId |
| `basket.item_added`           | Item added               | basketId, productId, quantity   |
| `basket.item_removed`         | Item removed             | basketId, productId             |
| `basket.item_updated`         | Quantity changed         | basketId, itemId, quantity      |
| `basket.cleared`              | All items removed        | basketId                        |
| `basket.abandoned`            | Basket expired/abandoned | basketId, value                 |
| `basket.converted_to_order`   | Checkout completed       | basketId, orderId               |
| `basket.merged`               | Baskets merged           | sourceId, targetId              |
| `basket.assigned_to_customer` | Assigned to customer     | basketId, customerId            |

---

## Integration Test Coverage

| Use Case   | Test File                        | Status |
| ---------- | -------------------------------- | ------ |
| UC-BSK-001 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-002 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-003 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-004 | `basket/basketExpanded.test.ts`  | ✅     |
| UC-BSK-005 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-006 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-007 | `basket/basket.test.ts`          | ✅     |
| UC-BSK-008 | `basket/basketExpanded.test.ts`  | ✅     |
| UC-BSK-009 | `basket/basketEdgeCases.test.ts` | ✅     |
| UC-BSK-010 | `basket/basketAdmin.test.ts`     | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                              | Controller                             | Description                                                             |
| ------ | ----------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| GET    | `/admin/baskets/abandoned`                            | `asyncHandler(listAbandonedCarts)`     | Cart Analytics                                                          |
| GET    | `/admin/baskets/abandoned/:basketId`                  | `asyncHandler(viewAbandonedCart)`      | —                                                                       |
| POST   | `/admin/baskets/abandoned/:basketId/email`            | `asyncHandler(sendRecoveryEmail)`      | —                                                                       |
| POST   | `/admin/baskets/abandoned/:basketId/recover`          | `asyncHandler(recoverAbandonedCart)`   | —                                                                       |
| POST   | `/admin/baskets/abandoned/:basketId/recovered`        | `asyncHandler(markCartRecovered)`      | —                                                                       |
| GET    | `/admin/baskets/analytics`                            | `asyncHandler(basketAnalytics)`        | —                                                                       |
| POST   | `/admin/baskets/cleanup-expired`                      | `asyncHandler(cleanupExpiredBaskets)`  | —                                                                       |
| GET    | `/business/basket`                                    | `asyncHandler(listBaskets)`            | List/search baskets (admin)                                             |
| GET    | `/business/basket/:basketId`                          | `asyncHandler(getBasket)`              | Get basket by ID                                                        |
| DELETE | `/business/basket/:basketId`                          | `asyncHandler(deleteBasket)`           | Delete basket                                                           |
| POST   | `/business/basket/:basketId/assign`                   | `requirePermission('order', 'update')` | Assign basket to customer                                               |
| POST   | `/business/basket/:basketId/coupon`                   | `asyncHandler(applyCouponAdmin)`       | Apply coupon (admin override)                                           |
| DELETE | `/business/basket/:basketId/coupon`                   | `asyncHandler(removeCoupon)`           | Remove coupon                                                           |
| PUT    | `/business/basket/:basketId/expiration`               | `asyncHandler(extendExpiration)`       | Extend expiration                                                       |
| GET    | `/business/basket/:basketId/summary`                  | `asyncHandler(getBasketSummary)`       | Get basket summary                                                      |
| POST   | `/customer/basket`                                    | `asyncHandler(getOrCreateBasket)`      | Get or create basket for current user/session POST /basket              |
| GET    | `/customer/basket/:basketId`                          | `asyncHandler(getBasket)`              | Get basket by ID GET /basket/:basketId                                  |
| DELETE | `/customer/basket/:basketId`                          | `asyncHandler(deleteBasket)`           | Delete basket DELETE /basket/:basketId                                  |
| POST   | `/customer/basket/:basketId/assign`                   | `asyncHandler(assignToCustomer)`       | Assign basket to customer POST /basket/:basketId/assign                 |
| POST   | `/customer/basket/:basketId/coupon`                   | `asyncHandler(applyCoupon)`            | Apply coupon to basket POST /basket/:basketId/coupon                    |
| DELETE | `/customer/basket/:basketId/coupon`                   | `asyncHandler(removeCoupon)`           | Remove coupon from basket DELETE /basket/:basketId/coupon               |
| PUT    | `/customer/basket/:basketId/expiration`               | `asyncHandler(extendExpiration)`       | Extend basket expiration PUT /basket/:basketId/expiration               |
| POST   | `/customer/basket/:basketId/items`                    | `asyncHandler(addItem)`                | Add item to basket POST /basket/:basketId/items                         |
| DELETE | `/customer/basket/:basketId/items`                    | `asyncHandler(clearBasket)`            | Clear all items from basket DELETE /basket/:basketId/items              |
| PATCH  | `/customer/basket/:basketId/items/:basketItemId`      | `asyncHandler(updateItemQuantity)`     | Update item quantity PATCH /basket/:basketId/items/:basketItemId        |
| DELETE | `/customer/basket/:basketId/items/:basketItemId`      | `asyncHandler(removeItem)`             | Remove item from basket DELETE /basket/:basketId/items/:basketItemId    |
| POST   | `/customer/basket/:basketId/items/:basketItemId/gift` | `asyncHandler(setItemAsGift)`          | Set item as gift POST /basket/:basketId/items/:basketItemId/gift        |
| GET    | `/customer/basket/:basketId/summary`                  | `asyncHandler(getBasketSummary)`       | Get basket summary (lightweight response) GET /basket/:basketId/summary |
| GET    | `/customer/basket/me`                                 | `asyncHandler(getMyBasket)`            | Get current user's basket GET /basket/me                                |
| POST   | `/customer/basket/merge`                              | `asyncHandler(mergeBaskets)`           | Merge baskets (typically when guest logs in) POST /basket/merge         |

<!-- GENERATED:ENDPOINTS:END -->
