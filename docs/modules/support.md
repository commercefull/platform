# Support Feature

## Overview

The Support feature manages customer service operations including support tickets, FAQ/knowledge base, and product alerts (stock and price). It enables both customer self-service and agent-assisted support.

---

## Use Cases

| ID         | Use Case               | Actor          | Purpose                                                                             |
| ---------- | ---------------------- | -------------- | ----------------------------------------------------------------------------------- |
| UC-SUP-001 | List Agents            | Merchant/Admin | List all support agents                                                             |
| UC-SUP-002 | Get Agent              | Merchant/Admin | Retrieve a specific support agent by ID                                             |
| UC-SUP-003 | Create Agent           | Merchant/Admin | Create a support agent with department and skills                                   |
| UC-SUP-004 | Update Agent           | Merchant/Admin | Update an existing agent's details or skills                                        |
| UC-SUP-005 | List Tickets           | Merchant/Admin | List all support tickets with optional status/priority/agent/customer filtering     |
| UC-SUP-006 | Get Ticket             | Merchant/Admin | Retrieve a specific support ticket by ID                                            |
| UC-SUP-007 | Update Ticket          | Merchant/Admin | Update a ticket's priority, category, or tags                                       |
| UC-SUP-008 | Assign Ticket          | Merchant/Admin | Assign a ticket to a specific support agent                                         |
| UC-SUP-009 | Resolve Ticket         | Merchant/Admin | Mark an open ticket as resolved with a resolution note                              |
| UC-SUP-010 | Close Ticket           | Merchant/Admin | Close a resolved ticket                                                             |
| UC-SUP-011 | Escalate Ticket        | Merchant/Admin | Escalate a ticket with a reason and optional target                                 |
| UC-SUP-012 | Add Agent Message      | Merchant/Admin | Add an agent reply or internal note to a ticket                                     |
| UC-SUP-013 | List FAQ Categories    | Merchant/Admin | List all FAQ categories                                                             |
| UC-SUP-014 | Create FAQ Category    | Merchant/Admin | Create a FAQ category with optional parent and sort order                           |
| UC-SUP-015 | Update FAQ Category    | Merchant/Admin | Update an existing FAQ category                                                     |
| UC-SUP-016 | Delete FAQ Category    | Merchant/Admin | Permanently delete a FAQ category                                                   |
| UC-SUP-017 | List FAQ Articles      | Merchant/Admin | List FAQ articles with optional category/status filtering                           |
| UC-SUP-018 | Create FAQ Article     | Merchant/Admin | Create a FAQ article with title, content, category, and tags                        |
| UC-SUP-019 | Update FAQ Article     | Merchant/Admin | Update an existing FAQ article's content or metadata                                |
| UC-SUP-020 | Publish FAQ Article    | Merchant/Admin | Publish a FAQ article to make it publicly visible                                   |
| UC-SUP-021 | Unpublish FAQ Article  | Merchant/Admin | Unpublish a FAQ article                                                             |
| UC-SUP-022 | Delete FAQ Article     | Merchant/Admin | Permanently delete a FAQ article                                                    |
| UC-SUP-023 | Get Stock Alerts       | Merchant/Admin | List stock alerts with optional product/status filtering                            |
| UC-SUP-024 | Get Price Alerts       | Merchant/Admin | List price alerts with optional product/status filtering                            |
| UC-SUP-025 | Notify Stock Alerts    | Merchant/Admin | Trigger stock alert notifications for a product                                     |
| UC-SUP-026 | Notify Price Alerts    | Merchant/Admin | Trigger price alert notifications for a product                                     |
| UC-SUP-027 | Browse FAQ Categories  | Customer/Guest | Browse FAQ categories, featured categories, or category by slug                     |
| UC-SUP-028 | Browse FAQ Articles    | Customer/Guest | Browse popular FAQ articles or article by slug                                      |
| UC-SUP-029 | Search FAQ             | Customer/Guest | Search FAQ articles by text query                                                   |
| UC-SUP-030 | Submit FAQ Feedback    | Customer/Guest | Submit helpful/not helpful feedback on a FAQ article                                |
| UC-SUP-031 | Create Ticket          | Customer       | Create a support ticket with subject, message, and optional category/order/priority |
| UC-SUP-032 | Get My Tickets         | Customer       | Retrieve the authenticated customer's own support tickets                           |
| UC-SUP-033 | Get My Ticket          | Customer       | Retrieve a specific ticket belonging to the customer                                |
| UC-SUP-034 | Add Customer Message   | Customer       | Add a customer reply to an existing ticket                                          |
| UC-SUP-035 | Submit Ticket Feedback | Customer       | Submit a rating and optional comment for a resolved ticket                          |
| UC-SUP-036 | Create Stock Alert     | Customer       | Create a stock alert to be notified when an out-of-stock product is back            |
| UC-SUP-037 | Get My Stock Alerts    | Customer       | Retrieve the customer's own stock alerts                                            |
| UC-SUP-038 | Cancel Stock Alert     | Customer       | Cancel an existing stock alert                                                      |
| UC-SUP-039 | Create Price Alert     | Customer       | Create a price alert to be notified when a product's price drops to a target        |
| UC-SUP-040 | Get My Price Alerts    | Customer       | Retrieve the customer's own price alerts                                            |
| UC-SUP-041 | Cancel Price Alert     | Customer       | Cancel an existing price alert                                                      |

## Events Emitted

| Event                   | Trigger               | Payload                      |
| ----------------------- | --------------------- | ---------------------------- |
| `ticket.created`        | Ticket created        | ticketId, customerId         |
| `ticket.assigned`       | Ticket assigned       | ticketId, agentId            |
| `ticket.replied`        | Agent replied         | ticketId, messageId          |
| `ticket.resolved`       | Ticket resolved       | ticketId                     |
| `ticket.closed`         | Ticket closed         | ticketId                     |
| `alert.stock.created`   | Stock alert created   | alertId, productId           |
| `alert.stock.triggered` | Product back in stock | alertId, productId           |
| `alert.price.created`   | Price alert created   | alertId, productId           |
| `alert.price.triggered` | Price dropped         | alertId, productId, newPrice |

---

## Integration Test Coverage

| Use Case                 | Test File                 | Status |
| ------------------------ | ------------------------- | ------ |
| UC-SUP-001 to UC-SUP-004 | `support/support.test.ts` | 🟡     |
| UC-SUP-005 to UC-SUP-012 | `support/support.test.ts` | ✅     |
| UC-SUP-013 to UC-SUP-022 | `support/support.test.ts` | ✅     |
| UC-SUP-023 to UC-SUP-026 | `support/support.test.ts` | ✅     |
| UC-SUP-027 to UC-SUP-041 | `support/support.test.ts` | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                       | Controller                                | Description |
| ------ | ---------------------------------------------- | ----------------------------------------- | ----------- |
| GET    | `/admin/support`                               | `asyncHandler(supportDashboard)`          | —           |
| GET    | `/admin/support/faqs`                          | `asyncHandler(listFaqs)`                  | —           |
| POST   | `/admin/support/faqs`                          | `asyncHandler(createFaq)`                 | —           |
| PUT    | `/admin/support/faqs/:faqId`                   | `asyncHandler(updateFaq)`                 | —           |
| DELETE | `/admin/support/faqs/:faqId`                   | `asyncHandler(deleteFaq)`                 | —           |
| GET    | `/admin/support/tickets`                       | `asyncHandler(listSupportTickets)`        | —           |
| GET    | `/admin/support/tickets/:ticketId`             | `asyncHandler(viewSupportTicket)`         | —           |
| POST   | `/admin/support/tickets/:ticketId/status`      | `asyncHandler(updateTicketStatus)`        | —           |
| GET    | `/business/support/agents`                     | `asyncHandler(getAgents)`                 | —           |
| POST   | `/business/support/agents`                     | `asyncHandler(createAgent)`               | —           |
| GET    | `/business/support/agents/:id`                 | `asyncHandler(getAgent)`                  | —           |
| PUT    | `/business/support/agents/:id`                 | `asyncHandler(updateAgent)`               | —           |
| GET    | `/business/support/alerts/price`               | `asyncHandler(getPriceAlerts)`            | —           |
| POST   | `/business/support/alerts/price/notify`        | `requirePermission('support', 'update')`  | —           |
| GET    | `/business/support/alerts/stock`               | `asyncHandler(getStockAlerts)`            | —           |
| POST   | `/business/support/alerts/stock/notify`        | `requirePermission('support', 'update')`  | —           |
| GET    | `/business/support/faq/articles`               | `asyncHandler(getFaqArticles)`            | —           |
| POST   | `/business/support/faq/articles`               | `asyncHandler(createFaqArticle)`          | —           |
| GET    | `/business/support/faq/articles/:id`           | `asyncHandler(getFaqArticle)`             | —           |
| PUT    | `/business/support/faq/articles/:id`           | `asyncHandler(updateFaqArticle)`          | —           |
| DELETE | `/business/support/faq/articles/:id`           | `asyncHandler(deleteFaqArticle)`          | —           |
| POST   | `/business/support/faq/articles/:id/publish`   | `requirePermission('support', 'publish')` | —           |
| POST   | `/business/support/faq/articles/:id/unpublish` | `requirePermission('support', 'publish')` | —           |
| GET    | `/business/support/faq/categories`             | `asyncHandler(getFaqCategories)`          | —           |
| POST   | `/business/support/faq/categories`             | `asyncHandler(createFaqCategory)`         | —           |
| GET    | `/business/support/faq/categories/:id`         | `asyncHandler(getFaqCategory)`            | —           |
| PUT    | `/business/support/faq/categories/:id`         | `asyncHandler(updateFaqCategory)`         | —           |
| DELETE | `/business/support/faq/categories/:id`         | `asyncHandler(deleteFaqCategory)`         | —           |
| GET    | `/business/support/tickets`                    | `asyncHandler(getTickets)`                | —           |
| GET    | `/business/support/tickets/:id`                | `asyncHandler(getTicket)`                 | —           |
| PUT    | `/business/support/tickets/:id`                | `asyncHandler(updateTicket)`              | —           |
| POST   | `/business/support/tickets/:id/assign`         | `requirePermission('support', 'update')`  | —           |
| POST   | `/business/support/tickets/:id/close`          | `requirePermission('support', 'update')`  | —           |
| POST   | `/business/support/tickets/:id/escalate`       | `asyncHandler(escalateTicket)`            | —           |
| POST   | `/business/support/tickets/:id/messages`       | `asyncHandler(addAgentMessage)`           | —           |
| POST   | `/business/support/tickets/:id/resolve`        | `asyncHandler(resolveTicket)`             | —           |
| POST   | `/customer/support/alerts/price`               | `isCustomerLoggedIn`                      | —           |
| GET    | `/customer/support/alerts/price/mine`          | `isCustomerLoggedIn`                      | —           |
| DELETE | `/customer/support/alerts/price/mine/:id`      | `isCustomerLoggedIn`                      | —           |
| POST   | `/customer/support/alerts/stock`               | `isCustomerLoggedIn`                      | —           |
| GET    | `/customer/support/alerts/stock/mine`          | `isCustomerLoggedIn`                      | —           |
| DELETE | `/customer/support/alerts/stock/mine/:id`      | `isCustomerLoggedIn`                      | —           |
| POST   | `/customer/support/faq/articles/:id/feedback`  | `asyncHandler(submitFaqFeedback)`         | —           |
| GET    | `/customer/support/faq/articles/:slug`         | `asyncHandler(getFaqArticleBySlug)`       | —           |
| GET    | `/customer/support/faq/articles/popular`       | `asyncHandler(getPopularFaqArticles)`     | —           |
| GET    | `/customer/support/faq/categories`             | `asyncHandler(getFaqCategories)`          | —           |
| GET    | `/customer/support/faq/categories/:slug`       | `asyncHandler(getFaqCategoryBySlug)`      | —           |
| GET    | `/customer/support/faq/categories/featured`    | `asyncHandler(getFeaturedFaqCategories)`  | —           |
| GET    | `/customer/support/faq/search`                 | `asyncHandler(searchFaq)`                 | —           |
| POST   | `/customer/support/tickets`                    | `isCustomerLoggedIn`                      | —           |
| GET    | `/customer/support/tickets/mine`               | `isCustomerLoggedIn`                      | —           |
| GET    | `/customer/support/tickets/mine/:id`           | `isCustomerLoggedIn`                      | —           |
| POST   | `/customer/support/tickets/mine/:id/feedback`  | `isCustomerLoggedIn`                      | —           |
| POST   | `/customer/support/tickets/mine/:id/messages`  | `isCustomerLoggedIn`                      | —           |

<!-- GENERATED:ENDPOINTS:END -->
