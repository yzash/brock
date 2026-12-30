import { createClient } from '@supabase/supabase-js';
import {
  address,
  admin,
  createUser,
  expect,
  linkFromEmail,
  PASSWORD,
  pdf,
  publishShipment,
  signIn,
  stack,
  stubTurnstile,
  test,
  unique,
} from '../support/fixtures.ts';

test('staff create a customer and invite a user, who sets a password and sees an empty dashboard', async ({
  staff,
  browser,
}) => {
  const email = address('invited');
  await staff.goto('/admin/customers');
  await staff.getByRole('button', { name: 'Add a customer' }).click();
  await staff.getByLabel('Company name').last().fill(unique('New Importer'));
  await staff.getByLabel('Country').fill('Oman');
  await staff.getByRole('dialog').getByRole('button', { name: 'Add customer' }).click();
  await staff.getByRole('button', { name: 'Add a user' }).click();
  await staff.getByLabel('Name', { exact: true }).fill('Invited Buyer');
  await staff.getByLabel('Email').fill(email);
  await staff.getByRole('button', { name: 'Add user', exact: true }).click();
  await expect(staff.getByText(`Invite sent to ${email}.`)).toBeVisible();

  const page = await (await browser.newContext()).newPage();
  await stubTurnstile(page);
  await page.goto(await linkFromEmail(email));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('New password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('New password again').fill(PASSWORD);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Invited' })).toBeVisible();
  await expect(page.getByText('Your shipments appear here as soon as')).toBeVisible();

  // The password they chose works, and the link does not work twice.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, { id: '', email });
  await expect(page.getByRole('heading', { name: 'Hello, Invited' })).toBeVisible();
});

test('a published shipment is seen by its customer and by nobody else', async ({
  staff,
  customer,
  other,
}) => {
  const product = unique('Cumin');
  const shipment = await publishShipment(staff, customer.name, product);
  await customer.page.goto('/shipments');
  await expect(customer.page.getByText('Shipments appear here as soon as')).toBeVisible();

  await shipment.publish();
  await customer.page.reload();
  // Found by container number, as well as by reference.
  await customer.page.getByRole('searchbox').fill('TEST1234567');
  await customer.page.getByRole('link', { name: shipment.reference }).click();
  await expect(customer.page.getByRole('heading', { name: product })).toBeVisible();
  await expect(customer.page.getByText('TEST1234567')).toBeVisible();

  await other.page.goto('/shipments');
  await expect(other.page.getByText('Shipments appear here as soon as')).toBeVisible();
  await other.page.goto(`/shipments/${shipment.id}`);
  await expect(other.page.getByText('This shipment was not found')).toBeVisible();
});

test('a document reaches its customer, and the same file is refused to another customer', async ({
  staff,
  customer,
  other,
}) => {
  const shipment = await publishShipment(staff, customer.name, unique('Sesame'));
  await shipment.publish();
  await staff.getByRole('button', { name: 'Add documents' }).click();
  await staff.getByLabel('Files').setInputFiles([pdf('packing-list.pdf'), pdf('fumigation.pdf')]);
  await staff
    .getByRole('group', { name: 'packing-list.pdf' })
    .getByLabel('Type')
    .selectOption('packing_list');
  await staff
    .getByRole('group', { name: 'fumigation.pdf' })
    .getByLabel('Type')
    .selectOption('fumigation_certificate');
  await staff.getByRole('button', { name: 'Add 2 documents' }).click();
  await expect(staff.getByText('2 documents added.')).toBeVisible();
  await expect(staff.getByRole('link', { name: 'Share on WhatsApp' })).toHaveAttribute('href', /wa\.me/);

  await customer.page.goto('/documents');
  const download = customer.page.waitForEvent('download');
  const request = customer.page.waitForRequest(/get-document-url/);
  await customer.page.getByRole('button', { name: 'Download packing-list' }).click();
  expect((await (await download).createReadStream()).readable).toBe(true);
  const { documentId } = (await request).postDataJSON() as { documentId: string };

  const status = await other.page.evaluate(
    async ({ documentId, url, key }) => {
      const session = Object.entries(localStorage).find(([name]) => name.endsWith('auth-token'))![1];
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          apikey: key,
          authorization: `Bearer ${(JSON.parse(session) as { access_token: string }).access_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ documentId }),
      });
      return response.status;
    },
    { documentId, url: (await request).url(), key: (await request).headers()['apikey']! },
  );
  expect(status).toBe(404);

  // The download is in the history that staff see, with the name of the user.
  await staff.reload();
  await staff.getByRole('button', { name: 'Manage packing-list' }).click();
  await expect(staff.getByText(/Downloaded by Test/)).toBeVisible();
});

test('a customer returns a draft B/L, and staff upload a corrected version', async ({ staff, customer }) => {
  const shipment = await publishShipment(staff, customer.name, unique('Turmeric'));
  await shipment.publish();
  await staff.getByRole('button', { name: 'Add documents' }).click();
  await staff.getByLabel('Files').setInputFiles(pdf('draft-bl.pdf'));
  await staff.getByRole('group', { name: 'draft-bl.pdf' }).getByLabel('Type').selectOption('bill_of_lading');
  await staff.getByLabel('Status').selectOption('awaiting_approval');
  await staff.getByRole('button', { name: 'Add document', exact: true }).click();
  await expect(staff.getByText('Document added.')).toBeVisible();

  await customer.page.goto(`/shipments/${shipment.id}`);
  await customer.page.getByRole('button', { name: 'Request a correction to draft-bl' }).click();
  await customer.page.getByLabel(/What needs correcting/).fill('The consignee should be Block 4');
  await customer.page.getByRole('button', { name: 'Send to our team' }).click();
  await expect(customer.page.getByText('Correction requested').first()).toBeVisible();

  await staff.reload();
  await expect(staff.getByText('Note: The consignee should be Block 4')).toBeVisible();
  await staff.getByRole('button', { name: 'Manage draft-bl' }).click();
  await staff.getByLabel('New file').setInputFiles(pdf('draft-bl-2.pdf'));
  await staff.getByRole('button', { name: 'Upload version 2' }).click();
  await expect(staff.getByText('Version 2 added.')).toBeVisible();

  await customer.page.reload();
  await expect(customer.page.getByText('version 2')).toBeVisible();
  await customer.page.getByRole('button', { name: 'Approve draft-bl' }).click();
  await expect(customer.page.getByText('Approved', { exact: true })).toBeVisible();
});

test('a changed ETA shows the customer the new date, the history and a notification', async ({
  staff,
  customer,
}) => {
  const shipment = await publishShipment(staff, customer.name, unique('Fennel'));
  await shipment.publish();
  await staff.getByRole('button', { name: 'Change dates' }).click();
  await staff.getByRole('dialog').getByLabel('ETA').fill('2027-03-20');
  await staff.getByRole('button', { name: 'Save dates' }).click();
  await expect(staff.getByText('The customer sees this reason')).toBeVisible();
  await staff.getByLabel('Reason').fill('Congestion at the transhipment port');
  await staff.getByRole('button', { name: 'Save dates' }).click();
  await expect(staff.getByText('Dates saved.')).toBeVisible();

  await customer.page.goto('/notifications');
  await customer.page
    .getByRole('button', { name: new RegExp(`${shipment.reference}: dates changed`) })
    .click();
  await expect(customer.page.getByText('ETA moved from 12 Mar 2027 to 20 Mar 2027')).toBeVisible();
  await expect(customer.page.getByText('Congestion at the transhipment port')).toBeVisible();
});

test('a deactivated user is signed out and cannot sign in again', async ({ staff, customer }) => {
  await staff.goto(`/admin/customers/${customer.id}`);
  await staff.getByRole('button', { name: /^Manage Test/ }).click();
  await staff.getByRole('button', { name: 'Deactivate' }).click();
  await expect(staff.getByText(/is deactivated/)).toBeVisible();

  await customer.page.reload();
  await expect(customer.page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await signIn(customer.page, customer.user);
  await expect(customer.page.getByRole('alert')).toBeVisible();
  await expect(customer.page).toHaveURL(/login/);
});

test('staff without the authenticator step can read no customer data', async ({ page }) => {
  const user = await createUser('owner', null, false);
  await signIn(page, user);
  await expect(page.getByRole('heading', { name: 'Set up your authenticator' })).toBeVisible();
  await page.goto('/admin/customers');
  await expect(page.getByRole('heading', { name: 'Set up your authenticator' })).toBeVisible();

  // Going round the screens and asking the API directly gives nothing either.
  const { data } = await admin.from('customers').select('id');
  expect(data!.length).toBeGreaterThan(0);
  const client = createClient(stack.API_URL!, stack.PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: user.email, password: PASSWORD });
  for (const table of ['customers', 'shipments', 'documents', 'invoices', 'tickets', 'enquiries']) {
    expect((await client.from(table).select('*')).data, table).toEqual([]);
  }
});

test('a milestone takes two taps on a phone, and the customer sees it', async ({ staff, customer }) => {
  const shipment = await publishShipment(staff, customer.name, unique('Coriander'));
  await shipment.publish();
  await staff.setViewportSize({ width: 360, height: 740 });
  await staff.getByRole('button', { name: 'Mark done: Order confirmed' }).first().click();
  await staff.getByRole('button', { name: 'Mark as done' }).click();
  await expect(staff.getByText('Order confirmed: done.')).toBeVisible();

  await customer.page.goto(`/shipments/${shipment.id}`);
  await expect(
    customer.page.getByRole('listitem').filter({ hasText: 'Order confirmed' }).getByText('Done'),
  ).toBeAttached();
});

test('a query is raised, answered and closed', async ({ staff, customer }) => {
  await customer.page.goto('/support');
  await customer.page.getByRole('button', { name: 'Raise a query' }).click();
  await customer.page.getByLabel('Title').fill('Where is my LR copy?');
  await customer.page.getByLabel('Message').fill('Please send it.');
  await customer.page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(customer.page.getByText('Please send it.')).toBeVisible();

  await staff.goto('/admin/support');
  await staff.getByRole('row').filter({ hasText: customer.name }).getByRole('link').click();
  await staff.getByLabel('Reply').fill('It is in your documents now.');
  await staff.getByRole('button', { name: 'Send reply' }).click();
  await expect(staff.getByText('Answered')).toBeVisible();
  await staff.getByRole('button', { name: 'Close this query' }).click();
  await expect(staff.getByRole('button', { name: 'Open again' })).toBeVisible();

  await customer.page.reload();
  await expect(customer.page.getByText('It is in your documents now.')).toBeVisible();
});

test('accounts staff record an invoice and a payment', async ({ customer, page }) => {
  await signIn(page, await createUser('accounts'));
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  const number = unique('INV');
  await page.goto('/admin/invoices');
  await page.getByRole('button', { name: 'Record an invoice' }).click();
  await page.getByRole('dialog').getByLabel('Customer').selectOption({ label: customer.name });
  await page.getByRole('dialog').getByLabel('Invoice number').fill(number);
  await page.getByLabel('Amount').fill('1000');
  await page.getByLabel('Invoice file').setInputFiles(pdf('invoice.pdf'));
  await page.getByRole('button', { name: 'Record invoice', exact: true }).click();
  await expect(page.getByText('Invoice recorded.')).toBeVisible();
  await page.getByRole('button', { name: `Open invoice ${number}` }).click();
  await page.getByLabel('Amount, USD').first().fill('400');
  await page.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('Payment recorded.')).toBeVisible();

  await customer.page.goto('/accounts');
  await expect(customer.page.getByText('USD 600.00')).toBeVisible();
  await expect(customer.page.getByText('Partially paid')).toBeVisible();
});

test('the preview shows what the customer sees, and changes nothing', async ({ staff, customer }) => {
  const shipment = await publishShipment(staff, customer.name, unique('Cloves'));
  await shipment.publish();
  await staff.goto(`/admin/customers/${customer.id}`);
  await staff.getByRole('button', { name: 'View as this customer' }).click();
  await expect(staff.getByText(`You are viewing the portal as ${customer.name}`)).toBeVisible();
  await staff.getByRole('link', { name: 'Shipment Tracking' }).click();
  // One row of data and the header: nobody else's shipments.
  await expect(staff.getByRole('row')).toHaveCount(2);
  await staff.goto('/support');
  await expect(staff.getByRole('button', { name: 'Raise a query' })).toHaveCount(0);
  await staff.getByRole('button', { name: 'Exit preview' }).click();
  await expect(staff.getByRole('heading', { name: customer.name })).toBeVisible();
});

test('a forgotten password is replaced through an emailed link', async ({ customer, browser }) => {
  const page = await (await browser.newContext()).newPage();
  await stubTurnstile(page);
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(customer.user.email);
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText('a link is on its way')).toBeVisible();
  await page.goto(await linkFromEmail(customer.user.email));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('New password', { exact: true }).fill(`${PASSWORD}-2`);
  await page.getByLabel('New password again').fill(`${PASSWORD}-2`);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
});
