# Theme Module

## Overview

The Theme module provides a theme engine — theme registry, per-store overrides, built-in themes, and CSS variable generation for storefront rendering.

---

## Public API (`index.ts`)

| Export            | Type    | Description                                             |
| ----------------- | ------- | ------------------------------------------------------- |
| `Theme`           | Entity  | Theme definition with settings, CSS variables, status   |
| `ThemeOverride`   | Entity  | Per-store theme override (logo, colors, CSS)            |
| `ThemeRepository` | Port    | Repository interface                                    |
| `ThemeRegistry`   | Service | Registry for theme resolution and built-in themes       |
| `ThemeErrors`     | Errors  | Domain error classes                                    |
| `builtInThemes`   | Data    | Built-in theme definitions (default, minimal, boutique) |

---

## Domain Entities

| Entity          | Description                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Theme`         | `themeId`, name, description, settings (colors, typography, spacing, layout), cssVariables, status (active/archived), isBuiltIn |
| `ThemeOverride` | `overrideId`, `themeId`, `storeId`, customLogo, customFavicon, customBanner, customCss, settingOverrides                        |

## Built-in Themes

| Theme      | Description                                         |
| ---------- | --------------------------------------------------- |
| `default`  | Balanced commerce theme with standard color palette |
| `minimal`  | Clean, minimal theme with generous whitespace       |
| `boutique` | Premium feel with elegant typography and warm tones |

## Domain Errors

| Error                        | Code                       | Status |
| ---------------------------- | -------------------------- | ------ |
| `ThemeNotFoundError`         | `theme.not_found`          | 404    |
| `ThemeValidationError`       | `theme.validation_error`   | 400    |
| `ThemeOverrideNotFoundError` | `theme.override_not_found` | 404    |

## Events

| Direction  | Events                                                                                                                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishes  | `theme.created`, `theme.updated`, `theme.deleted`, `theme.activated`, `theme.archived`, `theme.assigned`, `theme.unassigned`, `theme.override.created`, `theme.override.updated`, `theme.override.deleted` |
| Subscribes | (none)                                                                                                                                                                                                     |

## Tables

| Table             | Description                                       |
| ----------------- | ------------------------------------------------- |
| `theme`           | Theme definitions with settings and CSS variables |
| `themeOverride`   | Per-store theme overrides                         |
| `themeAssignment` | Store-to-theme assignments                        |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                 | Controller                               | Description                            |
| ------ | -------------------------------------------------------- | ---------------------------------------- | -------------------------------------- |
| GET    | `/admin/themes`                                          | `asyncHandler(listThemes)`               | —                                      |
| GET    | `/admin/themes/:themeId`                                 | `asyncHandler(themeDetail)`              | —                                      |
| POST   | `/admin/themes/:themeId/activate`                        | `asyncHandler(activateTheme)`            | —                                      |
| POST   | `/admin/themes/:themeId/archive`                         | `asyncHandler(archiveTheme)`             | —                                      |
| POST   | `/admin/themes/:themeId/assign`                          | `asyncHandler(assignTheme)`              | —                                      |
| POST   | `/admin/themes/:themeId/delete`                          | `asyncHandler(deleteTheme)`              | —                                      |
| POST   | `/admin/themes/:themeId/override`                        | `asyncHandler(saveOverride)`             | —                                      |
| GET    | `/admin/themes/:themeId/preview`                         | `asyncHandler(themePreview)`             | —                                      |
| POST   | `/admin/themes/:themeId/unassign`                        | `asyncHandler(unassignTheme)`            | —                                      |
| GET    | `/business/theme`                                        | `isOrganizationLoggedIn`                 | Theme CRUD                             |
| POST   | `/business/theme`                                        | `isOrganizationLoggedIn`                 | —                                      |
| GET    | `/business/theme/:themeId`                               | `isOrganizationLoggedIn`                 | —                                      |
| PUT    | `/business/theme/:themeId`                               | `isOrganizationLoggedIn`                 | —                                      |
| DELETE | `/business/theme/:themeId`                               | `isOrganizationLoggedIn`                 | —                                      |
| POST   | `/business/theme/:themeId/activate`                      | `requirePermission('content', 'update')` | —                                      |
| POST   | `/business/theme/:themeId/archive`                       | `requirePermission('content', 'update')` | —                                      |
| POST   | `/business/theme/assign/:storeId`                        | `requirePermission('content', 'update')` | Theme assignment                       |
| DELETE | `/business/theme/assign/:storeId`                        | `requirePermission('content', 'update')` | —                                      |
| GET    | `/business/theme/assignment/:storeId`                    | `requirePermission('content', 'update')` | —                                      |
| GET    | `/business/theme/built-in`                               | `isOrganizationLoggedIn`                 | —                                      |
| POST   | `/business/theme/overrides`                              | `isOrganizationLoggedIn`                 | —                                      |
| PUT    | `/business/theme/overrides/:overrideId`                  | `isOrganizationLoggedIn`                 | —                                      |
| DELETE | `/business/theme/overrides/:overrideId`                  | `isOrganizationLoggedIn`                 | —                                      |
| GET    | `/business/theme/overrides/organization/:organizationId` | `isOrganizationLoggedIn`                 | —                                      |
| GET    | `/business/theme/overrides/store/:storeId`               | `isOrganizationLoggedIn`                 | Theme overrides                        |
| GET    | `/business/theme/resolve/:storeId`                       | `isOrganizationLoggedIn`                 | Resolve theme for storefront rendering |
| POST   | `/business/theme/seed/built-in`                          | `isOrganizationLoggedIn`                 | Admin: seed built-in themes            |
| GET    | `/business/theme/slug/:slug`                             | `isOrganizationLoggedIn`                 | —                                      |

<!-- GENERATED:ENDPOINTS:END -->
