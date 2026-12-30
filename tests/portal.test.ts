import { expect, test } from 'vitest';
import { parseContainers } from '@/lib/containers';
import {
  formatDate,
  formatMoney,
  isOverdue,
  isoDay,
  lineTrackingUrl,
  progress,
  searchTerm,
} from '@/lib/format';
import { imo, optionalNumber, toFormValues } from '@/lib/schema';

test('containers are read from typed text and from spreadsheet rows', () => {
  expect(parseContainers('abcu 123456-7, 40HC, S1, 24000\n\nABCU7654321')).toEqual([
    {
      container_number: 'ABCU1234567',
      size_type: '40HC',
      seal_number: 'S1',
      gross_weight_kg: 24000,
      net_weight_kg: null,
    },
    {
      container_number: 'ABCU7654321',
      size_type: '20GP',
      seal_number: null,
      gross_weight_kg: null,
      net_weight_kg: null,
    },
  ]);
  expect(parseContainers('ABCU1234567\t20GP\tS1\t24000\t22500')[0]?.net_weight_kg).toBe(22500);
});

test('a bad container line is named', () => {
  expect(() => parseContainers('ABCU1234567\nABC123')).toThrow(/Line 2: "ABC123"/);
  expect(() => parseContainers('ABCU1234567\nabcu1234567')).toThrow(/listed twice/);
  expect(() => parseContainers('ABCU1234567, 20GP, S1, heavy')).toThrow(/not a weight/);
});

test('an invoice is overdue the day after its due date, unless it is settled', () => {
  const invoice = { due_date: '2027-01-10', status: 'issued' };
  expect(isOverdue(invoice, '2027-01-10')).toBe(false);
  expect(isOverdue(invoice, '2027-01-11')).toBe(true);
  expect(isOverdue({ ...invoice, status: 'paid' }, '2027-01-11')).toBe(false);
  expect(isOverdue({ due_date: null, status: 'issued' }, '2027-01-11')).toBe(false);
});

test('dates and money read the same everywhere', () => {
  expect(formatDate('2027-01-05')).toBe('5 Jan 2027');
  expect(formatMoney(1234.5, 'USD')).toBe('USD 1,234.50');
  expect(isoDay(1, new Date(2026, 11, 31, 23, 30))).toBe('2027-01-01');
});

test('progress is the share of milestones done', () => {
  expect(progress([])).toBe(0);
  expect(progress([{ actual_at: 'x' }, { actual_at: null }, { actual_at: null }])).toBe(33);
});

test('typed searches cannot change the shape of a query', () => {
  expect(searchTerm('BRI-2026,or(id.eq.1)%*')).toBe('BRI-2026orid.eq.1');
});

test('tracking links depend on knowing the shipping line', () => {
  expect(lineTrackingUrl('Maersk Line', 'ABCU1234567')).toBe('https://www.maersk.com/tracking/ABCU1234567');
  expect(lineTrackingUrl('Unknown Line', 'ABCU1234567')).toBeNull();
  expect(lineTrackingUrl(null, 'ABCU1234567')).toBeNull();
});

test('blank form fields become null, and rows become form values', () => {
  expect(imo.parse('')).toBeNull();
  expect(imo.safeParse('123').success).toBe(false);
  expect(optionalNumber.parse('')).toBeNull();
  expect(optionalNumber.parse('0')).toBe(0);
  expect(toFormValues({ a: null, b: 5, c: '2027-01-05' })).toEqual({ a: '', b: '5', c: '2027-01-05' });
});
