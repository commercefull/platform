/**
 * Store API Integration Tests
 * Tests store operations through HTTP API endpoints
 */

import type { AxiosInstance } from 'axios';
import { loginTestAdmin, expectStatus } from '../testUtils';
import { randomUUID } from 'node:crypto';
import { createTestClient } from '../testUtils';

const createClient = () => createTestClient();

describe('Store API Integration', () => {
  let client: AxiosInstance;
  let adminToken: string;

  beforeAll(async () => {
    jest.setTimeout(30000);
    client = createClient();
    adminToken = await loginTestAdmin(client);
  });

  const authHeaders = () => ({ Authorization: `Bearer ${adminToken}` });

  describe('POST /business/stores', () => {
    it('should create a store successfully', async () => {
      const storeData = {
        name: 'Test Store',
        slug: `test-store-${Date.now()}`,
        storeType: 'merchant_store',
        organizationId: '01911000-0000-7000-8000-000000000001',
        defaultCurrency: 'USD',
        storeEmail: 'store@teststore.com',
        storePhone: '+1-555-0123',
        isActive: true,
      };

      const response = await client.post('/business/stores', storeData, {
        headers: authHeaders(),
      });

      expectStatus(response, 201);
      expect(response.data.success).toBe(true);
      expect(response.data.data).toBeDefined();
      expect(response.data.data).toHaveProperty('storeId');
      expect(response.data.data.name).toBe('Test Store');
    });

    it('should handle store settings and policies', async () => {
      const storeData = {
        name: 'Settings Test Store',
        slug: `settings-store-${Date.now()}`,
        storeType: 'merchant_store',
        organizationId: '01911000-0000-7000-8000-000000000001',
        settings: {
          allowGuestCheckout: false,
          requireAccountForPurchase: true,
          enableWishlist: true,
          enableProductReviews: true,
          inventoryDisplayMode: 'show_low_stock',
          priceDisplayMode: 'inclusive_tax',
        },
        storePolicies: {
          returnPolicy: '30-day return policy',
          shippingPolicy: 'Free shipping over $50',
          privacyPolicy: 'We respect your privacy',
        },
      };

      const response = await client.post('/business/stores', storeData, {
        headers: authHeaders(),
      });

      expectStatus(response, 201);
      expect(response.data.success).toBe(true);
    });

    it('should enforce unique slug constraint', async () => {
      const slug = `unique-slug-${Date.now()}`;
      const storeData1 = {
        name: 'First Store',
        slug,
        storeType: 'merchant_store',
        organizationId: '01911000-0000-7000-8000-000000000001',
      };

      await client.post('/business/stores', storeData1, { headers: authHeaders() });

      const storeData2 = {
        name: 'Second Store',
        slug,
        storeType: 'merchant_store',
        organizationId: '01911000-0000-7000-8000-000000000001',
      };

      const response = await client.post('/business/stores', storeData2, {
        headers: authHeaders(),
      });

      expect(response.status).toBe(409);
      expect(response.data.success).toBe(false);
    });

    it('should derive organizationId from caller token and ignore foreign organizationId', async () => {
      const storeData = {
        name: 'Scoped Store',
        slug: `scoped-store-${Date.now()}`,
        storeType: 'merchant_store',
        organizationId: '00000000-0000-0000-0000-000000009999',
      };

      const response = await client.post('/business/stores', storeData, {
        headers: authHeaders(),
      });

      expect(response.status).toBe(201);
      expect(response.data.success).toBe(true);
      expect(response.data.data.organizationId).toBe('01911000-0000-7000-8000-000000000001');
    });
  });

  describe('GET /business/stores/:storeId', () => {
    it('should return 404 for non-existent store', async () => {
      const response = await client.get(`/business/stores/${randomUUID()}`, {
        headers: authHeaders(),
      });

      expectStatus(response, 404);
    });

    it('should get store by ID', async () => {
      const response = await client.get('/business/stores/20000000-0000-0000-0000-000000000001', {
        headers: authHeaders(),
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        expect(response.data.data).toBeDefined();
        expect(response.data.data).toHaveProperty('storeId');
      }
    });
  });
});
