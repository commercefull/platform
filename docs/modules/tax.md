# Tax Feature

## Overview

The Tax feature manages tax rates, categories, and destination zones for accurate tax calculation. It supports multiple tax jurisdictions, compound taxes, product-specific categories, tax-inclusive UK/EU pricing, and tax-exclusive US destination sales tax. The enterprise regional seed provides representative New York, California, Delaware, UK, Germany, and France rules; production rates still require jurisdiction-specific review and updates.

Tax is a dedicated service behind `TaxEnginePort`. `CalculateOrderTax` accepts a `TaxTransactionContext` (seller, buyer, `shipFrom`, `shipTo`, `billTo`, transaction timestamp) and produces a `TaxDecision` — regime (domestic / intra-EU reverse charge / destination VAT / export), line-level amounts, policy version, and an explainable `PolicyDecisionRecord`. Regional membership (EU/EEA/VAT area) resolves through `libs/geo` country groups rather than hardcoded lists. `InternalRuleTaxEngine` adapts the use case behind the port; a third-party tax provider (Avalara, TaxJar) plugs in by implementing the same port. Tax decisions are retained on checkout sessions and persisted as `orderTax` provenance rows for historical replay.

---

## Use Cases

| ID         | Use Case            | Actor           | Purpose                                                                                                |
| ---------- | ------------------- | --------------- | ------------------------------------------------------------------------------------------------------ |
| UC-TAX-001 | List Tax Rates      | Merchant/Admin  | List all configured tax rates with optional zone/category/active filtering                             |
| UC-TAX-002 | Get Tax Rate        | Merchant/Admin  | Retrieve a specific tax rate by ID                                                                     |
| UC-TAX-003 | Create Tax Rate     | Merchant/Admin  | Create a tax rate (percentage) for a zone, optionally category-specific, compound, with priority       |
| UC-TAX-004 | Update Tax Rate     | Merchant/Admin  | Update an existing tax rate's configuration                                                            |
| UC-TAX-005 | Delete Tax Rate     | Merchant/Admin  | Permanently delete a tax rate                                                                          |
| UC-TAX-006 | List Tax Categories | Merchant/Admin  | List all tax categories                                                                                |
| UC-TAX-007 | Get Tax Category    | Merchant/Admin  | Retrieve a specific tax category by ID                                                                 |
| UC-TAX-008 | Create Tax Category | Merchant/Admin  | Create a tax category (e.g., Standard, Reduced, Zero-rated, Exempt) with optional default flag         |
| UC-TAX-009 | Update Tax Category | Merchant/Admin  | Update an existing tax category                                                                        |
| UC-TAX-010 | Delete Tax Category | Merchant/Admin  | Permanently delete a tax category                                                                      |
| UC-TAX-011 | Get Tax Zone        | Merchant/Admin  | Retrieve a specific tax zone by ID                                                                     |
| UC-TAX-012 | Create Tax Zone     | Merchant/Admin  | Create a geographic tax jurisdiction (country, state, or postal code level) with optional default flag |
| UC-TAX-013 | Update Tax Zone     | Merchant/Admin  | Update an existing tax zone's geographic scope                                                         |
| UC-TAX-014 | Delete Tax Zone     | Merchant/Admin  | Permanently delete a tax zone                                                                          |
| UC-TAX-015 | Calculate Tax       | System/Checkout | Calculate tax for cart items based on shipping address, zone matching, and category-specific rates     |
| UC-TAX-016 | Get Tax Summary     | Customer        | Retrieve an itemized tax breakdown for a specific order                                                |

## Tax Calculation Logic

```
For each item:
  1. Determine tax zone from shipping address
  2. Find applicable tax rates for zone
  3. Filter by product's tax category
  4. Sort rates by priority
  5. Calculate non-compound taxes first
  6. Calculate compound taxes on (subtotal + non-compound taxes)
  7. Sum all taxes for item

Total Tax = Sum of all item taxes
```

---

## Events Emitted

| Event              | Trigger        | Payload                  |
| ------------------ | -------------- | ------------------------ |
| `tax.rate.created` | Rate created   | rateId, zoneId           |
| `tax.rate.updated` | Rate updated   | rateId, oldRate, newRate |
| `tax.calculated`   | Tax calculated | orderId, taxAmount       |

---

## Integration Test Coverage

| Use Case                 | Test File                    | Status |
| ------------------------ | ---------------------------- | ------ |
| UC-TAX-001 to UC-TAX-005 | `tax/taxRates.test.ts`       | ✅     |
| UC-TAX-006 to UC-TAX-010 | `tax/taxCategories.test.ts`  | ✅     |
| UC-TAX-011 to UC-TAX-014 | `tax/taxZones.test.ts`       | ✅     |
| UC-TAX-015 to UC-TAX-016 | `tax/taxCalculation.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                     | Controller                              | Description                                                   |
| ------ | -------------------------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| GET    | `/admin/tax`                                 | `asyncHandler(listTaxSettings)`         | —                                                             |
| POST   | `/admin/tax/classes`                         | `asyncHandler(createTaxClass)`          | —                                                             |
| PUT    | `/admin/tax/classes/:taxClassId`             | `asyncHandler(updateTaxClass)`          | —                                                             |
| DELETE | `/admin/tax/classes/:taxClassId`             | `asyncHandler(deleteTaxClass)`          | —                                                             |
| GET    | `/admin/tax/exemptions`                      | `asyncHandler(listTaxExemptions)`       | Tax Exemption Management (Epic F)                             |
| POST   | `/admin/tax/exemptions/:exemptionId/approve` | `asyncHandler(approveTaxExemption)`     | —                                                             |
| POST   | `/admin/tax/exemptions/:exemptionId/reject`  | `asyncHandler(rejectTaxExemption)`      | —                                                             |
| POST   | `/admin/tax/rates`                           | `asyncHandler(createTaxRate)`           | —                                                             |
| PUT    | `/admin/tax/rates/:taxRateId`                | `asyncHandler(updateTaxRate)`           | —                                                             |
| DELETE | `/admin/tax/rates/:taxRateId`                | `asyncHandler(deleteTaxRate)`           | —                                                             |
| POST   | `/admin/tax/zones`                           | `asyncHandler(createTaxZone)`           | —                                                             |
| PUT    | `/admin/tax/zones/:taxZoneId`                | `asyncHandler(updateTaxZone)`           | —                                                             |
| DELETE | `/admin/tax/zones/:taxZoneId`                | `asyncHandler(deleteTaxZone)`           | —                                                             |
| GET    | `/business/tax/categories`                   | `asyncHandler(getAllTaxCategories)`     | -------------------- Tax Category Routes -------------------- |
| POST   | `/business/tax/categories`                   | `asyncHandler(createTaxCategory)`       | —                                                             |
| GET    | `/business/tax/categories/:id`               | `asyncHandler(getTaxCategory)`          | —                                                             |
| PUT    | `/business/tax/categories/:id`               | `asyncHandler(updateTaxCategory)`       | —                                                             |
| DELETE | `/business/tax/categories/:id`               | `asyncHandler(deleteTaxCategory)`       | —                                                             |
| GET    | `/business/tax/rates`                        | `asyncHandler(getAllTaxRates)`          | -------------------- Tax Rate Routes --------------------     |
| POST   | `/business/tax/rates`                        | `asyncHandler(createTaxRate)`           | —                                                             |
| GET    | `/business/tax/rates/:id`                    | `asyncHandler(getTaxRate)`              | —                                                             |
| PUT    | `/business/tax/rates/:id`                    | `asyncHandler(updateTaxRate)`           | —                                                             |
| DELETE | `/business/tax/rates/:id`                    | `asyncHandler(deleteTaxRate)`           | —                                                             |
| GET    | `/business/tax/zones`                        | `asyncHandler(getAllTaxZones)`          | -------------------- Tax Zone Routes --------------------     |
| POST   | `/business/tax/zones`                        | `asyncHandler(createTaxZone)`           | —                                                             |
| GET    | `/business/tax/zones/:id`                    | `asyncHandler(getTaxZoneById)`          | —                                                             |
| PUT    | `/business/tax/zones/:id`                    | `asyncHandler(updateTaxZone)`           | —                                                             |
| DELETE | `/business/tax/zones/:id`                    | `asyncHandler(deleteTaxZone)`           | —                                                             |
| POST   | `/customer/tax/calculate`                    | `asyncHandler(calculateTaxForLineItem)` | Public tax calculation endpoints                              |
| POST   | `/customer/tax/calculate/basket/:basketId`   | `isCustomerLoggedIn`                    | Protected routes require authentication                       |
| GET    | `/customer/tax/categories/:code`             | `asyncHandler(getTaxCategoryByCode)`    | —                                                             |
| GET    | `/customer/tax/exemption/:customerId`        | `isCustomerLoggedIn`                    | Customer exemption check (requires authentication)            |
| GET    | `/customer/tax/rates`                        | `asyncHandler(getTaxRates)`             | Public tax information endpoints                              |
| GET    | `/customer/tax/settings/:organizationId`     | `asyncHandler(getCustomerTaxSettings)`  | NEW: Get public tax settings for storefront                   |
| POST   | `/customer/tax/zones/find`                   | `asyncHandler(findTaxZoneForAddress)`   | NEW: Tax zone finder endpoint                                 |

<!-- GENERATED:ENDPOINTS:END -->
