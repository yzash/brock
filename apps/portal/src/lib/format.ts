import type { Enum } from './supabase';

const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const moment = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** A calendar date such as an ETA. Never shifted by the reader's time zone. */
export const formatDate = (value: string | null | undefined, fallback = 'Not set') =>
  value ? day.format(new Date(value.slice(0, 10))) : fallback;

/** A moment, in the reader's own time zone. */
export const formatDateTime = (value: string | null | undefined, fallback = 'Not set') =>
  value ? moment.format(new Date(value)) : fallback;

export const formatMoney = (amount: number, currency: string) =>
  `${currency} ${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatQuantity = (quantity: number | null, unit: string) =>
  quantity === null ? 'Not set' : `${quantity.toLocaleString('en-GB', { maximumFractionDigits: 3 })} ${unit}`;

/** Today or another day as YYYY-MM-DD in the reader's time zone. */
export function isoDay(offsetDays = 0, from = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

/** Share of milestones completed, as a whole percentage. */
export function progress(milestones: { actual_at: string | null }[]): number {
  if (milestones.length === 0) return 0;
  return Math.round((milestones.filter((m) => m.actual_at).length / milestones.length) * 100);
}

export const isOverdue = (invoice: { due_date: string | null; status: string }, today = isoDay()) =>
  invoice.due_date !== null &&
  invoice.due_date < today &&
  (invoice.status === 'issued' || invoice.status === 'partially_paid');

/** Opens the vessel's public tracking page by IMO number, which stays with the ship when it is renamed. */
export const vesselUrl = (imo: string) => `https://www.marinetraffic.com/en/ais/details/ships/imo:${imo}`;

const lines: [match: RegExp, url: (number: string) => string][] = [
  [/maersk|sealand/i, (number) => `https://www.maersk.com/tracking/${encodeURIComponent(number)}`],
  [/hapag/i, () => 'https://www.hapag-lloyd.com/en/online-business/track/track-by-container-solution.html'],
  [/\bmsc\b|mediterranean/i, () => 'https://www.msc.com/en/track-a-shipment'],
  [/cma|cgm/i, () => 'https://www.cma-cgm.com/ebusiness/tracking'],
  [/\bone\b|ocean network/i, () => 'https://ecomm.one-line.com/one-ecom/manage-shipment/cargo-tracking'],
  [/cosco/i, () => 'https://elines.coscoshipping.com/ebusiness/cargoTracking'],
];

/** The shipping line's own tracking page, where we know it. */
export function lineTrackingUrl(shippingLine: string | null, number: string): string | null {
  const line = lines.find(([match]) => shippingLine && match.test(shippingLine));
  return line ? line[1](number) : null;
}

/** Makes typed text safe to place inside a PostgREST filter. */
export const searchTerm = (value: string) => value.replace(/[^\p{L}\p{N} ./-]/gu, '').trim();

export const statusLabel: Record<Enum<'shipment_status'>, string> = {
  draft: 'Draft',
  booked: 'Booked',
  at_origin: 'At origin',
  in_transit: 'In transit',
  arrived: 'Arrived',
  completed: 'Completed',
  on_hold: 'On hold',
  cancelled: 'Cancelled',
};
export const modeLabel: Record<Enum<'shipment_mode'>, string> = {
  bulk_vessel: 'Bulk vessel',
  container: 'Container',
  road_rail: 'Road and rail',
};
export const documentStatusLabel: Record<Enum<'document_status'>, string> = {
  draft: 'Internal draft',
  awaiting_approval: 'Needs approval',
  approved: 'Approved',
  correction_requested: 'Correction requested',
  final: 'Final',
};
export const invoiceTypeLabel: Record<Enum<'invoice_type'>, string> = {
  proforma: 'Proforma',
  commercial: 'Commercial',
  debit_note: 'Debit note',
  credit_note: 'Credit note',
};
export const ticketCategoryLabel: Record<Enum<'ticket_category'>, string> = {
  documents: 'Documents',
  delay: 'Delay',
  quality: 'Quality',
  payment: 'Payment',
  other: 'Other',
};
export const dutyLabel: Record<string, string> = {
  not_assessed: 'Not assessed',
  assessed: 'Assessed',
  paid: 'Paid',
  exempt: 'Exempt',
};
export const roleLabel: Record<Enum<'user_role'>, string> = {
  owner: 'Owner',
  operations: 'Operations',
  accounts: 'Accounts',
  customer: 'Customer',
};
export const sentence = (value: string) => {
  const text = value.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
