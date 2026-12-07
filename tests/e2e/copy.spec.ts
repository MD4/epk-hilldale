import { expect, test } from '@playwright/test';

const shortBio = (page: import('@playwright/test').Page) =>
  page.locator('[data-bio="short"]').evaluate((el) => el.textContent!.trim());

test('copy puts the short bio on the clipboard and confirms it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/en/');
  const button = page.locator('[data-copy="short"]');
  await button.click();
  await expect(button).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await shortBio(page));
  await expect(button).toHaveText('Copy text', { timeout: 5000 });
});

test('when the clipboard is refused, copy selects the text instead', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('refused')) },
    });
  });
  await page.goto('/en/');
  await page.locator('[data-copy="short"]').click();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()!.toString().trim()))
    .toBe(await shortBio(page));
});

test('read more swaps the short bio for the long one, and back', async ({ page }) => {
  await page.goto('/fr/');
  const short = page.locator('[data-bio="short"]');
  const long = page.locator('[data-bio="long"]');
  await expect(long).toBeHidden();
  await page.locator('#bio summary').click();
  await expect(long).toBeVisible();
  await expect(short).toBeHidden();
  await expect(page.locator('#bio summary .less')).toBeVisible();
  await expect(page.locator('#bio summary .more')).toBeHidden();
  await expect(long.locator('p')).toHaveCount(3);
  await page.locator('#bio summary').click();
  await expect(short).toBeVisible();
  await expect(long).toBeHidden();
});

test('copying the long bio keeps its paragraphs apart', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/en/');
  await page.locator('#bio summary').click();
  await page.locator('#bio details [data-copy]').click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split(/\n\s*\n/)).toHaveLength(3);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the long bio still opens and copy buttons are not offered', async ({ page }) => {
    await page.goto('/fr/');
    await page.locator('#bio summary').click();
    await expect(page.locator('[data-bio="long"]')).toBeVisible();
    await expect(page.locator('[data-copy]').first()).toBeHidden();
  });
});
