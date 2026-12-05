import { test, expect } from '@playwright/test';

test.use({ channel: 'msedge' });

test('public-login-navigation', async ({ page }) => {
  await page.route("**/*", async route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === "http://localhost:3000") {
      await route.continue();
    } else {
      await route.abort("blockedbyclient");
    }
  });
  await page.goto('http://localhost:3000');
  await page.getByRole('link', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Masuk ke Akun' })).toBeVisible();
});
