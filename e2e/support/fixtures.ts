import { randomUUID } from 'node:crypto';
import { expect, type Page, test as base } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { TOTP } from 'otpauth';
import { localStack } from '../../scripts/env.mjs';

export { expect };
export const stack = localStack();
export const admin = createClient(stack.API_URL!, stack.SECRET_KEY!, { auth: { persistSession: false } });
export const PASSWORD = 'correct-horse-battery';
export const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;
export const address = (name: string) => `${name}-${randomUUID().slice(0, 8)}@e2e.example`;
export const pdf = (name: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
});

export interface User {
  id: string;
  email: string;
  secret?: string;
}
type Role = 'owner' | 'operations' | 'accounts' | 'customer';

/** Makes an account directly, for tests that are not about making accounts. Staff get an authenticator. */
export async function createUser(role: Role, customerId: string | null = null, enrol = role !== 'customer') {
  const email = address(role);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  const user: User = { id: data.user.id, email };
  const { error: profileError } = await admin.from('profiles').insert({
    id: user.id,
    email,
    full_name: unique('Test'),
    role,
    customer_id: customerId,
    must_change_password: false,
  });
  if (profileError) throw profileError;
  if (enrol) {
    const client = createClient(stack.API_URL!, stack.PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    await client.auth.signInWithPassword({ email, password: PASSWORD });
    const factor = await client.auth.mfa.enroll({ factorType: 'totp' });
    if (factor.error) throw factor.error;
    user.secret = factor.data.totp.secret;
    const { error: refused } = await client.auth.mfa.challengeAndVerify({
      factorId: factor.data.id,
      code: code(user.secret),
    });
    if (refused) throw refused;
  }
  return user;
}
export const code = (secret: string) => new TOTP({ secret }).generate();

/** Stands in for Cloudflare's script. The portal must only ever see it inside the website's frame. */
export async function stubTurnstile(page: Page) {
  await page.context().route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render(element, options) { window.__done = () => options.callback('test-token'); setTimeout(window.__done); return '1'; },
        reset() { setTimeout(window.__done); },
      };`,
    }),
  );
}

export async function signIn(page: Page, user: User, password = PASSWORD) {
  await stubTurnstile(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(password);
  await expect(async () => {
    await page.getByRole('button', { name: 'Sign in' }).click();
    // The security check answers a moment after the page opens.
    await expect(page.getByText('Please wait for the security check')).toBeHidden({ timeout: 500 });
  }).toPass();
  if (user.secret) {
    await page.getByLabel('6-digit code').fill(code(user.secret));
    await page.getByRole('button', { name: 'Continue' }).click();
  }
}

/** The newest link Supabase Auth has emailed to someone, read from the local mail catcher. */
export async function linkFromEmail(to: string): Promise<string> {
  let link = '';
  await expect(async () => {
    const found = (await (
      await fetch(`${stack.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)
    ).json()) as {
      messages: { ID: string }[];
    };
    const message = (await (
      await fetch(`${stack.MAILPIT_URL}/api/v1/message/${found.messages[0]!.ID}`)
    ).json()) as {
      HTML: string;
    };
    link = message.HTML.match(/href="([^"]*\/auth\/confirm[^"]*)"/)![1]!.replaceAll('&amp;', '&');
  }).toPass();
  return link;
}

/** An operations user and two customers with one user each, signed in on separate browsers. */
export const test = base.extend<{
  staff: Page;
  customer: { id: string; name: string; page: Page; user: User };
  other: { id: string; name: string; page: Page; user: User };
}>({
  staff: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, await createUser('operations'));
    await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
    await use(page);
    await context.close();
  },
  customer: async ({ browser }, use) => {
    const { context, value } = await newCustomer(browser);
    await use(value);
    await context.close();
  },
  other: async ({ browser }, use) => {
    const { context, value } = await newCustomer(browser);
    await use(value);
    await context.close();
  },
});

async function newCustomer(browser: import('@playwright/test').Browser) {
  const name = unique('Importer');
  const id = randomUUID();
  await sql(`insert into public.customers (id, name, country) values ('${id}', '${name}', 'Kenya')`);
  const user = await createUser('customer', id);
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, user);
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  return { context, value: { id, name, page, user } };
}

/** Test set-up that the API rightly refuses, even with the secret key. */
export async function sql(statement: string): Promise<string> {
  const { execFileSync } = await import('node:child_process');
  return execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_black-rock-india', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'],
    { input: statement, encoding: 'utf8' },
  );
}

/** Creates and publishes a shipment through the screens. Returns its reference and id. */
export async function publishShipment(staff: Page, customerName: string, product: string) {
  await staff.goto('/admin/shipments/new');
  await staff.getByLabel('Customer', { exact: true }).selectOption({ label: customerName });
  await staff.getByLabel('Mode').selectOption('container');
  await staff.getByLabel('Product').fill(product);
  await staff.getByLabel('Quantity', { exact: true }).fill('27');
  await staff.getByLabel('ETD').fill('2027-03-01');
  await staff.getByLabel('ETA').fill('2027-03-12');
  await staff.getByLabel('Containers, one per line').fill('TEST1234567, 20GP, SEAL9, 27350, 27000');
  await staff.getByRole('button', { name: 'Save draft' }).click();
  await expect(staff.getByRole('heading', { name: product })).toBeVisible();
  const reference = (await staff
    .getByText(/^BRI-\d{4}-\d{5}$/)
    .first()
    .textContent())!;
  const id = staff.url().split('/').at(-1)!;
  return {
    reference,
    id,
    publish: async () => {
      await staff.getByRole('button', { name: 'Publish to the customer' }).click();
      await expect(staff.getByText('Published. The customer can see it')).toBeVisible();
    },
  };
}
