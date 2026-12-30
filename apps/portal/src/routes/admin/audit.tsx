import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterDate, FilterSelect } from '@/components/filters';
import { Badge, Button, Empty, Modal, PageTitle } from '@/components/ui';
import { formatDateTime, sentence } from '@/lib/format';
import { listSearch, type ListSearch } from '@/lib/search';
import { sessionQuery } from '@/lib/session';
import { okPage, type Row, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/admin/audit')({
  validateSearch: listSearch,
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (session?.profile.role !== 'owner') throw redirect({ to: '/admin' });
  },
  component: Audit,
});

const TABLES = [
  'customers',
  'profiles',
  'shipments',
  'shipment_internal',
  'milestones',
  'containers',
  'transport_legs',
  'documents',
  'invoices',
  'payments',
  'tickets',
  'enquiries',
  'milestone_templates',
  'document_types',
  'email_templates',
  'customer_previews',
];

function Audit() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const set = (change: Partial<ListSearch>) =>
    void navigate({ search: (previous) => ({ ...previous, ...change }), replace: true });
  const [open, setOpen] = useState<Row<'audit_log'> | null>(null);
  return (
    <>
      <PageTitle title="Audit log">Written by the database itself. Nobody can edit it.</PageTitle>
      <FilterBar>
        <FilterSelect
          label="Record"
          value={search.type ?? ''}
          options={TABLES.map((table) => [table, sentence(table)] as const)}
          onPick={(type) => set({ type: type || undefined })}
        />
        <FilterDate
          label="From"
          value={search.from ?? ''}
          onPick={(from) => set({ from: from || undefined })}
        />
        <FilterDate label="To" value={search.to ?? ''} onPick={(to) => set({ to: to || undefined })} />
      </FilterBar>
      <PagedList
        label="Changes"
        queryKey={['audit', search]}
        fetchPage={(from, to) => {
          let query = supabase
            .from('audit_log')
            .select('*', { count: 'estimated' })
            .order('id', { ascending: false })
            .range(from, to);
          if (search.type) query = query.eq('table_name', search.type);
          if (search.from) query = query.gte('created_at', new Date(`${search.from}T00:00`).toISOString());
          if (search.to) query = query.lte('created_at', new Date(`${search.to}T23:59:59`).toISOString());
          return okPage(query);
        }}
        empty="No changes match."
        columns={[
          { header: 'When', cell: (row) => formatDateTime(row.created_at) },
          {
            header: 'Who',
            cell: (row) => <span className="break-all">{row.actor_email ?? 'The system'}</span>,
          },
          { header: 'What', cell: (row) => <Badge>{sentence(row.action.toLowerCase())}</Badge> },
          { header: 'Record', cell: (row) => sentence(row.table_name) },
          {
            header: 'Changed',
            cell: (row) => changedKeys(row).slice(0, 4).map(sentence).join(', ') || 'Whole record',
          },
          {
            header: 'Details',
            cell: (row) => (
              <Button
                variant="secondary"
                aria-label={`Details of change ${row.id}`}
                onClick={() => setOpen(row)}
              >
                View
              </Button>
            ),
          },
        ]}
      />
      {open && <ChangeDialog entry={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const values = (json: unknown) => (json ?? {}) as Record<string, unknown>;
const show = (value: unknown) =>
  value === null || value === undefined || value === ''
    ? 'empty'
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value);

function changedKeys(entry: Row<'audit_log'>): string[] {
  if (!entry.old_values || !entry.new_values) return [];
  const before = values(entry.old_values);
  const after = values(entry.new_values);
  return Object.keys(after).filter((key) => key !== 'updated_at' && show(before[key]) !== show(after[key]));
}

function ChangeDialog({ entry, onClose }: { entry: Row<'audit_log'>; onClose: () => void }) {
  const before = values(entry.old_values);
  const after = values(entry.new_values);
  const keys =
    entry.old_values && entry.new_values
      ? changedKeys(entry)
      : Object.keys(entry.new_values ? after : before);
  return (
    <Modal title={sentence(entry.table_name)} onClose={onClose}>
      <p className="mb-5 text-slate">
        {sentence(entry.action.toLowerCase())} by {entry.actor_email ?? 'the system'},{' '}
        {formatDateTime(entry.created_at)}
      </p>
      {keys.length === 0 && <Empty>No visible values changed.</Empty>}
      <dl className="space-y-3">
        {keys.map((key) => (
          <div key={key} className="rounded-input bg-white p-3">
            <dt className="text-sm text-slate">{sentence(key)}</dt>
            <dd className="mt-1 break-words">
              {entry.old_values && (
                <span className={entry.new_values ? 'text-danger-deep line-through' : ''}>
                  {show(before[key])}
                </span>
              )}
              {entry.old_values && entry.new_values && <span aria-label="changed to"> </span>}
              {entry.new_values && (
                <span className={entry.old_values ? 'text-leaf-deep' : ''}>{show(after[key])}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
