import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterDate, FilterSelect } from '@/components/filters';
import { Button, PageTitle } from '@/components/ui';
import {
  CustomerDocumentActions,
  CustomerUpload,
  documentColumns,
  fetchDocuments,
  useDocumentTypeOptions,
} from '@/features/document-list';
import { shipmentOptionsQuery } from '@/features/queries';
import { ShipmentLink } from '@/features/shipment-parts';
import { documentStatusLabel } from '@/lib/format';
import { listSearch, type ListSearch } from '@/lib/search';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/_customer/documents')({
  validateSearch: listSearch,
  component: Documents,
});

function Documents() {
  const { can } = useSession();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const set = (change: Partial<ListSearch>) =>
    void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true });
  const { data: shipments = [] } = useQuery(shipmentOptionsQuery());
  const types = useDocumentTypeOptions();
  const [uploading, setUploading] = useState(false);
  const filtered = Object.values(search).some(Boolean);
  return (
    <>
      <PageTitle
        title={
          <>
            Documents <em>centre</em>
          </>
        }
        action={
          can('customer') &&
          shipments.length > 0 && <Button onClick={() => setUploading(true)}>Upload a document</Button>
        }
      />
      <FilterBar>
        <FilterSelect
          label="Type"
          value={search.type ?? ''}
          options={types}
          onPick={(type) => set({ type: type || undefined })}
        />
        <FilterSelect
          label="Shipment"
          value={search.shipment ?? ''}
          options={shipments}
          onPick={(shipment) => set({ shipment: shipment || undefined })}
        />
        <FilterSelect
          label="Status"
          value={search.status ?? ''}
          options={Object.entries(documentStatusLabel).filter(([status]) => status !== 'draft')}
          onPick={(status) => set({ status: status || undefined })}
        />
        <FilterDate
          label="From"
          value={search.from ?? ''}
          onPick={(from) => set({ from: from || undefined })}
        />
        <FilterDate label="To" value={search.to ?? ''} onPick={(to) => set({ to: to || undefined })} />
      </FilterBar>
      <PagedList
        label="Documents"
        queryKey={['documents', search]}
        fetchPage={(from, to) => fetchDocuments(search, from, to)}
        empty={
          filtered
            ? 'No documents match these filters.'
            : 'Documents appear here once your shipment is booked.'
        }
        columns={[
          documentColumns[0]!,
          {
            header: 'Shipment',
            cell: (row) =>
              row.shipments ? (
                <ShipmentLink id={row.shipments.id} reference={row.shipments.reference} />
              ) : (
                'General'
              ),
          },
          ...documentColumns.slice(1),
          { header: 'Action', cell: (row) => <CustomerDocumentActions document={row} /> },
        ]}
      />
      {uploading && <CustomerUpload onClose={() => setUploading(false)} />}
    </>
  );
}
