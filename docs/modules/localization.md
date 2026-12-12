# Localization Feature

## Overview

The Localization feature manages multi-language support and regional settings. It enables content translation, locale-specific formatting, and internationalization of the storefront.

---

## Use Cases

| ID         | Use Case                  | Actor          | Purpose                                                                            |
| ---------- | ------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| UC-LOC-001 | List Languages            | Merchant/Admin | List all configured languages with their codes and status                          |
| UC-LOC-002 | Create Language           | Merchant/Admin | Add a new language (ISO 639-1 code) to enable content translation                  |
| UC-LOC-003 | Update Language           | Merchant/Admin | Update an existing language's name, native name, or default/active status          |
| UC-LOC-004 | Delete Language           | Merchant/Admin | Permanently remove a language and its translations                                 |
| UC-LOC-005 | List Translations         | Merchant/Admin | List translation keys and values with optional language/namespace/search filtering |
| UC-LOC-006 | Get Translation           | Merchant/Admin | Retrieve a specific translation key's value for a given language                   |
| UC-LOC-007 | Create/Update Translation | Merchant/Admin | Create or update a translation value for a specific key and language               |
| UC-LOC-008 | Delete Translation        | Merchant/Admin | Remove a translation key's value for a given language                              |
| UC-LOC-009 | Import Translations       | Merchant/Admin | Bulk import translations from JSON or CSV data for a language                      |
| UC-LOC-010 | Export Translations       | Merchant/Admin | Export all translations for a language in JSON or CSV format                       |
| UC-LOC-011 | List Locales              | Merchant/Admin | List all configured locale settings (date/time/number formats)                     |
| UC-LOC-012 | Create Locale             | Merchant/Admin | Create a locale with regional formatting (currency, date, time, number formats)    |
| UC-LOC-013 | Update Locale             | Merchant/Admin | Update an existing locale's formatting or active status                            |
| UC-LOC-014 | Delete Locale             | Merchant/Admin | Permanently remove a locale configuration                                          |
| UC-LOC-015 | Get Available Languages   | Customer/Guest | Retrieve the list of active storefront languages                                   |
| UC-LOC-016 | Get Translations          | Customer/Guest | Retrieve all translations for a specific language with optional namespace filter   |
| UC-LOC-017 | Detect Locale             | Customer/Guest | Auto-detect the appropriate locale from browser headers or IP address              |

## Events Emitted

| Event                                | Trigger             | Payload             |
| ------------------------------------ | ------------------- | ------------------- |
| `localization.language.added`        | Language added      | languageCode        |
| `localization.translation.updated`   | Translation updated | key, languageCode   |
| `localization.translations.imported` | Bulk import         | languageCode, count |

---

## Integration Test Coverage

| Use Case                 | Test File                           | Status |
| ------------------------ | ----------------------------------- | ------ |
| UC-LOC-001 to UC-LOC-004 | `localization/localization.test.ts` | ✅     |
| UC-LOC-005 to UC-LOC-010 | `localization/localization.test.ts` | ✅     |
| UC-LOC-011 to UC-LOC-014 | `localization/localization.test.ts` | ✅     |
| UC-LOC-015 to UC-LOC-017 | `localization/localization.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                   | Controller                                    | Description                                              |
| ------ | ---------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------- |
| GET    | `/admin/settings/business`                                 | `asyncHandler(businessInfo)`                  | Business Information                                     |
| POST   | `/admin/settings/business`                                 | `asyncHandler(updateBusinessInfo)`            | —                                                        |
| POST   | `/admin/settings/currencies`                               | `asyncHandler(createCurrency)`                | —                                                        |
| PUT    | `/admin/settings/currencies/:currencyId`                   | `asyncHandler(updateCurrency)`                | —                                                        |
| DELETE | `/admin/settings/currencies/:currencyId`                   | `asyncHandler(deleteCurrency)`                | —                                                        |
| POST   | `/admin/settings/languages`                                | `asyncHandler(createLanguage)`                | Legacy settings routes (keep for backward compatibility) |
| PUT    | `/admin/settings/languages/:languageId`                    | `asyncHandler(updateLanguage)`                | —                                                        |
| DELETE | `/admin/settings/languages/:languageId`                    | `asyncHandler(deleteLanguage)`                | —                                                        |
| GET    | `/admin/settings/localization`                             | `asyncHandler(localizationDashboard)`         | Localization                                             |
| GET    | `/admin/settings/localization/currencies`                  | `asyncHandler(listCurrencies)`                | —                                                        |
| POST   | `/admin/settings/localization/currencies`                  | `asyncHandler(createCurrencyLocalization)`    | —                                                        |
| POST   | `/admin/settings/localization/currencies/:currencyId`      | `asyncHandler(updateCurrencyLocalization)`    | —                                                        |
| DELETE | `/admin/settings/localization/currencies/:currencyId`      | `asyncHandler(deleteCurrencyLocalization)`    | —                                                        |
| GET    | `/admin/settings/localization/currencies/:currencyId/edit` | `asyncHandler(editCurrencyForm)`              | —                                                        |
| GET    | `/admin/settings/localization/currencies/create`           | `asyncHandler(createCurrencyForm)`            | —                                                        |
| GET    | `/admin/settings/localization/languages`                   | `asyncHandler(listLanguages)`                 | —                                                        |
| POST   | `/admin/settings/localization/languages`                   | `asyncHandler(createLanguageLocalization)`    | —                                                        |
| POST   | `/admin/settings/localization/languages/:languageId`       | `asyncHandler(updateLanguageLocalization)`    | —                                                        |
| DELETE | `/admin/settings/localization/languages/:languageId`       | `asyncHandler(deleteLanguageLocalization)`    | —                                                        |
| GET    | `/admin/settings/localization/languages/:languageId/edit`  | `asyncHandler(editLanguageForm)`              | —                                                        |
| GET    | `/admin/settings/localization/languages/create`            | `asyncHandler(createLanguageForm)`            | —                                                        |
| GET    | `/admin/settings/localization/regions`                     | `asyncHandler(listRegions)`                   | —                                                        |
| POST   | `/admin/settings/localization/regions`                     | `asyncHandler(createRegion)`                  | —                                                        |
| POST   | `/admin/settings/localization/regions/:regionId`           | `asyncHandler(updateRegion)`                  | —                                                        |
| DELETE | `/admin/settings/localization/regions/:regionId`           | `asyncHandler(deleteRegion)`                  | —                                                        |
| GET    | `/admin/settings/localization/regions/:regionId/edit`      | `asyncHandler(editRegionForm)`                | —                                                        |
| GET    | `/admin/settings/localization/regions/create`              | `asyncHandler(createRegionForm)`              | —                                                        |
| GET    | `/admin/settings/store`                                    | `asyncHandler(storeSettings)`                 | Store Settings                                           |
| POST   | `/admin/settings/store`                                    | `asyncHandler(updateStoreSettings)`           | —                                                        |
| GET    | `/business/countries`                                      | `asyncHandler(getCountries)`                  | Country CRUD                                             |
| POST   | `/business/countries`                                      | `asyncHandler(createCountry)`                 | —                                                        |
| GET    | `/business/countries/:id`                                  | `asyncHandler(getCountryById)`                | —                                                        |
| PUT    | `/business/countries/:id`                                  | `asyncHandler(updateCountry)`                 | —                                                        |
| DELETE | `/business/countries/:id`                                  | `asyncHandler(deleteCountry)`                 | —                                                        |
| POST   | `/business/countries/:id/activate`                         | `requirePermission('localization', 'update')` | Country status management                                |
| POST   | `/business/countries/:id/deactivate`                       | `requirePermission('localization', 'update')` | —                                                        |
| GET    | `/business/countries/code/:code`                           | `asyncHandler(getCountryByCode)`              | —                                                        |
| GET    | `/business/countries/region/:region`                       | `asyncHandler(getCountriesByRegion)`          | —                                                        |
| GET    | `/business/locales`                                        | `asyncHandler(getLocales)`                    | Locale CRUD                                              |
| POST   | `/business/locales`                                        | `asyncHandler(createLocale)`                  | —                                                        |
| GET    | `/business/locales/:id`                                    | `asyncHandler(getLocaleById)`                 | —                                                        |
| PUT    | `/business/locales/:id`                                    | `asyncHandler(updateLocale)`                  | —                                                        |
| DELETE | `/business/locales/:id`                                    | `asyncHandler(deleteLocale)`                  | —                                                        |
| POST   | `/business/locales/:id/activate`                           | `requirePermission('localization', 'update')` | —                                                        |
| POST   | `/business/locales/:id/deactivate`                         | `requirePermission('localization', 'update')` | —                                                        |
| POST   | `/business/locales/:id/default`                            | `asyncHandler(setDefaultLocale)`              | Locale status management                                 |
| GET    | `/business/locales/code/:code`                             | `asyncHandler(getLocaleByCode)`               | —                                                        |
| GET    | `/business/locales/country/:countryCode`                   | `asyncHandler(getLocalesByCountry)`           | —                                                        |
| GET    | `/business/locales/default`                                | `asyncHandler(getDefaultLocale)`              | —                                                        |
| GET    | `/business/locales/language/:language`                     | `asyncHandler(getLocalesByLanguage)`          | —                                                        |
| GET    | `/business/locales/statistics`                             | `asyncHandler(getLocaleStatistics)`           | —                                                        |
| GET    | `/customer/localization/countries`                         | `asyncHandler(getActiveCountries)`            | —                                                        |
| GET    | `/customer/localization/countries/:code`                   | `asyncHandler(getCountryByCode)`              | —                                                        |
| GET    | `/customer/localization/detect`                            | `asyncHandler(detectLocale)`                  | —                                                        |
| GET    | `/customer/localization/locales`                           | `asyncHandler(getActiveLocales)`              | Public routes (no auth required)                         |
| GET    | `/customer/localization/locales/:code`                     | `asyncHandler(getLocaleByCode)`               | —                                                        |

<!-- GENERATED:ENDPOINTS:END -->
