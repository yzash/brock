import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { z } from 'zod';
import { DataList, PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect, SearchBox } from '@/components/filters';
import { SchemaForm } from '@/components/schema-form';
import {
  Button,
  Card,
  Facts,
  Input,
  InvoiceStatus,
  Modal,
  PageTitle,
  Problem,
  Select,
} from '@/components/ui';
import { DownloadButton } from '@/features/document-list';
import { customerOptionsQuery, outstandingQuery, shipmentOptionsQuery } from '@/features/queries';
import { Reference } from '@/features/shipment-parts';
import { addDocument } from '@/features/staff-documents';
import { RemoveButton } from '@/features/staff-shipment';
import { ACCEPT } from '@/lib/files';
import { formatDate, formatMoney, invoiceTypeLabel, isoDay, searchTerm, sentence } from '@/lib/format';
import {
  currency,
  optional,
  optionalDate,
  required,
  requiredDate,
  requiredNumber,
  toFormValues,
} from '@/lib/schema';
import { listSearch, type ListSearch } from '@/lib/search';
import { useSession } from '@/lib/session';
import { type Enum, ok, okPage, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/invoices')({ validateSearch: listSearch, component: Invoices });

function fetchInvoices({ q = '', status, customer }: ListSearch, from: number, to: number) {
  let query = supabase
    .from('invoices')
    .select(
      '*, customers(name), shipments(id, reference), documents(id, title), payments(*, documents(id, title))',
      {
        count: 'exact',
      },
    )
    .order('issue_date', { ascending: false })
    .range(from, to);
  if (q) query = query.ilike('number', `%${searchTerm(q)}%`);
  if (customer) query = query.eq('customer_id', customer);
  if (status === 'overdue') query = query.in('status', ['issued', 'partially_paid']).lt('due_date', isoDay());
  else if (status) query = query.eq('status', status as Enum<'invoice_status'>);
  return okPage(query);
}
type Invoice = Awaited<ReturnType<typeof fetchInvoices>>['rows'][number];

function Invoices() {
  const { can } = useSession();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: customers = [] } = useQuery(customerOptionsQuery);
  const { data: outstanding = [] } = useQuery(outstandingQuery);
  const [adding, setAdding] = useState(false);
  const set = useCallback(
    (change: Partial<ListSearch>) =>
      void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true }),
    [navigate],
  );
  const onSearch = useCallback((q: string) => set({ q: q || undefined }), [set]);
  const names = new Map(customers);
  const owed = outstanding.filter((row) => !search.customer || row.customer_id === search.customer);

  return (
    <>
      <PageTitle
        title="Invoices and payments"
        action={
          can('owner', 'accounts') && <Button onClick={() => setAdding(true)}>Record an invoice</Button>
        }
      />
      {owed.length > 0 && (
        <Card title="Outstanding by customer" className="mb-6">
          <DataList
            label="Outstanding by customer"
            rows={owed.map((row) => ({ ...row, id: `${row.customer_id}${row.currency}` }))}
            columns={[
              { header: 'Customer', cell: (row) => names.get(row.customer_id!) ?? 'Switched-off customer' },
              { header: 'Outstanding', cell: (row) => formatMoney(row.outstanding ?? 0, row.currency!) },
              {
                header: 'Overdue',
                cell: (row) =>
                  (row.overdue ?? 0) > 0 ? (
                    <span className="text-danger-deep">{formatMoney(row.overdue!, row.currency!)}</span>
                  ) : (
                    'None'
                  ),
              },
            ]}
          />
          <p className="mt-3 text-sm text-slate">Proformas are left out. Credit notes are taken off.</p>
        </Card>
      )}
      <FilterBar>
        <SearchBox label="Invoice number" value={search.q ?? ''} onSearch={onSearch} />
        <FilterSelect
          label="Status"
          value={search.status ?? ''}
          options={[
            ['overdue', 'Overdue'],
            ['issued', 'Issued'],
            ['partially_paid', 'Partially paid'],
            ['paid', 'Paid'],
            ['cancelled', 'Cancelled'],
          ]}
          onPick={(status) => set({ status: status || undefined })}
        />
        <FilterSelect
          label="Customer"
          value={search.customer ?? ''}
          options={customers}
          onPick={(customer) => set({ customer: customer || undefined })}
        />
      </FilterBar>
      <PagedList
        label="Invoices"
        queryKey={['staff-invoices', search]}
        fetchPage={(from, to) => fetchInvoices(search, from, to)}
        empty={Object.values(search).some(Boolean) ? 'No invoices match.' : 'No invoices yet.'}
        columns={[
          {
            header: 'Invoice',
            cell: (row) => (
              <>
                <p className="font-medium">{row.number}</p>
                <p className="text-sm text-slate">{invoiceTypeLabel[row.type]}</p>
              </>
            ),
          },
          {
            header: 'Customer',
            cell: (row) => (
              <>
                <p>{row.customers.name}</p>
                {row.shipments && (
                  <Link to="/admin/shipments/$id" params={{ id: row.shipments.id }} className="link text-sm">
                    <Reference>{row.shipments.reference}</Reference>
                  </Link>
                )}
              </>
            ),
          },
          { header: 'Date', cell: (row) => formatDate(row.issue_date) },
          { header: 'Amount', cell: (row) => formatMoney(row.amount, row.currency) },
          { header: 'Paid', cell: (row) => formatMoney(row.amount_paid, row.currency) },
          { header: 'Due', cell: (row) => formatDate(row.due_date) },
          { header: 'Status', cell: (row) => <InvoiceStatus invoice={row} /> },
          { header: 'Action', cell: (row) => <InvoiceActions invoice={row} /> },
        ]}
      />
      {adding && <InvoiceDialog customers={customers} onClose={() => setAdding(false)} />}
    </>
  );
}

const InvoiceSchema = z.object({
  shipment_id: optional(),
  type: z.enum(['proforma', 'commercial', 'debit_note', 'credit_note']),
  number: required(60),
  issue_date: requiredDate,
  due_date: optionalDate,
  currency,
  amount: requiredNumber,
});

function InvoiceDialog({
  customers,
  onClose,
}: {
  customers: readonly (readonly [string, string])[];
  onClose: () => void;
}) {
  const { save } = useAction();
  const [customer, setCustomer] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const { data: shipments } = useQuery({ ...shipmentOptionsQuery(customer), enabled: Boolean(customer) });
  return (
    <Modal title="Record an invoice" onClose={onClose}>
      <Select
        className="mb-4"
        label="Customer"
        value={customer}
        options={[['', 'Choose a customer'], ...customers]}
        onChange={(event) => setCustomer(event.target.value)}
      />
      {customer && shipments && (
        <SchemaForm
          key={customer}
          schema={InvoiceSchema}
          defaults={{ type: 'commercial', currency: 'USD', issue_date: isoDay() }}
          fields={[
            {
              name: 'shipment_id',
              label: 'Shipment',
              type: 'select',
              options: [['', 'Not for one shipment'], ...shipments],
              wide: true,
            },
            { name: 'number', label: 'Invoice number' },
            { name: 'type', label: 'Type', type: 'select', options: Object.entries(invoiceTypeLabel) },
            { name: 'issue_date', label: 'Date', type: 'date' },
            { name: 'due_date', label: 'Due date', type: 'date' },
            { name: 'currency', label: 'Currency' },
            { name: 'amount', label: 'Amount', type: 'number' },
          ]}
          submitLabel="Record invoice"
          onSubmit={async (values) => {
            await save(async () => {
              const documentId =
                file &&
                (await addDocument(file, {
                  customerId: customer,
                  shipmentId: values.shipment_id,
                  type: values.type === 'proforma' ? 'proforma_invoice' : 'commercial_invoice',
                  title: `${invoiceTypeLabel[values.type as Enum<'invoice_type'>]} ${values.number}`,
                  status: 'final',
                  visible: true,
                }));
              await ok(
                supabase.from('invoices').insert({
                  ...values,
                  type: values.type as Enum<'invoice_type'>,
                  customer_id: customer,
                  document_id: documentId,
                }),
              );
            }, 'Invoice recorded. The customer has been told.');
            onClose();
          }}
        >
          <Input
            className="mt-4"
            label="Invoice file"
            type="file"
            accept={ACCEPT}
            hint="PDF, JPG or PNG, up to 10 MB"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </SchemaForm>
      )}
    </Modal>
  );
}

const PaymentSchema = z.object({
  paid_on: requiredDate,
  amount: requiredNumber,
  mode: z.enum(['bank_transfer', 'letter_of_credit', 'cheque', 'other']),
  bank_reference: optional(120),
});

function InvoiceActions({ invoice }: { invoice: Invoice }) {
  const { can } = useSession();
  const { busy, error, run, save } = useAction();
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const mayEdit = can('owner', 'accounts');
  const left = invoice.amount - invoice.amount_paid;
  return (
    <>
      <Button variant="secondary" aria-label={`Open invoice ${invoice.number}`} onClick={() => setOpen(true)}>
        Open
      </Button>
      {open && (
        <Modal title={`${invoiceTypeLabel[invoice.type]} ${invoice.number}`} onClose={() => setOpen(false)}>
          <Facts
            className="lg:grid-cols-2"
            items={[
              ['Customer', invoice.customers.name],
              ['Amount', formatMoney(invoice.amount, invoice.currency)],
              ['Paid', formatMoney(invoice.amount_paid, invoice.currency)],
              ['Due', formatDate(invoice.due_date)],
            ]}
          />
          {invoice.documents && (
            <div className="mt-4">
              <DownloadButton document={invoice.documents} label="Download the invoice" />
            </div>
          )}

          <h3 className="mt-6 mb-3 border-t border-hairline pt-5 font-medium">Payments</h3>
          {invoice.payments.length === 0 && <p className="text-slate">None recorded.</p>}
          <ul className="space-y-3">
            {invoice.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {formatMoney(payment.amount, payment.currency)}, {formatDate(payment.paid_on)},{' '}
                  {sentence(payment.mode)}
                  {payment.bank_reference && `, ${payment.bank_reference}`}
                </span>
                <span className="flex flex-wrap gap-2">
                  {payment.documents && <DownloadButton document={payment.documents} label="Receipt" />}
                  {mayEdit && (
                    <RemoveButton
                      busy={busy}
                      onRemove={() =>
                        run(
                          () => ok(supabase.from('payments').delete().eq('id', payment.id)),
                          'Payment removed.',
                        )
                      }
                    />
                  )}
                </span>
              </li>
            ))}
          </ul>
          <Problem error={error} />

          {mayEdit && invoice.status !== 'cancelled' && (
            <>
              {left > 0 && (
                <div className="mt-6 border-t border-hairline pt-5">
                  <h3 className="mb-3 font-medium">Record a payment</h3>
                  <SchemaForm
                    key={invoice.amount_paid}
                    schema={PaymentSchema}
                    defaults={{ paid_on: isoDay(), amount: left.toFixed(2) }}
                    fields={[
                      { name: 'amount', label: `Amount, ${invoice.currency}`, type: 'number' },
                      { name: 'paid_on', label: 'Received on', type: 'date' },
                      {
                        name: 'mode',
                        label: 'Mode',
                        type: 'select',
                        options: ['bank_transfer', 'letter_of_credit', 'cheque', 'other'].map(
                          (mode) => [mode, sentence(mode)] as const,
                        ),
                      },
                      { name: 'bank_reference', label: 'Bank reference' },
                    ]}
                    submitLabel="Record payment"
                    onSubmit={async (values) => {
                      await save(async () => {
                        const documentId =
                          receipt &&
                          (await addDocument(receipt, {
                            customerId: invoice.customer_id,
                            shipmentId: invoice.shipment_id,
                            type: 'payment_receipt',
                            title: `Receipt for ${invoice.number}`,
                            status: 'final',
                            visible: true,
                          }));
                        await ok(
                          supabase.from('payments').insert({
                            ...values,
                            mode: values.mode as Enum<'payment_mode'>,
                            invoice_id: invoice.id,
                            customer_id: invoice.customer_id,
                            currency: invoice.currency,
                            document_id: documentId,
                          }),
                        );
                      }, 'Payment recorded. The customer has been told.');
                      setReceipt(null);
                    }}
                  >
                    <Input
                      className="mt-4"
                      label="Receipt"
                      type="file"
                      accept={ACCEPT}
                      onChange={(event) => setReceipt(event.target.files?.[0] ?? null)}
                    />
                  </SchemaForm>
                </div>
              )}
              <div className="mt-6 border-t border-hairline pt-5">
                <h3 className="mb-3 font-medium">Correct this invoice</h3>
                <SchemaForm
                  schema={InvoiceSchema.pick({
                    number: true,
                    issue_date: true,
                    due_date: true,
                    amount: true,
                  })}
                  defaults={toFormValues(invoice)}
                  fields={[
                    { name: 'number', label: 'Invoice number' },
                    { name: 'amount', label: `Amount, ${invoice.currency}`, type: 'number' },
                    { name: 'issue_date', label: 'Date', type: 'date' },
                    { name: 'due_date', label: 'Due date', type: 'date' },
                  ]}
                  onSubmit={(values) =>
                    save(
                      () => ok(supabase.from('invoices').update(values).eq('id', invoice.id)),
                      'Invoice saved.',
                    )
                  }
                  footer={
                    <RemoveButton
                      busy={busy}
                      label="Cancel this invoice"
                      onRemove={() =>
                        run(
                          () =>
                            ok(
                              supabase.from('invoices').update({ status: 'cancelled' }).eq('id', invoice.id),
                            ),
                          'Invoice cancelled.',
                        )
                      }
                    />
                  }
                />
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
