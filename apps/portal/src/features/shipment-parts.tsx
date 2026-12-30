import { Link } from '@tanstack/react-router';
import { Check, Circle, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { DataList } from '@/components/data-list';
import { Badge, buttonClass, Card, cn, Empty, Facts } from '@/components/ui';
import {
  dutyLabel,
  formatDate,
  formatDateTime,
  formatQuantity,
  isoDay,
  lineTrackingUrl,
  modeLabel,
  vesselUrl,
} from '@/lib/format';
import type { Row } from '@/lib/supabase';
import type { ShipmentDetail } from './queries';

export const Reference = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-[0.95em]">{children}</span>
);

export function ExternalAction({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
      {children}
      <ExternalLink className="size-4" aria-hidden="true" />
    </a>
  );
}

export const route = (shipment: Pick<Row<'shipments'>, 'load_port' | 'discharge_port'>) =>
  `${shipment.load_port ?? 'Load port to be confirmed'} to ${shipment.discharge_port ?? 'discharge port to be confirmed'}`;

/** Milestones in order, with planned and actual dates. `action` adds a control to each for staff. */
export function Timeline({
  milestones,
  action,
}: {
  milestones: Row<'milestones'>[];
  action?: (milestone: Row<'milestones'>) => ReactNode;
}) {
  if (milestones.length === 0)
    return <Empty>The steps of this shipment appear here once it is booked.</Empty>;
  const next = milestones.find((milestone) => !milestone.actual_at)?.id;
  const today = isoDay();
  return (
    <ol>
      {milestones.map((milestone, index) => {
        const done = Boolean(milestone.actual_at);
        const late = !done && milestone.planned_on !== null && milestone.planned_on < today;
        return (
          <li key={milestone.id} className="relative flex gap-4 pb-5 last:pb-0">
            {index < milestones.length - 1 && (
              <span
                aria-hidden="true"
                className={cn('absolute top-7 bottom-0 left-3.5 w-px', done ? 'bg-leaf' : 'bg-hairline')}
              />
            )}
            <span
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full',
                done
                  ? 'bg-leaf text-white'
                  : milestone.id === next
                    ? 'bg-tide text-white'
                    : 'bg-hairline text-slate',
              )}
            >
              {done ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Circle className="size-2.5 fill-current" aria-hidden="true" />
              )}
              <span className="sr-only">{done ? 'Done' : milestone.id === next ? 'Next' : 'To come'}</span>
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className={cn('font-medium', !done && milestone.id !== next && 'font-normal text-slate')}>
                {milestone.label}
              </p>
              <p className="text-sm text-slate">
                {done && formatDateTime(milestone.actual_at)}
                {done && milestone.planned_on && `, planned ${formatDate(milestone.planned_on)}`}
                {!done && milestone.planned_on && `Planned ${formatDate(milestone.planned_on)}`}
                {late && <span className="text-danger-deep"> (running late)</span>}
              </p>
              {milestone.remark && <p className="mt-1 text-[15px]">{milestone.remark}</p>}
              {action && !milestone.is_customer_visible && (
                <p className="mt-1 text-sm text-slate">Hidden from the customer</p>
              )}
            </div>
            {action?.(milestone)}
          </li>
        );
      })}
    </ol>
  );
}

export function Overview({ shipment }: { shipment: ShipmentDetail }) {
  return (
    <Facts
      items={[
        ['Product', [shipment.product, shipment.grade].filter(Boolean).join(', ')],
        ['Quantity', formatQuantity(shipment.quantity, shipment.quantity_unit)],
        ['Mode', modeLabel[shipment.mode]],
        ['Load port', shipment.load_port],
        ['Discharge port', shipment.discharge_port],
        ['Final destination', shipment.final_destination],
        ['Incoterm', shipment.incoterm],
        ['Contract or PO', shipment.contract_reference],
        [
          'Booking number',
          shipment.booking_number && <Reference key="b">{shipment.booking_number}</Reference>,
        ],
        ['B/L number', shipment.bl_number && <Reference key="bl">{shipment.bl_number}</Reference>],
        ['B/L date', formatDate(shipment.bl_date)],
        ['B/L quantity', formatQuantity(shipment.bl_quantity, shipment.quantity_unit)],
      ]}
    />
  );
}

export function ScheduleCard({ shipment, action }: { shipment: ShipmentDetail; action?: ReactNode }) {
  return (
    <Card title="Schedule" action={action}>
      <Facts
        className="lg:grid-cols-2"
        items={[
          ['ETD', formatDate(shipment.etd)],
          ['ETA', formatDate(shipment.eta)],
          ['Sailed', formatDate(shipment.sailed_on, 'Not yet')],
          ['Arrived', formatDate(shipment.arrived_on, 'Not yet')],
        ]}
      />
      {shipment.eta_revisions.length > 0 && (
        <>
          <h3 className="mt-6 mb-2 text-[15px] font-medium">Changes to the dates</h3>
          <ul className="space-y-3 border-l-2 border-turmeric pl-4">
            {shipment.eta_revisions.map((revision) => (
              <li key={revision.id}>
                <p>
                  {revision.field.toUpperCase()} moved from {formatDate(revision.old_value)} to{' '}
                  <strong className="font-medium">{formatDate(revision.new_value)}</strong>
                </p>
                <p className="text-[15px]">{revision.reason}</p>
                <p className="text-sm text-slate">{formatDateTime(revision.created_at)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

export function VesselCard({ shipment }: { shipment: ShipmentDetail }) {
  if (shipment.mode === 'road_rail') return null;
  const blTracking = shipment.bl_number && lineTrackingUrl(shipment.shipping_line, shipment.bl_number);
  return (
    <Card title="Vessel">
      {shipment.vessel_name || shipment.shipping_line ? (
        <>
          <Facts
            className="lg:grid-cols-2"
            items={[
              ['Vessel', shipment.vessel_name ?? 'To be nominated'],
              ['IMO number', shipment.vessel_imo && <Reference key="i">{shipment.vessel_imo}</Reference>],
              ['Voyage', shipment.voyage],
              ['Shipping line', shipment.shipping_line],
            ]}
          />
          <div className="mt-5 flex flex-wrap gap-3">
            {shipment.vessel_imo && (
              <ExternalAction href={vesselUrl(shipment.vessel_imo)}>View live position</ExternalAction>
            )}
            {blTracking && (
              <ExternalAction href={blTracking}>Track with {shipment.shipping_line}</ExternalAction>
            )}
          </div>
          {shipment.vessel_imo && (
            <p className="mt-3 text-sm text-slate">
              Opens a public tracking site. A ship far from the coast may show an old position. The ETA above
              is the date to rely on.
            </p>
          )}
        </>
      ) : (
        <p className="text-slate">Vessel details appear here once the vessel is nominated.</p>
      )}
    </Card>
  );
}

export function CustomsFacts({ shipment }: { shipment: Row<'shipments'> }) {
  return (
    <Facts
      items={
        shipment.direction === 'export'
          ? [
              ['Shipping Bill number', shipment.shipping_bill_number],
              ['Shipping Bill date', formatDate(shipment.shipping_bill_date)],
              ['LEO date', formatDate(shipment.leo_date)],
            ]
          : [
              ['Bill of Entry number', shipment.bill_of_entry_number],
              ['Bill of Entry date', formatDate(shipment.bill_of_entry_date)],
              ['Duty', shipment.duty_status && dutyLabel[shipment.duty_status]],
              ['Out-of-charge date', formatDate(shipment.out_of_charge_date)],
            ]
      }
    />
  );
}

export function ContainerList({
  shipment,
  action,
}: {
  shipment: ShipmentDetail;
  action?: (container: Row<'containers'>) => ReactNode;
}) {
  if (shipment.containers.length === 0) {
    return <p className="text-slate">Container numbers appear here once the containers are stuffed.</p>;
  }
  return (
    <DataList
      label="Containers"
      rows={shipment.containers}
      columns={[
        { header: 'Container', cell: (row) => <Reference>{row.container_number}</Reference> },
        { header: 'Type', cell: (row) => row.size_type },
        { header: 'Seal', cell: (row) => row.seal_number ?? 'Not set' },
        { header: 'Gross weight', cell: (row) => formatQuantity(row.gross_weight_kg, 'kg') },
        { header: 'Net weight', cell: (row) => formatQuantity(row.net_weight_kg, 'kg') },
        {
          header: action ? 'Change' : 'Tracking',
          cell: (row) => {
            const url = lineTrackingUrl(shipment.shipping_line, row.container_number);
            if (action) return action(row);
            return url ? (
              <a href={url} target="_blank" rel="noopener noreferrer" className="link">
                Shipping line
              </a>
            ) : (
              'Not available'
            );
          },
        },
      ]}
    />
  );
}

export function LegFacts({ leg, unit }: { leg: Row<'transport_legs'>; unit: string }) {
  return (
    <Facts
      items={[
        ['Transporter', leg.transporter],
        ['Truck', leg.truck_number && <Reference key="t">{leg.truck_number}</Reference>],
        [
          'LR number',
          leg.lr_number && `${leg.lr_number}${leg.lr_date ? `, ${formatDate(leg.lr_date)}` : ''}`,
        ],
        ['Quantity', formatQuantity(leg.quantity, unit)],
        ['Dispatched', formatDateTime(leg.dispatched_at, 'Not yet')],
        ['Delivered', formatDateTime(leg.delivered_at, 'Not yet')],
      ]}
    />
  );
}

export const LegTitle = ({ leg }: { leg: Row<'transport_legs'> }) => (
  <h3 className="mb-3 flex flex-wrap items-center gap-3 font-medium">
    {leg.origin} to {leg.destination}
    <Badge tone={leg.delivered_at ? 'leaf' : leg.dispatched_at ? 'tide' : 'neutral'}>
      {leg.delivered_at ? 'Delivered' : leg.dispatched_at ? 'On the road' : 'Planned'}
    </Badge>
  </h3>
);

export const ShipmentLink = ({ id, reference }: { id: string; reference: string }) => (
  <Link to="/shipments/$id" params={{ id }} className="link">
    <Reference>{reference}</Reference>
  </Link>
);
