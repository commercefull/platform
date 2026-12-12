import axios, { type AxiosInstance } from 'axios';
import { createInProcessClient } from './appClient';

// Global type for per-test-file database isolation
declare global {
  var __testDb: { testDatabaseName?: string } | undefined;
}

// Token cache to avoid repeated login calls
let cachedAdminToken: string | null = null;
let cachedCustomerToken: string | null = null;
let adminTokenCacheTime: number = 0;
let customerTokenCacheTime: number = 0;
const TOKEN_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Returns the X-Test-Database header for the current test file's isolated DB.
 * Use this when creating axios clients manually outside of createTestClient.
 */
const getTestDbHeaders = (): Record<string, string> => {
  const testDbName = global.__testDb?.testDatabaseName;
  return testDbName ? { 'X-Test-Database': testDbName } : {};
};

/**
 * Create a configured API client for testing.
 *
 * Default: an in-process supertest-backed client (TEST-01) — requests are
 * dispatched against `createApp()` in the same jest worker, so no server
 * needs to be running. Set `API_URL` to force the legacy axios-over-HTTP
 * client against a live server.
 */
export const createTestClient = (baseURL?: string): AxiosInstance => {
  const target = baseURL ?? process.env.API_URL;
  const commonHeaders = {
    ...getTestDbHeaders(),
    Accept: 'application/json',
    'X-Test-Request': 'true',
    Origin: 'http://localhost',
    'Sec-Fetch-Site': 'same-origin',
  };
  if (!target) {
    const client = createInProcessClient();
    client.defaults.headers.common = commonHeaders;
    return client;
  }
  return axios.create({
    baseURL: target,
    headers: commonHeaders,
    validateStatus: () => true,
  });
};

/**
 * Test authentication helper - logs in a test user and returns auth token
 * Uses caching to avoid repeated login calls
 */
export const loginTestUser = async (
  client: AxiosInstance,
  email: string = 'testcustomer@example.com',
  password: string = 'password123',
): Promise<string> => {
  // Return cached token if valid
  if (cachedCustomerToken && Date.now() - customerTokenCacheTime < TOKEN_CACHE_TTL) {
    return cachedCustomerToken;
  }

  try {
    const response = await client.post(
      '/customer/identity/login',
      {
        email,
        password,
      },
      {
        headers: { 'X-Test-Request': 'true' },
      },
    );

    if (response.status !== 200 || !response.data?.accessToken) {
      throw new Error(`Customer login failed: HTTP ${response.status} — no accessToken (check server is up and seed user ${email} exists)`);
    }

    cachedCustomerToken = response.data.accessToken;
    customerTokenCacheTime = Date.now();

    return response.data.accessToken;
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('Customer login failed')) throw error;
    throw new Error(`Customer login request failed: ${(error as Error).message} — is the app under test running?`, { cause: error });
  }
};

/**
 * Test authentication helper - logs in an admin/organization user and returns auth token
 * Uses caching to avoid repeated login calls
 */
export const loginTestAdmin = async (client: AxiosInstance): Promise<string> => {
  // Return cached token if valid
  if (cachedAdminToken && Date.now() - adminTokenCacheTime < TOKEN_CACHE_TTL) {
    return cachedAdminToken;
  }

  try {
    const response = await client.post(
      '/business/auth/login',
      {
        email: 'merchant@example.com',
        password: 'password123',
      },
      {
        headers: { 'X-Test-Request': 'true' },
      },
    );

    if (response.status !== 200 || !response.data?.accessToken) {
      throw new Error(
        `Organization login failed: HTTP ${response.status} — no accessToken (check server is up and seed user merchant@example.com exists)`,
      );
    }

    cachedAdminToken = response.data.accessToken;
    adminTokenCacheTime = Date.now();

    return response.data.accessToken;
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('Organization login failed')) throw error;
    throw new Error(`Organization login request failed: ${(error as Error).message} — is the app under test running?`, { cause: error });
  }
};

/**
 * Assert response status with detailed error logging for traceability.
 * Logs response status, body, and error details when the assertion fails.
 */
export const expectStatus = (
  response: { status: number; data?: unknown; config?: { url?: string; method?: string } },
  expected: number,
): void => {
  if (response.status !== expected) {
    const url = (response.config?.method || 'GET').toUpperCase() + ' ' + (response.config?.url || 'unknown');
    console.error(`\n❌ STATUS ASSERTION FAILED: ${url}`);
    console.error(`   Expected: ${expected}`);
    console.error(`   Actual:   ${response.status}`);
    console.error(`   Response body: ${JSON.stringify(response.data, null, 2)}`);
  }
  expect(response.status).toBe(expected);
};
