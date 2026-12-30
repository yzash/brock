import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, SearchBox } from '@/components/filters';
import { PageTitle, ShipmentStatus } from '@/components/ui';
import { fetchShipments } from '@/features/queries';
import { Reference, ShipmentLink } from '@/features/shipment-parts';
import { formatDate, formatQuantity } from '@/lib/format';
import { listSearch } from '@/lib/search';

export const Route = createFileRoute('/_customer/bookings')({
  validateSearch: listSearch,
  component: Bookings,
});

function Bookings() {
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const onSearch = useCallback(
    (value: string) => void navigate({ search: { q: value || undefined }, replace: true }),
    [navigate],
  );
  return (
    <>
      <PageTitle
        title={
          <>
            My <em>bookings</em>
          </>
        }
      >
        Every order and booking, past and upcoming.
      </PageTitle>
      <FilterBar>
        <SearchBox label="PO, booking number or product" value={q ?? ''} onSearch={onSearch} />
      </FilterBar>
      <PagedList
        label="Bookings"
        queryKey={['bookings', q]}
        fetchPage={(from, to) => fetchShipments({ q }, from, to)}
        empty={q ? 'No bookings match.' : 'Bookings appear here as soon as our office confirms your order.'}
        columns={[
          { header: 'Reference', cell: (row) => <ShipmentLink id={row.id} reference={row.reference} /> },
          { header: 'Contract or PO', cell: (row) => row.contract_reference ?? 'Not set' },
          {
            header: 'Booking number',
            cell: (row) => (row.booking_number ? <Reference>{row.booking_number}</Reference> : 'Not set'),
          },
          { header: 'Shipping line', cell: (row) => row.shipping_line ?? 'Not set' },
          { header: 'Product', cell: (row) => row.product },
          { header: 'Quantity', cell: (row) => formatQuantity(row.quantity, row.quantity_unit) },
          { header: 'Booked on', cell: (row) => formatDate(row.booking_date) },
          { header: 'Status', cell: (row) => <ShipmentStatus status={row.status} /> },
        ]}
      />
    </>
  );
}
