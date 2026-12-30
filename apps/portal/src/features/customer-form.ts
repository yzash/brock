import { z } from 'zod';
import type { FormField } from '@/components/schema-form';
import { optional, required } from '@/lib/schema';

export const CustomerSchema = z.object({
  name: required().min(2),
  country: required(80),
  address: optional(500),
});
export const customerFields: FormField<'name' | 'country' | 'address'>[] = [
  { name: 'name', label: 'Company name' },
  { name: 'country', label: 'Country' },
  { name: 'address', label: 'Address', type: 'textarea' },
];
