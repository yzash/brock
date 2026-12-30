import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { FileText, LifeBuoy, Package, ReceiptText } from 'lucide-react';
import { Card, Empty, Loading, PageTitle, Problem, Progress, ShipmentStatus } from '@/components/ui';
import { countOf, outstandingQuery, unreadQuery } from '@/features/queries';
import { route, ShipmentLink } from '@/features/shipment-parts';
import { formatDate, formatMoney, isoDay, progress } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ok, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer/')({ component: Dashboard });

const dashboardQuery = {
  queryKey: ['dashboard'],
  queryFn: async () => {
    const shipments = () => supabase.from('shipments').select('id', { count: 'exact', head: true });
    const [total, transit, completed, pending, arrivals, latest] = await Promise.all([
      countOf(shipments()),
      countOf(shipments().eq('status', 'in_transit')),
      countOf(shipments().eq('status', 'completed')),
      countOf(
        supabase
          .from('documents')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'awaiting_approval'),
      ),
      ok(
        supabase
          .from('shipments')
          .select('id, reference, product, vessel_name, discharge_port, eta')
          .in('status', ['booked', 'at_origin', 'in_transit'])
          .gte('eta', isoDay())
          .lte('eta', isoDay(14))
          .order('eta')
          .limit(10),
      ),
      ok(
        supabase
          .from('shipments')
          .select('*, milestones(label, actual_at, sort_order)')
          .neq('status', 'cancelled')
          .order('last_activity_at', { ascending: false })
          .order('sort_order', { referencedTable: 'milestones' })
          .limit(1)
          .maybeSingle(),
      ),
    ]);
    return { total, transit, completed, pending, arrivals, latest };
  },
};

function Dashboard() {
  const { profile, readOnly } = useSession();
  const { data, error } = useQuery(dashboardQuery);
  const { data: outstanding } = useQuery(outstandingQuery);
  const { data: unread = 0 } = useQuery(unreadQuery);
  if (error) return <Problem error={error} />;
  if (!data) return <Loading />;
  const { latest, arrivals } = data;
  const done = latest?.milestones.filter((milestone) => milestone.actual_at) ?? [];
  const share = progress(latest?.milestones ?? []);

  return (
    <>
      <PageTitle
        title={
          readOnly ? (
            'Dashboard'
          ) : (
            <>
              Hello, <em>{profile.full_name.split(' ')[0]}</em>
            </>
          )
        }
      >
        {unread > 0 ? (
          <Link to="/notifications" className="link">
            {unread === 1 ? '1 unread notification' : `${unread} unread notifications`}
          </Link>
        ) : (
          'You are up to date.'
        )}
      </PageTitle>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Total shipments" value={data.total} tone="bg-hairline/60" />
        <Figure label="In transit" value={data.transit} tone="bg-tide-tint text-tide-deep" />
        <Figure label="Completed" value={data.completed} tone="bg-leaf-tint text-leaf-deep" />
        <Figure label="Documents pending" value={data.pending} tone="bg-turmeric-tint text-turmeric-deep" />
      </dl>

      <nav aria-label="Quick access" className="my-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ['/shipments', 'Track Shipment', Package],
            ['/documents', 'My Documents', FileText],
            ['/accounts', 'Invoices', ReceiptText],
            ['/support', 'Support', LifeBuoy],
          ] as const
        ).map(([to, label, Icon]) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-16 items-center gap-3 rounded-card border border-hairline bg-white px-4 font-medium hover:border-tide"
          >
            <Icon className="size-5 shrink-0 text-tide" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      {latest ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card
            title="Most recent shipment"
            action={<ShipmentStatus status={latest.status} />}
            className="bg-linear-to-br from-tide-tint/60 to-leaf-tint/60 lg:col-span-2"
          >
            <p className="font-display text-3xl">{latest.product}</p>
            <p className="mb-5 text-slate">
              <ShipmentLink id={latest.id} reference={latest.reference} /> {route(latest)}
            </p>
            <Progress value={share} label="Progress of the shipment" />
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-[15px]">
              <span>{done.at(-1)?.label ?? 'Not started'}</span>
              <span>ETA {formatDate(latest.eta, 'to be confirmed')}</span>
            </div>
          </Card>

          <Card title="Outstanding">
            {outstanding?.length ? (
              <ul className="space-y-3">
                {outstanding.map((row) => (
                  <li key={row.currency}>
                    <p className="text-2xl font-medium">
                      {formatMoney(row.outstanding ?? 0, row.currency ?? '')}
                    </p>
                    {(row.overdue ?? 0) > 0 && (
                      <p className="text-sm text-danger-deep">
                        {formatMoney(row.overdue!, row.currency!)} is overdue
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate">
                Nothing is outstanding. Amounts appear here once an invoice is recorded.
              </p>
            )}
          </Card>

          <Card title="Arriving in the next 14 days" className="lg:col-span-3">
            {arrivals.length ? (
              <ul className="divide-y divide-hairline">
                {arrivals.map((shipment) => (
                  <li
                    key={shipment.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-6 py-3 first:pt-0 last:pb-0"
                  >
                    <span>
                      <ShipmentLink id={shipment.id} reference={shipment.reference} /> {shipment.product}
                    </span>
                    <span className="text-slate">
                      {[shipment.vessel_name, shipment.discharge_port, formatDate(shipment.eta)]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate">
                No arrivals are due. Shipments appear here two weeks before their ETA.
              </p>
            )}
          </Card>
        </div>
      ) : (
        <Empty>Your shipments appear here as soon as our office confirms your first booking.</Empty>
      )}
    </>
  );
}

const Figure = ({ label, value, tone }: { label: string; value: number; tone: string }) => (
  <div className={`flex flex-col-reverse justify-end rounded-card p-4 sm:p-5 ${tone}`}>
    <dt className="text-sm sm:text-[15px]">{label}</dt>
    <dd className="text-4xl font-medium tracking-tight sm:text-5xl">{value}</dd>
  </div>
);
