# Shipping Feature

## Overview

The Shipping feature manages carrier integrations, rate calculations, and label generation. It works alongside the Distribution feature to provide end-to-end shipping functionality.

Rate calculation is lane-aware: `CalculateShippingRates` evaluates conditions with both `originCountry` (ship-from store/warehouse) and destination facts, so cross-border `shipFrom → shipTo` rules can allow, price, or block lanes declaratively. `ValidateShippingAddress` uses `libs/address` country metadata — administrative area and postal code are required only for countries whose postal systems use them (e.g. `US` requires state + ZIP, `AE` requires an emirate and no postal code, `BE` requires a postcode only).

---

## Use Cases

| ID         | Use Case              | Actor          | Purpose                                                                               |
| ---------- | --------------------- | -------------- | ------------------------------------------------------------------------------------- |
| UC-SHP-001 | List Carriers         | Merchant/Admin | List all configured shipping carriers                                                 |
| UC-SHP-002 | Get Carrier           | Merchant/Admin | Retrieve a specific carrier configuration by ID                                       |
| UC-SHP-003 | Create Carrier        | Merchant/Admin | Configure a new shipping carrier (UPS, FedEx, USPS, DHL, custom) with API credentials |
| UC-SHP-004 | Update Carrier        | Merchant/Admin | Update an existing carrier's configuration or credentials                             |
| UC-SHP-005 | Delete Carrier        | Merchant/Admin | Permanently remove a shipping carrier                                                 |
| UC-SHP-006 | Get Shipping Rates    | Customer       | Retrieve available shipping rates sorted by price with estimated delivery dates       |
| UC-SHP-007 | Create Shipping Label | Merchant/Admin | Generate a shipping label for an order and start tracking                             |
| UC-SHP-008 | Get Shipping Label    | Merchant/Admin | Retrieve a shipping label by ID                                                       |
| UC-SHP-009 | Void Shipping Label   | Merchant/Admin | Void a previously generated shipping label                                            |
| UC-SHP-010 | Get Tracking Info     | Customer       | Retrieve shipment tracking status by tracking number                                  |

## Events Emitted

| Event                       | Trigger           | Payload                          |
| --------------------------- | ----------------- | -------------------------------- |
| `shipping.label.created`    | Label generated   | labelId, orderId, trackingNumber |
| `shipping.label.voided`     | Label voided      | labelId                          |
| `shipping.tracking.updated` | Tracking update   | trackingNumber, status           |
| `shipping.delivered`        | Package delivered | trackingNumber, orderId          |

---

## Integration Test Coverage

| Use Case                 | Test File                           | Status |
| ------------------------ | ----------------------------------- | ------ |
| UC-SHP-001 to UC-SHP-005 | `shipping/shipping.test.ts`         | ✅     |
| UC-SHP-006               | `shipping/shipping.test.ts`         | ✅     |
| UC-SHP-007 to UC-SHP-009 | `shipping/shippingExpanded.test.ts` | ✅     |
| UC-SHP-010               | `shipping/shippingExpanded.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                       | Controller                                  | Description                                   |
| ------ | ---------------------------------------------- | ------------------------------------------- | --------------------------------------------- |
| GET    | `/admin/shipping`                              | `asyncHandler(listShippingMethods)`         | Shipping overview - redirect to methods       |
| POST   | `/admin/shipping/methods`                      | `asyncHandler(createShippingMethod)`        | —                                             |
| GET    | `/admin/shipping/methods/:methodId`            | `asyncHandler(viewShippingMethod)`          | —                                             |
| POST   | `/admin/shipping/methods/:methodId`            | `asyncHandler(updateShippingMethod)`        | —                                             |
| DELETE | `/admin/shipping/methods/:methodId`            | `asyncHandler(deleteShippingMethod)`        | —                                             |
| POST   | `/admin/shipping/methods/:methodId/activate`   | `asyncHandler(activateShippingMethod)`      | —                                             |
| POST   | `/admin/shipping/methods/:methodId/deactivate` | `asyncHandler(deactivateShippingMethod)`    | —                                             |
| GET    | `/admin/shipping/methods/:methodId/edit`       | `asyncHandler(editShippingMethodForm)`      | —                                             |
| GET    | `/admin/shipping/methods/create`               | `asyncHandler(createShippingMethodForm)`    | —                                             |
| GET    | `/admin/shipping/rates`                        | `asyncHandler(listShippingRates)`           | —                                             |
| POST   | `/admin/shipping/rates`                        | `asyncHandler(createShippingRate)`          | —                                             |
| GET    | `/admin/shipping/rates/:rateId`                | `asyncHandler(viewShippingRate)`            | —                                             |
| POST   | `/admin/shipping/rates/:rateId`                | `asyncHandler(updateShippingRate)`          | —                                             |
| DELETE | `/admin/shipping/rates/:rateId`                | `asyncHandler(deleteShippingRate)`          | —                                             |
| POST   | `/admin/shipping/rates/:rateId/activate`       | `asyncHandler(activateShippingRate)`        | —                                             |
| POST   | `/admin/shipping/rates/:rateId/deactivate`     | `asyncHandler(deactivateShippingRate)`      | —                                             |
| GET    | `/admin/shipping/rates/:rateId/edit`           | `asyncHandler(editShippingRateForm)`        | —                                             |
| POST   | `/admin/shipping/rates/calculate`              | `asyncHandler(calculateShippingRate)`       | —                                             |
| GET    | `/admin/shipping/rates/create`                 | `asyncHandler(createShippingRateForm)`      | —                                             |
| GET    | `/admin/shipping/surcharges`                   | `asyncHandler(listShippingSurcharges)`      | —                                             |
| POST   | `/admin/shipping/surcharges`                   | `asyncHandler(createShippingSurcharge)`     | —                                             |
| GET    | `/admin/shipping/surcharges/:surchargeId`      | `asyncHandler(viewShippingSurcharge)`       | —                                             |
| POST   | `/admin/shipping/surcharges/:surchargeId`      | `asyncHandler(updateShippingSurcharge)`     | —                                             |
| DELETE | `/admin/shipping/surcharges/:surchargeId`      | `asyncHandler(deleteShippingSurcharge)`     | —                                             |
| GET    | `/admin/shipping/surcharges/:surchargeId/edit` | `asyncHandler(editShippingSurchargeForm)`   | —                                             |
| GET    | `/admin/shipping/surcharges/create`            | `asyncHandler(createShippingSurchargeForm)` | —                                             |
| GET    | `/admin/shipping/zones`                        | `asyncHandler(listShippingZones)`           | —                                             |
| POST   | `/admin/shipping/zones`                        | `asyncHandler(createShippingZone)`          | —                                             |
| GET    | `/admin/shipping/zones/:zoneId`                | `asyncHandler(viewShippingZone)`            | —                                             |
| POST   | `/admin/shipping/zones/:zoneId`                | `asyncHandler(updateShippingZone)`          | —                                             |
| DELETE | `/admin/shipping/zones/:zoneId`                | `asyncHandler(deleteShippingZone)`          | —                                             |
| POST   | `/admin/shipping/zones/:zoneId/activate`       | `asyncHandler(activateShippingZone)`        | —                                             |
| POST   | `/admin/shipping/zones/:zoneId/deactivate`     | `asyncHandler(deactivateShippingZone)`      | —                                             |
| GET    | `/admin/shipping/zones/:zoneId/edit`           | `asyncHandler(editShippingZoneForm)`        | —                                             |
| GET    | `/admin/shipping/zones/create`                 | `asyncHandler(createShippingZoneForm)`      | —                                             |
| POST   | `/business/calculate-rates`                    | `asyncHandler(calculateRates)`              | —                                             |
| GET    | `/business/carriers`                           | `asyncHandler(getCarriers)`                 | —                                             |
| POST   | `/business/carriers`                           | `asyncHandler(createCarrier)`               | —                                             |
| GET    | `/business/carriers/:id`                       | `asyncHandler(getCarrierById)`              | —                                             |
| PUT    | `/business/carriers/:id`                       | `asyncHandler(updateCarrier)`               | —                                             |
| DELETE | `/business/carriers/:id`                       | `asyncHandler(deleteCarrier)`               | —                                             |
| POST   | `/business/labels`                             | `asyncHandler(createLabel)`                 | —                                             |
| GET    | `/business/labels/:id`                         | `asyncHandler(getLabel)`                    | —                                             |
| POST   | `/business/labels/:id/void`                    | `asyncHandler(voidLabel)`                   | —                                             |
| GET    | `/business/labels/order/:orderId`              | `asyncHandler(getLabelsByOrder)`            | —                                             |
| GET    | `/business/methods`                            | `asyncHandler(getMethods)`                  | —                                             |
| POST   | `/business/methods`                            | `asyncHandler(createMethod)`                | —                                             |
| GET    | `/business/methods/:id`                        | `asyncHandler(getMethodById)`               | —                                             |
| PUT    | `/business/methods/:id`                        | `asyncHandler(updateMethod)`                | —                                             |
| DELETE | `/business/methods/:id`                        | `asyncHandler(deleteMethod)`                | —                                             |
| GET    | `/business/packaging-types`                    | `asyncHandler(getPackagingTypes)`           | —                                             |
| POST   | `/business/packaging-types`                    | `asyncHandler(createPackagingType)`         | —                                             |
| GET    | `/business/packaging-types/:id`                | `asyncHandler(getPackagingTypeById)`        | —                                             |
| PUT    | `/business/packaging-types/:id`                | `asyncHandler(updatePackagingType)`         | —                                             |
| DELETE | `/business/packaging-types/:id`                | `asyncHandler(deletePackagingType)`         | —                                             |
| GET    | `/business/rates`                              | `asyncHandler(getRates)`                    | —                                             |
| POST   | `/business/rates`                              | `asyncHandler(createRate)`                  | —                                             |
| GET    | `/business/rates/:id`                          | `asyncHandler(getRateById)`                 | —                                             |
| PUT    | `/business/rates/:id`                          | `asyncHandler(updateRate)`                  | —                                             |
| DELETE | `/business/rates/:id`                          | `asyncHandler(deleteRate)`                  | —                                             |
| GET    | `/business/rates/:rateId/surcharges`           | `asyncHandler(getSurchargesByRate)`         | —                                             |
| POST   | `/business/surcharges`                         | `asyncHandler(createSurcharge)`             | —                                             |
| GET    | `/business/surcharges/:id`                     | `asyncHandler(getSurchargeById)`            | —                                             |
| PUT    | `/business/surcharges/:id`                     | `asyncHandler(updateSurcharge)`             | —                                             |
| DELETE | `/business/surcharges/:id`                     | `asyncHandler(deleteSurcharge)`             | —                                             |
| GET    | `/business/track`                              | `asyncHandler(trackShipment)`               | —                                             |
| GET    | `/business/track/:id`                          | `asyncHandler(trackShipment)`               | —                                             |
| GET    | `/business/zones`                              | `asyncHandler(getZones)`                    | —                                             |
| POST   | `/business/zones`                              | `asyncHandler(createZone)`                  | —                                             |
| GET    | `/business/zones/:id`                          | `asyncHandler(getZoneById)`                 | —                                             |
| PUT    | `/business/zones/:id`                          | `asyncHandler(updateZone)`                  | —                                             |
| DELETE | `/business/zones/:id`                          | `asyncHandler(deleteZone)`                  | —                                             |
| POST   | `/customer/calculate-rates`                    | `asyncHandler(calculateRates)`              | Calculate shipping rates for an order         |
| POST   | `/customer/estimate-delivery`                  | `asyncHandler(estimateDelivery)`            | Estimate delivery time for a shipping method  |
| GET    | `/customer/methods`                            | `asyncHandler(getMethods)`                  | Get available shipping methods (for checkout) |
| GET    | `/customer/packaging-types`                    | `asyncHandler(getPackagingTypes)`           | Get packaging types (for reference)           |

<!-- GENERATED:ENDPOINTS:END -->
