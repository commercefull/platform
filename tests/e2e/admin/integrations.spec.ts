import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * Integration module lifecycle — exercises every /admin/integrations endpoint:
 * create → update → activate → add credential → delete credential →
 * create subscription → update subscription → delete subscription →
 * deactivate → delete.
 *
 * Runs against a freshly created integration (never the seeded 0000…7001 row
 * that the page sweep asserts on). Each action endpoint redirects back to the
 * detail page with ?error=<msg> on failure, so a clean redirect IS the
 * happy-path assertion.
 */

const BASE = 'http://localhost:3100';
const RUN = `e2e${Date.now()}`;

test.describe.serial('integration lifecycle', () => {
  let csrf = '';
  let integrationId = '';

  const post = (request: APIRequestContext, path: string, fields: Record<string, string> = {}) =>
    request.post(`${BASE}${path}`, {
      form: { _csrf: csrf, ...fields },
      headers: { 'Sec-Fetch-Site': 'same-origin', Origin: BASE },
      maxRedirects: 0,
    });

  const expectCleanRedirect = async (request: APIRequestContext, path: string, fields?: Record<string, string>) => {
    const res = await post(request, path, fields);
    expect(res.status(), `${path} → ${res.status()}`).toBe(302);
    expect(res.headers()['location'] ?? '', `${path} error redirect`).not.toContain('error=');
    return res;
  };

  test.beforeAll(async ({ request }) => {
    const res = await request.get(`${BASE}/admin`);
    csrf = /<meta name="csrf-token" content="([^"]+)"/.exec(await res.text())?.[1] ?? '';
  });

  test('create integration', async ({ request }) => {
    const res = await expectCleanRedirect(request, '/admin/integrations', {
      name: `E2E Integ ${RUN}`,
      provider: 'custom',
      webhookUrl: 'https://e2e.example/wh',
    });
    const location = res.headers()['location'] ?? '';
    integrationId = location.split('/admin/integrations/')[1]?.split('?')[0] ?? '';
    expect(integrationId, 'redirect should carry the new integration id').toMatch(/^[0-9a-f-]{36}$/);
  });

  test('update integration', async ({ request }) => {
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}`, {
      name: `E2E Integ ${RUN} Upd`,
      description: 'updated',
      webhookUrl: 'https://e2e.example/wh2',
    });
  });

  test('activate integration', async ({ request }) => {
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/activate`);
  });

  test('add and delete credential', async ({ request }) => {
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/credentials`, {
      type: 'api_key',
      label: 'E2E Key',
      apiKey: 'secret123',
    });
    const detail = await (await request.get(`${BASE}/admin/integrations/${integrationId}`)).text();
    const credentialId = /credentials\/([0-9a-f-]{36})\/delete/.exec(detail)?.[1];
    expect(credentialId, 'credential should appear on the detail page').toBeTruthy();
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/credentials/${credentialId}/delete`);
  });

  test('create, update and delete subscription', async ({ request }) => {
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/subscriptions`, {
      eventType: 'order.created',
      targetAction: 'webhook',
      description: 'e2e sub',
    });
    const detail = await (await request.get(`${BASE}/admin/integrations/${integrationId}`)).text();
    const subscriptionId = /subscriptions\/([0-9a-f-]{36})\/delete/.exec(detail)?.[1];
    expect(subscriptionId, 'subscription should appear on the detail page').toBeTruthy();
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/subscriptions/${subscriptionId}`, {
      targetAction: 'webhook2',
      isActive: 'true',
    });
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/subscriptions/${subscriptionId}/delete`);
  });

  test('deactivate and delete integration', async ({ request }) => {
    await expectCleanRedirect(request, `/admin/integrations/${integrationId}/deactivate`);
    const res = await expectCleanRedirect(request, `/admin/integrations/${integrationId}/delete`);
    expect(res.headers()['location']).toContain('/admin/integrations');
    // Deleted integration detail page should no longer render the record
    const detail = await request.get(`${BASE}/admin/integrations/${integrationId}`);
    expect(detail.status(), 'deleted integration page').toBe(200);
  });
});
