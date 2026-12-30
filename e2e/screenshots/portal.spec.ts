import { fileURLToPath } from 'node:url';
import { expect, signIn, test } from '../support/fixtures.ts';

const folder = '../../apps/site/src/assets/portal';

test('take the pictures', async ({ page }) => {
  await signIn(page, { id: '', email: 'buyer@gulf-spice.example' }, 'demo-password-1');
  for (const [name, path] of [
    ['dashboard', '/'],
    ['documents', '/documents'],
    ['shipment', '/shipments/20000000-0000-4000-8000-000000000001'],
  ] as const) {
    if (name === 'dashboard') await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Loading', { exact: true })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: fileURLToPath(new URL(`${folder}/${name}.png`, import.meta.url)) });
  }
});
