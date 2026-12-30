import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { addressLine, company, whatsappLink } from '@bri/brand/company';
import { PagedList } from '@/components/data-list';
import { SchemaForm } from '@/components/schema-form';
import { Button, Card, Modal, PageTitle } from '@/components/ui';
import { shipmentOptionsQuery } from '@/features/queries';
import { ExternalAction } from '@/features/shipment-parts';
import { TicketStatus } from '@/features/support';
import { formatDateTime, ticketCategoryLabel } from '@/lib/format';
import { listSearch } from '@/lib/search';
import { useSession } from '@/lib/session';
import { type Enum, ok, okPage, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/_customer/support/')({
  validateSearch: listSearch,
  component: Support,
});

const Schema = z.object({
  shipment: z.string(),
  category: z.enum(['documents', 'delay', 'quality', 'payment', 'other']),
  subject: z.string().trim().min(3, 'Give it a short title').max(200),
  body: z.string().trim().min(1, 'Tell us what happened').max(5000),
});

function Support() {
  const { can } = useSession();
  const { shipment } = Route.useSearch();
  const navigate = useNavigate();
  const { save } = useAction();
  const { data: shipments } = useQuery(shipmentOptionsQuery());
  const [asking, setAsking] = useState(Boolean(shipment));
  return (
    <>
      <PageTitle
        title={
          <>
            Help and <em>support</em>
          </>
        }
        action={can('customer') && <Button onClick={() => setAsking(true)}>Raise a query</Button>}
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PagedList
            label="Your queries"
            queryKey={['tickets']}
            fetchPage={(from, to) =>
              okPage(
                supabase
                  .from('tickets')
                  .select('*, shipments(reference)', { count: 'exact' })
                  .order('last_message_at', { ascending: false })
                  .range(from, to),
              )
            }
            empty="Your queries and our replies appear here. Raise one at any time and choose the shipment it is about."
            columns={[
              {
                header: 'Query',
                cell: (row) => (
                  <Link to="/support/$id" params={{ id: row.id }} className="link">
                    {row.subject}
                  </Link>
                ),
              },
              {
                header: 'About',
                cell: (row) =>
                  `${ticketCategoryLabel[row.category]}${row.shipments ? `, ${row.shipments.reference}` : ''}`,
              },
              { header: 'Last message', cell: (row) => formatDateTime(row.last_message_at) },
              { header: 'Status', cell: (row) => <TicketStatus status={row.status} /> },
            ]}
          />
        </div>
        <Card title="Our office">
          <address className="space-y-2 not-italic">
            <p>{addressLine}</p>
            {company.phones.map((phone) => (
              <p key={phone.tel}>
                <a href={`tel:${phone.tel}`} className="link">
                  {phone.display}
                </a>
              </p>
            ))}
            <p>
              <a href={`mailto:${company.email}`} className="link break-all">
                {company.email}
              </a>
            </p>
          </address>
          <div className="mt-4">
            <ExternalAction href={whatsappLink('Hello, I have a question about my shipment.')}>
              WhatsApp
            </ExternalAction>
          </div>
        </Card>
      </div>
      {asking && can('customer') && shipments && (
        <Modal title="Raise a query" onClose={() => setAsking(false)}>
          <SchemaForm
            schema={Schema}
            defaults={{ shipment: shipment ?? '' }}
            fields={[
              {
                name: 'shipment',
                label: 'Shipment',
                type: 'select',
                options: [['', 'Not about one shipment'], ...shipments],
                wide: true,
              },
              {
                name: 'category',
                label: 'What is it about?',
                type: 'select',
                options: Object.entries(ticketCategoryLabel),
              },
              { name: 'subject', label: 'Title', wide: true },
              { name: 'body', label: 'Message', type: 'textarea' },
            ]}
            submitLabel="Send"
            onSubmit={async (values) => {
              let id = '';
              await save(async () => {
                id = await ok(
                  supabase.rpc('create_ticket', {
                    p_category: values.category as Enum<'ticket_category'>,
                    p_subject: values.subject,
                    p_body: values.body,
                    p_shipment_id: values.shipment || undefined,
                  }),
                );
              }, 'Your query has been sent.');
              await navigate({ to: '/support/$id', params: { id } });
            }}
          />
        </Modal>
      )}
    </>
  );
}
