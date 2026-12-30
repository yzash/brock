import { z } from 'zod';
import type { FormField } from '@/components/schema-form';
import type { Options } from '@/components/ui';
import { dutyLabel, modeLabel } from '@/lib/format';
import { imo, optional, optionalDate, optionalNumber, required, requiredNumber } from '@/lib/schema';

/** One form for the whole shipment. Containers, transport and documents hang off it as lists of their own. */
export const ShipmentSchema = z
  .object({
    customer_id: z.string().min(1, 'Choose a customer'),
    direction: z.enum(['export', 'import']),
    mode: z.enum(['bulk_vessel', 'container', 'road_rail']),
    incoterm: optional(40),
    contract_reference: optional(100),
    booking_number: optional(100),
    booking_date: optionalDate,
    product: required(),
    grade: optional(),
    quantity: requiredNumber,
    quantity_unit: required(20),
    quantity_moved_to_port: optionalNumber,
    shipping_line: optional(),
    vessel_name: optional(),
    vessel_imo: imo,
    voyage: optional(60),
    load_port: optional(),
    discharge_port: optional(),
    final_destination: optional(),
    etd: optionalDate,
    eta: optionalDate,
    bl_number: optional(100),
    bl_date: optionalDate,
    bl_quantity: optionalNumber.transform((value) => value || null),
    shipping_bill_number: optional(100),
    shipping_bill_date: optionalDate,
    leo_date: optionalDate,
    bill_of_entry_number: optional(100),
    bill_of_entry_date: optionalDate,
    duty_status: z
      .enum(['', 'not_assessed', 'assessed', 'paid', 'exempt'])
      .transform((value) => value || null),
    out_of_charge_date: optionalDate,
  })
  .refine((values) => !values.etd || !values.eta || values.eta >= values.etd, {
    path: ['eta'],
    message: 'The ETA is before the ETD',
  });

const PORTS = ['Mundra', 'Kandla', 'Tuna Tekra', 'Nhava Sheva', 'Hazira', 'Pipavav'];
const INCOTERMS = ['FOB', 'CFR', 'CIF', 'EXW', 'FCA', 'CPT', 'CIP', 'DAP'];

export function shipmentFields({
  customers,
  editing,
  published,
}: {
  customers: Options;
  editing: boolean;
  published: boolean;
}): FormField<Extract<keyof z.input<typeof ShipmentSchema>, string>>[] {
  const fields: ReturnType<typeof shipmentFields> = [
    {
      name: 'customer_id',
      section: 'Booking',
      label: 'Customer',
      type: 'select',
      options: [['', 'Choose a customer'], ...customers],
    },
    {
      name: 'direction',
      label: 'Direction',
      type: 'select',
      options: [
        ['export', 'Export from India'],
        ['import', 'Import into India'],
      ],
    },
    {
      name: 'mode',
      label: 'Mode',
      type: 'select',
      options: Object.entries(modeLabel),
      hint: 'Decides which milestones the shipment starts with.',
    },
    { name: 'incoterm', label: 'Incoterm', suggestions: INCOTERMS },
    { name: 'contract_reference', label: 'Contract or PO reference' },
    { name: 'booking_number', label: 'Booking number' },
    { name: 'booking_date', label: 'Booking date', type: 'date' },
    { name: 'product', section: 'Cargo', label: 'Product' },
    { name: 'grade', label: 'Grade' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'quantity_unit', label: 'Unit' },
    {
      name: 'quantity_moved_to_port',
      label: 'Quantity moved to port so far',
      type: 'number',
      hint: 'For bulk cargo. Leave empty to hide it.',
    },
    { name: 'shipping_line', section: 'Vessel and route', label: 'Shipping line' },
    { name: 'vessel_name', label: 'Vessel' },
    { name: 'vessel_imo', label: 'IMO number', hint: '7 digits. Gives the customer the live position link.' },
    { name: 'voyage', label: 'Voyage' },
    { name: 'load_port', label: 'Load port', suggestions: PORTS },
    { name: 'discharge_port', label: 'Discharge port' },
    { name: 'final_destination', label: 'Final destination' },
    { name: 'etd', label: 'ETD', type: 'date' },
    { name: 'eta', label: 'ETA', type: 'date' },
    { name: 'bl_number', label: 'B/L number' },
    { name: 'bl_date', label: 'B/L date', type: 'date' },
    { name: 'bl_quantity', label: 'B/L quantity', type: 'number' },
    { name: 'shipping_bill_number', section: 'Customs, export', label: 'Shipping Bill number' },
    { name: 'shipping_bill_date', label: 'Shipping Bill date', type: 'date' },
    { name: 'leo_date', label: 'LEO date', type: 'date' },
    { name: 'bill_of_entry_number', section: 'Customs, import', label: 'Bill of Entry number' },
    { name: 'bill_of_entry_date', label: 'Bill of Entry date', type: 'date' },
    {
      name: 'duty_status',
      label: 'Duty',
      type: 'select',
      options: [['', 'Not set'], ...Object.entries(dutyLabel)],
    },
    { name: 'out_of_charge_date', label: 'Out-of-charge date', type: 'date' },
  ];
  // The milestones follow from the direction and mode, and published dates change through "Change dates".
  const fixed = new Set<string>([
    ...(editing ? ['direction', 'mode'] : []),
    ...(published ? ['customer_id', 'etd', 'eta'] : []),
  ]);
  const shown = fields.filter((field) => !fixed.has(field.name));
  if (shown[0] && !shown[0].section) shown[0] = { ...shown[0], section: 'Booking' };
  return shown;
}
