import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { riderCode } from '../../scripts/rider-code.mjs';
import { getTech } from '../../src/content/tech';
import { RIDER_PDF, riderFolder } from '../../src/lib/rider-path.mjs';

const CODE = riderCode();
const RIDER = await riderFolder(CODE);
const WRONG = String((Number(CODE) + 1) % 1_000_000).padStart(6, '0');

for (const lang of ['fr', 'en'] as const) {
  test(`/${lang}/ opens the ${lang} rider with the right code`, async ({ page, request }) => {
    await page.goto(`/${lang}/`);
    await page.locator('#rider-code').fill(CODE);
    // Headless Chromium downloads a PDF instead of showing it, so the page's GET is what is checked.
    const opened = page.waitForRequest((r) => r.method() === 'GET' && r.url().endsWith(`/${RIDER}${RIDER_PDF[lang]}`));
    await page.locator('[data-rider] button').click();
    const response = await request.get((await opened).url());
    expect(response.headers()['content-type']).toBe('application/pdf');
  });

  test(`/${lang}/ says so when the code is wrong`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    await page.locator('#rider-code').fill(WRONG);
    await page.locator('[data-rider] button').click();
    await expect(page.locator('[data-rider-message]')).toHaveText(lang === 'fr' ? 'Code incorrect.' : 'Wrong code.');
    await expect(page).toHaveURL(`/${lang}/`);
  });
}

test('the rider is published only inside its coded folder', async ({ request }) => {
  for (const path of ['/fr/tech/', '/en/tech/', ...Object.values(RIDER_PDF).map((pdf) => `/downloads/${pdf}`)]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  // Text only the rider carries, taken from the rider itself so the tests do not quote it.
  const markers = (['fr', 'en'] as const).flatMap((l) => [getTech(l).contact.email, getTech(l).labels.patch, getTech(l).patch[0].mic]);
  for (const file of readdirSync('dist', { recursive: true }).map(String)) {
    if (file.startsWith(RIDER.replace(/\/$/, '')) || !/\.(html|txt|xml|js|json|webmanifest)$/.test(file)) continue;
    const text = readFileSync(`dist/${file}`, 'utf8');
    for (const marker of markers) expect(text.includes(marker), `${file} contains ${marker}`).toBe(false);
  }
});
