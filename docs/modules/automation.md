# Automation Module

## Overview

The Automation module provides a rule-based automation engine — condition/action DSL, event-bus-triggered execution, and execution logging.

---

## Public API (`index.ts`)

| Export                                  | Type     | Description                                                           |
| --------------------------------------- | -------- | --------------------------------------------------------------------- |
| `AutomationRule`                        | Entity   | Rule definition with trigger, conditions, actions                     |
| `AutomationRepository`                  | Port     | Repository interface for rules and execution logs                     |
| `AutomationErrors`                      | Errors   | Domain error classes                                                  |
| `ConditionEvaluator`                    | Service  | Evaluates rule conditions against event context                       |
| `executeActions`/`createActionHandlers` | Service  | Pure action dispatch; side effects via `AutomationActionEffects` port |
| `ExecuteAutomationRuleUseCase`          | Use Case | Evaluates conditions, executes actions, logs the result               |
| `TriggerAutomationRuleUseCase`          | Use Case | Manual trigger entry point                                            |

---

## Domain Entities

| Entity           | Description                                                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `AutomationRule` | Rule with `ruleId`, `name`, `trigger` (event type), `conditions`, `actions`, `status` (active/paused/disabled), `executionCount` |

## Domain Errors

| Error                         | Code                          | Status |
| ----------------------------- | ----------------------------- | ------ |
| `AutomationRuleNotFoundError` | `automation.rule_not_found`   | 404    |
| `AutomationValidationError`   | `automation.validation_error` | 400    |
| `AutomationExecutionError`    | `automation.execution_error`  | 500    |

## Events

| Direction  | Events                                               |
| ---------- | ---------------------------------------------------- |
| Publishes  | `automation.rule_executed`, `automation.rule_failed` |
| Subscribes | `*` (wildcard — evaluates rules against any event)   |

## Tables

| Table                    | Description                                     |
| ------------------------ | ----------------------------------------------- |
| `automationRule`         | Rule definitions with conditions and actions    |
| `automationExecutionLog` | Execution records with status, output, duration |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                               | Controller                               | Description                     |
| ------ | -------------------------------------- | ---------------------------------------- | ------------------------------- |
| GET    | `/admin/automation`                    | `asyncHandler(listAutomationRules)`      | —                               |
| POST   | `/admin/automation`                    | `asyncHandler(createAutomationRule)`     | —                               |
| GET    | `/admin/automation/:ruleId`            | `asyncHandler(viewAutomationRule)`       | —                               |
| POST   | `/admin/automation/:ruleId`            | `asyncHandler(updateAutomationRule)`     | —                               |
| POST   | `/admin/automation/:ruleId/activate`   | `asyncHandler(activateAutomationRule)`   | —                               |
| POST   | `/admin/automation/:ruleId/deactivate` | `asyncHandler(deactivateAutomationRule)` | —                               |
| POST   | `/admin/automation/:ruleId/delete`     | `asyncHandler(deleteAutomationRule)`     | —                               |
| GET    | `/admin/automation/:ruleId/edit`       | `asyncHandler(editAutomationRuleForm)`   | —                               |
| POST   | `/admin/automation/:ruleId/trigger`    | `asyncHandler(triggerAutomationRule)`    | —                               |
| GET    | `/admin/automation/create`             | `asyncHandler(createAutomationRuleForm)` | —                               |
| GET    | `/business/automation`                 | `isOrganizationLoggedIn`                 | Rule CRUD                       |
| POST   | `/business/automation`                 | `isOrganizationLoggedIn`                 | —                               |
| GET    | `/business/automation/:ruleId`         | `isOrganizationLoggedIn`                 | —                               |
| PUT    | `/business/automation/:ruleId`         | `isOrganizationLoggedIn`                 | —                               |
| DELETE | `/business/automation/:ruleId`         | `isOrganizationLoggedIn`                 | —                               |
| GET    | `/business/automation/:ruleId/logs`    | `isOrganizationLoggedIn`                 | —                               |
| POST   | `/business/automation/:ruleId/trigger` | `isOrganizationLoggedIn`                 | Manual trigger & execution logs |

<!-- GENERATED:ENDPOINTS:END -->
