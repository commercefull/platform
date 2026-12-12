# Checkout Feature

## Overview

The Checkout feature manages the checkout flow, transforming a basket into an order by collecting shipping, billing, and payment information through a multi-step process.

Checkout sessions carry the resolved commerce context: `marketId`/`marketCode`, `localeCode`, `contractingEntityId`, structured `appliedPromotions` (replacing legacy synthetic coupon markers), and the `TaxDecision` record from the active `TaxEnginePort`. Shipping addresses are validated against per-country address metadata (`libs/address`), so region/postal-code optionality follows the destination country rather than a fixed US-centric schema. Session context and provenance flow into order creation for explainability.

---

## Use Cases

| ID         | Use Case             | Actor          | Purpose                                                                                                   |
| ---------- | -------------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| UC-CHK-001 | Get Payment Methods  | Customer/Guest | Retrieve all active payment methods with provider configuration                                           |
| UC-CHK-002 | Initiate Checkout    | Customer/Guest | Create a checkout session from a basket, lock items and prices                                            |
| UC-CHK-003 | Get Checkout Session | Customer/Guest | Retrieve the current checkout state with all collected info and totals                                    |
| UC-CHK-004 | Set Shipping Address | Customer/Guest | Validate and save shipping address, triggering shipping method and tax recalculation                      |
| UC-CHK-005 | Get Shipping Methods | Customer/Guest | Retrieve available shipping options with costs and delivery estimates for the set address                 |
| UC-CHK-006 | Set Shipping Method  | Customer/Guest | Select a shipping method and recalculate checkout totals                                                  |
| UC-CHK-007 | Set Payment Method   | Customer/Guest | Save the selected payment method and optional provider token for processing                               |
| UC-CHK-008 | Apply Coupon Code    | Customer/Guest | Apply a valid coupon to the checkout and recalculate totals with discount                                 |
| UC-CHK-009 | Remove Coupon Code   | Customer/Guest | Remove an applied coupon and recalculate totals without discount                                          |
| UC-CHK-010 | Complete Checkout    | Customer/Guest | Finalize checkout by creating an order, processing payment, reserving inventory, and sending confirmation |
| UC-CHK-011 | Abandon Checkout     | Customer/Guest | Mark a checkout as abandoned, unlock the basket, and trigger recovery flow                                |
| UC-CHK-012 | Set Guest Email      | Guest          | Store an email address for guest checkout order communication                                             |

## Checkout Flow Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Basket    │ ──▶ │  Initiate   │ ──▶ │  Shipping   │
│   Ready     │     │  Checkout   │     │  Address    │
└─────────────┘     └─────────────┘     └─────────────┘
                                               │
                                               ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Order     │ ◀── │   Payment   │ ◀── │  Shipping   │
│   Created   │     │   Method    │     │   Method    │
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## Events Emitted

| Event                        | Trigger            | Payload                   |
| ---------------------------- | ------------------ | ------------------------- |
| `checkout.started`           | Checkout initiated | checkoutId, basketId      |
| `checkout.updated`           | Checkout modified  | checkoutId, field         |
| `checkout.completed`         | Order created      | checkoutId, orderId       |
| `checkout.abandoned`         | Checkout abandoned | checkoutId, basketId      |
| `checkout.payment_initiated` | Payment started    | checkoutId, amount        |
| `checkout.payment_completed` | Payment successful | checkoutId, transactionId |
| `checkout.payment_failed`    | Payment failed     | checkoutId, reason        |

---

## Integration Test Coverage

| Use Case   | Test File                           | Status |
| ---------- | ----------------------------------- | ------ |
| UC-CHK-001 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-002 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-003 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-004 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-005 | `checkout/checkoutExpanded.test.ts` | ✅     |
| UC-CHK-006 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-007 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-008 | `checkout/checkoutExpanded.test.ts` | ✅     |
| UC-CHK-009 | `checkout/checkoutExpanded.test.ts` | ✅     |
| UC-CHK-010 | `checkout/checkout.test.ts`         | ✅     |
| UC-CHK-011 | `checkout/checkoutExpanded.test.ts` | ✅     |
| UC-CHK-012 | `checkout/checkoutExpanded.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                | Controller                                        | Description                                                                                                     |
| ------ | ------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| GET    | `/admin/settings/checkout`                              | `asyncHandler(checkoutSettings)`                  | —                                                                                                               |
| POST   | `/admin/settings/checkout`                              | `asyncHandler(updateCheckoutSettings)`            | —                                                                                                               |
| GET    | `/admin/settings/checkout/payment-methods`              | `asyncHandler(listPaymentMethodsCheckout)`        | —                                                                                                               |
| POST   | `/admin/settings/checkout/payment-methods/order`        | `asyncHandler(updatePaymentMethodOrder)`          | —                                                                                                               |
| GET    | `/admin/settings/checkout/shipping-options`             | `asyncHandler(listShippingOptions)`               | —                                                                                                               |
| POST   | `/admin/settings/checkout/shipping-options/order`       | `asyncHandler(updateShippingOptionOrder)`         | —                                                                                                               |
| POST   | `/customer/checkout`                                    | `idempotencyMiddleware('checkout.initiate')`      | Initiate checkout session POST /checkout                                                                        |
| GET    | `/customer/checkout/:checkoutId`                        | `asyncHandler(getCheckout)`                       | Get checkout session GET /checkout/:checkoutId                                                                  |
| POST   | `/customer/checkout/:checkoutId/abandon`                | `asyncHandler(abandonCheckout)`                   | Abandon checkout POST /checkout/:checkoutId/abandon                                                             |
| PUT    | `/customer/checkout/:checkoutId/billing-address`        | `asyncHandler(setBillingAddress)`                 | Set billing address PUT /checkout/:checkoutId/billing-address                                                   |
| POST   | `/customer/checkout/:checkoutId/complete`               | `idempotencyMiddleware('checkout.complete')`      | Complete checkout and create order POST /checkout/:checkoutId/complete                                          |
| POST   | `/customer/checkout/:checkoutId/coupon`                 | `asyncHandler(applyCoupon)`                       | Apply coupon code POST /checkout/:checkoutId/coupon                                                             |
| DELETE | `/customer/checkout/:checkoutId/coupon`                 | `asyncHandler(removeCoupon)`                      | Remove coupon code DELETE /checkout/:checkoutId/coupon                                                          |
| PUT    | `/customer/checkout/:checkoutId/fulfillment-method`     | `asyncHandler(setFulfillmentMethod)`              | Set fulfillment method (shipping, pickup, local_delivery, digital) PUT /checkout/:checkoutId/fulfillment-method |
| GET    | `/customer/checkout/:checkoutId/fulfillment-options`    | `asyncHandler(getFulfillmentOptions)`             | Get all fulfillment options (unified) GET /checkout/:checkoutId/fulfillment-options                             |
| GET    | `/customer/checkout/:checkoutId/local-delivery-options` | `asyncHandler(getLocalDeliveryOptions)`           | Get local delivery options GET /checkout/:checkoutId/local-delivery-options                                     |
| POST   | `/customer/checkout/:checkoutId/loyalty-reward`         | `asyncHandler(applyLoyaltyReward)`                | Apply loyalty reward POST /checkout/:checkoutId/loyalty-reward                                                  |
| DELETE | `/customer/checkout/:checkoutId/loyalty-reward`         | `asyncHandler(removeLoyaltyReward)`               | Remove loyalty reward DELETE /checkout/:checkoutId/loyalty-reward                                               |
| POST   | `/customer/checkout/:checkoutId/payment-intent`         | `idempotencyMiddleware('checkout.paymentIntent')` | Create payment intent and draft order POST /checkout/:checkoutId/payment-intent                                 |
| PUT    | `/customer/checkout/:checkoutId/payment-method`         | `asyncHandler(setPaymentMethod)`                  | Set payment method PUT /checkout/:checkoutId/payment-method                                                     |
| PUT    | `/customer/checkout/:checkoutId/pickup-location`        | `asyncHandler(setPickupLocation)`                 | Set pickup location (BOPIS) PUT /checkout/:checkoutId/pickup-location                                           |
| GET    | `/customer/checkout/:checkoutId/pickup-slots`           | `asyncHandler(getPickupSlots)`                    | Get available pickup time slots GET /checkout/:checkoutId/pickup-slots                                          |
| PUT    | `/customer/checkout/:checkoutId/shipping-address`       | `asyncHandler(setShippingAddress)`                | Set shipping address PUT /checkout/:checkoutId/shipping-address                                                 |
| PUT    | `/customer/checkout/:checkoutId/shipping-method`        | `asyncHandler(setShippingMethod)`                 | Set shipping method PUT /checkout/:checkoutId/shipping-method                                                   |
| GET    | `/customer/checkout/:checkoutId/shipping-methods`       | `asyncHandler(getShippingMethods)`                | Get available shipping methods GET /checkout/:checkoutId/shipping-methods                                       |
| GET    | `/customer/checkout/:checkoutId/summary`                | `asyncHandler(getCheckoutSummary)`                | Get checkout summary GET /checkout/:checkoutId/summary                                                          |
| PUT    | `/customer/checkout/:checkoutId/vat-number`             | `asyncHandler(setVatNumber)`                      | Set customer VAT ID (B2B reverse charge) PUT /checkout/:checkoutId/vat-number                                   |
| GET    | `/customer/checkout/payment-methods`                    | `asyncHandler(getPaymentMethods)`                 | Get available payment methods (no checkout required) GET /checkout/payment-methods                              |
| GET    | `/customer/checkout/pickup-locations`                   | `asyncHandler(getPickupLocations)`                | Get available pickup locations GET /checkout/pickup-locations                                                   |

<!-- GENERATED:ENDPOINTS:END -->
