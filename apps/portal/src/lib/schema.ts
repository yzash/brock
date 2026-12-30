import { z } from 'zod';

/** Building blocks for form schemas. Inputs are strings, as the browser gives them. Blank becomes null. */
export const required = (max = 200) => z.string().trim().min(1, 'Please fill this in').max(max);
export const optional = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);
export const requiredDate = z.iso.date('Please choose a date');
export const optionalDate = z.union([z.literal('').transform(() => null), z.iso.date()]);
export const optionalMoment = z.string().transform((value) => (value ? new Date(value).toISOString() : null));
export const requiredNumber = z
  .string()
  .trim()
  .refine((value) => Number(value) > 0, 'Enter a number above zero')
  .transform(Number);
export const optionalNumber = z
  .string()
  .trim()
  .refine((value) => value === '' || Number(value) >= 0, 'Enter a number')
  .transform((value) => (value === '' ? null : Number(value)));
export const email = z.email('Enter a valid email address').max(254);
export const password = z.string().min(10, 'Use at least 10 characters').max(72);
export const imo = z
  .string()
  .trim()
  .regex(/^(\d{7})?$/, 'An IMO number has 7 digits')
  .transform((value) => value || null);
export const containerNumber = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{4}\d{7}$/, 'Use 4 letters and 7 digits, for example ABCU1234567'));
export const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Use a 3-letter code such as USD');

/** Turns a database row into form values: null becomes blank, and timestamps fit a date-time input. */
export function toFormValues<T extends object>(row: T): Record<string, string> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value === null || value === undefined) return [key, ''];
      if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)) return [key, toLocalInput(value)];
      return [key, String(value)];
    }),
  );
}

export function toLocalInput(value: string | Date): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
