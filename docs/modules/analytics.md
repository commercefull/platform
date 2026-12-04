# Analytics Feature

## Overview

The Analytics feature provides analytics and reporting capabilities, tracking events across the platform and aggregating them into actionable insights. It includes real-time metrics, historical analytics, custom dashboards, and event tracking.

---

## Use Cases

| ID         | Use Case                 | Actor          | Purpose                                                                                          |
| ---------- | ------------------------ | -------------- | ------------------------------------------------------------------------------------------------ |
| UC-ANA-001 | Get Sales Dashboard      | Merchant/Admin | Retrieve aggregated sales summary, daily breakdown, and real-time metrics for a given period     |
| UC-ANA-002 | Get Daily Sales Data     | Merchant/Admin | Retrieve paginated daily sales metrics with optional channel filtering                           |
| UC-ANA-003 | Get Product Performance  | Merchant/Admin | Retrieve product-level analytics including views, conversions, revenue, and quantity sold        |
| UC-ANA-004 | Get Top Products         | Merchant/Admin | Retrieve best-performing products sorted by revenue, purchases, or views                         |
| UC-ANA-005 | Get Search Analytics     | Merchant/Admin | Retrieve search query performance data including click-through and conversion rates              |
| UC-ANA-006 | Get Zero Result Searches | Merchant/Admin | Identify searches that returned no products to highlight catalog gaps                            |
| UC-ANA-007 | Get Customer Cohorts     | Merchant/Admin | Analyze customer retention by acquisition month with revenue and LTV per cohort                  |
| UC-ANA-008 | Get Events               | Merchant/Admin | Retrieve raw tracked events with optional filtering by type, category, or entity                 |
| UC-ANA-009 | Get Event Counts         | Merchant/Admin | Retrieve event counts aggregated by hour or day for trend analysis                               |
| UC-ANA-010 | Get Snapshots            | Merchant/Admin | Retrieve historical point-in-time organization state snapshots (hourly/daily/weekly/monthly)     |
| UC-ANA-011 | Get Latest Snapshot      | Merchant/Admin | Retrieve the most recent organization snapshot for a quick current-state overview                |
| UC-ANA-012 | Get Real-time Metrics    | Merchant/Admin | Retrieve live activity metrics (visitors, orders, revenue, cart activity) for the last N minutes |
| UC-ANA-013 | List Dashboards          | Merchant/Admin | List all available custom and shared analytics dashboards                                        |
| UC-ANA-014 | Get Dashboard            | Merchant/Admin | Retrieve a specific dashboard configuration including layout, widgets, and filters               |
| UC-ANA-015 | Create Dashboard         | Merchant/Admin | Create a new custom analytics dashboard with widgets, layout, and sharing settings               |
| UC-ANA-016 | Update Dashboard         | Merchant/Admin | Update an existing dashboard's name, layout, widgets, filters, or sharing settings               |
| UC-ANA-017 | Delete Dashboard         | Merchant/Admin | Permanently delete a custom dashboard (system defaults cannot be deleted)                        |

## Events Tracked

The analytics system listens to and tracks these events:

| Event Category   | Events                                       |
| ---------------- | -------------------------------------------- |
| **Order**        | created, completed, cancelled, refunded      |
| **Cart/Basket**  | created, item_added, item_removed, abandoned |
| **Checkout**     | started, completed                           |
| **Payment**      | success, failed                              |
| **Product**      | viewed, created                              |
| **Customer**     | created, updated                             |
| **Subscription** | created, cancelled                           |
| **Support**      | ticket_created, ticket_resolved              |
| **Review**       | created                                      |
| **Alert**        | stock_alert_created                          |

---

## Integration Test Coverage

| Use Case   | Test File                          | Status |
| ---------- | ---------------------------------- | ------ |
| UC-ANA-001 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-002 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-003 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-004 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-005 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-006 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-007 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-008 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-009 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-010 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-011 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-012 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-013 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-014 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-015 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-016 | `analytics/analytics.skip.test.ts` | 🟡     |
| UC-ANA-017 | `analytics/analytics.skip.test.ts` | 🟡     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                         | Controller                            | Description                                                                |
| ------ | ------------------------------------------------ | ------------------------------------- | -------------------------------------------------------------------------- |
| GET    | `/admin/analytics`                               | `asyncHandler(analyticsDashboard)`    | Analytics Dashboard                                                        |
| GET    | `/admin/analytics/ai-recommendations`            | `asyncHandler(aiRecommendations)`     | AI Recommendations                                                         |
| GET    | `/admin/analytics/customers`                     | `asyncHandler(customerAnalytics)`     | Customer Analytics                                                         |
| GET    | `/admin/analytics/customers/:segmentId`          | `asyncHandler(customerAnalytics)`     | —                                                                          |
| GET    | `/admin/analytics/dashboard`                     | `asyncHandler(analyticsDashboard)`    | —                                                                          |
| GET    | `/admin/analytics/executive`                     | `asyncHandler(executiveDashboard)`    | Executive Dashboard                                                        |
| GET    | `/admin/analytics/predictive`                    | `asyncHandler(predictiveAnalytics)`   | Predictive Analytics                                                       |
| GET    | `/admin/analytics/reports`                       | `asyncHandler(automatedReports)`      | Automated Reporting Management                                             |
| POST   | `/admin/analytics/reports/run-now`               | `asyncHandler(runReportNow)`          | —                                                                          |
| POST   | `/admin/analytics/reports/schedules`             | `asyncHandler(createReportSchedule)`  | —                                                                          |
| PUT    | `/admin/analytics/reports/schedules/:scheduleId` | `asyncHandler(updateReportSchedule)`  | —                                                                          |
| DELETE | `/admin/analytics/reports/schedules/:scheduleId` | `asyncHandler(deleteReportSchedule)`  | —                                                                          |
| GET    | `/admin/analytics/store-sales`                   | `asyncHandler(storeSalesDashboard)`   | —                                                                          |
| GET    | `/admin/api/analytics/realtime`                  | `asyncHandler(realTimeMetrics)`       | Real-time Metrics API                                                      |
| GET    | `/business/analytics/customers/cohorts`          | `asyncHandler(getCustomerCohorts)`    | GET /business/analytics/customers/cohorts - Get customer cohort analysis   |
| GET    | `/business/analytics/dashboards`                 | `asyncHandler(getDashboards)`         | GET /business/analytics/dashboards - List dashboards                       |
| POST   | `/business/analytics/dashboards`                 | `asyncHandler(createDashboard)`       | POST /business/analytics/dashboards - Create dashboard                     |
| GET    | `/business/analytics/dashboards/:id`             | `asyncHandler(getDashboard)`          | GET /business/analytics/dashboards/:id - Get dashboard                     |
| PUT    | `/business/analytics/dashboards/:id`             | `asyncHandler(updateDashboard)`       | PUT /business/analytics/dashboards/:id - Update dashboard                  |
| DELETE | `/business/analytics/dashboards/:id`             | `asyncHandler(deleteDashboard)`       | DELETE /business/analytics/dashboards/:id - Delete dashboard               |
| GET    | `/business/analytics/events`                     | `asyncHandler(getEvents)`             | GET /business/analytics/events - Get tracked events                        |
| GET    | `/business/analytics/events/counts`              | `asyncHandler(getEventCounts)`        | GET /business/analytics/events/counts - Get event counts by period         |
| GET    | `/business/analytics/products`                   | `asyncHandler(getProductPerformance)` | GET /business/analytics/products - Get product performance data            |
| GET    | `/business/analytics/products/top`               | `asyncHandler(getTopProducts)`        | GET /business/analytics/products/top - Get top performing products         |
| GET    | `/business/analytics/realtime`                   | `asyncHandler(getRealTimeMetrics)`    | GET /business/analytics/realtime - Get real-time metrics                   |
| GET    | `/business/analytics/sales/daily`                | `asyncHandler(getSalesDaily)`         | GET /business/analytics/sales/daily - Get daily sales data                 |
| GET    | `/business/analytics/sales/dashboard`            | `asyncHandler(getSalesDashboard)`     | GET /business/analytics/sales/dashboard - Get sales dashboard with summary |
| GET    | `/business/analytics/search`                     | `asyncHandler(getSearchAnalytics)`    | GET /business/analytics/search - Get search analytics                      |
| GET    | `/business/analytics/search/zero-results`        | `asyncHandler(getZeroResultSearches)` | GET /business/analytics/search/zero-results - Get zero result searches     |
| GET    | `/business/analytics/snapshots`                  | `asyncHandler(getSnapshots)`          | GET /business/analytics/snapshots - Get historical snapshots               |
| GET    | `/business/analytics/snapshots/latest`           | `asyncHandler(getLatestSnapshot)`     | GET /business/analytics/snapshots/latest - Get latest snapshot             |

<!-- GENERATED:ENDPOINTS:END -->
