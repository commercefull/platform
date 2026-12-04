# Configuration Module

## Overview

The Configuration module manages system-wide configuration settings and feature flags. It supports hierarchical configuration scoping (global, store, organization, channel) with inheritance, system mode management (marketplace, multi-store, single-store), and feature flag toggling with rollout percentage and conditions.

The module owns the `compliancePolicyRule` table — declarative `Facts → Policy → Decision` rules (age restrictions, cross-border embargoes, customs ID requirements) evaluated by `libs/rules/policyEngine` at checkout. Compliance behavior for a new market is configuration, not code.

---

## Use Cases

| ID         | Use Case                        | Actor  | Purpose                                                                                                                   |
| ---------- | ------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| UC-CFG-001 | Create System Configuration     | Admin  | Create a new system configuration entry with platform settings and system mode                                            |
| UC-CFG-002 | Update System Configuration     | Admin  | Update an existing system configuration's platform settings, features, security, notifications, integrations, or metadata |
| UC-CFG-003 | Get System Configuration        | Admin  | Retrieve a specific system configuration by ID                                                                            |
| UC-CFG-004 | Get Active System Configuration | Admin  | Retrieve the currently active system configuration                                                                        |
| UC-CFG-005 | List System Configurations      | Admin  | List all system configurations                                                                                            |
| UC-CFG-006 | Get Configuration Value         | System | Retrieve a configuration value by key with scope inheritance (falls back to parent scopes)                                |
| UC-CFG-007 | Get Feature Flags               | System | List feature flags with optional scope and disabled filtering                                                             |
| UC-CFG-008 | Toggle Feature Flag             | Admin  | Enable or disable a feature flag with optional rollout percentage and conditions                                          |

## Domain Errors

| Error Class                      | Code                             | Status | Description                           |
| -------------------------------- | -------------------------------- | ------ | ------------------------------------- |
| `ConfigurationNotFoundError`     | `configuration.not_found`        | 404    | Configuration key or ID not found     |
| `InvalidConfigurationValueError` | `configuration.invalid_value`    | 400    | Invalid value for a configuration key |
| `ConfigurationKeyRequiredError`  | `configuration.key_required`     | 400    | Configuration key is missing          |
| `ConfigurationValidationError`   | `configuration.validation_error` | 400    | General validation error              |

---

## Events Emitted

The configuration module does not currently emit domain events.

---

## Domain Entities

- **`SystemConfiguration`** — Aggregate root managing platform settings, features, organization settings, security settings, notification settings, and integration settings. Supports system mode changes (`marketplace`, `multi_store`, `single_store`) with automatic feature adjustment.

## Repository Ports

- **`SystemConfigurationRepository`** — `findById`, `findActive`, `save`, `delete`, `findAll`, `count`

## Provider Contract

`index.ts` exports:

- Use cases: `GetConfigurationUseCase`, `GetFeatureFlagsUseCase`, `ToggleFeatureFlagUseCase`, `UpdateSystemConfigurationUseCase`
- Repository port: `SystemConfigurationRepository`
- Domain errors: `ConfigurationNotFoundError`, `InvalidConfigurationValueError`, `ConfigurationKeyRequiredError`, `ConfigurationValidationError`

---

## Owned Tables

| Table                 | Purpose                      |
| --------------------- | ---------------------------- |
| `systemConfiguration` | System configuration records |

---

## Integration Test Coverage

| Use Case   | Test File | Status |
| ---------- | --------- | ------ |
| UC-CFG-001 | —         | ❌     |
| UC-CFG-002 | —         | ❌     |
| UC-CFG-003 | —         | ❌     |
| UC-CFG-004 | —         | ❌     |
| UC-CFG-005 | —         | ❌     |
| UC-CFG-006 | —         | ❌     |
| UC-CFG-007 | —         | ❌     |
| UC-CFG-008 | —         | ❌     |

> **Note**: No integration tests exist yet for this module.

---

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                              | Controller                                                     | Description                                                                                     |
| ------ | ------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| GET    | `/admin/configuration`                | `asyncHandler(listSystemConfigurations)`                       | —                                                                                               |
| POST   | `/admin/configuration`                | `asyncHandler(createSystemConfiguration)`                      | —                                                                                               |
| GET    | `/admin/configuration/:configId`      | `asyncHandler(viewSystemConfiguration)`                        | —                                                                                               |
| POST   | `/admin/configuration/:configId`      | `asyncHandler(updateSystemConfiguration)`                      | —                                                                                               |
| GET    | `/admin/configuration/:configId/edit` | `asyncHandler(editSystemConfigurationForm)`                    | —                                                                                               |
| GET    | `/admin/configuration/create`         | `asyncHandler(createSystemConfigurationForm)`                  | —                                                                                               |
| POST   | `/business/configuration`             | `asyncHandler(systemConfigurationController.createSystemConfi` | Create system configuration                                                                     |
| GET    | `/business/configuration`             | `asyncHandler(systemConfigurationController.listSystemConfigu` | List all system configurations                                                                  |
| PUT    | `/business/configuration/:configId`   | `asyncHandler(systemConfigurationController.updateSystemConfi` | Update system configuration                                                                     |
| GET    | `/business/configuration/:configId`   | `asyncHandler(systemConfigurationController.getSystemConfigur` | Get system configuration by ID                                                                  |
| GET    | `/business/configuration/active`      | `asyncHandler(systemConfigurationController.getActiveSystemCo` | Get active system configuration (must be before /:configId to avoid matching "active" as an ID) |

<!-- GENERATED:ENDPOINTS:END -->
