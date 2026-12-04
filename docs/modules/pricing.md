# Pricing Feature

## Overview

The Pricing feature manages product pricing including pricing rules, tier/volume pricing, customer-specific price lists, and multi-currency support. It enables dynamic pricing strategies and localized pricing.

All monetary math is ISO-4217 minor-unit aware via `libs/money` — 0-decimal (`JPY`, `KRW`), 2-decimal (`USD`, `EUR`), and 3-decimal (`KWD`, `BHD`) currencies convert by scaling exponents, never by `* 100`. When a market binds a `defaultPriceListId`, the market price list takes precedence over dynamic FX conversion; FX fallback only applies when the market's `allowDynamicFxConversion` capability is enabled. Rule evaluations emit `pricingVersion` decision data that orders persist in their `versionSnapshot`.

## Ownership Model

Pricing is the **sole owner of catalog prices**. The `product` and
`productVariant` tables carry no price columns — catalog base prices live in the
pricing-owned `productBasePrice` table (`productId`, nullable `productVariantId`,
`currencyCode`, `priceCents`, `salePriceCents`, `compareAtPriceCents`,
`costPriceCents`, `taxRate`).

- All stored and exchanged amounts are **integer cents** (`*Cents` fields).
- Other modules consume prices through their own **consumer-owned ACL ports**
  (e.g. product's `ProductPricingPort`, basket's `ProductPricePort`) backed by
  adapters in the consumer's `infrastructure/acl/` — never by importing pricing
  internals directly.
- `CalculatePriceUseCase.execute({ productId, ...context })` resolves the effective
  price: base/sale price → currency conversion → tier pricing → customer price
  lists → dynamic rules → membership/loyalty discounts. Context includes store,
  sales channel, region, currency, quantity, customer, and customer groups;
  `store` and `channel` rule conditions provide scoped pricing. Purchase flows
  (basket, checkout) must resolve prices through this path — clients never supply prices.
- String formatting (`$49.99`) happens only at view/API boundaries.

---

## Use Cases

| ID         | Use Case                   | Actor          | Purpose                                                                                                   |
| ---------- | -------------------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| UC-PRC-001 | List Pricing Rules         | Merchant/Admin | List all configured pricing rules with conditions and discount configuration                              |
| UC-PRC-002 | Get Pricing Rule           | Merchant/Admin | Retrieve a specific pricing rule configuration by ID                                                      |
| UC-PRC-003 | Create Pricing Rule        | Merchant/Admin | Create a pricing rule (percentage, fixed, fixed_price) with conditions and priority                       |
| UC-PRC-004 | Update Pricing Rule        | Merchant/Admin | Update an existing pricing rule's discount, conditions, priority, or active status                        |
| UC-PRC-005 | Delete Pricing Rule        | Merchant/Admin | Permanently remove a pricing rule                                                                         |
| UC-PRC-006 | List Tier Prices           | Merchant/Admin | List volume-based tier pricing with optional product filtering                                            |
| UC-PRC-007 | Get Tier Price             | Merchant/Admin | Retrieve a specific tier price configuration by ID                                                        |
| UC-PRC-008 | Create Tier Price          | Merchant/Admin | Create a quantity-based tier price with optional customer group targeting                                 |
| UC-PRC-009 | Update Tier Price          | Merchant/Admin | Update an existing tier price's quantity range or discount                                                |
| UC-PRC-010 | Delete Tier Price          | Merchant/Admin | Permanently remove a tier price                                                                           |
| UC-PRC-011 | List Price Lists           | Merchant/Admin | List all customer-specific price lists                                                                    |
| UC-PRC-012 | Get Price List             | Merchant/Admin | Retrieve a specific price list by ID                                                                      |
| UC-PRC-013 | Create Price List          | Merchant/Admin | Create a price list assigned to specific customers or groups with currency and priority                   |
| UC-PRC-014 | Update Price List          | Merchant/Admin | Update an existing price list's assignments, currency, or priority                                        |
| UC-PRC-015 | Delete Price List          | Merchant/Admin | Permanently remove a price list                                                                           |
| UC-PRC-016 | Add Price to List          | Merchant/Admin | Add a custom product price to a specific price list                                                       |
| UC-PRC-017 | List Currencies            | Merchant/Admin | List all configured currencies with exchange rates                                                        |
| UC-PRC-018 | Get Currency               | Merchant/Admin | Retrieve a specific currency configuration by code                                                        |
| UC-PRC-019 | Save Currency              | Merchant/Admin | Create or update a currency with exchange rate and default flag                                           |
| UC-PRC-020 | Delete Currency            | Merchant/Admin | Remove a currency (cannot delete default or currency with active orders)                                  |
| UC-PRC-021 | Update Exchange Rates      | Merchant/Admin | Refresh all currency exchange rates from a provider or manual entry                                       |
| UC-PRC-022 | List Currency Regions      | Merchant/Admin | List geographic currency mappings for automatic currency detection                                        |
| UC-PRC-023 | Create Currency Region     | Merchant/Admin | Map countries to a preferred currency for automatic detection                                             |
| UC-PRC-024 | Update Currency Region     | Merchant/Admin | Update an existing currency region's country mappings or currency                                         |
| UC-PRC-025 | Delete Currency Region     | Merchant/Admin | Permanently remove a currency region mapping                                                              |
| UC-PRC-026 | List Currency Price Rules  | Merchant/Admin | List currency-specific pricing adjustment rules                                                           |
| UC-PRC-027 | Create Currency Price Rule | Merchant/Admin | Create a currency price adjustment (percentage or fixed) with optional rounding for psychological pricing |
| UC-PRC-028 | Update Currency Price Rule | Merchant/Admin | Update an existing currency price rule's adjustment or rounding                                           |
| UC-PRC-029 | Delete Currency Price Rule | Merchant/Admin | Permanently remove a currency price rule                                                                  |

## Price Calculation Logic

```
Final Price =
  (Base Price × Exchange Rate)
  + Currency Adjustment
  + Tier Discount (if applicable)
  + Price List Override (if applicable)
  + Pricing Rule Discount (if applicable)
  → Rounding
```

## Events Emitted

| Event                   | Trigger       | Payload                       |
| ----------------------- | ------------- | ----------------------------- |
| `product.price_changed` | Price updated | productId, oldPrice, newPrice |

---

## Integration Test Coverage

| Use Case                 | Test File                  | Status |
| ------------------------ | -------------------------- | ------ |
| UC-PRC-001 to UC-PRC-005 | `pricing/pricing.test.ts`  | ✅     |
| UC-PRC-006 to UC-PRC-010 | `pricing/pricing.test.ts`  | ✅     |
| UC-PRC-011 to UC-PRC-016 | `pricing/pricing.test.ts`  | ✅     |
| UC-PRC-017 to UC-PRC-021 | `pricing/currency.test.ts` | ✅     |
| UC-PRC-022 to UC-PRC-025 | `pricing/pricing.test.ts`  | ✅     |
| UC-PRC-026 to UC-PRC-029 | `pricing/currency.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                             | Controller                            | Description                |
| ------ | ---------------------------------------------------- | ------------------------------------- | -------------------------- |
| GET    | `/admin/catalog/pricing`                             | `asyncHandler(listPriceLists)`        | —                          |
| POST   | `/admin/catalog/pricing/lists`                       | `asyncHandler(createPriceList)`       | —                          |
| GET    | `/admin/catalog/pricing/lists/:listId`               | `asyncHandler(viewPriceList)`         | —                          |
| POST   | `/admin/catalog/pricing/lists/:listId`               | `asyncHandler(updatePriceList)`       | —                          |
| PUT    | `/admin/catalog/pricing/lists/:listId`               | `asyncHandler(updatePriceList)`       | —                          |
| DELETE | `/admin/catalog/pricing/lists/:listId`               | `asyncHandler(deletePriceList)`       | —                          |
| GET    | `/admin/catalog/pricing/lists/:listId/edit`          | `asyncHandler(editPriceListForm)`     | —                          |
| GET    | `/admin/catalog/pricing/lists/create`                | `asyncHandler(createPriceListForm)`   | —                          |
| GET    | `/admin/catalog/pricing/rules`                       | `asyncHandler(listPriceRules)`        | —                          |
| POST   | `/admin/catalog/pricing/rules`                       | `asyncHandler(createPriceRule)`       | —                          |
| GET    | `/admin/catalog/pricing/rules/:ruleId`               | `asyncHandler(viewPriceRule)`         | —                          |
| POST   | `/admin/catalog/pricing/rules/:ruleId`               | `asyncHandler(updatePriceRule)`       | —                          |
| PUT    | `/admin/catalog/pricing/rules/:ruleId`               | `asyncHandler(updatePriceRule)`       | —                          |
| DELETE | `/admin/catalog/pricing/rules/:ruleId`               | `asyncHandler(deletePriceRule)`       | —                          |
| GET    | `/admin/catalog/pricing/rules/:ruleId/edit`          | `asyncHandler(editPriceRuleForm)`     | —                          |
| GET    | `/admin/catalog/pricing/rules/create`                | `asyncHandler(createPriceRuleForm)`   | —                          |
| GET    | `/business/pricing/currencies`                       | `asyncHandler(getAllCurrencies)`      | Currency Management Routes |
| POST   | `/business/pricing/currencies`                       | `asyncHandler(saveCurrency)`          | —                          |
| GET    | `/business/pricing/currencies/:code`                 | `asyncHandler(getCurrencyByCode)`     | —                          |
| DELETE | `/business/pricing/currencies/:code`                 | `asyncHandler(deleteCurrency)`        | —                          |
| GET    | `/business/pricing/currencies/default`               | `asyncHandler(getDefaultCurrency)`    | —                          |
| POST   | `/business/pricing/currencies/update-exchange-rates` | `asyncHandler(updateExchangeRates)`   | —                          |
| GET    | `/business/pricing/currency-price-rules`             | `asyncHandler(getAllPriceRules)`      | Currency Price Rule Routes |
| POST   | `/business/pricing/currency-price-rules`             | `asyncHandler(createPriceRule)`       | —                          |
| GET    | `/business/pricing/currency-price-rules/:id`         | `asyncHandler(getPriceRuleById)`      | —                          |
| PUT    | `/business/pricing/currency-price-rules/:id`         | `asyncHandler(updatePriceRule)`       | —                          |
| DELETE | `/business/pricing/currency-price-rules/:id`         | `asyncHandler(deletePriceRule)`       | —                          |
| GET    | `/business/pricing/currency-regions`                 | `asyncHandler(getAllCurrencyRegions)` | Currency Region Routes     |
| POST   | `/business/pricing/currency-regions`                 | `asyncHandler(createCurrencyRegion)`  | —                          |
| GET    | `/business/pricing/currency-regions/:id`             | `asyncHandler(getCurrencyRegionById)` | —                          |
| PUT    | `/business/pricing/currency-regions/:id`             | `asyncHandler(updateCurrencyRegion)`  | —                          |
| DELETE | `/business/pricing/currency-regions/:id`             | `asyncHandler(deleteCurrencyRegion)`  | —                          |
| GET    | `/business/pricing/price-lists`                      | `asyncHandler(getPriceLists)`         | Customer Price List Routes |
| POST   | `/business/pricing/price-lists`                      | `asyncHandler(createPriceList)`       | —                          |
| GET    | `/business/pricing/price-lists/:id`                  | `asyncHandler(getPriceList)`          | —                          |
| PUT    | `/business/pricing/price-lists/:id`                  | `asyncHandler(updatePriceList)`       | —                          |
| DELETE | `/business/pricing/price-lists/:id`                  | `asyncHandler(deletePriceList)`       | —                          |
| POST   | `/business/pricing/price-lists/:priceListId/prices`  | `asyncHandler(addPriceToList)`        | Customer Prices Routes     |
| GET    | `/business/pricing/rules`                            | `asyncHandler(getPricingRules)`       | Pricing Rules Routes       |
| POST   | `/business/pricing/rules`                            | `asyncHandler(createPricingRule)`     | —                          |
| GET    | `/business/pricing/rules/:id`                        | `asyncHandler(getPricingRule)`        | —                          |
| PUT    | `/business/pricing/rules/:id`                        | `asyncHandler(updatePricingRule)`     | —                          |
| DELETE | `/business/pricing/rules/:id`                        | `asyncHandler(deletePricingRule)`     | —                          |
| GET    | `/business/pricing/tier-prices`                      | `asyncHandler(getTierPrices)`         | Tier Pricing Routes        |
| POST   | `/business/pricing/tier-prices`                      | `asyncHandler(createTierPrice)`       | —                          |
| GET    | `/business/pricing/tier-prices/:id`                  | `asyncHandler(getTierPrice)`          | —                          |
| PUT    | `/business/pricing/tier-prices/:id`                  | `asyncHandler(updateTierPrice)`       | —                          |
| DELETE | `/business/pricing/tier-prices/:id`                  | `asyncHandler(deleteTierPrice)`       | —                          |

<!-- GENERATED:ENDPOINTS:END -->
