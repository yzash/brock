import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect } from '@/components/filters';
import { Badge, Button, Facts, Modal, PageTitle, Problem, Select, type Tone } from '@/components/ui';
import { formatDateTime, sentence } from '@/lib/format';
import { listSearch } from '@/lib/search';
import { type Enum, ok, okPage, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/enquiries')({
  validateSearch: listSearch,
  component: Enquiries,
});

const tones: Record<Enum<'enquiry_status'>, Tone> = {
  new: 'turmeric',
  contacted: 'tide',
  quoted: 'tide',
  won: 'leaf',
  lost: 'neutral',
};
const statuses = Object.keys(tones).map((status) => [status, sentence(status)] as const);

function Enquiries() {
  const { status } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [open, setOpen] = useState<Row<'enquiries'> | null>(null);
  return (
    <>
      <PageTitle title="Enquiries">From the form on the website.</PageTitle>
      <FilterBar>
        <FilterSelect
          label="Status"
          value={status ?? ''}
          options={statuses}
          onPick={(value) => void navigate({ search: { status: value || undefined }, replace: true })}
        />
      </FilterBar>
      <PagedList
        label="Enquiries"
        queryKey={['enquiries', status]}
        fetchPage={(from, to) => {
          let query = supabase
            .from('enquiries')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(from, to);
          if (status) query = query.eq('status', status as Enum<'enquiry_status'>);
          return okPage(query);
        }}
        empty={status ? 'No enquiries have this status.' : 'Enquiries from the website appear here.'}
        columns={[
          {
            header: 'From',
            cell: (row) => (
              <>
                <p className="font-medium">{row.company}</p>
                <p className="text-sm text-slate">
                  {row.name}, {row.country}
                </p>
              </>
            ),
          },
          { header: 'Products', cell: (row) => row.products.join(', ') || 'Not given' },
          { header: 'Received', cell: (row) => formatDateTime(row.created_at) },
          { header: 'Status', cell: (row) => <Badge tone={tones[row.status]}>{sentence(row.status)}</Badge> },
          {
            header: 'Action',
            cell: (row) => (
              <Button
                variant="secondary"
                aria-label={`Open the enquiry from ${row.company}`}
                onClick={() => setOpen(row)}
              >
                Open
              </Button>
            ),
          },
        ]}
      />
      {open && <EnquiryDialog enquiry={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function EnquiryDialog({ enquiry, onClose }: { enquiry: Row<'enquiries'>; onClose: () => void }) {
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const [status, setStatus] = useState(enquiry.status);
  return (
    <Modal title={enquiry.company} onClose={onClose}>
      <Facts
        className="lg:grid-cols-2"
        items={[
          ['Name', enquiry.name],
          ['Country', enquiry.country],
          [
            'Email',
            <a key="email" href={`mailto:${enquiry.email}`} className="link break-all">
              {enquiry.email}
            </a>,
          ],
          ['Phone', enquiry.phone ?? 'Not given'],
          ['Products', enquiry.products.join(', ') || 'Not given'],
          ['Quantity', enquiry.quantity ? `${enquiry.quantity} ${enquiry.quantity_unit ?? ''}` : 'Not given'],
          ['Destination port', enquiry.destination_port ?? 'Not given'],
          ['Received', formatDateTime(enquiry.created_at)],
        ]}
      />
      {enquiry.message && (
        <p className="mt-5 rounded-input bg-white p-4 break-words whitespace-pre-wrap">{enquiry.message}</p>
      )}
      <div className="mt-6 space-y-4 border-t border-hairline pt-5">
        <Select
          label="Status"
          value={status}
          disabled={busy}
          options={statuses}
          onChange={async (event) => {
            const next = event.target.value as Enum<'enquiry_status'>;
            if (
              await run(
                () => ok(supabase.from('enquiries').update({ status: next }).eq('id', enquiry.id)),
                'Status saved.',
              )
            )
              setStatus(next);
          }}
        />
        <Problem error={error} />
        {enquiry.customer_id ? (
          <Link to="/admin/customers/$id" params={{ id: enquiry.customer_id }} className="link">
            Open the customer
          </Link>
        ) : (
          <Button
            busy={busy}
            onClick={async () => {
              let id = '';
              const converted = await run(async () => {
                id = await ok(supabase.rpc('convert_enquiry', { p_enquiry_id: enquiry.id }));
              }, 'Customer created. Add its first user next.');
              if (converted) await navigate({ to: '/admin/customers/$id', params: { id } });
            }}
          >
            Convert to customer
          </Button>
        )}
      </div>
    </Modal>
  );
}
