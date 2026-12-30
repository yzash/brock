import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { company } from '@bri/brand/company';
import { PagedList } from '@/components/data-list';
import { Card, InvoiceStatus, PageTitle } from '@/components/ui';
import { DownloadButton } from '@/features/document-list';
import { outstandingQuery } from '@/features/queries';
import { ShipmentLink } from '@/features/shipment-parts';
import { formatDate, formatMoney, invoiceTypeLabel, sentence } from '@/lib/format';
import { okPage, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer/accounts')({ component: Accounts });

function Accounts() {
  const { data: outstanding = [] } = useQuery(outstandingQuery);
  return (
    <>
      <PageTitle
        title={
          <>
            Accounts and <em>invoices</em>
          </>
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {outstanding.map((row) => (
          <Card key={row.currency} title={`Outstanding in ${row.currency}`}>
            <p className="text-3xl font-medium">{formatMoney(row.outstanding ?? 0, row.currency ?? '')}</p>
            {(row.overdue ?? 0) > 0 && (
              <p className="mt-1 text-danger-deep">{formatMoney(row.overdue!, row.currency!)} is overdue</p>
            )}
          </Card>
        ))}
        <Card title="Before you pay" className="bg-turmeric-tint text-turmeric-deep">
          <p className="text-[15px]">
            We never announce a change of bank details by email. If you are told of one, call{' '}
            {company.phones[0].display} before paying.
          </p>
        </Card>
      </div>

      <h2 className="mb-3 text-xl font-medium">Invoices</h2>
      <PagedList
        label="Invoices"
        queryKey={['invoices']}
        fetchPage={(from, to) =>
          okPage(
            supabase
              .from('invoices')
              .select('*, shipments(id, reference), documents(id, title)', { count: 'exact' })
              .order('issue_date', { ascending: false })
              .range(from, to),
          )
        }
        empty="Invoices appear here once they are issued against your orders."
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
          { header: 'Date', cell: (row) => formatDate(row.issue_date) },
          {
            header: 'Shipment',
            cell: (row) => (row.shipments ? <ShipmentLink {...row.shipments} /> : 'General'),
          },
          { header: 'Amount', cell: (row) => formatMoney(row.amount, row.currency) },
          { header: 'Paid', cell: (row) => formatMoney(row.amount_paid, row.currency) },
          { header: 'Due', cell: (row) => formatDate(row.due_date) },
          { header: 'Status', cell: (row) => <InvoiceStatus invoice={row} /> },
          {
            header: 'File',
            cell: (row) => (row.documents ? <DownloadButton document={row.documents} /> : 'Not attached'),
          },
        ]}
      />

      <h2 className="mt-10 mb-3 text-xl font-medium">Payments received</h2>
      <PagedList
        label="Payments received"
        queryKey={['payments']}
        fetchPage={(from, to) =>
          okPage(
            supabase
              .from('payments')
              .select('*, invoices(number), documents(id, title)', { count: 'exact' })
              .order('paid_on', { ascending: false })
              .range(from, to),
          )
        }
        empty="Payments appear here once our accounts team records them."
        columns={[
          { header: 'Date', cell: (row) => formatDate(row.paid_on) },
          { header: 'Invoice', cell: (row) => row.invoices.number },
          { header: 'Amount', cell: (row) => formatMoney(row.amount, row.currency) },
          { header: 'Mode', cell: (row) => sentence(row.mode) },
          { header: 'Bank reference', cell: (row) => row.bank_reference ?? 'Not set' },
          {
            header: 'Receipt',
            cell: (row) => (row.documents ? <DownloadButton document={row.documents} /> : 'Not attached'),
          },
        ]}
      />
    </>
  );
}
