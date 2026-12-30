import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { company, whatsappLink } from '../packages/brand/src/company.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the database and the company file agree on the reference prefix', () => {
  const sql = readdirSync(new URL('../supabase/migrations', import.meta.url))
    .sort()
    .map((file) => read(`supabase/migrations/${file}`))
    .join('\n');
  const definitions = [...sql.matchAll(/function private\.reference_prefix\(\)[\s\S]*?select '(\w+)'/g)];
  expect(definitions.at(-1)?.[1]).toBe(company.referencePrefix);
});

test('WhatsApp links carry the message, and the number when there is one', () => {
  expect(whatsappLink('A & B', '+971 50 000')).toBe('https://wa.me/97150000?text=A%20%26%20B');
  expect(whatsappLink('Hi', '')).toBe('https://wa.me/?text=Hi');
});
