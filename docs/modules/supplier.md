# Supplier Feature

## Overview

The Supplier feature manages supplier/vendor relationships for inventory sourcing. It handles supplier profiles, purchase orders, and product sourcing for dropshipping or traditional inventory models.

---

## Use Cases

| ID         | Use Case                     | Actor          | Purpose                                                                    |
| ---------- | ---------------------------- | -------------- | -------------------------------------------------------------------------- |
| UC-SUP-001 | List Suppliers               | Merchant/Admin | List all supplier accounts with optional status/search filtering           |
| UC-SUP-002 | Get Supplier                 | Merchant/Admin | Retrieve a specific supplier by ID                                         |
| UC-SUP-003 | Create Supplier              | Merchant/Admin | Create a supplier with contact info, address, payment terms, and lead time |
| UC-SUP-004 | Update Supplier              | Merchant/Admin | Update an existing supplier's profile or contact details                   |
| UC-SUP-005 | Delete Supplier              | Merchant/Admin | Permanently delete a supplier account                                      |
| UC-SUP-006 | List Supplier Products       | Merchant/Admin | List all products linked to a specific supplier                            |
| UC-SUP-007 | Link Product to Supplier     | Merchant/Admin | Link a product to a supplier with cost and minimum order quantity          |
| UC-SUP-008 | Update Supplier Product      | Merchant/Admin | Update a supplier-product link's cost or min order quantity                |
| UC-SUP-009 | Unlink Product from Supplier | Merchant/Admin | Remove a product-supplier association                                      |
| UC-SUP-010 | List Purchase Orders         | Merchant/Admin | List all purchase orders with optional supplier/status filtering           |
| UC-SUP-011 | Get Purchase Order           | Merchant/Admin | Retrieve a specific purchase order by ID                                   |
| UC-SUP-012 | Create Purchase Order        | Merchant/Admin | Create a purchase order with line items for a supplier                     |
| UC-SUP-013 | Update Purchase Order        | Merchant/Admin | Update an existing purchase order's details                                |
| UC-SUP-014 | Send Purchase Order          | Merchant/Admin | Send a purchase order to the supplier                                      |
| UC-SUP-015 | Receive Purchase Order       | Merchant/Admin | Record received inventory from a purchase order, updating stock levels     |
| UC-SUP-016 | Cancel Purchase Order        | Merchant/Admin | Cancel a purchase order with a reason                                      |

## Events Emitted

| Event                   | Trigger          | Payload                     |
| ----------------------- | ---------------- | --------------------------- |
| `supplier.created`      | Supplier created | supplierId                  |
| `supplier.po.created`   | PO created       | purchaseOrderId, supplierId |
| `supplier.po.sent`      | PO sent          | purchaseOrderId             |
| `supplier.po.received`  | PO received      | purchaseOrderId, items      |
| `supplier.po.cancelled` | PO cancelled     | purchaseOrderId             |

---

## Integration Test Coverage

| Use Case                 | Test File                           | Status |
| ------------------------ | ----------------------------------- | ------ |
| UC-SUP-001 to UC-SUP-005 | `supplier/supplier.test.ts`         | ✅     |
| UC-SUP-006 to UC-SUP-009 | `supplier/supplier.test.ts`         | ✅     |
| UC-SUP-010 to UC-SUP-016 | `supplier/supplier.test.ts`         | ✅     |
| UC-SUP-017 to UC-SUP-025 | `supplier/supplierExpanded.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                  | Controller                                    | Description                |
| ------ | ----------------------------------------- | --------------------------------------------- | -------------------------- |
| GET    | `/admin/suppliers`                        | `asyncHandler(listSuppliers)`                 | Supplier Management        |
| POST   | `/admin/suppliers`                        | `asyncHandler(createSupplier)`                | —                          |
| GET    | `/admin/suppliers/:supplierId`            | `asyncHandler(viewSupplier)`                  | —                          |
| POST   | `/admin/suppliers/:supplierId`            | `asyncHandler(updateSupplier)`                | —                          |
| DELETE | `/admin/suppliers/:supplierId`            | `asyncHandler(deleteSupplier)`                | —                          |
| POST   | `/admin/suppliers/:supplierId/activate`   | `asyncHandler(activateSupplier)`              | —                          |
| POST   | `/admin/suppliers/:supplierId/approve`    | `asyncHandler(approveSupplier)`               | —                          |
| POST   | `/admin/suppliers/:supplierId/deactivate` | `asyncHandler(deactivateSupplier)`            | —                          |
| GET    | `/admin/suppliers/:supplierId/edit`       | `asyncHandler(editSupplierForm)`              | —                          |
| POST   | `/admin/suppliers/:supplierId/suspend`    | `asyncHandler(suspendSupplier)`               | —                          |
| GET    | `/admin/suppliers/create`                 | `asyncHandler(createSupplierForm)`            | —                          |
| PUT    | `/business/purchase-order-items/:id`      | `asyncHandler(updatePurchaseOrderItem)`       | —                          |
| DELETE | `/business/purchase-order-items/:id`      | `asyncHandler(deletePurchaseOrderItem)`       | —                          |
| GET    | `/business/purchase-orders`               | `asyncHandler(getPurchaseOrders)`             | Purchase order CRUD        |
| POST   | `/business/purchase-orders`               | `asyncHandler(createPurchaseOrder)`           | —                          |
| GET    | `/business/purchase-orders/:id`           | `asyncHandler(getPurchaseOrderById)`          | —                          |
| PUT    | `/business/purchase-orders/:id`           | `asyncHandler(updatePurchaseOrder)`           | —                          |
| DELETE | `/business/purchase-orders/:id`           | `asyncHandler(deletePurchaseOrder)`           | —                          |
| POST   | `/business/purchase-orders/:id/approve`   | `requirePermission('supplier', 'approve')`    | Purchase order workflow    |
| POST   | `/business/purchase-orders/:id/cancel`    | `requirePermission('supplier', 'update')`     | —                          |
| GET    | `/business/purchase-orders/:id/items`     | `asyncHandler(getPurchaseOrderItems)`         | Purchase order items       |
| POST   | `/business/purchase-orders/:id/items`     | `asyncHandler(addPurchaseOrderItem)`          | —                          |
| GET    | `/business/purchase-orders/:id/receiving` | `asyncHandler(getReceivingByPurchaseOrder)`   | —                          |
| POST   | `/business/purchase-orders/:id/send`      | `requirePermission('supplier', 'update')`     | —                          |
| GET    | `/business/receiving`                     | `asyncHandler(getReceivingRecords)`           | Receiving record CRUD      |
| POST   | `/business/receiving`                     | `asyncHandler(createReceivingRecord)`         | —                          |
| PUT    | `/business/receiving-items/:id`           | `asyncHandler(updateReceivingItem)`           | —                          |
| POST   | `/business/receiving-items/:id/accept`    | `asyncHandler(acceptReceivingItem)`           | —                          |
| POST   | `/business/receiving-items/:id/reject`    | `requirePermission('supplier', 'approve')`    | —                          |
| GET    | `/business/receiving/:id`                 | `asyncHandler(getReceivingRecordById)`        | —                          |
| PUT    | `/business/receiving/:id`                 | `asyncHandler(updateReceivingRecord)`         | —                          |
| POST   | `/business/receiving/:id/complete`        | `requirePermission('supplier', 'update')`     | —                          |
| GET    | `/business/receiving/:id/items`           | `asyncHandler(getReceivingItems)`             | Receiving items            |
| POST   | `/business/receiving/:id/items`           | `asyncHandler(createReceivingItem)`           | —                          |
| PUT    | `/business/supplier-addresses/:id`        | `asyncHandler(updateSupplierAddress)`         | —                          |
| DELETE | `/business/supplier-addresses/:id`        | `asyncHandler(deleteSupplierAddress)`         | —                          |
| PUT    | `/business/supplier-products/:id`         | `asyncHandler(updateSupplierProduct)`         | —                          |
| DELETE | `/business/supplier-products/:id`         | `asyncHandler(removeProductFromSupplier)`     | —                          |
| GET    | `/business/suppliers`                     | `asyncHandler(getSuppliers)`                  | Supplier CRUD              |
| POST   | `/business/suppliers`                     | `asyncHandler(createSupplier)`                | —                          |
| GET    | `/business/suppliers/:id`                 | `asyncHandler(getSupplierById)`               | —                          |
| PUT    | `/business/suppliers/:id`                 | `asyncHandler(updateSupplier)`                | —                          |
| DELETE | `/business/suppliers/:id`                 | `asyncHandler(deleteSupplier)`                | —                          |
| GET    | `/business/suppliers/:id/addresses`       | `asyncHandler(getSupplierAddresses)`          | Supplier addresses         |
| POST   | `/business/suppliers/:id/addresses`       | `asyncHandler(createSupplierAddress)`         | —                          |
| POST   | `/business/suppliers/:id/approve`         | `requirePermission('supplier', 'approve')`    | —                          |
| GET    | `/business/suppliers/:id/products`        | `asyncHandler(getSupplierProducts)`           | Supplier products          |
| POST   | `/business/suppliers/:id/products`        | `asyncHandler(addProductToSupplier)`          | —                          |
| GET    | `/business/suppliers/:id/purchase-orders` | `asyncHandler(getPurchaseOrdersBySupplierId)` | —                          |
| PATCH  | `/business/suppliers/:id/status`          | `asyncHandler(updateSupplierStatus)`          | Supplier status management |
| POST   | `/business/suppliers/:id/suspend`         | `requirePermission('supplier', 'update')`     | —                          |
| PATCH  | `/business/suppliers/:id/visibility`      | `asyncHandler(updateSupplierVisibility)`      | —                          |
| GET    | `/business/suppliers/code/:code`          | `asyncHandler(getSupplierByCode)`             | —                          |
| GET    | `/business/suppliers/statistics`          | `asyncHandler(getSupplierStatistics)`         | —                          |

<!-- GENERATED:ENDPOINTS:END -->
