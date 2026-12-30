import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Card, cn, Loading, PageTitle, Problem } from '@/components/ui';
import { countOf, outstandingQuery } from '@/features/queries';
import { Reference } from '@/features/shipment-parts';
import { formatDate, formatDateTime, formatMoney, isoDay } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ok, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/admin/')({ component: Overview });

const STALE_DAYS = 5;
const EMAILS_PER_DAY = 100;
const STORAGE_LIMIT_MB = Number(import.meta.env.VITE_STORAGE_LIMIT_MB) || 1024;

const overviewQuery = {
  queryKey: ['overview'],
  refetchInterval: 120_000,
  queryFn: async () => {
    const [arrivals, stale, approvals, overdue, tickets, enquiries, usage] = await Promise.all([
      ok(
        supabase
          .from('shipments')
          .select('id, reference, vessel_name, eta, customers(name)')
          .in('status', ['booked', 'at_origin', 'in_transit'])
          .gte('eta', isoDay())
          .lte('eta', isoDay(7))
          .order('eta')
          .limit(20),
      ),
      ok(
        supabase
          .from('shipments')
          .select('id, reference, last_activity_at, customers(name)')
          .eq('status', 'in_transit')
          .lt('last_activity_at', new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString())
          .order('last_activity_at')
          .limit(20),
      ),
      ok(
        supabase
          .from('documents')
          .select('id, title, updated_at, shipment_id, shipments(reference), customers(name)')
          .eq('status', 'awaiting_approval')
          .eq('is_current', true)
          .order('updated_at')
          .limit(20),
      ),
      ok(
        supabase
          .from('invoices')
          .select('id, number, due_date, currency, amount, amount_paid, customers(name)')
          .in('status', ['issued', 'partially_paid'])
          .in('type', ['commercial', 'debit_note'])
          .lt('due_date', isoDay())
          .order('due_date')
          .limit(20),
      ),
      ok(
        supabase
          .from('tickets')
          .select('id, subject, last_message_at, customers(name)')
          .eq('status', 'open')
          .order('last_message_at')
          .limit(20),
      ),
      countOf(supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new')),
      ok(supabase.rpc('usage_summary')) as Promise<{ storage_bytes: number; emails_today: number }>,
    ]);
    return { arrivals, stale, approvals, overdue, tickets, enquiries, usage };
  },
};

function Overview() {
  const { profile, can } = useSession();
  const { data, error } = useQuery(overviewQuery);
  const { data: outstanding = [] } = useQuery(outstandingQuery);
  if (error) return <Problem error={error} />;
  if (!data) return <Loading />;
  const storage = Math.round((data.usage.storage_bytes / 1024 ** 2 / STORAGE_LIMIT_MB) * 100);
  const totals = new Map<string, number>();
  for (const row of outstanding) {
    totals.set(row.currency!, (totals.get(row.currency!) ?? 0) + (row.outstanding ?? 0));
  }

  return (
    <>
      <PageTitle
        title={
          <>
            Hello, <em>{profile.full_name.split(' ')[0]}</em>
          </>
        }
      />
      {data.usage.emails_today >= EMAILS_PER_DAY * 0.8 && (
        <Warning>
          {data.usage.emails_today} emails have gone out today. The free email plan stops at {EMAILS_PER_DAY}{' '}
          a day, and later ones wait until tomorrow.
        </Warning>
      )}
      {storage >= 70 && (
        <Warning>Document storage is {storage}% full. Move to a larger plan before it fills up.</Warning>
      )}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <List
          title="Arriving this week"
          empty="No arrivals are due in the next seven days."
          rows={data.arrivals.map((row) => ({
            id: row.id,
            link: <ShipmentRef id={row.id} reference={row.reference} />,
            detail: `${row.customers.name}, ${row.vessel_name ?? 'no vessel named'}`,
            aside: formatDate(row.eta),
          }))}
        />
        <List
          title={`In transit, no update for ${STALE_DAYS} days`}
          tone="danger"
          empty="Every shipment in transit has a recent update."
          rows={data.stale.map((row) => ({
            id: row.id,
            link: <ShipmentRef id={row.id} reference={row.reference} />,
            detail: row.customers.name,
            aside: `Last update ${formatDate(row.last_activity_at)}`,
          }))}
        />
        <List
          title="Waiting for customer approval"
          empty="No documents are waiting for a customer."
          rows={data.approvals.map((row) => ({
            id: row.id,
            link: row.shipments ? (
              <ShipmentRef id={row.shipment_id!} reference={row.shipments.reference} />
            ) : null,
            detail: `${row.title}, ${row.customers.name}`,
            aside: `Since ${formatDate(row.updated_at)}`,
          }))}
        />
        <List
          title="Overdue invoices"
          tone="danger"
          empty="No invoices are overdue."
          rows={data.overdue.map((row) => ({
            id: row.id,
            link: (
              <Link to="/admin/invoices" search={{ q: row.number }} className="link">
                {row.number}
              </Link>
            ),
            detail: `${row.customers.name}, ${formatMoney(row.amount - row.amount_paid, row.currency)}`,
            aside: `Due ${formatDate(row.due_date)}`,
          }))}
        />
        <List
          title="Queries waiting for a reply"
          empty="Every query has a reply."
          rows={data.tickets.map((row) => ({
            id: row.id,
            link: (
              <Link to="/admin/support/$id" params={{ id: row.id }} className="link">
                {row.subject}
              </Link>
            ),
            detail: row.customers.name,
            aside: formatDateTime(row.last_message_at),
          }))}
        />
        <div className="space-y-4">
          {can('owner', 'operations') && (
            <Card title="New website enquiries">
              <p className="text-4xl font-medium">{data.enquiries}</p>
              <Link to="/admin/enquiries" search={{ status: 'new' }} className="link">
                Open the enquiries
              </Link>
            </Card>
          )}
          <Card title="Outstanding, all customers">
            {totals.size ? (
              [...totals].map(([currency, amount]) => (
                <p key={currency} className="text-2xl font-medium">
                  {formatMoney(amount, currency)}
                </p>
              ))
            ) : (
              <p className="text-slate">Nothing is outstanding.</p>
            )}
          </Card>
          <p className="px-2 text-sm text-slate">
            {data.usage.emails_today} of {EMAILS_PER_DAY} emails sent today. Document storage {storage}% used.
          </p>
        </div>
      </div>
    </>
  );
}

const ShipmentRef = ({ id, reference }: { id: string; reference: string }) => (
  <Link to="/admin/shipments/$id" params={{ id }} className="link">
    <Reference>{reference}</Reference>
  </Link>
);

const Warning = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="mb-4 rounded-input bg-turmeric-tint px-4 py-3 text-turmeric-deep">
    {children}
  </p>
);

function List({
  title,
  rows,
  empty,
  tone,
}: {
  title: string;
  rows: { id: string; link: ReactNode; detail: string; aside: string }[];
  empty: string;
  tone?: 'danger';
}) {
  return (
    <Card title={title} className={cn(tone && rows.length > 0 && 'border-danger/40')}>
      {rows.length ? (
        <ul className="divide-y divide-hairline">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 first:pt-0 last:pb-0"
            >
              <span className="min-w-0">
                {row.link} <span className="text-[15px]">{row.detail}</span>
              </span>
              <span className="text-sm text-slate">{row.aside}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-slate">{empty}</p>
      )}
    </Card>
  );
}
