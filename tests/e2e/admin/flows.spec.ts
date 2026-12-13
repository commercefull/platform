import { expect, test } from '@playwright/test';

/**
 * Happy-path mutation flows — one create (or action) per admin module.
 *
 * Each flow loads the create form (proving the GET works), extracts the CSRF
 * token, and submits the same fields the controller expects — mirroring what a
 * real browser form would post. A 302 to a success URL (or a 200 JSON success)
 * proves the module's create path works end to end.
 *
 * Payloads must stay in sync with each controller's expected body fields.
 */

const BASE = 'http://localhost:3100';

interface Flow {
  module: string;
  formPath: string; // GET form to load first (empty string = action-only flow)
  postPath: string;
  fields: Record<string, string>;
}

const RUN = `e2e${Date.now()}`;

const FLOWS: Flow[] = [
  {
    module: 'automation',
    formPath: '/admin/automation/create',
    postPath: '/admin/automation',
    fields: {
      name: `E2E Rule ${RUN}`,
      triggerType: 'event',
      eventName: 'order.created',
      conditions: '[]',
      actions: '[{"type":"send_notification","config":{}}]',
      conditionMatchMode: 'all',
    },
  },
  {
    module: 'b2b companies',
    formPath: '/admin/b2b/companies/create',
    postPath: '/admin/b2b/companies',
    fields: { name: `E2E Co ${RUN}`, contactEmail: `co-${RUN}@example.com`, legalName: 'E2E Co Ltd' },
  },
  {
    module: 'catalog categories',
    formPath: '/admin/catalog/categories/create',
    postPath: '/admin/catalog/categories',
    fields: { name: `E2E Cat ${RUN}`, slug: `e2e-cat-${RUN}`, position: '0', isActive: 'true' },
  },
  {
    module: 'catalog collections',
    formPath: '/admin/catalog/collections/create',
    postPath: '/admin/catalog/collections',
    fields: { name: `E2E Coll ${RUN}`, slug: `e2e-coll-${RUN}` },
  },
  {
    module: 'catalog pricing rules',
    formPath: '/admin/catalog/pricing/rules/create',
    postPath: '/admin/catalog/pricing/rules',
    fields: { name: `E2E Rule ${RUN}`, ruleType: 'discount', target: 'products', value: '10', priority: '0', status: 'active' },
  },
  {
    module: 'content pages',
    formPath: '/admin/content/pages/create',
    postPath: '/admin/content/pages',
    fields: {
      title: `E2E Page ${RUN}`,
      slug: `e2e-page-${RUN}`,
      contentTypeId: '01a26acc-3919-7249-9576-d510c7327261',
      status: 'draft',
    },
  },
  {
    module: 'gdpr requests',
    formPath: '',
    postPath: '/admin/gdpr/requests',
    fields: { requestType: 'access', customerEmail: 'customer@example.com', customerName: 'E2E Cust', description: 'test' },
  },
  {
    module: 'integrations',
    formPath: '/admin/integrations/create',
    postPath: '/admin/integrations',
    fields: { name: `E2E Int ${RUN}`, provider: 'custom', description: 'x', webhookUrl: 'https://e2e.example/wh' },
  },
  {
    module: 'loyalty rewards',
    formPath: '/admin/loyalty/rewards/create',
    postPath: '/admin/loyalty/rewards',
    fields: { name: `E2E Reward ${RUN}`, description: 'x', pointsCost: '100', type: 'discount' },
  },
  {
    module: 'marketplace vendors',
    formPath: '/admin/marketplace/vendors/create',
    postPath: '/admin/marketplace/vendors',
    fields: { name: `E2E Vendor ${RUN}`, email: `v-${RUN}@e2e.example` },
  },
  {
    module: 'membership plans',
    formPath: '/admin/membership/plans/create',
    postPath: '/admin/membership/plans',
    fields: { name: `E2E Plan ${RUN}`, code: `e2ep-${RUN}`, billingCycle: 'monthly', priceCents: '999', currency: 'USD' },
  },
  {
    module: 'promotions coupons',
    formPath: '/admin/promotions/coupons/create',
    postPath: '/admin/promotions/coupons',
    fields: { code: `E2EC${RUN}`, name: `E2E Coupon ${RUN}`, type: 'percentage', value: '10' },
  },
  {
    module: 'promotions gift-cards',
    formPath: '/admin/promotions/gift-cards/create',
    postPath: '/admin/promotions/gift-cards',
    fields: { type: 'standard', initialBalanceCents: '5000', currency: 'USD' },
  },
  {
    module: 'reporting schedules',
    formPath: '/admin/reporting/schedules/create',
    postPath: '/admin/reporting/schedules',
    fields: { name: `E2E Sched ${RUN}`, reportType: 'sales', frequency: 'daily', format: 'pdf', recipients: 'a@b.c' },
  },
  {
    module: 'segments',
    formPath: '/admin/segments/create',
    postPath: '/admin/segments',
    fields: {
      name: `E2E Seg ${RUN}`,
      code: `e2eseg-${RUN}`,
      conditions: '[{"field":"lifetimeValueCents","operator":"gte","value":0}]',
    },
  },
  {
    module: 'shipping methods',
    formPath: '/admin/shipping/methods/create',
    postPath: '/admin/shipping/methods',
    fields: { name: `E2E Method ${RUN}`, code: `e2em-${RUN}`, domesticInternational: 'domestic' },
  },
  {
    module: 'warehouses',
    formPath: '/admin/warehouses/create',
    postPath: '/admin/warehouses',
    fields: {
      name: `E2E WH ${RUN}`,
      code: `e2ewh-${RUN}`,
      addressLine1: '1 Main St',
      city: 'X',
      state: 'Y',
      postalCode: '12345',
      country: 'US',
    },
  },
  {
    module: 'subscription plans',
    formPath: '/admin/subscription/plans/create',
    postPath: '/admin/subscription/plans',
    fields: {
      name: `E2E Plan ${RUN}`,
      subscriptionProductId: '01937000-0000-7000-8000-000000000001',
      price: '9.99',
      billingInterval: 'month',
      currency: 'USD',
    },
  },
  {
    module: 'notification templates',
    formPath: '/admin/notifications/templates/create',
    postPath: '/admin/notifications/templates',
    fields: {
      code: `e2e-tmpl-${RUN}`,
      name: `E2E Tmpl ${RUN}`,
      type: 'order_confirmation',
      supportedChannels: 'email',
      defaultChannel: 'email',
      subject: 'Hi',
      htmlTemplate: '<p>hi</p>',
      textTemplate: 'hi',
    },
  },
  {
    module: 'payment gateways',
    formPath: '/admin/payments/gateways/create',
    postPath: '/admin/payments/gateways',
    fields: { name: `E2E GW ${RUN}`, provider: 'stripe', supportedPaymentMethods: 'creditCard', isActive: 'true' },
  },
  {
    module: 'stores',
    formPath: '/admin/stores/create',
    postPath: '/admin/stores',
    fields: {
      name: `E2E Store ${RUN}`,
      slug: `e2e-store-${RUN}`,
      storeType: 'organization_store',
      organizationId: '01911000-0000-7000-8000-000000000001',
      addressLine1: '1 Main',
      city: 'X',
      state: 'Y',
      postalCode: '12345',
      country: 'US',
    },
  },
  {
    module: 'promotions',
    formPath: '/admin/promotions/create',
    postPath: '/admin/promotions',
    fields: { name: `E2E Promo ${RUN}`, code: `E2EP-${RUN}`, type: 'percentage', value: '10' },
  },
  {
    module: 'products',
    formPath: '/admin/products/create',
    postPath: '/admin/products',
    fields: {
      name: `E2E Prod ${RUN}`,
      sku: `E2E-P-${RUN}`,
      basePrice: '9.99',
      slug: `e2e-prod-${RUN}`,
      productTypeId: '01a26acc-38bf-72f6-9de2-fa14b2d068d1',
    },
  },
  {
    module: 'dispatches',
    formPath: '/admin/dispatches/create',
    postPath: '/admin/dispatches',
    fields: {
      fromStoreId: '20000000-0000-0000-0000-000000000001',
      toStoreId: '20000000-0000-0000-0000-000000000003',
      productId: '00000000-0000-0000-0000-000000000001',
      quantity: '1',
      productName: 'E2E P',
      sku: 'TEST-SKU-001',
    },
  },
  {
    module: 'returns',
    formPath: '/admin/returns/create',
    postPath: '/admin/returns',
    fields: {
      orderId: '00000000-0000-0000-0000-000000000200',
      customerId: '00000000-0000-0000-0000-000000001001',
      returnReason: 'defective',
      returnType: 'refund',
      items: '[{"orderItemId":"00000000-0000-0000-0000-000000000010","quantity":1,"returnReason":"damaged","condition":"new"}]',
    },
  },
  {
    module: 'markets',
    formPath: '/admin/markets/create',
    postPath: '/admin/markets',
    fields: {
      name: `E2E Market ${RUN}`,
      code: `e2em-${RUN}`,
      defaultCurrencyCode: 'USD',
      defaultLocaleCode: 'en-US',
      countryCodes: 'US',
      supportedCurrencyCodes: 'USD',
      supportedLocaleCodes: 'en-US',
    },
  },
  {
    module: 'users',
    formPath: '/admin/users/create',
    postPath: '/admin/users',
    fields: {
      email: `e2e-${RUN}@example.com`,
      password: 'password123',
      confirmPassword: 'password123',
      firstName: 'E',
      lastName: '2E',
      roleId: '91a32858-6b05-4fbd-a262-3a03bdb7282e',
    },
  },
  {
    module: 'support faqs',
    formPath: '',
    postPath: '/admin/support/faqs',
    fields: { question: `E2E Q ${RUN}`, answer: 'E2E A', category: 'general' },
  },
  {
    module: 'suppliers',
    formPath: '/admin/suppliers/create',
    postPath: '/admin/suppliers',
    fields: { name: `E2E Sup ${RUN}`, code: `e2esup-${RUN}`, email: 's@e2e.example' },
  },
  {
    module: 'tax classes',
    formPath: '',
    postPath: '/admin/tax/classes',
    fields: { name: `E2E Class ${RUN}`, code: `e2ecls-${RUN}` },
  },
  {
    module: 'tax zones',
    formPath: '',
    postPath: '/admin/tax/zones',
    fields: { name: `E2E Zone ${RUN}`, countries: '["US"]' },
  },
];

test.describe('admin module happy-path flows', () => {
  let csrf = '';

  test.beforeAll(async ({ request }) => {
    const res = await request.get(`${BASE}/admin`);
    const html = await res.text();
    csrf = /<meta name="csrf-token" content="([^"]+)"/.exec(html)?.[1] ?? '';
  });

  for (const flow of FLOWS) {
    test(`create via ${flow.module}`, async ({ request }) => {
      if (flow.formPath) {
        const form = await request.get(`${BASE}${flow.formPath}`);
        expect(form.status(), `GET ${flow.formPath}`).toBe(200);
      }

      const res = await request.post(`${BASE}${flow.postPath}`, {
        form: { _csrf: csrf, ...flow.fields },
        headers: { 'Sec-Fetch-Site': 'same-origin', Origin: BASE },
        maxRedirects: 0,
      });

      expect(
        [200, 201, 302, 303].includes(res.status()),
        `POST ${flow.postPath} → ${res.status()}`,
      ).toBeTruthy();

      if (res.status() === 302 || res.status() === 303) {
        const location = res.headers()['location'] ?? '';
        expect(location, `redirect target for ${flow.module}`).not.toContain('error=');
      } else {
        const body = await res.text();
        if (res.headers()['content-type']?.includes('json')) {
          expect(JSON.parse(body).success, `JSON response for ${flow.module}`).toBeTruthy();
        }
      }
    });
  }

  // Action flows against seeded entities
  test('order note add', async ({ request }) => {
    const res = await request.post(`${BASE}/admin/orders/00000000-0000-0000-0000-000000000200/notes`, {
      form: { _csrf: csrf, note: `e2e note ${RUN}` },
      headers: { 'Sec-Fetch-Site': 'same-origin', Origin: BASE },
      maxRedirects: 0,
    });
    expect([200, 302].includes(res.status()), `note → ${res.status()}`).toBeTruthy();
  });

  test('inventory adjust', async ({ request }) => {
    const res = await request.post(`${BASE}/admin/inventory/adjust`, {
      form: {
        _csrf: csrf,
        inventoryLevelId: '01a26acc-3983-7ff7-a6e7-91bb68e445af',
        adjustmentType: 'add',
        quantity: '1',
        reason: 'e2e',
      },
      headers: { 'Sec-Fetch-Site': 'same-origin', Origin: BASE },
      maxRedirects: 0,
    });
    expect([200, 302].includes(res.status()), `adjust → ${res.status()}`).toBeTruthy();
  });

  test('role create (json)', async ({ request }) => {
    const res = await request.post(`${BASE}/admin/roles`, {
      form: { _csrf: csrf, name: `E2E Role ${RUN}`, permissions: '["dashboard.view"]' },
      headers: { 'Sec-Fetch-Site': 'same-origin', Origin: BASE },
      maxRedirects: 0,
    });
    const body = await res.json();
    expect(body.success, `role create → ${res.status()}`).toBeTruthy();
  });
});
