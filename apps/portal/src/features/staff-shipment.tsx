import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { SchemaForm } from '@/components/schema-form';
import { Button, Card, Checkbox, Input, Modal, Problem, Select, Textarea } from '@/components/ui';
import { parseContainers } from '@/lib/containers';
import { formatDate, statusLabel } from '@/lib/format';
import {
  containerNumber,
  currency,
  optional,
  optionalDate,
  optionalMoment,
  optionalNumber,
  required,
  toFormValues,
  toLocalInput,
} from '@/lib/schema';
import { type Enum, ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';
import type { ShipmentDetail } from './queries';
import { useShare } from './use-share';

type Shipment = ShipmentDetail;

/** The next milestone, ready to mark as done: one tap to open, one to confirm. */
export function MilestoneDialog({
  shipment,
  milestone,
  onClose,
}: {
  shipment: Shipment;
  milestone: Row<'milestones'>;
  onClose: () => void;
}) {
  const { busy, error, run } = useAction();
  const share = useShare(shipment.customer_id);
  const [at, setAt] = useState(toLocalInput(milestone.actual_at ?? new Date()));
  const [remark, setRemark] = useState(milestone.remark ?? '');
  const [notify, setNotify] = useState(true);
  const [planned, setPlanned] = useState(milestone.planned_on ?? '');
  const [visible, setVisible] = useState(milestone.is_customer_visible);
  const done = Boolean(milestone.actual_at);
  const tellable = milestone.is_customer_visible && shipment.status !== 'draft';
  const update = (values: Partial<Row<'milestones'>>) =>
    ok(supabase.from('milestones').update(values).eq('id', milestone.id));

  return (
    <Modal title={milestone.label} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const saved = await run(
            () =>
              ok(
                supabase.rpc('complete_milestone', {
                  p_milestone_id: milestone.id,
                  p_actual_at: new Date(at).toISOString(),
                  p_remark: remark,
                  p_notify: notify,
                }),
              ),
            {
              text: `${milestone.label}: done.`,
              action: tellable
                ? share(
                    `${shipment.reference}, ${shipment.product}: ${milestone.label}.${remark ? ` ${remark}` : ''}`,
                    `/shipments/${shipment.id}`,
                  )
                : undefined,
            },
          );
          if (saved) onClose();
        }}
      >
        <Button type="submit" busy={busy} className="w-full">
          {done ? 'Save' : 'Mark as done'}
        </Button>
        <Input
          label="When"
          type="datetime-local"
          required
          value={at}
          onChange={(event) => setAt(event.target.value)}
        />
        <Textarea
          label="Remark for the customer (optional)"
          maxLength={500}
          value={remark}
          onChange={(event) => setRemark(event.target.value)}
        />
        {!done && tellable && (
          <Checkbox
            label={
              milestone.is_key
                ? 'Tell the customer, in the portal and by email'
                : 'Tell the customer in the portal'
            }
            checked={notify}
            onChange={(event) => setNotify(event.target.checked)}
          />
        )}
        <Problem error={error} />
      </form>
      <div className="mt-5 space-y-4 border-t border-hairline pt-5">
        <Input
          label="Planned date"
          type="date"
          value={planned}
          onChange={(event) => setPlanned(event.target.value)}
        />
        <Checkbox
          label="Show this step to the customer"
          checked={visible}
          onChange={(event) => setVisible(event.target.checked)}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            busy={busy}
            onClick={async () => {
              if (
                await run(
                  () => update({ planned_on: planned || null, is_customer_visible: visible }),
                  'Plan saved.',
                )
              )
                onClose();
            }}
          >
            Save the plan
          </Button>
          {done && (
            <Button
              variant="quiet"
              busy={busy}
              onClick={async () => {
                const undone = await run(
                  () => update({ actual_at: null }),
                  'Milestone undone. Check that the shipment status is still right.',
                );
                if (undone) onClose();
              }}
            >
              Undo this milestone
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function ScheduleDialog({ shipment, onClose }: { shipment: Shipment; onClose: () => void }) {
  const { save } = useAction();
  const share = useShare(shipment.customer_id);
  const [notify, setNotify] = useState(true);
  const published = shipment.status !== 'draft';
  return (
    <Modal title="Change dates" onClose={onClose}>
      <SchemaForm
        schema={z
          .object({
            etd: optionalDate,
            eta: optionalDate,
            reason: published
              ? z.string().trim().min(1, 'The customer sees this reason').max(500)
              : z.string(),
          })
          .refine((values) => !values.etd || !values.eta || values.eta >= values.etd, {
            path: ['eta'],
            message: 'The ETA is before the ETD',
          })}
        defaults={{ etd: shipment.etd ?? '', eta: shipment.eta ?? '' }}
        fields={[
          { name: 'etd', label: 'ETD', type: 'date' },
          { name: 'eta', label: 'ETA', type: 'date' },
          {
            name: 'reason',
            label: 'Reason',
            type: 'textarea',
            hint: 'The customer sees this, with the old and new dates.',
          },
        ]}
        submitLabel="Save dates"
        onSubmit={async ({ etd, eta, reason }) => {
          await save(
            () =>
              ok(
                supabase.rpc('revise_schedule', {
                  p_shipment_id: shipment.id,
                  // The function takes null for a date that is not known yet.
                  p_etd: etd as string,
                  p_eta: eta as string,
                  p_reason: reason,
                  p_notify: notify,
                }),
              ),
            {
              text: 'Dates saved.',
              action: published
                ? share(
                    `${shipment.reference}, ${shipment.product}: ETA is now ${formatDate(eta, 'to be confirmed')}. ${reason}`,
                    `/shipments/${shipment.id}`,
                  )
                : undefined,
            },
          );
          onClose();
        }}
      >
        {published && (
          <div className="mt-3">
            <Checkbox
              label="Tell the customer, in the portal and by email"
              checked={notify}
              onChange={(event) => setNotify(event.target.checked)}
            />
          </div>
        )}
      </SchemaForm>
    </Modal>
  );
}

export function StatusDialog({ shipment, onClose }: { shipment: Shipment; onClose: () => void }) {
  const { busy, error, run } = useAction();
  const [status, setStatus] = useState(shipment.status);
  const [reason, setReason] = useState(shipment.status_reason ?? '');
  const stopped = status === 'on_hold' || status === 'cancelled';
  return (
    <Modal title="Change status" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const saved = await run(
            () =>
              ok(
                supabase
                  .from('shipments')
                  .update({ status, status_reason: stopped ? reason : null })
                  .eq('id', shipment.id),
              ),
            'Status saved.',
          );
          if (saved) onClose();
        }}
      >
        <Select
          label="Status"
          value={status}
          options={Object.entries(statusLabel).filter(([value]) => value !== 'draft')}
          onChange={(event) => setStatus(event.target.value as Enum<'shipment_status'>)}
          hint="Milestones move the status forward by themselves. Use this to hold, cancel or correct a shipment."
        />
        {stopped && (
          <Textarea
            label="Reason"
            required
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            hint="The customer sees this and is told by email."
          />
        )}
        <Problem error={error} />
        <Button type="submit" busy={busy}>
          Save status
        </Button>
      </form>
    </Modal>
  );
}

export function AddContainersDialog({ shipmentId, onClose }: { shipmentId: string; onClose: () => void }) {
  const { save } = useAction();
  return (
    <Modal title="Add containers" onClose={onClose}>
      <SchemaForm
        schema={z.object({ list: z.string().trim().min(1, 'Enter at least one container') })}
        defaults={{}}
        fields={[
          {
            name: 'list',
            label: 'Containers, one per line',
            type: 'textarea',
            hint: 'Number, size, seal, gross kg, net kg. For example: ABCU1234567, 20GP, SEAL123, 24000, 22500. You can paste rows from a spreadsheet.',
          },
        ]}
        submitLabel="Add"
        onSubmit={async ({ list }) => {
          const rows = parseContainers(list);
          await save(
            () =>
              ok(
                supabase.from('containers').insert(rows.map((row) => ({ ...row, shipment_id: shipmentId }))),
              ),
            rows.length === 1 ? 'Container added.' : `${rows.length} containers added.`,
          );
          onClose();
        }}
      />
    </Modal>
  );
}

export function ContainerDialog({
  container,
  onClose,
}: {
  container: Row<'containers'>;
  onClose: () => void;
}) {
  const { busy, error, run, save } = useAction();
  const positive = optionalNumber.transform((value) => value || null);
  return (
    <Modal title={container.container_number} onClose={onClose}>
      <SchemaForm
        schema={z.object({
          container_number: containerNumber,
          size_type: required(10),
          seal_number: optional(60),
          gross_weight_kg: positive,
          net_weight_kg: positive,
        })}
        defaults={toFormValues(container)}
        fields={[
          { name: 'container_number', label: 'Container number' },
          { name: 'size_type', label: 'Size and type' },
          { name: 'seal_number', label: 'Seal' },
          { name: 'gross_weight_kg', label: 'Gross weight, kg', type: 'number' },
          { name: 'net_weight_kg', label: 'Net weight, kg', type: 'number' },
        ]}
        onSubmit={async (values) => {
          await save(
            () => ok(supabase.from('containers').update(values).eq('id', container.id)),
            'Container saved.',
          );
          onClose();
        }}
        footer={
          <RemoveButton
            busy={busy}
            onRemove={async () => {
              if (
                await run(
                  () => ok(supabase.from('containers').delete().eq('id', container.id)),
                  'Container removed.',
                )
              )
                onClose();
            }}
          />
        }
      />
      <Problem error={error} />
    </Modal>
  );
}

export function LegDialog({
  shipment,
  leg,
  onClose,
}: {
  shipment: Shipment;
  leg: Row<'transport_legs'> | null;
  onClose: () => void;
}) {
  const { busy, error, run, save } = useAction();
  const { data: copies = [] } = useQuery({
    queryKey: ['lr-copies', shipment.id],
    queryFn: () =>
      ok(
        supabase
          .from('documents')
          .select('id, title')
          .eq('shipment_id', shipment.id)
          .eq('type', 'lr_copy')
          .eq('is_current', true),
      ),
  });
  return (
    <Modal title={leg ? 'Transport leg' : 'Add a transport leg'} onClose={onClose}>
      <SchemaForm
        // The LR copies arrive after the dialog opens, and the form reads its defaults once.
        key={copies.length}
        schema={z.object({
          transporter: required(),
          truck_number: optional(40),
          lr_number: optional(60),
          lr_date: optionalDate,
          origin: required(),
          destination: required(),
          quantity: optionalNumber.transform((value) => value || null),
          dispatched_at: optionalMoment,
          delivered_at: optionalMoment,
          lr_document_id: optional(),
        })}
        defaults={leg ? toFormValues(leg) : {}}
        fields={[
          { name: 'transporter', label: 'Transporter' },
          { name: 'truck_number', label: 'Truck number' },
          { name: 'origin', label: 'From' },
          { name: 'destination', label: 'To' },
          { name: 'lr_number', label: 'LR number' },
          { name: 'lr_date', label: 'LR date', type: 'date' },
          { name: 'quantity', label: `Quantity, ${shipment.quantity_unit}`, type: 'number' },
          {
            name: 'lr_document_id',
            label: 'LR copy',
            type: 'select',
            options: [['', 'Not attached'], ...copies.map((copy) => [copy.id, copy.title] as const)],
            hint: 'Add it under Documents first, with the type LR copy.',
          },
          { name: 'dispatched_at', label: 'Dispatched', type: 'datetime-local' },
          { name: 'delivered_at', label: 'Delivered', type: 'datetime-local' },
        ]}
        onSubmit={async (values) => {
          await save(
            () =>
              leg
                ? ok(supabase.from('transport_legs').update(values).eq('id', leg.id))
                : ok(supabase.from('transport_legs').insert({ ...values, shipment_id: shipment.id })),
            'Transport saved.',
          );
          onClose();
        }}
        footer={
          leg && (
            <RemoveButton
              busy={busy}
              onRemove={async () => {
                if (
                  await run(
                    () => ok(supabase.from('transport_legs').delete().eq('id', leg.id)),
                    'Transport leg removed.',
                  )
                )
                  onClose();
              }}
            />
          )
        }
      />
      <Problem error={error} />
    </Modal>
  );
}

/** Asks once more before removing. */
export function RemoveButton({
  busy,
  label = 'Remove',
  onRemove,
}: {
  busy: boolean;
  label?: string;
  onRemove: () => Promise<unknown>;
}) {
  const [sure, setSure] = useState(false);
  return (
    <Button
      variant={sure ? 'danger' : 'quiet'}
      busy={busy}
      onClick={() => (sure ? void onRemove() : setSure(true))}
    >
      {sure ? `Yes, ${label.toLowerCase()}` : label}
    </Button>
  );
}

const InternalSchema = z.object({
  supplier_name: optional(),
  supplier_cost: optionalNumber,
  cost_currency: z.union([z.literal('').transform(() => null), currency]),
  notes: optional(5000),
});

/** Supplier, cost and notes. Kept in a table that no customer session can read. */
export function InternalCard({ shipmentId, editable }: { shipmentId: string; editable: boolean }) {
  const { save } = useAction();
  const { data, isPending, error } = useQuery({
    queryKey: ['internal', shipmentId],
    queryFn: () =>
      ok(supabase.from('shipment_internal').select('*').eq('shipment_id', shipmentId).maybeSingle()),
  });
  return (
    <Card
      title="Internal, never shown to the customer"
      className="border-dashed border-slate/50 bg-hairline/30"
    >
      <Problem error={error} />
      {!isPending && !error && (
        <fieldset disabled={!editable}>
          <SchemaForm
            schema={InternalSchema}
            defaults={{ cost_currency: 'INR', ...(data ? toFormValues(data) : {}) }}
            fields={[
              { name: 'supplier_name', label: 'Supplier' },
              { name: 'supplier_cost', label: 'Supplier cost', type: 'number' },
              { name: 'cost_currency', label: 'Cost currency' },
              { name: 'notes', label: 'Notes', type: 'textarea' },
            ]}
            submitLabel="Save internal notes"
            onSubmit={(values) =>
              save(
                () =>
                  data
                    ? ok(supabase.from('shipment_internal').update(values).eq('shipment_id', shipmentId))
                    : ok(supabase.from('shipment_internal').insert({ ...values, shipment_id: shipmentId })),
                'Internal notes saved.',
              )
            }
          />
        </fieldset>
      )}
    </Card>
  );
}
