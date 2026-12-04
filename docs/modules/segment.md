# Segment Module

## Overview

The Segment module provides customer data platform (CDP) capabilities — customer profiles with LTV/frequency/behaviour aggregates, dynamic segment definitions, and membership tracking.

---

## Public API (`index.ts`)

| Export               | Type    | Description                                          |
| -------------------- | ------- | ---------------------------------------------------- |
| `SegmentDefinition`  | Entity  | Dynamic segment with conditions and membership rules |
| `CustomerProfile`    | Entity  | Aggregated customer profile with metrics             |
| `ConditionEvaluator` | Service | Evaluates segment conditions against profiles        |
| `SegmentRepository`  | Port    | Repository interface                                 |
| `SegmentErrors`      | Errors  | Domain error classes                                 |

---

## Domain Entities

| Entity              | Description                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `SegmentDefinition` | `segmentId`, `organizationId`, name, description, conditions[], status (active/paused/archived), memberCount         |
| `CustomerProfile`   | `customerProfileId`, `customerId`, `organizationId`, LTV, orderCount, lastOrderAt, avgOrderValue, tags[], segments[] |

## Domain Errors

| Error                          | Code                        | Status |
| ------------------------------ | --------------------------- | ------ |
| `SegmentNotFoundError`         | `segment.not_found`         | 404    |
| `SegmentValidationError`       | `segment.validation_error`  | 400    |
| `CustomerProfileNotFoundError` | `segment.profile_not_found` | 404    |

## Events

| Direction  | Events                                                    |
| ---------- | --------------------------------------------------------- |
| Publishes  | `segment.member_added`, `segment.member_removed`          |
| Subscribes | `order.created`, `order.completed`, `customer.registered` |

## Tables

| Table                    | Description                                      |
| ------------------------ | ------------------------------------------------ |
| `segmentDefinition`      | Segment definitions with conditions and status   |
| `segmentMembership`      | Membership records linking customers to segments |
| `segmentCustomerProfile` | Aggregated customer profiles with metrics        |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                          | Controller                         | Description                                                                    |
| ------ | ------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| GET    | `/admin/segments`                                 | `asyncHandler(listSegments)`       | —                                                                              |
| POST   | `/admin/segments`                                 | `asyncHandler(createSegment)`      | —                                                                              |
| GET    | `/admin/segments/:segmentId`                      | `asyncHandler(viewSegment)`        | —                                                                              |
| POST   | `/admin/segments/:segmentId`                      | `asyncHandler(updateSegment)`      | —                                                                              |
| POST   | `/admin/segments/:segmentId/delete`               | `asyncHandler(deleteSegment)`      | —                                                                              |
| GET    | `/admin/segments/:segmentId/edit`                 | `asyncHandler(editSegmentForm)`    | —                                                                              |
| POST   | `/admin/segments/:segmentId/evaluate`             | `asyncHandler(evaluateSegment)`    | —                                                                              |
| GET    | `/admin/segments/:segmentId/members`              | `asyncHandler(viewSegmentMembers)` | —                                                                              |
| GET    | `/admin/segments/create`                          | `asyncHandler(createSegmentForm)`  | —                                                                              |
| GET    | `/business/segment`                               | `isOrganizationLoggedIn`           | Segment CRUD                                                                   |
| POST   | `/business/segment`                               | `isOrganizationLoggedIn`           | —                                                                              |
| GET    | `/business/segment/:segmentId`                    | `isOrganizationLoggedIn`           | —                                                                              |
| PUT    | `/business/segment/:segmentId`                    | `isOrganizationLoggedIn`           | —                                                                              |
| DELETE | `/business/segment/:segmentId`                    | `isOrganizationLoggedIn`           | —                                                                              |
| POST   | `/business/segment/:segmentId/evaluate`           | `isOrganizationLoggedIn`           | Segment evaluation & members                                                   |
| GET    | `/business/segment/:segmentId/members`            | `isOrganizationLoggedIn`           | —                                                                              |
| GET    | `/business/segment/profiles`                      | `isOrganizationLoggedIn`           | Customer profiles (must be before /segment/:segmentId to avoid param matching) |
| GET    | `/business/segment/profiles/:customerId`          | `isOrganizationLoggedIn`           | —                                                                              |
| POST   | `/business/segment/profiles/:customerId/compute`  | `isOrganizationLoggedIn`           | —                                                                              |
| GET    | `/business/segment/profiles/:customerId/segments` | `isOrganizationLoggedIn`           | —                                                                              |
| POST   | `/business/segment/profiles/recompute-all`        | `isOrganizationLoggedIn`           | —                                                                              |

<!-- GENERATED:ENDPOINTS:END -->
