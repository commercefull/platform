# Organization Module

## Overview

The Organization module manages organization accounts. It handles organization profiles, addresses, and payment information. This module replaced the former Merchant module.

---

## Use Cases

| ID         | Use Case                      | Actor              | Purpose                                                              |
| ---------- | ----------------------------- | ------------------ | -------------------------------------------------------------------- |
| UC-ORG-001 | List Organizations            | Admin              | List all organization accounts with optional status/search filtering |
| UC-ORG-002 | Create Organization           | Admin              | Create a new organization account with unique email                  |
| UC-ORG-003 | Get Organization              | Admin              | Retrieve a specific organization account by ID                       |
| UC-ORG-004 | Update Organization           | Admin              | Update an organization's name, email, or status                      |
| UC-ORG-005 | Delete Organization           | Admin              | Permanently delete an organization account                           |
| UC-ORG-006 | Get Organization Addresses    | Admin              | Retrieve all addresses associated with an organization               |
| UC-ORG-007 | Add Organization Address      | Admin              | Add a business, warehouse, or return address to an organization      |
| UC-ORG-008 | Get Organization Payment Info | Admin              | Retrieve an organization's payment method details                    |
| UC-ORG-009 | Add Organization Payment Info | Admin              | Add a payment method (bank transfer, PayPal, Stripe)                 |
| UC-ORG-010 | Get Organization Stores       | Admin/Organization | List all stores belonging to an organization                         |

## Events Emitted

| Event                     | Trigger                 | Payload                             |
| ------------------------- | ----------------------- | ----------------------------------- |
| `organization.created`    | Organization created    | organizationId, name, email         |
| `organization.login`      | Organization login      | organizationId, email, name         |
| `organization.registered` | Organization registered | organizationId, email, name, status |

---

## Integration Test Coverage

| Use Case   | Test File                           | Status |
| ---------- | ----------------------------------- | ------ |
| UC-ORG-001 | `organization/organization.test.ts` | ✅     |
| UC-ORG-002 | `organization/organization.test.ts` | ✅     |
| UC-ORG-003 | `organization/organization.test.ts` | ✅     |
| UC-ORG-004 | `organization/organization.test.ts` | ✅     |
| UC-ORG-005 | `organization/organization.test.ts` | ✅     |
| UC-ORG-006 | `organization/organization.test.ts` | ✅     |
| UC-ORG-007 | `organization/organization.test.ts` | ✅     |
| UC-ORG-008 | `organization/organization.test.ts` | ✅     |
| UC-ORG-009 | `organization/organization.test.ts` | ✅     |
| UC-ORG-010 | `organization/organization.test.ts` | ✅     |

---

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                              | Controller                                    | Description |
| ------ | --------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| GET    | `/admin/operations/organizations`                                     | `asyncHandler(listOrganizations)`             | —           |
| POST   | `/admin/operations/organizations`                                     | `asyncHandler(createOrganization)`            | —           |
| GET    | `/admin/operations/organizations/:organizationId`                     | `asyncHandler(viewOrganization)`              | —           |
| POST   | `/admin/operations/organizations/:organizationId`                     | `asyncHandler(updateOrganization)`            | —           |
| PUT    | `/admin/operations/organizations/:organizationId`                     | `asyncHandler(updateOrganization)`            | —           |
| DELETE | `/admin/operations/organizations/:organizationId`                     | `asyncHandler(deleteOrganization)`            | —           |
| POST   | `/admin/operations/organizations/:organizationId/approve`             | `asyncHandler(approveOrganization)`           | —           |
| GET    | `/admin/operations/organizations/:organizationId/edit`                | `asyncHandler(editOrganizationForm)`          | —           |
| POST   | `/admin/operations/organizations/:organizationId/suspend`             | `asyncHandler(suspendOrganization)`           | —           |
| GET    | `/admin/operations/organizations/create`                              | `asyncHandler(createOrganizationForm)`        | —           |
| GET    | `/admin/organizations`                                                | `asyncHandler(listOrganizations)`             | —           |
| POST   | `/admin/organizations`                                                | `asyncHandler(createOrganization)`            | —           |
| GET    | `/admin/organizations/:organizationId`                                | `asyncHandler(viewOrganization)`              | —           |
| POST   | `/admin/organizations/:organizationId`                                | `asyncHandler(updateOrganization)`            | —           |
| DELETE | `/admin/organizations/:organizationId`                                | `asyncHandler(deleteOrganization)`            | —           |
| GET    | `/admin/organizations/:organizationId/edit`                           | `asyncHandler(editOrganizationForm)`          | —           |
| GET    | `/admin/organizations/create`                                         | `asyncHandler(createOrganizationForm)`        | —           |
| GET    | `/business/organizations`                                             | `asyncHandler(getOrganizations)`              | —           |
| POST   | `/business/organizations`                                             | `asyncHandler(createOrganization)`            | —           |
| GET    | `/business/organizations/:id`                                         | `asyncHandler(getOrganizationById)`           | —           |
| PUT    | `/business/organizations/:id`                                         | `asyncHandler(updateOrganization)`            | —           |
| DELETE | `/business/organizations/:id`                                         | `asyncHandler(deleteOrganization)`            | —           |
| GET    | `/business/organizations/:id/stores`                                  | `asyncHandler(getOrganizationStores)`         | —           |
| GET    | `/business/organizations/:organizationId/addresses`                   | `asyncHandler(getOrganizationAddresses)`      | —           |
| POST   | `/business/organizations/:organizationId/addresses`                   | `asyncHandler(addOrganizationAddress)`        | —           |
| PUT    | `/business/organizations/:organizationId/addresses/:addressId`        | `asyncHandler(updateOrganizationAddress)`     | —           |
| GET    | `/business/organizations/:organizationId/payment-info`                | `asyncHandler(getOrganizationPaymentInfo)`    | —           |
| POST   | `/business/organizations/:organizationId/payment-info`                | `asyncHandler(addOrganizationPaymentInfo)`    | —           |
| PUT    | `/business/organizations/:organizationId/payment-info/:paymentInfoId` | `asyncHandler(updateOrganizationPaymentInfo)` | —           |

<!-- GENERATED:ENDPOINTS:END -->
