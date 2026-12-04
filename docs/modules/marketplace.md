# Marketplace Module

## Overview

The Marketplace module provides multi-vendor marketplace capabilities — vendor onboarding, commission rules (percentage/fixed/tiered), payout processing, and order splitting.

---

## Public API (`index.ts`)

| Export                      | Type       | Description                                        |
| --------------------------- | ---------- | -------------------------------------------------- |
| `Vendor`                    | Entity     | Marketplace vendor with status lifecycle           |
| `CommissionRule`            | Entity     | Commission configuration (percentage/fixed/tiered) |
| `VendorPayout`              | Entity     | Payout record with line items and status           |
| `MarketplaceRepository`     | Port       | Repository interface                               |
| `MarketplaceErrors`         | Errors     | Domain error classes                               |
| `marketplaceController`     | Controller | Wired controller instance                          |
| `marketplaceBusinessRouter` | Router     | Express router at `/business/marketplace`          |

---

## Domain Entities

| Entity           | Description                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Vendor`         | `vendorId`, `organizationId`, name, email, status (pending/approved/suspended/terminated), commissionRuleId, bank details   |
| `CommissionRule` | `commissionRuleId`, type (percentage/fixed/tiered), rate, fixedAmount, tiers[], status                                      |
| `VendorPayout`   | `vendorPayoutId`, `vendorId`, line items, totalAmount, status (pending/processing/completed/failed/cancelled), payoutMethod |

## Domain Errors

| Error                         | Code                               | Status |
| ----------------------------- | ---------------------------------- | ------ |
| `VendorNotFoundError`         | `marketplace.vendor_not_found`     | 404    |
| `MarketplaceValidationError`  | `marketplace.validation_error`     | 400    |
| `CommissionRuleNotFoundError` | `marketplace.commission_not_found` | 404    |
| `PayoutNotFoundError`         | `marketplace.payout_not_found`     | 404    |

## Events

| Direction  | Events                                                                                                                                                                                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishes  | `marketplace.vendor.registered`, `marketplace.vendor.approved`, `marketplace.vendor.suspended`, `marketplace.vendor.terminated`, `marketplace.commission.created`, `marketplace.commission.updated`, `marketplace.payout.created`, `marketplace.payout.processing`, `marketplace.payout.completed`, `marketplace.payout.failed` |
| Subscribes | (none)                                                                                                                                                                                                                                                                                                                          |

## Tables

| Table                       | Description                                       |
| --------------------------- | ------------------------------------------------- |
| `marketplaceVendor`         | Vendor registrations with status and bank details |
| `marketplaceCommissionRule` | Commission rules with type and rate configuration |
| `marketplaceVendorPayout`   | Payout records with line items and status         |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                        | Controller                          | Description             |
| ------ | ----------------------------------------------- | ----------------------------------- | ----------------------- |
| GET    | `/admin/marketplace/commissions`                | `asyncHandler(listCommissionRules)` | —                       |
| GET    | `/admin/marketplace/commissions/:ruleId`        | `asyncHandler(viewCommissionRule)`  | —                       |
| GET    | `/admin/marketplace/payouts`                    | `asyncHandler(listPayouts)`         | —                       |
| GET    | `/admin/marketplace/payouts/:payoutId`          | `asyncHandler(viewPayout)`          | —                       |
| GET    | `/admin/marketplace/vendors`                    | `asyncHandler(listVendors)`         | —                       |
| POST   | `/admin/marketplace/vendors`                    | `asyncHandler(createVendor)`        | —                       |
| GET    | `/admin/marketplace/vendors/:vendorId`          | `asyncHandler(viewVendor)`          | —                       |
| POST   | `/admin/marketplace/vendors/:vendorId`          | `asyncHandler(updateVendor)`        | —                       |
| POST   | `/admin/marketplace/vendors/:vendorId/approve`  | `asyncHandler(approveVendor)`       | —                       |
| GET    | `/admin/marketplace/vendors/:vendorId/edit`     | `asyncHandler(editVendorForm)`      | —                       |
| POST   | `/admin/marketplace/vendors/:vendorId/suspend`  | `asyncHandler(suspendVendor)`       | —                       |
| GET    | `/admin/marketplace/vendors/create`             | `asyncHandler(createVendorForm)`    | —                       |
| GET    | `/business/commission-rules`                    | `isOrganizationLoggedIn`            | Commission rules        |
| POST   | `/business/commission-rules`                    | `isOrganizationLoggedIn`            | —                       |
| GET    | `/business/commission-rules/:ruleId`            | `isOrganizationLoggedIn`            | —                       |
| DELETE | `/business/commission-rules/:ruleId`            | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/commission-rules/:ruleId/activate`   | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/commission-rules/:ruleId/deactivate` | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/commission-rules/:ruleId/priority`   | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/commission-rules/:ruleId/rate`       | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/commission-rules/:ruleId/validity`   | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/commission-rules/calculate`          | `isOrganizationLoggedIn`            | —                       |
| GET    | `/business/payouts`                             | `isOrganizationLoggedIn`            | Payouts                 |
| POST   | `/business/payouts`                             | `isOrganizationLoggedIn`            | —                       |
| GET    | `/business/payouts/:payoutId`                   | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/cancel`            | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/complete`          | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/fail`              | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/line-items`        | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/payouts/:payoutId/method`            | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/process`           | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/payouts/:payoutId/retry`             | `isOrganizationLoggedIn`            | —                       |
| GET    | `/business/vendors`                             | `isOrganizationLoggedIn`            | Vendor CRUD + lifecycle |
| POST   | `/business/vendors`                             | `isOrganizationLoggedIn`            | —                       |
| GET    | `/business/vendors/:vendorId`                   | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/vendors/:vendorId`                   | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/vendors/:vendorId/address`           | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/vendors/:vendorId/approve`           | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/vendors/:vendorId/bank-info`         | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/vendors/:vendorId/commission-rate`   | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/vendors/:vendorId/suspend`           | `isOrganizationLoggedIn`            | —                       |
| POST   | `/business/vendors/:vendorId/terminate`         | `isOrganizationLoggedIn`            | —                       |
| PUT    | `/business/vendors/:vendorId/tier`              | `isOrganizationLoggedIn`            | —                       |

<!-- GENERATED:ENDPOINTS:END -->
