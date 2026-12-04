# Loyalty Feature

## Overview

The Loyalty feature manages customer loyalty programs including points earning, tier progression, and reward redemption. It incentivizes repeat purchases and customer engagement.

---

## Use Cases

| ID         | Use Case                  | Actor           | Purpose                                                                                                       |
| ---------- | ------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- |
| UC-LOY-001 | List Tiers                | Merchant/Admin  | List all loyalty tier configurations with points thresholds and benefits                                      |
| UC-LOY-002 | Get Tier                  | Merchant/Admin  | Retrieve a specific loyalty tier by ID                                                                        |
| UC-LOY-003 | Create Tier               | Merchant/Admin  | Create a loyalty tier with min/max points, multiplier, and benefits                                           |
| UC-LOY-004 | Update Tier               | Merchant/Admin  | Update an existing loyalty tier's configuration                                                               |
| UC-LOY-005 | List Rewards              | Merchant/Admin  | List all available loyalty rewards                                                                            |
| UC-LOY-006 | Get Reward                | Merchant/Admin  | Retrieve a specific loyalty reward by ID                                                                      |
| UC-LOY-007 | Create Reward             | Merchant/Admin  | Create a redeemable reward (discount, product, shipping, experience) with optional tier restriction and stock |
| UC-LOY-008 | Update Reward             | Merchant/Admin  | Update an existing reward's configuration                                                                     |
| UC-LOY-009 | Get Customer Points       | Merchant/Admin  | Retrieve a customer's loyalty points balance                                                                  |
| UC-LOY-010 | Get Customer Transactions | Merchant/Admin  | Retrieve a customer's loyalty transaction history with optional filtering                                     |
| UC-LOY-011 | Adjust Customer Points    | Merchant/Admin  | Manually credit or debit a customer's points with a reason and audit trail                                    |
| UC-LOY-012 | Get Customer Redemptions  | Merchant/Admin  | Retrieve a customer's reward redemption history                                                               |
| UC-LOY-013 | Update Redemption Status  | Merchant/Admin  | Update a redemption's status (pending, fulfilled, cancelled)                                                  |
| UC-LOY-014 | Process Order Points      | System/Merchant | Award loyalty points for a completed order based on order value and tier multiplier                           |
| UC-LOY-015 | Get Public Tiers          | Customer/Guest  | Retrieve public loyalty tier information for display                                                          |
| UC-LOY-016 | Get Public Rewards        | Customer/Guest  | Retrieve available rewards for display                                                                        |
| UC-LOY-017 | Get My Loyalty Status     | Customer        | Retrieve the authenticated customer's current tier and points balance                                         |
| UC-LOY-018 | Get My Transactions       | Customer        | Retrieve the customer's own loyalty transaction history                                                       |
| UC-LOY-019 | Get My Redemptions        | Customer        | Retrieve the customer's own reward redemption history                                                         |
| UC-LOY-020 | Redeem Reward             | Customer        | Redeem a reward by spending loyalty points, creating a redemption record                                      |

## Events Emitted

| Event                     | Trigger           | Payload                            |
| ------------------------- | ----------------- | ---------------------------------- |
| `loyalty.points.earned`   | Points awarded    | customerId, points, orderId        |
| `loyalty.points.redeemed` | Points spent      | customerId, points, rewardId       |
| `loyalty.points.adjusted` | Manual adjustment | customerId, points, reason         |
| `loyalty.tier.upgraded`   | Tier promotion    | customerId, oldTier, newTier       |
| `loyalty.tier.downgraded` | Tier demotion     | customerId, oldTier, newTier       |
| `loyalty.reward.redeemed` | Reward claimed    | redemptionId, customerId, rewardId |

---

## Integration Test Coverage

| Use Case                 | Test File                 | Status |
| ------------------------ | ------------------------- | ------ |
| UC-LOY-001 to UC-LOY-004 | `loyalty/loyalty.test.ts` | ✅     |
| UC-LOY-005 to UC-LOY-008 | `loyalty/loyalty.test.ts` | ✅     |
| UC-LOY-009 to UC-LOY-014 | `loyalty/loyalty.test.ts` | ✅     |
| UC-LOY-015 to UC-LOY-020 | `loyalty/loyalty.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                | Controller                                    | Description                                |
| ------ | ------------------------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| GET    | `/admin/loyalty/analytics`                              | `asyncHandler(loyaltyAnalytics)`              | Loyalty Analytics                          |
| GET    | `/admin/loyalty/customers`                              | `asyncHandler(listCustomerLoyalty)`           | Customer Loyalty                           |
| GET    | `/admin/loyalty/customers/:customerId`                  | `asyncHandler(viewCustomerLoyalty)`           | —                                          |
| GET    | `/admin/loyalty/rewards`                                | `asyncHandler(listLoyaltyRewards)`            | Loyalty Rewards                            |
| POST   | `/admin/loyalty/rewards`                                | `asyncHandler(createLoyaltyReward)`           | —                                          |
| GET    | `/admin/loyalty/rewards/:rewardId`                      | `asyncHandler(viewLoyaltyReward)`             | —                                          |
| POST   | `/admin/loyalty/rewards/:rewardId`                      | `asyncHandler(updateLoyaltyReward)`           | —                                          |
| DELETE | `/admin/loyalty/rewards/:rewardId`                      | `asyncHandler(deleteLoyaltyReward)`           | —                                          |
| GET    | `/admin/loyalty/rewards/:rewardId/edit`                 | `asyncHandler(editLoyaltyRewardForm)`         | —                                          |
| GET    | `/admin/loyalty/rewards/create`                         | `asyncHandler(createLoyaltyRewardForm)`       | —                                          |
| GET    | `/admin/loyalty/tiers`                                  | `asyncHandler(listLoyaltyTiers)`              | Loyalty Tiers                              |
| GET    | `/business/loyalty/customers/:customerId/points`        | `asyncHandler(getCustomerPoints)`             | Customer Management                        |
| POST   | `/business/loyalty/customers/:customerId/points/adjust` | `asyncHandler(adjustCustomerPoints)`          | —                                          |
| GET    | `/business/loyalty/customers/:customerId/redemptions`   | `asyncHandler(getCustomerRedemptions)`        | —                                          |
| GET    | `/business/loyalty/customers/:customerId/transactions`  | `asyncHandler(getCustomerPointsTransactions)` | —                                          |
| POST   | `/business/loyalty/orders/:orderId/points`              | `asyncHandler(processOrderPoints)`            | Order Processing                           |
| PUT    | `/business/loyalty/redemptions/:id/status`              | `asyncHandler(updateRedemptionStatus)`        | Redemption Management                      |
| GET    | `/business/loyalty/rewards`                             | `asyncHandler(getRewards)`                    | Reward Management                          |
| POST   | `/business/loyalty/rewards`                             | `asyncHandler(createReward)`                  | —                                          |
| GET    | `/business/loyalty/rewards/:id`                         | `asyncHandler(getRewardById)`                 | —                                          |
| PUT    | `/business/loyalty/rewards/:id`                         | `asyncHandler(updateReward)`                  | —                                          |
| GET    | `/business/loyalty/tiers`                               | `asyncHandler(getTiers)`                      | Tier Management                            |
| POST   | `/business/loyalty/tiers`                               | `asyncHandler(createTier)`                    | —                                          |
| GET    | `/business/loyalty/tiers/:id`                           | `asyncHandler(getTierById)`                   | —                                          |
| PUT    | `/business/loyalty/tiers/:id`                           | `asyncHandler(updateTier)`                    | —                                          |
| GET    | `/customer/loyalty/my-redemptions`                      | `isCustomerLoggedIn`                          | —                                          |
| GET    | `/customer/loyalty/my-status`                           | `isCustomerLoggedIn`                          | Customer authenticated routes              |
| GET    | `/customer/loyalty/my-transactions`                     | `isCustomerLoggedIn`                          | —                                          |
| POST   | `/customer/loyalty/redeem`                              | `isCustomerLoggedIn`                          | —                                          |
| GET    | `/customer/loyalty/rewards`                             | `asyncHandler(getPublicRewards)`              | —                                          |
| GET    | `/customer/loyalty/tiers`                               | `asyncHandler(getPublicTiers)`                | Public routes (no authentication required) |

<!-- GENERATED:ENDPOINTS:END -->
