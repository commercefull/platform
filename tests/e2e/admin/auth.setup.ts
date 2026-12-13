/**
 * Authenticates once via the real login form and saves the session cookies
 * so admin specs run against an already-logged-in browser context.
 */

import { expect, test as setup } from '@playwright/test';
import * as path from 'path';
import { E2E_ADMIN_CREDENTIALS } from '../provision';

const AUTH_FILE = path.join(__dirname, '../.auth/admin.json');

setup('authenticate as e2e admin', async ({ page }) => {
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(E2E_ADMIN_CREDENTIALS.email);
  await page.locator('input[name="password"]').fill(E2E_ADMIN_CREDENTIALS.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/admin\/?$/);
  await expect(page.locator('body')).toBeVisible();
  await page.context().storageState({ path: AUTH_FILE });
});
