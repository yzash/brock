import { queryOptions } from '@tanstack/react-query';
import { searchTerm } from '@/lib/format';
import { type Enum, ok, okPage, supabase } from '@/lib/supabase';

/** Shipments still under way. */
export const ACTIVE = ['booked', 'at_origin', 'in_transit', 'arrived', 'on_hold'] as const;

export interface ShipmentFilter {
  q?: string;
  status?: string;
  customer?: string;
}

/** One page of shipments, found by reference, B/L, booking, vessel, product or container number. */
export function fetchShipments(
  { q = '', status = '', customer = '' }: ShipmentFilter,
  from: number,
  to: number,
) {
  const term = searchTerm(q);
  let query = supabase
    .from('shipments')
    .select('*, customers(name), containers(container_number)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (status) query = query.eq('status', status as Enum<'shipment_status'>);
  if (customer) query = query.eq('customer_id', customer);
  if (term) {
    const columns = [
      'reference',
      'bl_number',
      'booking_number',
      'contract_reference',
      'vessel_name',
      'product',
    ];
    query = query
      .ilike('containers.container_number', `%${term.replace(/[ -]/g, '')}%`)
      .or([...columns.map((column) => `${column}.ilike.%${term}%`), 'containers.not.is.null'].join(','));
  }
  return okPage(query);
}

export const shipmentQuery = (id: string) =>
  queryOptions({
    queryKey: ['shipment', id],
    queryFn: () =>
      ok(
        supabase
          .from('shipments')
          .select('*, customers(id, name), milestones(*), containers(*), transport_legs(*), eta_revisions(*)')
          .eq('id', id)
          .order('sort_order', { referencedTable: 'milestones' })
          .order('container_number', { referencedTable: 'containers' })
          .order('created_at', { referencedTable: 'transport_legs' })
          .order('created_at', { referencedTable: 'eta_revisions', ascending: false })
          .maybeSingle(),
      ),
  });
export type ShipmentDetail = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof shipmentQuery>['queryFn']>>>
>;

/** For choosing a shipment in a form or filter. */
export const shipmentOptionsQuery = (customerId?: string) =>
  queryOptions({
    queryKey: ['shipment-options', customerId],
    queryFn: async () => {
      let query = supabase
        .from('shipments')
        .select('id, reference, product')
        .order('created_at', { ascending: false })
        .limit(500);
      if (customerId) query = query.eq('customer_id', customerId);
      const rows = await ok(query);
      return rows.map((row) => [row.id, `${row.reference}, ${row.product}`] as const);
    },
  });

export const documentTypesQuery = queryOptions({
  queryKey: ['document-types'],
  staleTime: 5 * 60_000,
  queryFn: () => ok(supabase.from('document_types').select('*').order('sort_order')),
});

export const customerOptionsQuery = queryOptions({
  queryKey: ['customer-options'],
  queryFn: async () => {
    const rows = await ok(supabase.from('customers').select('id, name').eq('is_active', true).order('name'));
    return rows.map((row) => [row.id, row.name] as const);
  },
});

export const outstandingQuery = queryOptions({
  queryKey: ['outstanding'],
  queryFn: () => ok(supabase.from('customer_outstanding').select('*').order('currency')),
});

export const unreadQuery = queryOptions({
  queryKey: ['unread'],
  refetchInterval: 60_000,
  queryFn: () =>
    countOf(supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)),
});

/** The number of rows a `head: true` query matches. */
export async function countOf(
  request: PromiseLike<{ count: number | null; error: { message: string; code?: string } | null }>,
): Promise<number> {
  const { count, error } = await request;
  await ok(Promise.resolve({ data: null, error }));
  return count ?? 0;
}
