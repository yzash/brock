import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { PagedList } from '@/components/data-list';
import { SchemaForm } from '@/components/schema-form';
import {
  Badge,
  Button,
  buttonClass,
  Card,
  Empty,
  Loading,
  Modal,
  PageTitle,
  Problem,
  ShipmentStatus,
} from '@/components/ui';
import { CustomerSchema, customerFields } from '@/features/customer-form';
import { StaffDocuments } from '@/features/staff-documents';
import { fetchShipments, outstandingQuery } from '@/features/queries';
import { Reference } from '@/features/shipment-parts';
import { UserList } from '@/features/users';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import { setPreview } from '@/lib/preview';
import { toFormValues } from '@/lib/schema';
import { useSession } from '@/lib/session';
import { ok, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/customers/$id')({ component: Customer });

function Customer() {
  const { id } = Route.useParams();
  const { can } = useSession();
  const { busy, error: actionError, run, save } = useAction();
  const [editing, setEditing] = useState(false);
  const {
    data: customer,
    error,
    isPending,
  } = useQuery({
    queryKey: ['customer', id],
    queryFn: () =>
      ok(
        supabase
          .from('customers')
          .select('*, profiles(*)')
          .eq('id', id)
          .order('full_name', { referencedTable: 'profiles' })
          .maybeSingle(),
      ),
  });
  const { data: outstanding = [] } = useQuery(outstandingQuery);
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (!customer) return <Empty>This customer was not found.</Empty>;
  const owed = outstanding.filter((row) => row.customer_id === id);
  const mayEdit = can('owner', 'operations');

  return (
    <>
      <Link to="/admin/customers" className="link mb-4 inline-block">
        All customers
      </Link>
      <PageTitle
        title={customer.name}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              busy={busy}
              onClick={() =>
                void run(async () => {
                  const preview = await ok(supabase.rpc('start_customer_preview', { p_customer_id: id }));
                  setPreview({ id: preview, customerId: id, customerName: customer.name });
                  // A full page load, so nothing staff can see stays in memory during the preview.
                  window.location.assign('/');
                })
              }
            >
              View as this customer
            </Button>
            {mayEdit && (
              <Link to="/admin/shipments/new" search={{ customer: id }} className={buttonClass()}>
                New shipment
              </Link>
            )}
          </div>
        }
      >
        {customer.country} {!customer.is_active && <Badge tone="danger">Switched off</Badge>}
      </PageTitle>
      <Problem error={actionError} />

      <div className="space-y-4">
        <Card title="Users">
          <UserList users={customer.profiles} customerId={id} />
        </Card>
        <Card title="Shipments">
          <PagedList
            label="Shipments"
            queryKey={['shipments', { customer: id }]}
            fetchPage={(from, to) => fetchShipments({ customer: id }, from, to)}
            empty="No shipments yet."
            columns={[
              {
                header: 'Reference',
                cell: (row) => (
                  <Link to="/admin/shipments/$id" params={{ id: row.id }} className="link">
                    <Reference>{row.reference}</Reference>
                  </Link>
                ),
              },
              { header: 'Product', cell: (row) => row.product },
              { header: 'Quantity', cell: (row) => formatQuantity(row.quantity, row.quantity_unit) },
              { header: 'ETA', cell: (row) => formatDate(row.eta) },
              { header: 'Status', cell: (row) => <ShipmentStatus status={row.status} /> },
            ]}
          />
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card
            title="Outstanding"
            action={
              <Link to="/admin/invoices" search={{ customer: id }} className="link">
                Invoices
              </Link>
            }
          >
            {owed.length ? (
              owed.map((row) => (
                <p key={row.currency} className="text-2xl font-medium">
                  {formatMoney(row.outstanding ?? 0, row.currency ?? '')}
                </p>
              ))
            ) : (
              <p className="text-slate">Nothing is outstanding.</p>
            )}
          </Card>
          <Card
            title="Company details"
            action={
              mayEdit && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )
            }
          >
            <p className="whitespace-pre-wrap">{customer.address ?? 'No address recorded.'}</p>
          </Card>
        </div>
        <Card title="Documents not tied to a shipment">
          <StaffDocuments customerId={id} shipmentId={null} />
        </Card>
      </div>

      {editing && (
        <Modal title="Company details" onClose={() => setEditing(false)}>
          <SchemaForm
            schema={CustomerSchema}
            defaults={toFormValues(customer)}
            fields={customerFields}
            onSubmit={async (values) => {
              await save(() => ok(supabase.from('customers').update(values).eq('id', id)), 'Saved.');
              setEditing(false);
            }}
          />
          <div className="mt-6 border-t border-hairline pt-4">
            <p className="mb-3 text-[15px]">
              {customer.is_active
                ? 'Switching the company off blocks all of its users at once. Its records are kept.'
                : 'Switching the company on gives its active users access again.'}
            </p>
            <Button
              variant={customer.is_active ? 'danger' : 'secondary'}
              busy={busy}
              onClick={async () => {
                if (
                  await run(
                    () =>
                      ok(supabase.from('customers').update({ is_active: !customer.is_active }).eq('id', id)),
                    'Saved.',
                  )
                ) {
                  setEditing(false);
                }
              }}
            >
              {customer.is_active ? 'Switch off' : 'Switch on'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
