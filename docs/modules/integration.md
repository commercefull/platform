# Integration Module

## Overview

The Integration module manages third-party system integrations for posting data to external platforms such as marketing automation (Mailchimp, Klaviyo, HubSpot), email notification (SendGrid), accounting (QuickBooks, Xero), and other services (Stripe, Slack, Zapier, custom). It provides secure credential storage with AES-256-GCM encryption, event-driven data dispatch with payload transformation, and a full admin UI for managing integrations, credentials, and event subscriptions.

The integration module is **separate from the webhook module** — webhooks forward raw event payloads to registered endpoints with HMAC signatures, while integrations provide provider-specific, credentialed dispatch with payload mapping and provider endpoint resolution.

---

## Use Cases

| ID         | Use Case               | Actor          | Purpose                                                                                                  |
| ---------- | ---------------------- | -------------- | -------------------------------------------------------------------------------------------------------- |
| UC-INT-001 | Create Integration     | Merchant/Admin | Register a new third-party integration with provider, name, description, webhook URL, and config         |
| UC-INT-002 | List Integrations      | Merchant/Admin | List all integrations for the organization                                                               |
| UC-INT-003 | Get Integration        | Merchant/Admin | Retrieve a single integration with details                                                               |
| UC-INT-004 | Update Integration     | Merchant/Admin | Update integration name, description, or webhook URL                                                     |
| UC-INT-005 | Activate Integration   | Merchant/Admin | Activate an integration to start dispatching events                                                      |
| UC-INT-006 | Deactivate Integration | Merchant/Admin | Deactivate an integration to pause event dispatch                                                        |
| UC-INT-007 | Delete Integration     | Merchant/Admin | Permanently delete an integration and its credentials, subscriptions, and logs                           |
| UC-INT-008 | Add Credential         | Merchant/Admin | Store encrypted credentials (API key, OAuth token, basic auth, etc.) for an integration                  |
| UC-INT-009 | List Credentials       | Merchant/Admin | List credentials for an integration (encrypted data not exposed)                                         |
| UC-INT-010 | Update Credential      | Merchant/Admin | Update credential label, type, or expiration                                                             |
| UC-INT-011 | Delete Credential      | Merchant/Admin | Remove a credential from an integration                                                                  |
| UC-INT-012 | Create Subscription    | Merchant/Admin | Subscribe an integration to a platform event with target action and payload mapping                      |
| UC-INT-013 | List Subscriptions     | Merchant/Admin | List event subscriptions for an integration                                                              |
| UC-INT-014 | Update Subscription    | Merchant/Admin | Update subscription target action or active status                                                       |
| UC-INT-015 | Delete Subscription    | Merchant/Admin | Remove an event subscription from an integration                                                         |
| UC-INT-016 | List Logs              | Merchant/Admin | View dispatch attempt logs with status, response, and duration                                           |
| UC-INT-017 | Delete Logs            | Merchant/Admin | Clear dispatch logs for an integration                                                                   |
| UC-INT-018 | Dispatch Events        | System         | Listen to eventBus `*` events, match subscriptions, transform payloads, POST to third-party, log results |

### Admin UI Routes

| Method | Path                                                                      | Description                                                             |
| ------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| GET    | `/admin/integrations`                                                     | Integration list page                                                   |
| GET    | `/admin/integrations/create`                                              | Create integration form                                                 |
| POST   | `/admin/integrations`                                                     | Create integration                                                      |
| GET    | `/admin/integrations/:integrationId`                                      | Integration detail (tabbed: settings, credentials, subscriptions, logs) |
| POST   | `/admin/integrations/:integrationId`                                      | Update integration settings                                             |
| POST   | `/admin/integrations/:integrationId/activate`                             | Activate integration                                                    |
| POST   | `/admin/integrations/:integrationId/deactivate`                           | Deactivate integration                                                  |
| POST   | `/admin/integrations/:integrationId/delete`                               | Delete integration                                                      |
| POST   | `/admin/integrations/:integrationId/credentials`                          | Add credential                                                          |
| POST   | `/admin/integrations/:integrationId/credentials/:credentialId/delete`     | Delete credential                                                       |
| POST   | `/admin/integrations/:integrationId/subscriptions`                        | Create event subscription                                               |
| POST   | `/admin/integrations/:integrationId/subscriptions/:subscriptionId`        | Update subscription                                                     |
| POST   | `/admin/integrations/:integrationId/subscriptions/:subscriptionId/delete` | Delete subscription                                                     |

---

## Domain Errors

| Error Class                     | Code                                      | Status | Description                             |
| ------------------------------- | ----------------------------------------- | ------ | --------------------------------------- |
| `IntegrationNotFoundError`      | `integration.not_found`                   | 404    | Integration not found                   |
| `IntegrationAlreadyExistsError` | `integration.already_exists`              | 409    | Integration already exists              |
| `CredentialNotFoundError`       | `integration.credential_not_found`        | 404    | Credential not found                    |
| `SubscriptionNotFoundError`     | `integration.subscription_not_found`      | 404    | Event subscription not found            |
| `IntegrationError`              | `integration.error`                       | 500    | General integration error               |
| `CredentialEncryptionError`     | `integration.credential_encryption_error` | 500    | Credential encryption/decryption failed |

---

## Events Emitted

| Event Type                         | Trigger                 | Payload                                                                    |
| ---------------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| `integration.created`              | New integration created | `{ integrationId, organizationId, provider, name }`                        |
| `integration.updated`              | Integration updated     | `{ integrationId, organizationId, changes }`                               |
| `integration.activated`            | Integration activated   | `{ integrationId, organizationId }`                                        |
| `integration.deactivated`          | Integration deactivated | `{ integrationId, organizationId }`                                        |
| `integration.deleted`              | Integration deleted     | `{ integrationId, organizationId }`                                        |
| `integration.credential.added`     | Credential added        | `{ integrationId, credentialId, type }`                                    |
| `integration.credential.updated`   | Credential updated      | `{ integrationId, credentialId }`                                          |
| `integration.credential.expired`   | Credential expired      | `{ integrationId, credentialId }`                                          |
| `integration.subscription.created` | Subscription created    | `{ integrationId, subscriptionId, eventType }`                             |
| `integration.subscription.updated` | Subscription updated    | `{ integrationId, subscriptionId }`                                        |
| `integration.dispatch.success`     | Successful dispatch     | `{ integrationId, subscriptionId, eventType, responseStatus, durationMs }` |
| `integration.dispatch.failed`      | Failed dispatch         | `{ integrationId, subscriptionId, eventType, error }`                      |

---

## Domain Entities

- **`Integration`** — Aggregate root. Properties: `integrationId`, `organizationId`, `name`, `provider`, `description`, `status` (pending/active/inactive/error), `webhookUrl`, `config` (JSONB), `lastSyncAt`, `lastError`. Domain methods: `activate`, `deactivate`, `update`, `recordSync`, `recordError`, `toJSON`.
- **`IntegrationCredential`** — Encrypted credential. Properties: `credentialId`, `integrationId`, `type` (api_key/oauth_token/basic_auth/webhook_secret/custom), `label`, `encryptedData`, `iv`, `authTag`, `isActive`, `expiresAt`. Domain methods: `activate`, `deactivate`, `isExpired`, `toJSON` (encrypted data excluded).
- **`IntegrationEventSubscription`** — Event-to-action mapping. Properties: `subscriptionId`, `integrationId`, `eventType`, `targetAction`, `description`, `payloadMapping` (JSONB), `headers` (JSONB), `isActive`. Domain methods: `activate`, `deactivate`, `update`, `subscribesToEvent`, `toJSON`.
- **`IntegrationLog`** — Dispatch attempt record. Properties: `logId`, `integrationId`, `subscriptionId`, `eventType`, `targetAction`, `status` (success/failed/retrying), `requestPayload` (JSONB), `responseStatus`, `responseBody`, `errorMessage`, `durationMs`, `createdAt`. Domain methods: `recordSuccess`, `recordFailure`, `recordRetry`, `toJSON`.

## Domain Services

- **`CredentialCrypto`** — AES-256-GCM encryption/decryption using `INTEGRATION_ENCRYPTION_KEY` environment variable (hex-encoded 256-bit key). Provides `encryptCredential` and `decryptCredential` functions.

## Application Services

- **`IntegrationEventDispatcher`** — Listens to eventBus `*` events, finds matching active subscriptions, decrypts credentials, transforms payloads using dot-notation mapping, resolves provider endpoints, sends HTTP POST with auth headers, logs results. Registered at boot via `registerIntegrationEventHandlers()` in `modules/integration/application/eventHandlers.ts`, wired from `boot/registerEventHandlers.ts`.

## Repository Ports

- **`IntegrationRepository`** — `create`, `findById`, `findByOrganization`, `findAll`, `update`, `delete`
- **`IntegrationCredentialRepository`** — `create`, `findById`, `findByIntegration`, `findActiveByIntegration`, `update`, `delete`
- **`IntegrationSubscriptionRepository`** — `create`, `findById`, `findByIntegration`, `findByEventType`, `update`, `delete`
- **`IntegrationLogRepository`** — `create`, `findByIntegration`, `findAll`, `delete`

## Provider Contract

`index.ts` exports:

- Repository ports: `IntegrationRepository`, `IntegrationCredentialRepository`, `IntegrationSubscriptionRepository`, `IntegrationLogRepository`
- Domain errors: all error classes listed above
- Domain entities: `Integration`, `IntegrationCredential`, `IntegrationEventSubscription`, `IntegrationLog`

---

## Owned Tables

| Table                     | Purpose                                                 |
| ------------------------- | ------------------------------------------------------- |
| `integration`             | Integration registrations with provider, status, config |
| `integrationCredential`   | Encrypted credentials for integrations                  |
| `integrationSubscription` | Event-to-action mappings for integrations               |
| `integrationLog`          | Dispatch attempt logs                                   |

---

## Environment Variables

| Variable                     | Required | Description                                           |
| ---------------------------- | -------- | ----------------------------------------------------- |
| `INTEGRATION_ENCRYPTION_KEY` | Yes      | Hex-encoded 256-bit AES key for credential encryption |

---

## Integration vs Webhook Module

| Aspect       | Webhook Module                        | Integration Module                                          |
| ------------ | ------------------------------------- | ----------------------------------------------------------- |
| **Purpose**  | Forward raw events to registered URLs | Provider-specific, credentialed dispatch                    |
| **Auth**     | HMAC-SHA256 signature                 | Encrypted credentials (API key, OAuth, basic auth)          |
| **Payload**  | Raw event data as-is                  | Transformed via payload mapping                             |
| **Endpoint** | User-provided URL                     | Provider API endpoint or custom webhook URL                 |
| **Config**   | URL, events, retry policy             | Provider, credentials, event subscriptions, payload mapping |
| **Use case** | Generic event forwarding              | Marketing automation, email, accounting integration         |

---

## Integration Test Coverage

| Use Case   | Test File                                           | Status |
| ---------- | --------------------------------------------------- | ------ |
| UC-INT-001 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-002 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-003 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-004 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-005 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-006 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-007 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-008 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-009 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-011 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-012 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-013 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-015 | `tests/integration/integration/integration.test.ts` | ✅     |
| UC-INT-016 | `tests/integration/integration/integration.test.ts` | ✅     |

---

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                                  | Controller                                                  | Description         |
| ------ | ------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------- |
| GET    | `/admin/integrations`                                                     | `asyncHandler(listIntegrations)`                            | —                   |
| POST   | `/admin/integrations`                                                     | `asyncHandler(createIntegration)`                           | —                   |
| GET    | `/admin/integrations/:integrationId`                                      | `asyncHandler(viewIntegration)`                             | —                   |
| POST   | `/admin/integrations/:integrationId`                                      | `asyncHandler(updateIntegration)`                           | —                   |
| POST   | `/admin/integrations/:integrationId/activate`                             | `asyncHandler(activateIntegration)`                         | —                   |
| POST   | `/admin/integrations/:integrationId/credentials`                          | `asyncHandler(addCredential)`                               | —                   |
| POST   | `/admin/integrations/:integrationId/credentials/:credentialId/delete`     | `asyncHandler(deleteCredential)`                            | —                   |
| POST   | `/admin/integrations/:integrationId/deactivate`                           | `asyncHandler(deactivateIntegration)`                       | —                   |
| POST   | `/admin/integrations/:integrationId/delete`                               | `asyncHandler(deleteIntegration)`                           | —                   |
| POST   | `/admin/integrations/:integrationId/subscriptions`                        | `asyncHandler(createSubscription)`                          | —                   |
| POST   | `/admin/integrations/:integrationId/subscriptions/:subscriptionId`        | `asyncHandler(updateSubscription)`                          | —                   |
| POST   | `/admin/integrations/:integrationId/subscriptions/:subscriptionId/delete` | `asyncHandler(deleteSubscription)`                          | —                   |
| GET    | `/admin/integrations/create`                                              | `asyncHandler(createIntegrationForm)`                       | —                   |
| POST   | `/business/integration`                                                   | `asyncHandler(integrationController.createIntegration)`     | Integration CRUD    |
| GET    | `/business/integration`                                                   | `asyncHandler(integrationController.listIntegrations)`      | —                   |
| GET    | `/business/integration/:integrationId`                                    | `asyncHandler(integrationController.getIntegration)`        | —                   |
| PUT    | `/business/integration/:integrationId`                                    | `asyncHandler(integrationController.updateIntegration)`     | —                   |
| DELETE | `/business/integration/:integrationId`                                    | `asyncHandler(integrationController.deleteIntegration)`     | —                   |
| POST   | `/business/integration/:integrationId/activate`                           | `asyncHandler(integrationController.activateIntegration)`   | —                   |
| POST   | `/business/integration/:integrationId/credentials`                        | `asyncHandler(integrationController.addCredential)`         | Credentials         |
| GET    | `/business/integration/:integrationId/credentials`                        | `asyncHandler(integrationController.listCredentials)`       | —                   |
| PUT    | `/business/integration/:integrationId/credentials/:credentialId`          | `asyncHandler(integrationController.updateCredential)`      | —                   |
| DELETE | `/business/integration/:integrationId/credentials/:credentialId`          | `asyncHandler(integrationController.deleteCredential)`      | —                   |
| POST   | `/business/integration/:integrationId/deactivate`                         | `asyncHandler(integrationController.deactivateIntegration)` | —                   |
| GET    | `/business/integration/:integrationId/logs`                               | `asyncHandler(integrationController.listLogs)`              | Logs                |
| DELETE | `/business/integration/:integrationId/logs`                               | `asyncHandler(integrationController.deleteLogs)`            | —                   |
| POST   | `/business/integration/:integrationId/subscriptions`                      | `asyncHandler(integrationController.createSubscription)`    | Event subscriptions |
| GET    | `/business/integration/:integrationId/subscriptions`                      | `asyncHandler(integrationController.listSubscriptions)`     | —                   |
| PUT    | `/business/integration/:integrationId/subscriptions/:subscriptionId`      | `asyncHandler(integrationController.updateSubscription)`    | —                   |
| DELETE | `/business/integration/:integrationId/subscriptions/:subscriptionId`      | `asyncHandler(integrationController.deleteSubscription)`    | —                   |

<!-- GENERATED:ENDPOINTS:END -->
