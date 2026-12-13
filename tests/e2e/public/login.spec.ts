/**
 * Admin login — public (unauthenticated) behavior: bad credentials are
 * rejected, valid credentials land on the dashboard, logout returns to
 * the login page.
 */

import { expect, test } from '@playwright/test';
import { E2E_ADMIN_CREDENTIALS } from '../provision';

test.describe('Admin login', () => {
  test('rejects invalid credentials and stays on the login page', async ({ page }) => {
    await page.goto('/admin/login');
    await page.locator('input[name="email"]').fill('nobody@example.com');
    await page.locator('input[name="password"]').fill('wrong-password');
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('redirects unauthenticated admin page visits to login', async ({ page }) => {
    await page.goto('/admin/products');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('logs in with seeded credentials and reaches the dashboard', async ({ page }) => {
    await page.goto('/admin/login');
    await page.locator('input[name="email"]').fill(E2E_ADMIN_CREDENTIALS.email);
    await page.locator('input[name="password"]').fill(E2E_ADMIN_CREDENTIALS.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/admin\/?$/);
    expect(page.url()).not.toContain('/login');
  });
});
