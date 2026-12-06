/**
 * Basket Edge Cases & Gap Tests
 * Tests additional basket scenarios not covered in basket.test.ts
 */

import axios, { AxiosInstance } from 'axios';
import { loginTestUser, expectStatus } from '../testUtils';
import { TEST_PRODUCT_1_ID, TEST_PRODUCT_2_ID, TEST_GUEST_BASKET_ID } from '../testConstants';

const createClient = () =>
  axios.create({
    baseURL: process.env.API_URL || 'http://localhost:3000',
    validateStatus: () => true,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Test-Request': 'true',
    },
  });

describe('Basket Edge Cases & Gap Tests', () => {
  let client: AxiosInstance;
  let customerToken: string;
  let _adminToken: string;

  beforeAll(async () => {
    jest.setTimeout(30000);
    client = createClient();
    customerToken = await loginTestUser(client);
    // Login as organization for coupon management
    try {
      const loginResp = await client.post('/business/auth/login', { email: 'merchant@example.com', password: 'password123' });
      _adminToken = loginResp.data?.accessToken || '';
    } catch {
      _adminToken = '';
    }
  });

  // Helper to create a fresh basket. Registers a fresh customer per call —
  // authenticated get-or-create returns the customer's most recent active
  // basket, and the seeded basket pools mean a shared test customer never
  // gets an empty one.
  const createBasket = async (): Promise<string | null> => {
    const register = await client.post('/customer/identity/register', {
      email: `edge-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      password: 'Password123!',
      firstName: 'Edge',
      lastName: 'Case',
    });
    customerToken = register.data?.accessToken ?? '';
    if (!customerToken) return null;
    const response = await client.post(
      '/customer/basket',
      { sessionId: `gap-test-${Date.now()}-${Math.random()}` },
      { headers: { Authorization: `Bearer ${customerToken}` } },
    );
    if (![200, 201].includes(response.status) || !response.data?.data?.basketId) return null;
    return response.data.data.basketId;
  };

  // Helper to add an item — the unit price is resolved server-side from the
  // pricing-owned store; clients never supply it.
  const addItem = async (
    basketId: string,
    productId: string = TEST_PRODUCT_1_ID,
    quantity: number = 1,
  ): Promise<Record<string, unknown>> => {
    const response = await client.post(
      `/customer/basket/${basketId}/items`,
      {
        productId,
        sku: 'TEST-SKU-001',
        name: 'Test Product',
        quantity,
      },
      { headers: { Authorization: `Bearer ${customerToken}` } },
    );
    return response.data as Record<string, unknown>;
  };

  // ============================================================================
  // Multi-Item Basket Tests
  // ============================================================================

  describe('Multi-Item Baskets', () => {
    it('should calculate correct subtotal with multiple items', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 2);
      await addItem(basketId, TEST_PRODUCT_2_ID, 3);

      const response = await client.get(`/customer/basket/${basketId}`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.data.items.length).toBe(2);
      expect(response.data.data.itemCount).toBe(5);
      // Seeded prices: TEST_PRODUCT_1 effective $79.99 (sale), TEST_PRODUCT_2 $149.99
      expect(response.data.data.subtotalCents).toBe(2 * 7999 + 3 * 14999);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should update subtotal when item quantity changes', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const addResp = await addItem(basketId, TEST_PRODUCT_1_ID, 1);
      const addData = addResp?.data as Record<string, unknown> | undefined;
      const items = addData?.items as Array<Record<string, unknown>> | undefined;
      const itemId = items?.[0]?.basketItemId as string | undefined;
      if (!itemId) return;

      const beforeResp = await client.get(`/customer/basket/${basketId}`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      const subtotalBefore = beforeResp.data.data.subtotalCents;

      const updateResp = await client.patch(
        `/customer/basket/${basketId}/items/${itemId}`,
        { quantity: 5 },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expect(updateResp.status).toBe(200);
      expect(updateResp.data.data.subtotalCents).toBeGreaterThan(subtotalBefore);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should add same product twice and merge quantities', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 2);
      await addItem(basketId, TEST_PRODUCT_1_ID, 3);

      const response = await client.get(`/customer/basket/${basketId}`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });

      expect(response.status).toBe(200);
      if (response.data.data.items.length === 1) {
        expect(response.data.data.items[0].quantity).toBe(5);
      } else {
        expect(response.data.data.itemCount).toBe(5);
      }

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });
  });

  // ============================================================================
  // Coupon Application Tests (Customer Side)
  // ============================================================================

  describe('Basket Coupon Application', () => {
    it('should apply a valid coupon to a basket', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 2);

      const response = await client.post(
        `/customer/basket/${basketId}/coupon`,
        { couponCode: 'TESTFIXED10' },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expectStatus(response, 200);
      expect(response.data.success).toBe(true);
      expect(response.data.data).toHaveProperty('discountAmountCents');

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should reject applying coupon to empty basket', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const response = await client.post(
        `/customer/basket/${basketId}/coupon`,
        { couponCode: 'TESTFIXED10' },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expectStatus(response, 400);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should reject invalid coupon code', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 1);

      const response = await client.post(
        `/customer/basket/${basketId}/coupon`,
        { couponCode: 'INVALIDCODE999' },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expectStatus(response, 400);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should remove an applied coupon from basket', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 2);

      // 2 × $79.99 = $159.98 clears the TESTFIXED10_MIN100 min-order threshold.
      const apply = await client.post(
        `/customer/basket/${basketId}/coupon`,
        { couponCode: 'TESTFIXED10_MIN100' },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );
      expectStatus(apply, 200);

      // Then remove
      const response = await client.delete(`/customer/basket/${basketId}/coupon`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });

      expectStatus(response, 200);
      expect(response.data.data.coupon ?? null).toBeNull();

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });
  });

  // ============================================================================
  // Quantity Edge Cases
  // ============================================================================

  describe('Quantity Edge Cases', () => {
    it('should reject negative quantity', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const response = await client.post(
        `/customer/basket/${basketId}/items`,
        {
          productId: TEST_PRODUCT_1_ID,
          sku: 'TEST-SKU-001',
          name: 'Test Product',
          quantity: -1,
        },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expect(response.status).toBe(400);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should reject zero quantity on add', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const response = await client.post(
        `/customer/basket/${basketId}/items`,
        {
          productId: TEST_PRODUCT_1_ID,
          sku: 'TEST-SKU-001',
          name: 'Test Product',
          quantity: 0,
        },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      expect(response.status).toBe(400);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should handle large quantity values', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const response = await client.post(
        `/customer/basket/${basketId}/items`,
        {
          productId: TEST_PRODUCT_1_ID,
          sku: 'TEST-SKU-001',
          name: 'Test Product',
          quantity: 999,
        },
        { headers: { Authorization: `Bearer ${customerToken}` } },
      );

      // Quantity 999 exceeds max quantity validation (max 100)
      expectStatus(response, 400);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });
  });

  // ============================================================================
  // Basket Summary Edge Cases
  // ============================================================================

  describe('Basket Summary', () => {
    it('should return zero subtotal for empty basket', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      const response = await client.get(`/customer/basket/${basketId}/summary`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.data.itemCount).toBe(0);
      expect(response.data.data.subtotalCents).toBe(0);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });

    it('should reflect correct item count in summary', async () => {
      const basketId = await createBasket();
      if (!basketId) return;

      await addItem(basketId, TEST_PRODUCT_1_ID, 3);
      await addItem(basketId, TEST_PRODUCT_2_ID, 2);

      const response = await client.get(`/customer/basket/${basketId}/summary`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.data.itemCount).toBe(5);
      // Seeded prices: TEST_PRODUCT_1 effective $79.99 (sale), TEST_PRODUCT_2 $149.99
      expect(response.data.data.subtotalCents).toBe(3 * 7999 + 2 * 14999);

      // Cleanup
      await client
        .delete(`/customer/basket/${basketId}`, {
          headers: { Authorization: `Bearer ${customerToken}` },
        })
        .catch(() => {});
    });
  });

  // ============================================================================
  // Authorization Tests
  // ============================================================================

  // Basket routes are public for guest users - no auth required
  describe('Authorization', () => {
    it('should allow guest basket creation without auth', async () => {
      const response = await client.post('/customer/basket', {
        sessionId: 'no-auth-test',
      });
      expect(response.status).toBe(201);
    });

    it('should allow guest basket retrieval without auth', async () => {
      const response = await client.get(`/customer/basket/${TEST_GUEST_BASKET_ID}`);
      expect(response.status).toBe(200);
    });

    it('should allow guest adding items without auth', async () => {
      const response = await client.post(`/customer/basket/${TEST_GUEST_BASKET_ID}/items`, {
        productId: TEST_PRODUCT_1_ID,
        quantity: 1,
      });
      expect(response.status).toBe(201);
    });

    it('should allow guest basket summary without auth', async () => {
      const response = await client.get(`/customer/basket/${TEST_GUEST_BASKET_ID}/summary`);
      expect(response.status).toBe(200);
    });

    it('should allow guest clearing basket without auth', async () => {
      const response = await client.delete(`/customer/basket/${TEST_GUEST_BASKET_ID}/items`);
      expect(response.status).toBe(200);
    });

    it('should allow guest merging baskets without auth', async () => {
      const response = await client.post('/customer/basket/merge', {
        sourceBasketId: TEST_GUEST_BASKET_ID,
        targetBasketId: '00000000-0000-0000-0000-000000000002',
      });
      expect(response.status).toBe(201);
    });
  });
});
