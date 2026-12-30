import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { SchemaForm } from '@/components/schema-form';
import {
  Button,
  Card,
  Empty,
  Loading,
  Modal,
  PageTitle,
  Problem,
  Progress,
  ShipmentStatus,
} from '@/components/ui';
import { customerOptionsQuery, shipmentQuery } from '@/features/queries';
import { ShipmentSchema, shipmentFields } from '@/features/shipment-form';
import {
  ContainerList,
  CustomsFacts,
  LegFacts,
  LegTitle,
  Overview,
  Reference,
  route,
  ScheduleCard,
  Timeline,
  VesselCard,
} from '@/features/shipment-parts';
import { StaffDocuments } from '@/features/staff-documents';
import {
  AddContainersDialog,
  ContainerDialog,
  InternalCard,
  LegDialog,
  MilestoneDialog,
  RemoveButton,
  ScheduleDialog,
  StatusDialog,
} from '@/features/staff-shipment';
import { useShare } from '@/features/use-share';
import { formatDateTime, progress } from '@/lib/format';
import { toFormValues } from '@/lib/schema';
import { useSession } from '@/lib/session';
import { ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/shipments/$id')({ component: Shipment });

type Dialog =
  | { name: 'edit' | 'dates' | 'status' | 'containers' }
  | { name: 'milestone'; milestone: Row<'milestones'> }
  | { name: 'container'; container: Row<'containers'> }
  | { name: 'leg'; leg: Row<'transport_legs'> | null };

function Shipment() {
  const { id } = Route.useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const { busy, error: actionError, run, save } = useAction();
  const { data: shipment, error, isPending } = useQuery(shipmentQuery(id));
  const { data: customers = [] } = useQuery(customerOptionsQuery);
  const share = useShare(shipment?.customer_id);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (!shipment) return <Empty>This shipment was not found.</Empty>;

  const mayEdit = can('owner', 'operations');
  const draft = shipment.status === 'draft';
  const next = shipment.milestones.find((milestone) => !milestone.actual_at);
  const edit = (name: 'edit' | 'dates' | 'status' | 'containers', label: string) =>
    mayEdit && (
      <Button variant="secondary" onClick={() => setDialog({ name })}>
        {label}
      </Button>
    );

  return (
    <>
      <Link to="/admin/shipments" className="link mb-4 inline-block">
        All shipments
      </Link>
      <PageTitle title={shipment.product} action={<ShipmentStatus status={shipment.status} />}>
        <Reference>{shipment.reference}</Reference> for{' '}
        <Link to="/admin/customers/$id" params={{ id: shipment.customers.id }} className="link">
          {shipment.customers.name}
        </Link>
        , {route(shipment)}. Last update {formatDateTime(shipment.last_activity_at)}.
      </PageTitle>
      {shipment.status_reason && (
        <p className="mb-4 rounded-input bg-danger-tint px-4 py-3 text-danger-deep">
          {shipment.status_reason}
        </p>
      )}

      {mayEdit && (
        <div className="mb-5 flex flex-wrap gap-2">
          {draft ? (
            <Button
              busy={busy}
              onClick={() =>
                void run(() => ok(supabase.from('shipments').update({ status: 'booked' }).eq('id', id)), {
                  text: 'Published. The customer can see it and has been told.',
                  action: share(
                    `Your booking ${shipment.reference} for ${shipment.product} is confirmed.`,
                    `/shipments/${id}`,
                  ),
                })
              }
            >
              Publish to the customer
            </Button>
          ) : (
            next && (
              <Button
                onClick={() => setDialog({ name: 'milestone', milestone: next })}
                className="max-w-full"
              >
                Mark done: {next.label}
              </Button>
            )
          )}
          {edit('edit', 'Edit')}
          {!draft && edit('status', 'Hold, cancel or change status')}
          <Button
            variant="secondary"
            busy={busy}
            onClick={async () => {
              let copy = '';
              const copied = await run(async () => {
                copy = await ok(supabase.rpc('duplicate_shipment', { p_shipment_id: id }));
              }, 'Copied as a new draft. Check the quantity and add the dates.');
              if (copied) await navigate({ to: '/admin/shipments/$id', params: { id: copy } });
            }}
          >
            Duplicate
          </Button>
          {draft && (
            <RemoveButton
              busy={busy}
              label="Delete draft"
              onRemove={async () => {
                if (await run(() => ok(supabase.from('shipments').delete().eq('id', id)), 'Draft deleted.')) {
                  await navigate({ to: '/admin/shipments' });
                }
              }}
            />
          )}
        </div>
      )}
      <Problem error={actionError} />
      <Progress value={progress(shipment.milestones)} label="Progress of the shipment" />

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-5">
        <Card title="Milestones" className="lg:col-span-2">
          <Timeline
            milestones={shipment.milestones}
            action={
              mayEdit
                ? (milestone) => (
                    <Button
                      variant={milestone.actual_at ? 'quiet' : 'secondary'}
                      className="self-start px-4"
                      aria-label={`${milestone.actual_at ? 'Change' : 'Mark done'}: ${milestone.label}`}
                      onClick={() => setDialog({ name: 'milestone', milestone })}
                    >
                      {milestone.actual_at ? 'Change' : 'Done'}
                    </Button>
                  )
                : () => null
            }
          />
        </Card>
        <div className="space-y-4 lg:col-span-3">
          <ScheduleCard shipment={shipment} action={edit('dates', 'Change dates')} />
          <VesselCard shipment={shipment} />
          <Card title="Cargo and booking">
            <Overview shipment={shipment} />
          </Card>
          <Card title="Customs">
            <CustomsFacts shipment={shipment} />
          </Card>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <Card title="Documents">
          <StaffDocuments customerId={shipment.customer_id} shipmentId={id} reference={shipment.reference} />
        </Card>
        {shipment.mode !== 'bulk_vessel' && (
          <Card title="Containers" action={edit('containers', 'Add containers')}>
            <ContainerList
              shipment={shipment}
              action={
                mayEdit
                  ? (container) => (
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${container.container_number}`}
                        onClick={() => setDialog({ name: 'container', container })}
                      >
                        Edit
                      </Button>
                    )
                  : undefined
              }
            />
          </Card>
        )}
        <Card
          title="Inland transport"
          action={
            mayEdit && (
              <Button variant="secondary" onClick={() => setDialog({ name: 'leg', leg: null })}>
                Add a transport leg
              </Button>
            )
          }
        >
          {shipment.transport_legs.length === 0 && <p className="text-slate">No trucks recorded yet.</p>}
          <div className="space-y-6">
            {shipment.transport_legs.map((leg) => (
              <div key={leg.id}>
                <div className="flex items-start justify-between gap-3">
                  <LegTitle leg={leg} />
                  {mayEdit && (
                    <Button
                      variant="secondary"
                      aria-label={`Edit ${leg.origin} to ${leg.destination}`}
                      onClick={() => setDialog({ name: 'leg', leg })}
                    >
                      Edit
                    </Button>
                  )}
                </div>
                <LegFacts leg={leg} unit={shipment.quantity_unit} />
              </div>
            ))}
          </div>
        </Card>
        <InternalCard shipmentId={id} editable={mayEdit} />
      </div>

      {dialog?.name === 'milestone' && (
        <MilestoneDialog shipment={shipment} milestone={dialog.milestone} onClose={close} />
      )}
      {dialog?.name === 'dates' && <ScheduleDialog shipment={shipment} onClose={close} />}
      {dialog?.name === 'status' && <StatusDialog shipment={shipment} onClose={close} />}
      {dialog?.name === 'containers' && <AddContainersDialog shipmentId={id} onClose={close} />}
      {dialog?.name === 'container' && <ContainerDialog container={dialog.container} onClose={close} />}
      {dialog?.name === 'leg' && <LegDialog shipment={shipment} leg={dialog.leg} onClose={close} />}
      {dialog?.name === 'edit' && (
        <Modal title={`Edit ${shipment.reference}`} onClose={close}>
          <SchemaForm
            schema={ShipmentSchema}
            defaults={toFormValues(shipment)}
            fields={shipmentFields({ customers, editing: true, published: shipment.published_at !== null })}
            onSubmit={async ({ direction: _direction, mode: _mode, customer_id, etd, eta, ...values }) => {
              const movable = shipment.published_at ? {} : { customer_id, etd, eta };
              await save(
                () =>
                  ok(
                    supabase
                      .from('shipments')
                      .update({ ...values, ...movable })
                      .eq('id', id),
                  ),
                'Shipment saved.',
              );
              close();
            }}
          />
        </Modal>
      )}
    </>
  );
}
