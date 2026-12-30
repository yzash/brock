import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect, SearchBox } from '@/components/filters';
import { PageTitle, ShipmentStatus } from '@/components/ui';
import { fetchShipments } from '@/features/queries';
import { route, ShipmentLink } from '@/features/shipment-parts';
import { formatDate, statusLabel } from '@/lib/format';
import { listSearch, type ListSearch } from '@/lib/search';

export const Route = createFileRoute('/_customer/shipments/')({
  validateSearch: listSearch,
  component: Shipments,
});

function Shipments() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const set = useCallback(
    (change: Partial<ListSearch>) =>
      void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true }),
    [navigate],
  );
  const onSearch = useCallback((q: string) => set({ q: q || undefined }), [set]);
  return (
    <>
      <PageTitle
        title={
          <>
            Track your <em>shipments</em>
          </>
        }
      />
      <FilterBar>
        <SearchBox label="Reference, B/L, container or vessel" value={search.q ?? ''} onSearch={onSearch} />
        <FilterSelect
          label="Status"
          value={search.status ?? ''}
          options={Object.entries(statusLabel).filter(([status]) => status !== 'draft')}
          onPick={(status) => set({ status: status || undefined })}
        />
      </FilterBar>
      <PagedList
        label="Shipments"
        queryKey={['shipments', search]}
        fetchPage={(from, to) => fetchShipments(search, from, to)}
        empty={
          search.q || search.status
            ? 'No shipments match. Try part of the reference, or clear the filters.'
            : 'Shipments appear here as soon as our office confirms your booking.'
        }
        columns={[
          { header: 'Reference', cell: (row) => <ShipmentLink id={row.id} reference={row.reference} /> },
          { header: 'Product', cell: (row) => row.product },
          { header: 'Route', cell: (row) => route(row) },
          { header: 'Vessel', cell: (row) => row.vessel_name ?? 'To be confirmed' },
          { header: 'ETA', cell: (row) => formatDate(row.eta, 'To be confirmed') },
          { header: 'Status', cell: (row) => <ShipmentStatus status={row.status} /> },
        ]}
      />
    </>
  );
}
