import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect } from '@/components/filters';
import { PageTitle } from '@/components/ui';
import { fetchDocuments, useDocumentTypeOptions } from '@/features/document-list';
import { customerOptionsQuery } from '@/features/queries';
import { Reference } from '@/features/shipment-parts';
import { staffDocumentColumns } from '@/features/staff-documents';
import { documentStatusLabel } from '@/lib/format';
import { listSearch, type ListSearch } from '@/lib/search';

export const Route = createFileRoute('/admin/documents')({
  validateSearch: listSearch,
  component: Documents,
});

function Documents() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const set = (change: Partial<ListSearch>) =>
    void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true });
  const { data: customers = [] } = useQuery(customerOptionsQuery);
  const types = useDocumentTypeOptions();
  return (
    <>
      <PageTitle title="Documents">Add documents from the shipment they belong to.</PageTitle>
      <FilterBar>
        <FilterSelect
          label="Customer"
          value={search.customer ?? ''}
          options={customers}
          onPick={(customer) => set({ customer: customer || undefined })}
        />
        <FilterSelect
          label="Type"
          value={search.type ?? ''}
          options={types}
          onPick={(type) => set({ type: type || undefined })}
        />
        <FilterSelect
          label="Status"
          value={search.status ?? ''}
          options={Object.entries(documentStatusLabel)}
          onPick={(status) => set({ status: status || undefined })}
        />
      </FilterBar>
      <PagedList
        label="Documents"
        queryKey={['staff-documents', search]}
        fetchPage={(from, to) => fetchDocuments(search, from, to)}
        empty={
          Object.values(search).some(Boolean)
            ? 'No documents match these filters.'
            : 'No documents yet. Open a shipment to add the first one.'
        }
        columns={[
          staffDocumentColumns[0]!,
          {
            header: 'For',
            cell: (row) => (
              <>
                {row.shipments && (
                  <Link to="/admin/shipments/$id" params={{ id: row.shipments.id }} className="link">
                    <Reference>{row.shipments.reference}</Reference>
                  </Link>
                )}
                <p className="text-sm text-slate">{row.customers.name}</p>
              </>
            ),
          },
          ...staffDocumentColumns.slice(1),
        ]}
      />
    </>
  );
}
