import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { riderCode } from '../../scripts/rider-code.mjs';
import { getTech } from '../../src/content/tech';
import { RIDER_PDF, riderFolder } from '../../src/lib/rider-path.mjs';

const CODE = riderCode();
const RIDER = await riderFolder(CODE);
const WRONG = String((Number(CODE) + 1) % 1_000_000).padStart(6, '0');

for (const lang of ['fr', 'en'] as const) {
  test(`/${lang}/ leads to the code page from the Technique section`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    await page.locator('#technical [data-rider-link]').click();
    await expect(page).toHaveURL(`/${lang}/rider/`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('#rider-code')).toBeFocused();
    await expect(page.locator('main')).toContainText(lang === 'fr' ? 'Code sur demande auprès du booking.' : 'Ask booking for the code.');
  });

  test(`/${lang}/rider/ opens the ${lang} rider as soon as the 6th digit is typed`, async ({ page, request }) => {
    await page.goto(`/${lang}/rider/`);
    // Headless Chromium downloads a PDF instead of showing it, so the page's GET is what is checked.
    const opened = page.waitForRequest((r) => r.method() === 'GET' && r.url().endsWith(`/${RIDER}${RIDER_PDF[lang]}`));
    await page.locator('#rider-code').pressSequentially(CODE);
    const response = await request.get((await opened).url());
    expect(response.headers()['content-type']).toBe('application/pdf');
  });

  test(`/${lang}/rider/ accepts a pasted code`, async ({ page }) => {
    await page.goto(`/${lang}/rider/`);
    const opened = page.waitForRequest((r) => r.method() === 'GET' && r.url().endsWith(RIDER_PDF[lang]));
    await page.locator('#rider-code').fill(`${CODE.slice(0, 3)} ${CODE.slice(3)}`);
    await opened;
  });

  test(`/${lang}/rider/ empties the boxes and says so when the code is wrong`, async ({ page }) => {
    await page.goto(`/${lang}/rider/`);
    await page.locator('#rider-code').pressSequentially(WRONG);
    await expect(page.locator('[data-rider-message]')).toHaveText(lang === 'fr' ? 'Code incorrect. Retapez les 6 chiffres.' : 'Wrong code. Type the 6 digits again.');
    await expect(page.locator('#rider-code')).toHaveValue('');
    await expect(page.locator('#rider-code')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(`/${lang}/rider/`);
  });
}

test('the rider is published only inside its coded folder', async ({ request }) => {
  for (const path of ['/fr/tech/', '/en/tech/', ...Object.values(RIDER_PDF).map((pdf) => `/downloads/${pdf}`)]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  // Text only the rider carries, taken from the rider itself so the tests do not quote it.
  const markers = (['fr', 'en'] as const).flatMap((l) => [getTech(l).contact.email, getTech(l).patch[0].mic]);
  for (const file of readdirSync('dist', { recursive: true }).map(String)) {
    if (file.startsWith(RIDER.replace(/\/$/, '')) || !/\.(html|txt|xml|js|json|webmanifest)$/.test(file)) continue;
    const text = readFileSync(`dist/${file}`, 'utf8');
    for (const marker of markers) expect(text.includes(marker), `${file} contains ${marker}`).toBe(false);
  }
});
