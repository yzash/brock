import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect } from '@/components/filters';
import { PageTitle } from '@/components/ui';
import { TicketStatus } from '@/features/support';
import { formatDateTime, ticketCategoryLabel } from '@/lib/format';
import { listSearch } from '@/lib/search';
import { type Enum, okPage, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/admin/support/')({
  validateSearch: listSearch,
  component: SupportDesk,
});

function SupportDesk() {
  const { status } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  return (
    <>
      <PageTitle title="Support desk" />
      <FilterBar>
        <FilterSelect
          label="Status"
          value={status ?? ''}
          options={[
            ['open', 'Needs a reply'],
            ['answered', 'Answered'],
            ['closed', 'Closed'],
          ]}
          onPick={(value) => void navigate({ search: { status: value || undefined }, replace: true })}
        />
      </FilterBar>
      <PagedList
        label="Queries"
        queryKey={['staff-tickets', status]}
        fetchPage={(from, to) => {
          let query = supabase
            .from('tickets')
            .select(
              '*, customers(name), shipments(reference), assignee:profiles!tickets_assigned_to_fkey(full_name)',
              { count: 'exact' },
            )
            .order('last_message_at', { ascending: false })
            .range(from, to);
          if (status) query = query.eq('status', status as Enum<'ticket_status'>);
          return okPage(query);
        }}
        empty="Queries from customers appear here."
        columns={[
          {
            header: 'Query',
            cell: (row) => (
              <Link to="/admin/support/$id" params={{ id: row.id }} className="link">
                {row.subject}
              </Link>
            ),
          },
          { header: 'Customer', cell: (row) => row.customers.name },
          {
            header: 'About',
            cell: (row) =>
              `${ticketCategoryLabel[row.category]}${row.shipments ? `, ${row.shipments.reference}` : ''}`,
          },
          { header: 'Assigned to', cell: (row) => row.assignee?.full_name ?? 'Nobody' },
          { header: 'Last message', cell: (row) => formatDateTime(row.last_message_at) },
          { header: 'Status', cell: (row) => <TicketStatus status={row.status} staff /> },
        ]}
      />
    </>
  );
}
