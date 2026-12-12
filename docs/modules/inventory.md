# Inventory Feature

## Overview

The Inventory feature manages product stock levels, reservations, and availability tracking. It supports multi-location inventory, stock reservations for checkout, and low-stock alerts. Physical and explicitly tracked products reserve stock; unlimited digital products bypass warehouse allocation and reservations while remaining sellable repeatedly.

---

## Use Cases

| ID         | Use Case                    | Actor           | Purpose                                                                                         |
| ---------- | --------------------------- | --------------- | ----------------------------------------------------------------------------------------------- |
| UC-INV-001 | Check Product Availability  | Customer/Guest  | Check stock availability and status (in_stock, low_stock, out_of_stock) for a product SKU       |
| UC-INV-002 | Get Inventory Levels        | Merchant/Admin  | Retrieve detailed stock levels across products and locations with reserved/available quantities |
| UC-INV-003 | Update Inventory Level      | Merchant/Admin  | Adjust stock level with a reason and create an inventory transaction record                     |
| UC-INV-004 | Create Stock Reservation    | System/Checkout | Reserve stock for checkout items atomically, deducting from available quantity                  |
| UC-INV-005 | Release Stock Reservation   | System/Checkout | Release a stock reservation, returning reserved quantity to available                           |
| UC-INV-006 | Confirm Reservation         | System/Order    | Convert a reservation to a permanent inventory deduction after order completion                 |
| UC-INV-007 | Get Inventory Transactions  | Merchant/Admin  | Retrieve the full inventory transaction audit trail with optional filtering                     |
| UC-INV-008 | Create Inventory Adjustment | Merchant/Admin  | Create a positive or negative stock adjustment with a reason (damaged, lost, found, correction) |
| UC-INV-009 | Transfer Inventory          | Merchant/Admin  | Move stock between warehouse locations atomically                                               |
| UC-INV-010 | Get Low Stock Products      | Merchant/Admin  | Retrieve products below their low-stock threshold for reorder planning                          |
| UC-INV-011 | Get Out of Stock Products   | Merchant/Admin  | Retrieve products with zero available stock                                                     |
| UC-INV-012 | Set Low Stock Threshold     | Merchant/Admin  | Configure the low-stock alert threshold for a specific product                                  |

## Events Emitted

| Event                    | Trigger               | Payload                            |
| ------------------------ | --------------------- | ---------------------------------- |
| `inventory.low`          | Stock below threshold | productId, locationId, quantity    |
| `inventory.out_of_stock` | Stock reaches zero    | productId, locationId              |
| `inventory.reserved`     | Stock reserved        | reservationId, productId, quantity |
| `inventory.released`     | Reservation released  | reservationId, quantity            |

---

## Integration Test Coverage

| Use Case       | Test File                              | Status |
| -------------- | -------------------------------------- | ------ |
| UC-INV-001     | `inventory/inventory.test.ts`          | ✅     |
| UC-INV-002     | `inventory/stockOperations.test.ts`    | ✅     |
| UC-INV-003     | `inventory/stockOperations.test.ts`    | ✅     |
| UC-INV-004     | `inventory/reservationConfirm.test.ts` | ✅     |
| UC-INV-005     | `inventory/reservationConfirm.test.ts` | ✅     |
| UC-INV-006     | `inventory/reservationConfirm.test.ts` | ✅     |
| UC-INV-007     | `inventory/inventory.test.ts`          | ✅     |
| UC-INV-008     | `inventory/stockOperations.test.ts`    | ✅     |
| UC-INV-009     | `inventory/poolAndTransfer.test.ts`    | ✅     |
| UC-INV-010     | `inventory/stockOperations.test.ts`    | ✅     |
| UC-INV-011     | `inventory/stockOperations.test.ts`    | ✅     |
| UC-INV-012     | `inventory/reservationConfirm.test.ts` | ✅     |
| Store Dispatch | `inventory/storeDispatch.test.ts`      | ✅     |
| Locations      | `inventory/location.test.ts`           | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                     | Controller                                 | Description                             |
| ------ | ------------------------------------------------------------ | ------------------------------------------ | --------------------------------------- |
| GET    | `/admin/dispatches`                                          | `asyncHandler(listDispatches)`             | —                                       |
| POST   | `/admin/dispatches`                                          | `asyncHandler(createDispatch)`             | —                                       |
| GET    | `/admin/dispatches/:dispatchId`                              | `asyncHandler(viewDispatch)`               | —                                       |
| POST   | `/admin/dispatches/:dispatchId/approve`                      | `asyncHandler(approveDispatch)`            | —                                       |
| POST   | `/admin/dispatches/:dispatchId/cancel`                       | `asyncHandler(cancelDispatch)`             | —                                       |
| POST   | `/admin/dispatches/:dispatchId/dispatch`                     | `asyncHandler(markDispatched)`             | —                                       |
| POST   | `/admin/dispatches/:dispatchId/receive`                      | `asyncHandler(receiveDispatch)`            | —                                       |
| GET    | `/admin/dispatches/create`                                   | `asyncHandler(createDispatchForm)`         | —                                       |
| GET    | `/admin/inventory`                                           | `asyncHandler(listInventory)`              | —                                       |
| GET    | `/admin/inventory/:inventoryLevelId/history`                 | `asyncHandler(viewInventoryHistory)`       | —                                       |
| POST   | `/admin/inventory/adjust`                                    | `asyncHandler(adjustStock)`                | —                                       |
| GET    | `/admin/inventory/allocation-rules`                          | `asyncHandler(listAllocationRules)`        | —                                       |
| POST   | `/admin/inventory/allocation-rules`                          | `asyncHandler(createAllocationRule)`       | —                                       |
| DELETE | `/admin/inventory/allocation-rules/:allocationRuleId`        | `asyncHandler(deleteAllocationRule)`       | —                                       |
| GET    | `/admin/inventory/locations`                                 | `asyncHandler(listLocations)`              | —                                       |
| GET    | `/admin/inventory/low-stock`                                 | `asyncHandler(lowStockReport)`             | —                                       |
| GET    | `/business/inventory`                                        | `asyncHandler(listInventoryLocations)`     | —                                       |
| GET    | `/business/inventory/:inventoryId`                           | `asyncHandler(getInventoryLocation)`       | —                                       |
| POST   | `/business/inventory/:inventoryId/adjust`                    | `asyncHandler(adjustStock)`                | —                                       |
| POST   | `/business/inventory/:inventoryId/reserve`                   | `asyncHandler(reserveStock)`               | —                                       |
| POST   | `/business/inventory/:inventoryId/restock`                   | `asyncHandler(adjustStock)`                | —                                       |
| POST   | `/business/inventory/items`                                  | `asyncHandler(createInventoryItem)`        | —                                       |
| GET    | `/business/inventory/items`                                  | `asyncHandler(listInventoryItems)`         | —                                       |
| GET    | `/business/inventory/items/lookup`                           | `asyncHandler(getInventoryItem)`           | —                                       |
| GET    | `/business/inventory/locations`                              | `asyncHandler(listInventoryLocations)`     | —                                       |
| POST   | `/business/inventory/locations`                              | `asyncHandler(createInventoryLocation)`    | —                                       |
| GET    | `/business/inventory/locations/:inventoryLocationId`         | `asyncHandler(getInventoryLocation)`       | —                                       |
| PUT    | `/business/inventory/locations/:inventoryLocationId`         | `asyncHandler(updateInventoryLocation)`    | —                                       |
| DELETE | `/business/inventory/locations/:inventoryLocationId`         | `asyncHandler(deleteInventoryLocation)`    | —                                       |
| POST   | `/business/inventory/locations/:inventoryLocationId/adjust`  | `asyncHandler(adjustStock)`                | —                                       |
| POST   | `/business/inventory/locations/:inventoryLocationId/release` | `asyncHandler(releaseReservation)`         | —                                       |
| POST   | `/business/inventory/locations/:inventoryLocationId/reserve` | `asyncHandler(reserveStock)`               | —                                       |
| GET    | `/business/inventory/locations/low-stock`                    | `asyncHandler(getLowStock)`                | —                                       |
| GET    | `/business/inventory/locations/out-of-stock`                 | `asyncHandler(getOutOfStock)`              | —                                       |
| GET    | `/business/inventory/low-stock`                              | `asyncHandler(getLowStock)`                | —                                       |
| POST   | `/business/inventory/pools`                                  | `asyncHandler(createInventoryPool)`        | —                                       |
| POST   | `/business/inventory/pools/allocate`                         | `requirePermission('inventory', 'update')` | —                                       |
| PUT    | `/business/inventory/products/:productId/threshold`          | `asyncHandler(setLowStockThreshold)`       | —                                       |
| POST   | `/business/inventory/reservations/:reservationId/confirm`    | `requirePermission('inventory', 'update')` | —                                       |
| GET    | `/business/inventory/transactions/product/:productId`        | `asyncHandler(getTransactionHistory)`      | —                                       |
| GET    | `/business/inventory/transactions/types`                     | `asyncHandler(getTransactionTypes)`        | —                                       |
| POST   | `/business/inventory/transfer`                               | `requirePermission('inventory', 'update')` | —                                       |
| POST   | `/business/inventory/transfer-between-stores`                | `requirePermission('inventory', 'update')` | —                                       |
| GET    | `/customer/inventory/availability/:sku`                      | `asyncHandler(checkAvailability)`          | Check product availability by SKU       |
| GET    | `/customer/inventory/availability/product/:productId`        | `asyncHandler(checkProductAvailability)`   | Check product availability by productId |
| POST   | `/dispatches`                                                | `requirePermission('dispatch', 'update')`  | —                                       |
| GET    | `/dispatches`                                                | `requirePermission('dispatch', 'update')`  | —                                       |
| GET    | `/dispatches/:dispatchId`                                    | `requirePermission('dispatch', 'update')`  | —                                       |
| PUT    | `/dispatches/:dispatchId/approve`                            | `requirePermission('dispatch', 'approve')` | —                                       |
| PUT    | `/dispatches/:dispatchId/cancel`                             | `requirePermission('dispatch', 'update')`  | —                                       |
| PUT    | `/dispatches/:dispatchId/dispatch`                           | `requirePermission('dispatch', 'update')`  | —                                       |
| PUT    | `/dispatches/:dispatchId/receive`                            | `requirePermission('dispatch', 'update')`  | —                                       |

<!-- GENERATED:ENDPOINTS:END -->
