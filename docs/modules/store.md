# Store Feature

## Overview

The Store feature manages store entities for both marketplace (merchant-owned) and multi-store (organization-owned) scenarios. It supports store hierarchy, BOPIS (Buy Online, Pick Up In Store) configuration, local delivery zones, and store listing with filtering and pagination.

Each store has a legacy `channel` field whose values (`physical`, `digital`, or `hybrid`) describe the store's **fulfillment modality**, not a sales channel. Actual sales channels are organization-owned `salesChannel` records (`web`, `marketplace`, `social`, `pos`, `agentic`, `api`, or `other`) assigned many-to-many through `storeSalesChannel`. A store can therefore sell through website, Facebook, Google, POS, and agentic surfaces simultaneously, with one default channel for storefront resolution.

Supported currencies are store-scoped through the `storeCurrency` membership table — a store sells only in currencies it supports, and exactly one is the default used for storefront/basket resolution. Per-store currency behavior (base/display currency, rounding, exchange-rate updates) is configured in `storeCurrencySettings`. Basket, checkout, and order records preserve both `storeId` and `channelId`; channel IDs reference `salesChannel.salesChannelId`.

### Markets

The module also owns the `Market` aggregate — the first-class, configuration-driven unit of international selling. A market binds selling `countries`, default/supported currencies and locales, `catalogAssortmentId`, `defaultPriceListId`, `contractingEntityId`, `taxDisplayMode` (`inclusive_tax`/`exclusive_tax`), FX behavior, `MarketCapabilities`, allowed payment/fulfillment methods, and `hostnames` for storefront resolution. Lifecycle: `draft → ready → active` (plus `disabled`). `MarketReadinessEvaluator` audits 12 launch dimensions (locale, currency, catalog, pricing, tax, payments, shipping, returns, legal, compliance, support, fraud); `LaunchMarketUseCase` refuses activation while blocking dimensions are unmet. See `ARCHITECTURE.md → Global Commerce` and `docs/guides/market-launch.md`.

---

## Use Cases

| ID         | Use Case                       | Actor          | Purpose                                                                                                      |
| ---------- | ------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------ |
| UC-STR-001 | List Stores                    | Merchant/Admin | List stores with filtering by type, ownership, status, search, and pagination                                |
| UC-STR-002 | Create Store                   | Merchant/Admin | Create a store (merchant_store or organization_store) with unique slug and optional hierarchy                |
| UC-STR-003 | Get Store                      | Merchant/Admin | Retrieve a specific store by ID or slug                                                                      |
| UC-STR-004 | Update Store                   | Merchant/Admin | Update an existing store's fields (only provided fields are updated)                                         |
| UC-STR-005 | Delete Store                   | Merchant/Admin | Soft delete a store                                                                                          |
| UC-STR-006 | Get Stores by Organization     | Merchant/Admin | Retrieve all stores belonging to a specific organization                                                     |
| UC-STR-007 | Get Active Stores              | Merchant/Admin | Retrieve all active stores                                                                                   |
| UC-STR-008 | Configure Store Pickup / BOPIS | Merchant/Admin | Enable/disable Buy Online Pick Up In Store with prepare time, hold days, notifications, and curbside options |
| UC-STR-009 | Set Local Delivery Zone        | Merchant/Admin | Enable/disable local delivery with radius or postal codes, fees, and daily order limits                      |
| UC-STR-010 | Create Store Hierarchy         | Merchant/Admin | Link multiple stores in a hierarchy with shared inventory, catalog, and cross-store settings                 |
| UC-STR-011 | List Stores                    | Customer/Guest | Browse active stores (public endpoint)                                                                       |
| UC-STR-012 | Get Store                      | Customer/Guest | Retrieve a specific store's public details by ID                                                             |
| UC-STR-013 | Create Market                  | Merchant/Admin | Create a market in `draft` status binding countries, currencies, locales, catalog, price list, capabilities  |
| UC-STR-014 | List/Get Markets               | Merchant/Admin | List markets (filter by status/store/country) or retrieve one by ID                                          |
| UC-STR-015 | Update Market                  | Merchant/Admin | Update market configuration fields                                                                           |
| UC-STR-016 | Delete Market                  | Merchant/Admin | Soft delete a market                                                                                         |
| UC-STR-017 | Evaluate Market Readiness      | Merchant/Admin | Audit the 12 launch dimensions and return the readiness report                                               |
| UC-STR-018 | Launch/Disable Market          | Merchant/Admin | Activate a market once blocking dimensions are met, or disable an active market                              |
| UC-STR-019 | Resolve Market Context         | Customer/Guest | Resolve the market context for a hostname or market ID                                                       |

## Events Emitted

| Event           | Trigger        | Payload                  |
| --------------- | -------------- | ------------------------ |
| `store.created` | Store created  | storeId, name, storeType |
| `store.updated` | Store modified | storeId, changes         |
| `store.deleted` | Store deleted  | storeId                  |

---

## Integration Test Coverage

| Use Case       | Test File                        | Status |
| -------------- | -------------------------------- | ------ |
| UC-STR-001     | `store/hierarchyAndList.test.ts` | ✅     |
| UC-STR-002     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-003     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-004     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-005     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-006     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-007     | `store/store.test.ts`            | ✅     |
| UC-STR-008     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-009     | `store/storeCrud.test.ts`        | ✅     |
| UC-STR-010     | `store/hierarchyAndList.test.ts` | ✅     |
| UC-STR-011     | `store/store.test.ts`            | ✅     |
| UC-STR-012     | `store/store.test.ts`            | ✅     |
| UC-STR-013–019 | `store/markets.test.ts`          | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method     | Endpoint                                                                            | Controller                                           | Description                                                    |
| ---------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------- |
| GET        | `/admin/markets`                                                                    | `asyncHandler(adminListMarkets)`                     | —                                                              |
| POST       | `/admin/markets`                                                                    | `asyncHandler(adminCreateMarket)`                    | —                                                              |
| GET        | `/admin/markets/:marketId`                                                          | `asyncHandler(adminViewMarket)`                      | —                                                              |
| POST       | `/admin/markets/:marketId`                                                          | `asyncHandler(adminUpdateMarket)`                    | —                                                              |
| DELETE     | `/admin/markets/:marketId`                                                          | `asyncHandler(adminDeleteMarket)`                    | —                                                              |
| POST       | `/admin/markets/:marketId/disable`                                                  | `asyncHandler(adminDisableMarket)`                   | —                                                              |
| GET        | `/admin/markets/:marketId/edit`                                                     | `asyncHandler(adminEditMarketForm)`                  | —                                                              |
| POST       | `/admin/markets/:marketId/launch`                                                   | `asyncHandler(adminLaunchMarket)`                    | —                                                              |
| GET        | `/admin/markets/create`                                                             | `asyncHandler(adminCreateMarketForm)`                | —                                                              |
| GET        | `/admin/stores`                                                                     | `asyncHandler(listStores)`                           | —                                                              |
| POST       | `/admin/stores`                                                                     | `asyncHandler(createStore)`                          | —                                                              |
| GET        | `/admin/stores/:storeId`                                                            | `asyncHandler(viewStore)`                            | —                                                              |
| POST       | `/admin/stores/:storeId`                                                            | `asyncHandler(updateStore)`                          | —                                                              |
| POST       | `/admin/stores/:storeId/channels`                                                   | `asyncHandler(assignStoreSalesChannel)`              | —                                                              |
| POST       | `/admin/stores/:storeId/channels/:channelId/remove`                                 | `asyncHandler(unassignStoreSalesChannel)`            | —                                                              |
| POST       | `/admin/stores/:storeId/channels/create`                                            | `asyncHandler(createStoreSalesChannel)`              | —                                                              |
| GET        | `/admin/stores/:storeId/edit`                                                       | `asyncHandler(editStoreForm)`                        | —                                                              |
| GET        | `/admin/stores/:storeId/users`                                                      | `asyncHandler(manageStoreUsers)`                     | —                                                              |
| POST       | `/admin/stores/:storeId/users`                                                      | `asyncHandler(assignUserToStore)`                    | —                                                              |
| DELETE     | `/admin/stores/:storeId/users/:userId`                                              | `asyncHandler(removeUserFromStore)`                  | —                                                              |
| GET        | `/admin/stores/create`                                                              | `asyncHandler(createStoreForm)`                      | —                                                              |
| GET        | `/business/markets`                                                                 | `asyncHandler(listMarkets)`                          | Markets — global commerce configuration                        |
| POST       | `/business/markets`                                                                 | `asyncHandler(createMarket)`                         | —                                                              |
| GET        | `/business/markets/:marketId`                                                       | `asyncHandler(getMarket)`                            | —                                                              |
| PUT        | `/business/markets/:marketId`                                                       | `asyncHandler(updateMarket)`                         | —                                                              |
| DELETE     | `/business/markets/:marketId`                                                       | `asyncHandler(deleteMarket)`                         | —                                                              |
| POST       | `/business/markets/:marketId/disable`                                               | `asyncHandler(disableMarket)`                        | —                                                              |
| POST       | `/business/markets/:marketId/launch`                                                | `asyncHandler(launchMarket)`                         | —                                                              |
| GET        | `/business/markets/:marketId/readiness`                                             | `asyncHandler(getMarketReadiness)`                   | —                                                              |
| POST       | `/business/stores`                                                                  | `asyncHandler(storeController.createStore)`          | Create store                                                   |
| GET        | `/business/stores`                                                                  | `asyncHandler(storeController.listStores)`           | List stores with filtering and pagination                      |
| GET        | `/business/stores/:storeId`                                                         | `asyncHandler(storeController.getStore)`             | Get store by ID                                                |
| PUT        | `/business/stores/:storeId`                                                         | `asyncHandler(storeController.updateStore)`          | Update store                                                   |
| DELETE     | `/business/stores/:storeId`                                                         | `asyncHandler(storeController.deleteStore)`          | Delete store                                                   |
| GET        | `/business/stores/:storeId/channels`                                                | `asyncHandler(listStoreSalesChannels)`               | —                                                              |
| POST       | `/business/stores/:storeId/channels`                                                | `asyncHandler(assignSalesChannel)`                   | —                                                              |
| DELETE     | `/business/stores/:storeId/channels/:channelId`                                     | `asyncHandler(unassignSalesChannel)`                 | —                                                              |
| PUT        | `/business/stores/:storeId/local-delivery`                                          | `asyncHandler(storeController.setLocalDelivery)`     | Set local delivery zone                                        |
| PUT        | `/business/stores/:storeId/pickup`                                                  | `asyncHandler(storeController.configurePickup)`      | Configure store pickup (BOPIS)                                 |
| GET        | `/business/stores/active`                                                           | `asyncHandler(storeController.getActiveStores)`      | Get active stores (must be before :storeId to avoid collision) |
| GET        | `/business/stores/business/:organizationId`                                         | `asyncHandler(storeController.getStoresByBusiness)`  | Get stores by business                                         |
| GET        | `/business/stores/channels`                                                         | `asyncHandler(listSalesChannels)`                    | —                                                              |
| POST       | `/business/stores/channels`                                                         | `asyncHandler(createSalesChannel)`                   | —                                                              |
| PUT        | `/business/stores/channels/:channelId`                                              | `asyncHandler(updateSalesChannel)`                   | —                                                              |
| DELETE     | `/business/stores/channels/:channelId`                                              | `asyncHandler(deleteSalesChannel)`                   | —                                                              |
| POST       | `/business/stores/hierarchy`                                                        | `asyncHandler(storeController.createStoreHierarchy)` | Create store hierarchy                                         |
| GET        | `/business/stores/slug/:slug`                                                       | `asyncHandler(storeController.getStoreBySlug)`       | Get store by slug                                              |
| GET        | `/customer/markets/:marketId/context`                                               | `async (req: HttpRequest, res: HttpResponse) => {    |
| const con` | Explicit market selection for the storefront market switcher                        |
| GET        | `/customer/markets/context`                                                         | `async (req: HttpRequest, res: HttpResponse) => {    |
| const con` | Resolve the market context for this hostname (+ optional currency/locale overrides) |
| GET        | `/customer/stores`                                                                  | `async (req: HttpRequest, res: HttpResponse) => {    |
| try {      |
| `          | —                                                                                   |
| GET        | `/customer/stores/:storeId`                                                         | `async (req: HttpRequest, res: HttpResponse) => {    |
| try {      |
| `          | —                                                                                   |

<!-- GENERATED:ENDPOINTS:END -->
