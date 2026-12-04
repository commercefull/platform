# B2B Module

## Overview

The B2B module provides business-to-business commerce capabilities — company hierarchy, multi-user spending limits, price books, RFQ→quote→order flow, Net-15/30/60 payment terms, and approval workflows.

---

## Public API (`index.ts`)

| Export              | Type       | Description                                          |
| ------------------- | ---------- | ---------------------------------------------------- |
| `Company`           | Entity     | B2B company with credit limit, payment terms, status |
| `B2BUser`           | Entity     | Company user with spending limits and roles          |
| `Quote`             | Entity     | RFQ quote with line items, validity, status          |
| `ApprovalWorkflow`  | Entity     | Multi-step approval workflow for orders/quotes       |
| `B2BRepository`     | Port       | Repository interface                                 |
| `B2BErrors`         | Errors     | Domain error classes                                 |
| `b2bController`     | Controller | Wired controller instance                            |
| `b2bBusinessRouter` | Router     | Express router at `/business/b2b`                    |

---

## Domain Entities

| Entity             | Description                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `Company`          | `b2bCompanyId`, name, taxId, creditLimit, paymentTerms (Net-15/30/60), status (pending/approved/suspended/terminated)     |
| `B2BUser`          | `b2bUser`, `b2bCompanyId`, userId, role (admin/buyer/approver), spendingLimit, status                                     |
| `Quote`            | `b2bQuoteId`, `b2bCompanyId`, line items, validity period, status (draft/sent/viewed/accepted/rejected/converted/expired) |
| `ApprovalWorkflow` | `approvalWorkflowId`, `b2bCompanyId`, threshold, approvers, status (pending/approved/rejected/escalated)                  |

## Domain Errors

| Error                   | Code                     | Status |
| ----------------------- | ------------------------ | ------ |
| `CompanyNotFoundError`  | `b2b.company_not_found`  | 404    |
| `B2BValidationError`    | `b2b.validation_error`   | 400    |
| `QuoteNotFoundError`    | `b2b.quote_not_found`    | 404    |
| `ApprovalNotFoundError` | `b2b.approval_not_found` | 404    |

## Events

| Direction  | Events                                                                                                                                                                                                                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishes  | `company.registered`, `company.approved`, `company.suspended`, `company.user.invited`, `b2b_user.activated`, `quote.created`, `quote.sent`, `quote.viewed`, `quote.accepted`, `quote.rejected`, `quote.converted`, `approval.requested`, `approval.approved`, `approval.rejected`, `b2b.request_escalated` |
| Subscribes | (none)                                                                                                                                                                                                                                                                                                     |

## Tables

| Table                 | Description                                         |
| --------------------- | --------------------------------------------------- |
| `b2bCompany`          | Company registrations with credit and payment terms |
| `b2bUser`             | Company users with roles and spending limits        |
| `b2bQuote`            | Quotes with line items and status lifecycle         |
| `b2bApprovalWorkflow` | Approval workflows with thresholds and approvers    |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                           | Controller                           | Description              |
| ------ | -------------------------------------------------- | ------------------------------------ | ------------------------ |
| GET    | `/admin/b2b/companies`                             | `asyncHandler(listB2BCompanies)`     | —                        |
| POST   | `/admin/b2b/companies`                             | `asyncHandler(createB2BCompany)`     | —                        |
| GET    | `/admin/b2b/companies/:companyId`                  | `asyncHandler(viewB2BCompany)`       | —                        |
| POST   | `/admin/b2b/companies/:companyId`                  | `asyncHandler(updateB2BCompany)`     | —                        |
| POST   | `/admin/b2b/companies/:companyId/approve`          | `asyncHandler(approveB2BCompany)`    | —                        |
| GET    | `/admin/b2b/companies/:companyId/edit`             | `asyncHandler(editB2BCompanyForm)`   | —                        |
| POST   | `/admin/b2b/companies/:companyId/reactivate`       | `asyncHandler(reactivateB2BCompany)` | —                        |
| POST   | `/admin/b2b/companies/:companyId/suspend`          | `asyncHandler(suspendB2BCompany)`    | —                        |
| GET    | `/admin/b2b/companies/create`                      | `asyncHandler(createB2BCompanyForm)` | —                        |
| GET    | `/admin/b2b/quotes`                                | `asyncHandler(listB2BQuotes)`        | —                        |
| GET    | `/admin/b2b/quotes/:quoteId`                       | `asyncHandler(viewB2BQuote)`         | —                        |
| GET    | `/business/approvals`                              | `isOrganizationLoggedIn`             | Approval workflows       |
| POST   | `/business/approvals`                              | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/approvals/:workflowId`                  | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/approvals/:workflowId/approve`          | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/approvals/:workflowId/cancel`           | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/approvals/:workflowId/escalate`         | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/approvals/:workflowId/reject`           | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/companies`                              | `isOrganizationLoggedIn`             | Company CRUD + lifecycle |
| POST   | `/business/companies`                              | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/companies/:companyId`                   | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/companies/:companyId`                   | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/companies/:companyId/approve`           | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/companies/:companyId/credit-limit`      | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/companies/:companyId/payment-terms`     | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/companies/:companyId/reactivate`        | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/companies/:companyId/subsidiaries`      | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/companies/:companyId/suspend`           | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/companies/:companyId/terminate`         | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/quotes`                                 | `isOrganizationLoggedIn`             | Quote management         |
| POST   | `/business/quotes`                                 | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/quotes/:quoteId`                        | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/accept`                 | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/convert`                | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/quotes/:quoteId/internal-notes`         | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/line-items`             | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/quotes/:quoteId/line-items/:lineItemId` | `isOrganizationLoggedIn`             | —                        |
| DELETE | `/business/quotes/:quoteId/line-items/:lineItemId` | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/quotes/:quoteId/notes`                  | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/reject`                 | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/send`                   | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/quotes/:quoteId/viewed`                 | `isOrganizationLoggedIn`             | —                        |
| GET    | `/business/users`                                  | `isOrganizationLoggedIn`             | B2B User management      |
| GET    | `/business/users/:userId`                          | `isOrganizationLoggedIn`             | —                        |
| DELETE | `/business/users/:userId`                          | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/users/:userId/activate`                 | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/users/:userId/profile`                  | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/users/:userId/reactivate`               | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/users/:userId/role`                     | `isOrganizationLoggedIn`             | —                        |
| PUT    | `/business/users/:userId/spending-limits`          | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/users/:userId/suspend`                  | `isOrganizationLoggedIn`             | —                        |
| POST   | `/business/users/invite`                           | `isOrganizationLoggedIn`             | —                        |

<!-- GENERATED:ENDPOINTS:END -->
