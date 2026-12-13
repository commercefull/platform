import { defineConfig, devices } from '@playwright/test';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const E2E_PORT = 3100;
const E2E_DB = 'ecomm-db_e2e';
const baseURL = `http://localhost:${E2E_PORT}`;

export default defineConfig({
  testDir: '.',
  timeout: 30_000,
  fullyParallel: true,
  workers: 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'admin',
      testMatch: /admin\/.*\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: path.join(__dirname, '.auth/admin.json') },
    },
    {
      name: 'public',
      testMatch: /public\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `node --import tsx ${path.join(ROOT, 'tests/e2e/serve.ts')}`,
    url: `${baseURL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(E2E_PORT),
      DATABASE_URL: `postgres://${process.env.POSTGRES_USER || 'ecomm-user'}:${process.env.POSTGRES_PASSWORD || 'ecomm-password'}@${process.env.POSTGRES_HOST || '127.0.0.1'}:${process.env.POSTGRES_PORT || '5433'}/${E2E_DB}`,
      POSTGRES_DB: E2E_DB,
    },
  },
});
