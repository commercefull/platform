/**
 * Media Download Integration Tests
 *
 * Covers the endpoint not exercised by mediaProcessing.test.ts:
 * - POST /business/media/download
 */

import type { AxiosInstance } from 'axios';
import { loginTestAdmin, expectStatus, createTestClient } from '../testUtils';
import { getTestServerUrl } from '../appClient';

describe('Media Download Tests', () => {
  let client: AxiosInstance;
  let adminToken: string;
  let apiUrl: string;

  const headers = () => ({ Authorization: `Bearer ${adminToken}` });

  beforeAll(async () => {
    client = createTestClient();
    adminToken = await loginTestAdmin(client);
    if (!adminToken) throw new Error('Failed to get admin token for Media tests');
    apiUrl = await getTestServerUrl();
  });

  it('rejects a download without a URL', async () => {
    const resp = await client.post('/business/media/download', {}, { headers: headers() });
    expectStatus(resp, 400);
  });

  it('downloads and stores a remote image', async () => {
    const resp = await client.post(
      '/business/media/download',
      {
        url: `${apiUrl}/images/storefront/hero-bag.jpg`,
        altText: 'Downloaded hero image',
        title: 'Hero Bag',
      },
      { headers: headers() },
    );
    expectStatus(resp, 200);
    expect(resp.data.success).toBe(true);
    expect(resp.data.data?.media).toBeDefined();
  });
});
