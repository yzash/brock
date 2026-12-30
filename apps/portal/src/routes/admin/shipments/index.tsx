import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect, SearchBox } from '@/components/filters';
import { buttonClass, PageTitle, ShipmentStatus } from '@/components/ui';
import { customerOptionsQuery, fetchShipments } from '@/features/queries';
import { Reference, route } from '@/features/shipment-parts';
import { formatDate, statusLabel } from '@/lib/format';
import { listSearch, type ListSearch } from '@/lib/search';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/admin/shipments/')({
  validateSearch: listSearch,
  component: Shipments,
});

function Shipments() {
  const { can } = useSession();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: customers = [] } = useQuery(customerOptionsQuery);
  const set = useCallback(
    (change: Partial<ListSearch>) =>
      void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true }),
    [navigate],
  );
  const onSearch = useCallback((q: string) => set({ q: q || undefined }), [set]);
  return (
    <>
      <PageTitle
        title="Shipments"
        action={
          can('owner', 'operations') && (
            <Link to="/admin/shipments/new" className={buttonClass()}>
              New shipment
            </Link>
          )
        }
      />
      <FilterBar>
        <SearchBox
          label="Reference, B/L, container, vessel or product"
          value={search.q ?? ''}
          onSearch={onSearch}
        />
        <FilterSelect
          label="Status"
          value={search.status ?? ''}
          options={Object.entries(statusLabel)}
          onPick={(status) => set({ status: status || undefined })}
        />
        <FilterSelect
          label="Customer"
          value={search.customer ?? ''}
          options={customers}
          onPick={(customer) => set({ customer: customer || undefined })}
        />
      </FilterBar>
      <PagedList
        label="Shipments"
        queryKey={['shipments', search]}
        fetchPage={(from, to) => fetchShipments(search, from, to)}
        empty={
          search.q || search.status || search.customer
            ? 'No shipments match.'
            : 'No shipments yet. Create the first one.'
        }
        columns={[
          {
            header: 'Reference',
            cell: (row) => (
              <Link to="/admin/shipments/$id" params={{ id: row.id }} className="link">
                <Reference>{row.reference}</Reference>
              </Link>
            ),
          },
          { header: 'Customer', cell: (row) => row.customers.name },
          { header: 'Product', cell: (row) => row.product },
          { header: 'Route', cell: (row) => route(row) },
          { header: 'ETA', cell: (row) => formatDate(row.eta) },
          { header: 'Status', cell: (row) => <ShipmentStatus status={row.status} /> },
        ]}
      />
    </>
  );
}
