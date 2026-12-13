/**
 * Admin route manifest — derived from docs/generated/route-index.md so the
 * sweep stays in sync with the registered routes (yarn docs:check enforces
 * freshness).
 *
 * `paramlessGetRoutes` covers routes with no path params. `paramGetRoutes`
 * substitutes seeded UUIDs (snapshot seeds are deterministic) for the
 * highest-value detail pages.
 */

import * as fs from 'fs';
import * as path from 'path';

const ROUTE_INDEX = path.resolve(__dirname, '../../../docs/generated/route-index.md');

const adminSectionRows = (): string[] => {
  const md = fs.readFileSync(ROUTE_INDEX, 'utf8');
  const start = md.indexOf('## /admin');
  const end = md.indexOf('## /business');
  return md
    .slice(start, end)
    .split('\n')
    .filter(line => line.includes('badge badge-get'));
};

const routePath = (row: string): string | null => {
  const m = row.match(/`(\/admin[^`]*)`/);
  return m ? m[1] : null;
};

/** All GET /admin/* routes without path parameters (deduped — some routes register twice). */
export const paramlessGetRoutes = (): string[] =>
  [
    ...new Set(
      adminSectionRows()
        .map(routePath)
        .filter((p): p is string => p !== null && !p.includes(':')),
    ),
  ];

/**
 * GET routes with params, with seeded IDs substituted. Keys are the literal
 * route path; params are filled left-to-right from the provided values.
 * Seed UUIDs match the snapshot seeds (deterministic 00000000-0000-7000-8000-*
 * space used by tests/integration).
 */
const SEEDED = {
  orderId: '00000000-0000-0000-0000-000000000200',
  productId: '00000000-0000-0000-0000-000000000001',
  fulfillmentId: '00000000-0000-0000-0000-000000000210',
  customerId: '00000000-0000-0000-0000-000000001001',
  basketId: '00000000-0000-0000-0000-000000002001',
  pageId: '00000000-0000-0000-0000-000000005002',
  blockId: '00000000-0000-0000-0000-000000005003',
  batchId: '00000000-0000-0000-0000-000000000101',
  templateId: '00000000-0000-0000-0000-000000000103',
  configId: '00000000-0000-0000-0000-000000000001',
  priceListId: '00000000-0000-0000-0000-000000000010',
  pricingRuleId: '00000000-0000-0000-0000-000000000020',
  gatewayId: '00000000-0000-0000-0000-000000008100',
  storeId: '20000000-0000-0000-0000-000000000001',
  brandId: '31000000-0000-0000-0000-000000000001',
  collectionId: 'd0000000-0000-0000-0000-000000000001',
  categoryId: '01a26acc-38cd-7c42-8a76-b18fd4635dd8',
  currencyId: '01a26acc-38ba-70e7-a526-40bf6f2b5c99',
  inventoryLevelId: '01a26acc-3983-7ff7-a6e7-91bb68e445af',
  organizationId: '01911000-0000-7000-8000-000000000001',
  promotionId: '01935f00-0000-7000-8000-000000000001',
  couponId: '01935f00-0000-7000-8000-000000000010',
  giftCardId: '01935f00-0000-7000-8000-000000000030',
  giftCardCode: 'GIFT-TEST-0001',
  methodId: '01936001-0000-7000-8000-000000000001',
  zoneId: '01936002-0000-7000-8000-000000000001',
  rateId: '01936003-0000-7000-8000-000000000001',
  planId: '01937001-0000-7000-8000-000000000001',
  subscriptionId: '01937002-0000-7000-8000-000000000001',
  supplierId: '01938000-0000-7000-8000-000000000001',
  requestId: '01939000-0000-7000-8000-000000000001',
  ticketId: '01939001-0000-7000-8000-000000000001',
  warehouseId: '0193b000-0000-7000-8000-000000000001',
  returnId: '0193c000-0000-7000-8000-000000000001',
  rewardId: '0193c010-0000-7000-8000-000000000001',
  draftId: '0193d000-0000-7000-8000-000000000001',
  themeId: '0193e000-0000-7000-8000-000000000001',
  membershipPlanId: '0193f000-0000-7000-8000-000000000001',
  importJobId: '01940000-0000-7000-8000-000000000001',
  mediaId: '01942006-0000-7000-8000-000000000001',
  vendorId: '01943000-0000-7000-8000-000000000001',
  payoutId: '01943001-0000-7000-8000-000000000001',
  companyId: '01945000-0000-7000-8000-000000000001',
  quoteId: '01945002-0000-7000-8000-000000000001',
  integrationId: '00000000-0000-0000-0000-000000007001',
  // Rows provisioned by tests/e2e/provision.ts (tables empty in the snapshot).
  logId: '00000000-0000-0000-0000-000000009001',
  ruleId: '00000000-0000-0000-0000-000000009002',
  regionId: '00000000-0000-0000-0000-000000009003',
  languageId: '00000000-0000-0000-0000-000000009004',
  marketId: '00000000-0000-0000-0000-000000009005',
  commissionRuleId: '00000000-0000-0000-0000-000000009006',
  disputeId: '00000000-0000-0000-0000-000000009007',
  reportId: '00000000-0000-0000-0000-000000009008',
  scheduleId: '00000000-0000-0000-0000-000000009009',
  segmentId: '00000000-0000-0000-0000-000000009010',
  surchargeId: '00000000-0000-0000-0000-000000009012',
  dispatchId: '00000000-0000-0000-0000-000000009013',
  webhookEndpointId: '00000000-0000-0000-0000-000000009014',
  userId: '00000000-0000-0000-0000-000000009900',
} as const;

const PARAM_ROUTES: Record<string, string[]> = {
  '/admin/analytics/customers/:segmentId': [SEEDED.segmentId],
  '/admin/audit/:logId': [SEEDED.logId],
  '/admin/automation/:ruleId': [SEEDED.ruleId],
  '/admin/automation/:ruleId/edit': [SEEDED.ruleId],
  '/admin/b2b/companies/:companyId': [SEEDED.companyId],
  '/admin/b2b/companies/:companyId/edit': [SEEDED.companyId],
  '/admin/b2b/quotes/:quoteId': [SEEDED.quoteId],
  '/admin/baskets/abandoned/:basketId': [SEEDED.basketId],
  '/admin/catalog/brands/:brandId': [SEEDED.brandId],
  '/admin/catalog/brands/:brandId/edit': [SEEDED.brandId],
  '/admin/catalog/categories/:categoryId': [SEEDED.categoryId],
  '/admin/catalog/categories/:categoryId/edit': [SEEDED.categoryId],
  '/admin/catalog/collections/:collectionId': [SEEDED.collectionId],
  '/admin/catalog/collections/:collectionId/edit': [SEEDED.collectionId],
  '/admin/catalog/pricing/lists/:listId': [SEEDED.priceListId],
  '/admin/catalog/pricing/lists/:listId/edit': [SEEDED.priceListId],
  '/admin/catalog/pricing/rules/:ruleId': [SEEDED.pricingRuleId],
  '/admin/catalog/pricing/rules/:ruleId/edit': [SEEDED.pricingRuleId],
  '/admin/configuration/:configId': [SEEDED.configId],
  '/admin/configuration/:configId/edit': [SEEDED.configId],
  '/admin/content/blocks/:blockId/edit': [SEEDED.blockId],
  '/admin/content/media/:mediaId': [SEEDED.mediaId],
  '/admin/content/media/:mediaId/edit': [SEEDED.mediaId],
  '/admin/content/pages/:pageId': [SEEDED.pageId],
  '/admin/content/pages/:pageId/edit': [SEEDED.pageId],
  '/admin/customers/:customerId': [SEEDED.customerId],
  '/admin/customers/:customerId/addresses': [SEEDED.customerId],
  '/admin/customers/:customerId/edit': [SEEDED.customerId],
  '/admin/dispatches/:dispatchId': [SEEDED.dispatchId],
  '/admin/fulfillments/:fulfillmentId': [SEEDED.fulfillmentId],
  '/admin/gdpr/requests/:requestId': [SEEDED.requestId],
  '/admin/integrations/:integrationId': [SEEDED.integrationId],
  '/admin/inventory/:inventoryLevelId/history': [SEEDED.inventoryLevelId],
  '/admin/loyalty/customers/:customerId': [SEEDED.customerId],
  '/admin/loyalty/rewards/:rewardId': [SEEDED.rewardId],
  '/admin/loyalty/rewards/:rewardId/edit': [SEEDED.rewardId],
  '/admin/marketplace/commissions/:ruleId': [SEEDED.commissionRuleId],
  '/admin/marketplace/payouts/:payoutId': [SEEDED.payoutId],
  '/admin/marketplace/vendors/:vendorId': [SEEDED.vendorId],
  '/admin/marketplace/vendors/:vendorId/edit': [SEEDED.vendorId],
  '/admin/markets/:marketId': [SEEDED.marketId],
  '/admin/markets/:marketId/edit': [SEEDED.marketId],
  '/admin/membership/plans/:planId': [SEEDED.membershipPlanId],
  '/admin/membership/plans/:planId/edit': [SEEDED.membershipPlanId],
  '/admin/migration/:importJobId': [SEEDED.importJobId],
  '/admin/migration/:importJobId/errors': [SEEDED.importJobId],
  '/admin/migration/:importJobId/mappings': [SEEDED.importJobId],
  '/admin/notifications/batches/:batchId': [SEEDED.batchId],
  '/admin/notifications/templates/:templateId': [SEEDED.templateId],
  '/admin/notifications/templates/:templateId/edit': [SEEDED.templateId],
  '/admin/notifications/templates/:templateId/translations': [SEEDED.templateId],
  '/admin/operations/organizations/:organizationId': [SEEDED.organizationId],
  '/admin/operations/organizations/:organizationId/edit': [SEEDED.organizationId],
  '/admin/orders/:orderId': [SEEDED.orderId],
  '/admin/orders/:orderId/notes': [SEEDED.orderId],
  '/admin/orders/:orderId/packages': [SEEDED.orderId],
  '/admin/orders/:orderId/refund': [SEEDED.orderId],
  '/admin/orders/:orderId/refunds': [SEEDED.orderId],
  '/admin/organizations/:organizationId': [SEEDED.organizationId],
  '/admin/organizations/:organizationId/edit': [SEEDED.organizationId],
  '/admin/page-builder/:draftId': [SEEDED.draftId],
  '/admin/page-builder/:draftId/preview': [SEEDED.draftId],
  '/admin/payments/disputes/:disputeId': [SEEDED.disputeId],
  '/admin/payments/gateways/:gatewayId': [SEEDED.gatewayId],
  '/admin/payments/gateways/:gatewayId/edit': [SEEDED.gatewayId],
  '/admin/payments/reports/:reportId': [SEEDED.reportId],
  '/admin/products/:productId': [SEEDED.productId],
  '/admin/products/:productId/edit': [SEEDED.productId],
  '/admin/products/:productId/prices': [SEEDED.productId],
  '/admin/products/:productId/qa': [SEEDED.productId],
  '/admin/products/:productId/recommendations/suggestions': [SEEDED.productId],
  '/admin/products/:productId/reviews/media': [SEEDED.productId],
  '/admin/products/categories/:categoryId/edit': [SEEDED.categoryId],
  '/admin/promotions/:promotionId': [SEEDED.promotionId],
  '/admin/promotions/:promotionId/edit': [SEEDED.promotionId],
  '/admin/promotions/coupons/:couponId': [SEEDED.couponId],
  '/admin/promotions/coupons/:couponId/edit': [SEEDED.couponId],
  '/admin/promotions/gift-cards/:giftCardId': [SEEDED.giftCardId],
  '/admin/promotions/gift-cards/:giftCardId/edit': [SEEDED.giftCardId],
  '/admin/promotions/gift-cards/balance/:code': [SEEDED.giftCardCode],
  '/admin/reporting/schedules/:scheduleId': [SEEDED.scheduleId],
  '/admin/reporting/schedules/:scheduleId/edit': [SEEDED.scheduleId],
  '/admin/returns/:returnId': [SEEDED.returnId],
  '/admin/segments/:segmentId': [SEEDED.segmentId],
  '/admin/segments/:segmentId/edit': [SEEDED.segmentId],
  '/admin/segments/:segmentId/members': [SEEDED.segmentId],
  '/admin/settings/localization/currencies/:currencyId/edit': [SEEDED.currencyId],
  '/admin/settings/localization/languages/:languageId/edit': [SEEDED.languageId],
  '/admin/settings/localization/regions/:regionId/edit': [SEEDED.regionId],
  '/admin/shipping/methods/:methodId': [SEEDED.methodId],
  '/admin/shipping/methods/:methodId/edit': [SEEDED.methodId],
  '/admin/shipping/rates/:rateId': [SEEDED.rateId],
  '/admin/shipping/rates/:rateId/edit': [SEEDED.rateId],
  '/admin/shipping/surcharges/:surchargeId': [SEEDED.surchargeId],
  '/admin/shipping/surcharges/:surchargeId/edit': [SEEDED.surchargeId],
  '/admin/shipping/zones/:zoneId': [SEEDED.zoneId],
  '/admin/shipping/zones/:zoneId/edit': [SEEDED.zoneId],
  '/admin/stores/:storeId': [SEEDED.storeId],
  '/admin/stores/:storeId/assortment': [SEEDED.storeId],
  '/admin/stores/:storeId/edit': [SEEDED.storeId],
  '/admin/stores/:storeId/users': [SEEDED.storeId],
  '/admin/subscription/plans/:planId': [SEEDED.planId],
  '/admin/subscription/plans/:planId/edit': [SEEDED.planId],
  '/admin/subscription/subscriptions/:subscriptionId': [SEEDED.subscriptionId],
  '/admin/suppliers/:supplierId': [SEEDED.supplierId],
  '/admin/suppliers/:supplierId/edit': [SEEDED.supplierId],
  '/admin/support/tickets/:ticketId': [SEEDED.ticketId],
  '/admin/themes/:themeId': [SEEDED.themeId],
  '/admin/themes/:themeId/preview': [SEEDED.themeId],
  '/admin/tracking/:storeId': [SEEDED.storeId],
  '/admin/tracking/:storeId/edit': [SEEDED.storeId],
  '/admin/users/:userId': [SEEDED.userId],
  '/admin/warehouses/:warehouseId': [SEEDED.warehouseId],
  '/admin/warehouses/:warehouseId/edit': [SEEDED.warehouseId],
  '/admin/webhooks/:webhookEndpointId': [SEEDED.webhookEndpointId],
  '/admin/webhooks/:webhookEndpointId/deliveries': [SEEDED.webhookEndpointId],
  '/admin/webhooks/:webhookEndpointId/edit': [SEEDED.webhookEndpointId],
};

const fill = (template: string, values: string[]): string => {
  let i = 0;
  return template.replace(/:[^/]+/g, () => values[i++] ?? '00000000-0000-0000-0000-000000000000');
};

export const paramGetRoutes = (): string[] =>
  Object.entries(PARAM_ROUTES).map(([tpl, values]) => fill(tpl, values));
