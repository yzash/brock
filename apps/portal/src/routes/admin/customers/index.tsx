import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, SearchBox } from '@/components/filters';
import { SchemaForm } from '@/components/schema-form';
import { Badge, Button, Modal, PageTitle } from '@/components/ui';
import { CustomerSchema, customerFields } from '@/features/customer-form';
import { searchTerm } from '@/lib/format';
import { listSearch } from '@/lib/search';
import { useSession } from '@/lib/session';
import { ok, okPage, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/customers/')({
  validateSearch: listSearch,
  component: Customers,
});

function Customers() {
  const { can } = useSession();
  const { save } = useAction();
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const onSearch = useCallback(
    (value: string) => void navigate({ search: { q: value || undefined }, replace: true }),
    [navigate],
  );
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageTitle
        title="Customers"
        action={can('owner', 'operations') && <Button onClick={() => setAdding(true)}>Add a customer</Button>}
      />
      <FilterBar>
        <SearchBox label="Company name" value={q ?? ''} onSearch={onSearch} />
      </FilterBar>
      <PagedList
        label="Customers"
        queryKey={['customers', q]}
        fetchPage={(from, to) => {
          let query = supabase
            .from('customers')
            .select('*, profiles(count), shipments(count)', { count: 'exact' })
            .order('name')
            .range(from, to);
          if (q) query = query.ilike('name', `%${searchTerm(q)}%`);
          return okPage(query);
        }}
        empty={q ? 'No customers match.' : 'Add the first customer, then add its users and shipments.'}
        columns={[
          {
            header: 'Company',
            cell: (row) => (
              <Link to="/admin/customers/$id" params={{ id: row.id }} className="link">
                {row.name}
              </Link>
            ),
          },
          { header: 'Country', cell: (row) => row.country },
          { header: 'Users', cell: (row) => row.profiles[0]?.count ?? 0 },
          { header: 'Shipments', cell: (row) => row.shipments[0]?.count ?? 0 },
          {
            header: 'Access',
            cell: (row) => (
              <Badge tone={row.is_active ? 'leaf' : 'danger'}>
                {row.is_active ? 'Active' : 'Switched off'}
              </Badge>
            ),
          },
        ]}
      />
      {adding && (
        <Modal title="Add a customer" onClose={() => setAdding(false)}>
          <SchemaForm
            schema={CustomerSchema}
            defaults={{}}
            fields={customerFields}
            submitLabel="Add customer"
            onSubmit={async (values) => {
              let id = '';
              await save(async () => {
                id = (await ok(supabase.from('customers').insert(values).select('id').single())).id;
              });
              await navigate({ to: '/admin/customers/$id', params: { id } });
            }}
          />
        </Modal>
      )}
    </>
  );
}
