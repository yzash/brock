import { z } from 'zod';

const text = z.string().optional().catch(undefined);
/** Filters kept in the address, so that a filtered list can be bookmarked or shared. */
export const listSearch = z.object({
  q: text,
  status: text,
  type: text,
  shipment: text,
  customer: text,
  from: text,
  to: text,
});
export type ListSearch = z.infer<typeof listSearch>;
