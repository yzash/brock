import { expect, test } from 'vitest';
import { renderEmail } from '../supabase/functions/_shared/email.ts';

const templates = [
  { event: 'milestone_reached', subject: '{{title}}', intro: 'There is progress.' },
  { event: 'combined', subject: '{{reference}}: {{count}} updates', intro: 'Here is what changed.' },
];
const row = {
  event: 'milestone_reached',
  title: 'BRI-1: Vessel sailed',
  body: 'On time',
  link: '/shipments/1',
};

test('one update uses its own template and links to the portal', () => {
  const email = renderEmail([row], templates, 'BRI-1', 'https://portal.example');
  expect(email.subject).toBe('BRI-1: Vessel sailed');
  expect(email.text).toContain('https://portal.example/shipments/1');
  expect(email.html).toContain('href="https://portal.example/shipments/1"');
});

test('several updates on one shipment become one email', () => {
  const email = renderEmail(
    [row, { ...row, title: 'BRI-1: B/L issued' }],
    templates,
    'BRI-1',
    'https://portal.example',
  );
  expect(email.subject).toBe('BRI-1: 2 updates');
  expect(email.text).toContain('Vessel sailed');
  expect(email.text).toContain('B/L issued');
});

test('text from people cannot add markup or headers', () => {
  const email = renderEmail(
    [{ ...row, title: 'Hi\r\nBcc: x@example.com', body: '<img src=x onerror=alert(1)>' }],
    templates,
    null,
    'https://portal.example',
  );
  expect(email.subject).not.toMatch(/[\r\n]/);
  expect(email.html).not.toContain('<img');
});

test('every email carries the bank details warning', () => {
  const email = renderEmail([row], templates, 'BRI-1', 'https://portal.example');
  for (const part of [email.text, email.html])
    expect(part).toContain('never announces a change of bank details');
});
