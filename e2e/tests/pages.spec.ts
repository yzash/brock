import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { createUser, expect, signIn, stack, stubTurnstile, test, unique } from '../support/fixtures.ts';

const SITE = 'http://127.0.0.1:4321';
const seeded = { email: 'buyer@gulf-spice.example', id: '' };
const shipment = '20000000-0000-4000-8000-000000000001';

/** Opens each page at two widths and checks accessibility, layout and the browser console. */
async function check(page: Page, paths: string[]) {
  const problems: string[] = [];
  page.on(
    'console',
    (message) => message.type() === 'error' && problems.push(`${page.url()} ${message.text()}`),
  );
  page.on('pageerror', (error) => problems.push(`${page.url()} ${error.message}`));
  for (const path of paths) {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Loading', { exact: true })).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) problems.push(`${path} is ${overflow}px too wide at 360px`);
    await page.setViewportSize({ width: 1280, height: 800 });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const violation of violations) {
      problems.push(`${path} ${violation.id}: ${violation.nodes.map((node) => node.target).join(' | ')}`);
    }
  }
  expect(problems).toEqual([]);
}

test('customer pages are accessible, fit a phone and break no security policy', async ({ page }) => {
  test.setTimeout(90_000);
  // The demo importer from supabase/seed.sql.
  await signIn(page, seeded, 'demo-password-1');
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  await check(page, [
    '/',
    '/shipments',
    `/shipments/${shipment}`,
    '/bookings',
    '/documents',
    '/customs',
    '/transport',
    '/vessels',
    '/accounts',
    '/notifications',
    '/support',
    '/profile',
  ]);
});

test('admin pages are accessible, fit a phone and break no security policy', async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, await createUser('owner'));
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  await check(page, [
    '/admin',
    '/admin/shipments',
    `/admin/shipments/${shipment}`,
    '/admin/shipments/new',
    '/admin/customers',
    '/admin/customers/10000000-0000-4000-8000-000000000001',
    '/admin/documents',
    '/admin/invoices',
    '/admin/support',
    '/admin/enquiries',
    '/admin/notifications',
    '/admin/email-log',
    '/admin/settings',
    '/admin/settings?type=milestones',
    '/admin/settings?type=documents',
    '/admin/settings?type=emails',
    '/admin/settings?type=company',
    '/admin/audit',
  ]);
});

test('website and sign-in pages are accessible, fit a phone and break no security policy', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await stubTurnstile(page);
  // The map is the only other outside service on the site.
  await page
    .context()
    .route('https://www.openstreetmap.org/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Map</title>' }),
    );
  await check(page, [
    ...[
      '/',
      '/about/',
      '/minerals-and-energy/',
      '/agriculture/',
      '/products/cumin/',
      '/quality-and-logistics/',
      '/customer-portal/',
      '/contact/',
      '/privacy/',
      '/terms/',
    ].map((path) => SITE + path),
    '/login',
    '/forgot-password',
    '/auth/confirm?type=invite&token_hash=x',
  ]);
});

test('the portal itself loads nothing from a third party', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    const { origin } = new URL(request.url());
    const own = ['http://127.0.0.1:5173', new URL(stack.API_URL!).origin];
    if (request.frame() === page.mainFrame() && !own.includes(origin) && !request.url().startsWith('data:'))
      outside.push(request.url());
  });
  await signIn(page, seeded, 'demo-password-1');
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  expect(outside).toEqual([]);
});

test('an enquiry from the website reaches the office', async ({ page, staff }) => {
  await stubTurnstile(page);
  const company = unique('Enquirer');
  await page.goto(`${SITE}/contact/`);
  await page.getByLabel('Your name').fill('Test Enquirer');
  await page.getByLabel('Company', { exact: true }).fill(company);
  await page.getByLabel('Country').fill('Kenya');
  await page.getByLabel('Email').fill('enquirer@e2e.example');
  await page.getByRole('checkbox', { name: 'Cumin', exact: false }).first().check();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you. We have it.' })).toBeVisible();

  await staff.goto('/admin/enquiries');
  await staff.getByRole('button', { name: `Open the enquiry from ${company}` }).click();
  await staff.getByRole('button', { name: 'Convert to customer' }).click();
  await expect(staff.getByRole('heading', { name: company })).toBeVisible();

  // The sender takes 20 messages at a time, so other tests' mail may go first.
  await expect(async () => {
    const sent = await fetch(`${stack.FUNCTIONS_URL}/send-notifications`, {
      method: 'POST',
      headers: { 'x-cron-secret': 'local-cron-secret' },
    });
    expect(sent.status).toBe(200);
    const mail = (await (await fetch('http://127.0.0.1:8790/mail')).json()) as { subject: string }[];
    expect(mail.some(({ subject }) => subject.includes(company))).toBe(true);
  }).toPass({ timeout: 30_000 });
});
