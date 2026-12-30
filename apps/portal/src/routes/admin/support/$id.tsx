import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button, Card, Empty, Loading, PageTitle, Problem, Select } from '@/components/ui';
import { Reference } from '@/features/shipment-parts';
import { ReplyForm, Thread, ticketQuery, TicketStatus } from '@/features/support';
import { ticketCategoryLabel } from '@/lib/format';
import { ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/support/$id')({ component: Ticket });

function Ticket() {
  const { id } = Route.useParams();
  const { busy, error: actionError, run } = useAction();
  const { data: ticket, error, isPending } = useQuery(ticketQuery(id));
  const { data: staff = [] } = useQuery({
    queryKey: ['active-staff'],
    queryFn: () =>
      ok(
        supabase
          .from('profiles')
          .select('id, full_name')
          .neq('role', 'customer')
          .eq('is_active', true)
          .order('full_name'),
      ),
  });
  const [sent, setSent] = useState(0);
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (!ticket) return <Empty>This query was not found.</Empty>;
  const update = (values: Partial<Pick<Row<'tickets'>, 'assigned_to' | 'status'>>, message: string) =>
    run(() => ok(supabase.from('tickets').update(values).eq('id', id)), message);
  return (
    <>
      <Link to="/admin/support" className="link mb-4 inline-block">
        All queries
      </Link>
      <PageTitle title={ticket.subject} action={<TicketStatus status={ticket.status} staff />}>
        <Link to="/admin/customers/$id" params={{ id: ticket.customers.id }} className="link">
          {ticket.customers.name}
        </Link>
        , {ticketCategoryLabel[ticket.category]}
        {ticket.shipments && (
          <>
            {', '}
            <Link to="/admin/shipments/$id" params={{ id: ticket.shipments.id }} className="link">
              <Reference>{ticket.shipments.reference}</Reference>
            </Link>
          </>
        )}
      </PageTitle>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <Select
          className="basis-60"
          label="Assigned to"
          value={ticket.assigned_to ?? ''}
          disabled={busy}
          options={[['', 'Nobody'], ...staff.map((person) => [person.id, person.full_name] as const)]}
          onChange={(event) => void update({ assigned_to: event.target.value || null }, 'Assigned.')}
        />
        <Button
          variant="secondary"
          busy={busy}
          onClick={() =>
            void (ticket.status === 'closed'
              ? update({ status: 'open' }, 'Query opened again.')
              : update({ status: 'closed' }, 'Query closed.'))
          }
        >
          {ticket.status === 'closed' ? 'Open again' : 'Close this query'}
        </Button>
      </div>
      <Problem error={actionError} />
      <Thread messages={ticket.ticket_messages} />
      <Card className="mt-6">
        <ReplyForm key={sent} ticketId={id} onSent={() => setSent(sent + 1)} />
      </Card>
    </>
  );
}
