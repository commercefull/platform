# Returns Module

## Overview

The Returns module provides return, exchange, and store credit management — explicit state machine for return lifecycle, carrier return labels, store-credit ledger, and warranty claims.

Returns replay historical rules: refund and return evaluation uses the order's locked `versionSnapshot.returnPolicyVersion` and `orderTax`/`orderDiscount` provenance rather than current configuration, so a return months after purchase applies the rules in effect at sale time.

---

## Public API (`index.ts`)

| Export             | Type   | Description                                    |
| ------------------ | ------ | ---------------------------------------------- |
| `ReturnRequest`    | Entity | Return request with items and status lifecycle |
| `StoreCredit`      | Entity | Store credit ledger entry                      |
| `ReturnRepository` | Port   | Repository interface                           |
| `ReturnErrors`     | Errors | Domain error classes                           |

---

## Domain Entities

| Entity          | Description                                                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ReturnRequest` | `returnId`, `orderId`, items[], reason, status (created/approved/denied/in_transit/received/inspected/completed/cancelled), carrier, trackingNumber, refundAmount |
| `StoreCredit`   | `storeCreditId`, `customerId`, balance, transactions[], status (active/redeemed/expired)                                                                          |

## Domain Errors

| Error                          | Code                                | Status |
| ------------------------------ | ----------------------------------- | ------ |
| `ReturnNotFoundError`          | `returns.not_found`                 | 404    |
| `ReturnValidationError`        | `returns.validation_error`          | 400    |
| `StoreCreditNotFoundError`     | `returns.store_credit_not_found`    | 404    |
| `StoreCreditInsufficientError` | `returns.store_credit_insufficient` | 400    |

## Events

| Direction  | Events                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishes  | `return.created`, `return.approved`, `return.denied`, `return.in_transit`, `return.received`, `return.inspected`, `return.completed`, `return.cancelled` |
| Subscribes | `order.completed`, `order.cancelled`                                                                                                                     |

## Tables

| Table               | Description                                                  |
| ------------------- | ------------------------------------------------------------ |
| `orderReturn`       | Return requests with items and status                        |
| `orderReturnItem`   | Individual return line items                                 |
| `storeCreditLedger` | Store credit balances and transactions                       |
| `returnRule`        | Return eligibility rules (window, condition, restocking fee) |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                 | Controller                         | Description                                                      |
| ------ | ---------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| GET    | `/admin/returns`                         | `asyncHandler(listReturns)`        | —                                                                |
| POST   | `/admin/returns`                         | `asyncHandler(createReturn)`       | —                                                                |
| GET    | `/admin/returns/:returnId`               | `asyncHandler(viewReturn)`         | —                                                                |
| POST   | `/admin/returns/:returnId/approve`       | `asyncHandler(approveReturn)`      | —                                                                |
| POST   | `/admin/returns/:returnId/cancel`        | `asyncHandler(cancelReturn)`       | —                                                                |
| POST   | `/admin/returns/:returnId/complete`      | `asyncHandler(completeReturn)`     | —                                                                |
| POST   | `/admin/returns/:returnId/deny`          | `asyncHandler(denyReturn)`         | —                                                                |
| POST   | `/admin/returns/:returnId/in-transit`    | `asyncHandler(markInTransit)`      | —                                                                |
| POST   | `/admin/returns/:returnId/inspect`       | `asyncHandler(completeInspection)` | —                                                                |
| POST   | `/admin/returns/:returnId/received`      | `asyncHandler(markReceived)`       | —                                                                |
| GET    | `/admin/returns/create`                  | `asyncHandler(createReturnForm)`   | —                                                                |
| GET    | `/admin/returns/rules`                   | `asyncHandler(listReturnRules)`    | Return Rules (Epic F + Epic I) — must precede /returns/:returnId |
| POST   | `/admin/returns/rules`                   | `asyncHandler(createReturnRule)`   | —                                                                |
| DELETE | `/admin/returns/rules/:returnRuleId`     | `asyncHandler(deleteReturnRule)`   | —                                                                |
| GET    | `/admin/returns/store-credit`            | `asyncHandler(viewStoreCredit)`    | —                                                                |
| GET    | `/business/returns`                      | `isOrganizationLoggedIn`           | Return request CRUD + workflow                                   |
| POST   | `/business/returns`                      | `isOrganizationLoggedIn`           | —                                                                |
| GET    | `/business/returns/:returnId`            | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/approve`    | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/cancel`     | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/complete`   | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/deny`       | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/in-transit` | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/inspect`    | `isOrganizationLoggedIn`           | —                                                                |
| POST   | `/business/returns/:returnId/received`   | `isOrganizationLoggedIn`           | —                                                                |
| GET    | `/business/store-credit/balance`         | `isOrganizationLoggedIn`           | Store credit                                                     |
| POST   | `/business/store-credit/debit`           | `isOrganizationLoggedIn`           | —                                                                |
| GET    | `/business/store-credit/ledger`          | `isOrganizationLoggedIn`           | —                                                                |

<!-- GENERATED:ENDPOINTS:END -->
