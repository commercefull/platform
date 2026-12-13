/**
 * Admin portal smoke sweep — every registered GET /admin/* page must render.
 *
 * Catches broken wiring, EJS template errors and missing i18n keys that
 * REST-level integration tests can't see (the portal is browser-rendered).
 */

import { expect, test } from '@playwright/test';
import { paramGetRoutes, paramlessGetRoutes } from './routes';

const ERROR_PATTERN = /something went wrong|internal server error|unexpected error|cannot read propert|referenceerror|typeerror/i;

// Routes that legitimately respond with Content-Disposition: attachment —
// for these, a triggered download is the success condition, not a rendered page.
const DOWNLOAD_ROUTES = new Set(['/admin/marketing/seo/robots.txt', '/admin/marketing/seo/sitemap.xml']);

// Routes whose "feature not configured" response is the correct behavior in
// the e2e environment (no external DAM provider wired) — assert the expected
// status rather than a rendered page.
const EXPECTED_STATUS: Record<string, number> = {
  '/admin/content/media/dam/assets': 503,
};

const checkPage = (route: string) => {
  test(`GET ${route}`, async ({ page }) => {
    if (DOWNLOAD_ROUTES.has(route)) {
      const downloadPromise = page.waitForEvent('download');
      await page.goto(route).catch(() => {}); // goto aborts once the download starts
      const download = await downloadPromise;
      expect(download.suggestedFilename(), `${route} did not produce a download`).toBeTruthy();
      return;
    }
    if (route in EXPECTED_STATUS) {
      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), `${route} returned ${response?.status()}`).toBe(EXPECTED_STATUS[route]);
      return;
    }
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), `${route} returned ${response?.status()}`).toBe(200);
    await expect(page.locator('body'), `${route} rendered an error page`).not.toContainText(ERROR_PATTERN);
  });
};

test.describe('Admin portal — param-less pages', () => {
  for (const route of paramlessGetRoutes()) checkPage(route);
});

test.describe('Admin portal — seeded detail pages', () => {
  for (const route of paramGetRoutes()) checkPage(route);
});
