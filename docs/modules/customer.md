# Customer Feature

## Overview

The Customer feature manages customer accounts, profiles, and addresses. It handles customer registration, profile management, and address book functionality.

Customer identity is decoupled from market: a customer record carries `preferredLocale`, `preferredCurrency`, `timezone`, and `homeMarketId` independently of where they currently shop. `CustomerAddress` records store canonical global fields (`dependentLocality`, `sortingCode`, plus flexible `addressLines`) and validate against `libs/address` country metadata — state and postal code are required only where the country's postal system uses them.

---

## Use Cases

| ID         | Use Case                | Actor          | Purpose                                                                                            |
| ---------- | ----------------------- | -------------- | -------------------------------------------------------------------------------------------------- |
| UC-CUS-001 | Register Customer       | Guest          | Create a new customer account with email verification and optional guest basket merge              |
| UC-CUS-002 | Get My Profile          | Customer       | Retrieve the authenticated customer's profile data without sensitive fields                        |
| UC-CUS-003 | Update My Profile       | Customer       | Update the authenticated customer's profile fields (name, phone, preferences)                      |
| UC-CUS-004 | Get My Addresses        | Customer       | Retrieve the customer's address book with default address flagged                                  |
| UC-CUS-005 | Add Address             | Customer       | Add a new address to the customer's address book with optional default flag                        |
| UC-CUS-006 | Update Address          | Customer       | Update an existing address in the customer's address book                                          |
| UC-CUS-007 | Delete Address          | Customer       | Remove an address from the customer's address book (soft delete, blocked if used in active orders) |
| UC-CUS-008 | Set Default Address     | Customer       | Set a specific address as the default for checkout auto-fill                                       |
| UC-CUS-009 | Get Customer (Business) | Merchant/Admin | Retrieve a customer's full profile with order history, address book, and account status            |

## Events Emitted

| Event                 | Trigger               | Payload             |
| --------------------- | --------------------- | ------------------- |
| `customer.created`    | Registration          | customerId, email   |
| `customer.registered` | Registration complete | customerId          |
| `customer.updated`    | Profile updated       | customerId, changes |

---

## Integration Test Coverage

| Use Case   | Test File                          | Status |
| ---------- | ---------------------------------- | ------ |
| UC-CUS-001 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-002 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-003 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-004 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-005 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-006 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-007 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-008 | `customer/customer.test.ts`        | ✅     |
| UC-CUS-009 | `customer/customerActions.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                               | Controller                                | Description                                                          |
| ------ | ------------------------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------- |
| GET    | `/admin/customers`                                     | `asyncHandler(listCustomers)`             | —                                                                    |
| GET    | `/admin/customers/:customerId`                         | `asyncHandler(viewCustomer)`              | —                                                                    |
| POST   | `/admin/customers/:customerId`                         | `asyncHandler(updateCustomer)`            | —                                                                    |
| PUT    | `/admin/customers/:customerId`                         | `asyncHandler(updateCustomer)`            | —                                                                    |
| GET    | `/admin/customers/:customerId/addresses`               | `asyncHandler(customerAddresses)`         | —                                                                    |
| POST   | `/admin/customers/:customerId/addresses`               | `asyncHandler(addCustomerAddress)`        | —                                                                    |
| POST   | `/admin/customers/:customerId/deactivate`              | `asyncHandler(deactivateCustomer)`        | —                                                                    |
| GET    | `/admin/customers/:customerId/edit`                    | `asyncHandler(editCustomerForm)`          | —                                                                    |
| POST   | `/admin/customers/:customerId/reactivate`              | `asyncHandler(reactivateCustomer)`        | —                                                                    |
| POST   | `/admin/customers/:customerId/verify`                  | `asyncHandler(verifyCustomer)`            | —                                                                    |
| GET    | `/business/customer-groups/:customerGroupId`           | `asyncHandler(getCustomerGroup)`          | —                                                                    |
| GET    | `/business/customer-groups/:customerGroupId/customers` | `asyncHandler(getCustomersInGroup)`       | —                                                                    |
| GET    | `/business/customers`                                  | `asyncHandler(listCustomers)`             | List all customers GET /business/customers                           |
| POST   | `/business/customers`                                  | `asyncHandler(createCustomer)`            | Create a new customer POST /business/customers                       |
| GET    | `/business/customers/:customerId`                      | `asyncHandler(getCustomer)`               | Get customer by ID GET /business/customers/:customerId               |
| PUT    | `/business/customers/:customerId`                      | `asyncHandler(updateCustomer)`            | Update customer PUT /business/customers/:customerId                  |
| DELETE | `/business/customers/:customerId`                      | `asyncHandler(deleteCustomer)`            | Delete customer DELETE /business/customers/:customerId               |
| GET    | `/business/customers/:customerId/addresses`            | `asyncHandler(getCustomerAddresses)`      | Get customer addresses GET /business/customers/:customerId/addresses |
| POST   | `/business/customers/:customerId/addresses`            | `asyncHandler(addCustomerAddress)`        | Add customer address POST /business/customers/:customerId/addresses  |
| POST   | `/business/customers/:customerId/deactivate`           | `requirePermission('customer', 'update')` | Deactivate customer POST /business/customers/:customerId/deactivate  |
| POST   | `/business/customers/:customerId/reactivate`           | `requirePermission('customer', 'update')` | Reactivate customer POST /business/customers/:customerId/reactivate  |
| POST   | `/business/customers/:customerId/verify`               | `requirePermission('customer', 'update')` | Verify customer POST /business/customers/:customerId/verify          |
| GET    | `/customer/me`                                         | `asyncHandler(getMyProfile)`              | Get my profile GET /customers/me                                     |
| PUT    | `/customer/me`                                         | `asyncHandler(updateMyProfile)`           | Update my profile PUT /customers/me                                  |
| GET    | `/customer/me/addresses`                               | `asyncHandler(getAddresses)`              | Get my addresses GET /customers/me/addresses                         |
| POST   | `/customer/me/addresses`                               | `asyncHandler(addAddress)`                | Add a new address POST /customers/me/addresses                       |
| PUT    | `/customer/me/addresses/:addressId`                    | `asyncHandler(updateAddress)`             | Update an address PUT /customers/me/addresses/:addressId             |
| DELETE | `/customer/me/addresses/:addressId`                    | `asyncHandler(deleteAddress)`             | Delete an address DELETE /customers/me/addresses/:addressId          |
| POST   | `/customer/me/addresses/:addressId/default`            | `asyncHandler(setDefaultAddress)`         | Set default address POST /customers/me/addresses/:addressId/default  |

<!-- GENERATED:ENDPOINTS:END -->
