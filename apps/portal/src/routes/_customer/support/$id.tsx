import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Card, Empty, Loading, PageTitle, Problem } from '@/components/ui';
import { ShipmentLink } from '@/features/shipment-parts';
import { ReplyForm, Thread, ticketQuery, TicketStatus } from '@/features/support';
import { ticketCategoryLabel } from '@/lib/format';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/_customer/support/$id')({ component: Ticket });

function Ticket() {
  const { id } = Route.useParams();
  const { can } = useSession();
  const { data: ticket, error, isPending } = useQuery(ticketQuery(id));
  const [sent, setSent] = useState(0);
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (!ticket) return <Empty>This query was not found.</Empty>;
  return (
    <>
      <Link to="/support" className="link mb-4 inline-block">
        All queries
      </Link>
      <PageTitle title={ticket.subject} action={<TicketStatus status={ticket.status} />}>
        {ticketCategoryLabel[ticket.category]} {ticket.shipments && <ShipmentLink {...ticket.shipments} />}
      </PageTitle>
      <Thread messages={ticket.ticket_messages} />
      {can('customer') && (
        <Card className="mt-6">
          {ticket.status === 'closed' && (
            <p className="mb-3 text-slate">This query is closed. A reply opens it again.</p>
          )}
          <ReplyForm key={sent} ticketId={id} onSent={() => setSent(sent + 1)} />
        </Card>
      )}
    </>
  );
}
