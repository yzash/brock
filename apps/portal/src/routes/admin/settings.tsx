import { useQuery } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { addressLine, company } from '@bri/brand/company';
import { DataList } from '@/components/data-list';
import { type FormField, SchemaForm } from '@/components/schema-form';
import {
  Badge,
  Button,
  buttonClass,
  Card,
  Facts,
  Loading,
  Modal,
  PageTitle,
  Problem,
  Select,
} from '@/components/ui';
import { documentTypesQuery } from '@/features/queries';
import { RemoveButton } from '@/features/staff-shipment';
import { UserList } from '@/features/users';
import { modeLabel, sentence } from '@/lib/format';
import { required, toFormValues } from '@/lib/schema';
import { listSearch } from '@/lib/search';
import { sessionQuery } from '@/lib/session';
import { type Enum, ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

const TABS = {
  staff: ['Staff', Staff],
  milestones: ['Milestones', Milestones],
  documents: ['Document types', DocumentTypes],
  emails: ['Email wording', Emails],
  company: ['Company', Company],
} as const;

export const Route = createFileRoute('/admin/settings')({
  validateSearch: listSearch,
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (session?.profile.role !== 'owner') throw redirect({ to: '/admin' });
  },
  component: Settings,
});

function Settings() {
  const { type } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const tab = type && type in TABS ? (type as keyof typeof TABS) : 'staff';
  const Panel = TABS[tab][1];
  return (
    <>
      <PageTitle title="Settings" />
      <nav aria-label="Settings" className="mb-6 flex flex-wrap gap-2">
        {Object.entries(TABS).map(([key, [label]]) => (
          <button
            key={key}
            type="button"
            aria-current={key === tab ? 'page' : undefined}
            className={buttonClass(key === tab ? 'primary' : 'secondary')}
            onClick={() => void navigate({ search: { type: key }, replace: true })}
          >
            {label}
          </button>
        ))}
      </nav>
      <Panel />
    </>
  );
}

function Staff() {
  const { data, error } = useQuery({
    queryKey: ['staff'],
    queryFn: () => ok(supabase.from('profiles').select('*').neq('role', 'customer').order('full_name')),
  });
  return (
    <Card title="Staff accounts">
      <p className="mb-4 text-slate">
        Operations can do everything with shipments, documents and customers. Accounts can do invoices,
        payments and queries. An Owner can do all of this and see these settings and the audit log.
      </p>
      <Problem error={error} />
      {data ? <UserList users={data} /> : <Loading />}
    </Card>
  );
}

const yesNo = [
  ['no', 'No'],
  ['yes', 'Yes'],
] as const;
const flag = z.enum(['yes', 'no']).transform((value) => value === 'yes');
const asFlags = (row: object) => {
  const values = toFormValues(row);
  for (const key in values)
    if (values[key] === 'true' || values[key] === 'false')
      values[key] = values[key] === 'true' ? 'yes' : 'no';
  return values;
};
const code = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60) || crypto.randomUUID().replaceAll('-', '_');
const order = z
  .string()
  .regex(/^\d{1,5}$/, 'Enter a whole number')
  .transform(Number);

const MilestoneSchema = z.object({
  label: required(120),
  sort_order: order,
  is_key: flag,
  is_customer_visible: flag,
  sets_status: z
    .enum(['', 'at_origin', 'in_transit', 'arrived', 'completed'])
    .transform((value) => value || null),
  sets_date: z.enum(['', 'sailed', 'arrived']).transform((value) => value || null),
});
const milestoneFields: FormField<Extract<keyof z.input<typeof MilestoneSchema>, string>>[] = [
  { name: 'label', label: 'Name', wide: true },
  { name: 'sort_order', label: 'Position', type: 'number', hint: 'Lower numbers come first.' },
  {
    name: 'is_customer_visible',
    label: 'Show to the customer',
    type: 'select',
    options: [
      ['yes', 'Yes'],
      ['no', 'No'],
    ],
  },
  { name: 'is_key', label: 'Send an email when reached', type: 'select', options: yesNo },
  {
    name: 'sets_status',
    label: 'Moves the shipment to',
    type: 'select',
    options: [
      ['', 'No change'],
      ['at_origin', 'At origin'],
      ['in_transit', 'In transit'],
      ['arrived', 'Arrived'],
      ['completed', 'Completed'],
    ],
  },
  {
    name: 'sets_date',
    label: 'Fills in',
    type: 'select',
    options: [
      ['', 'Nothing'],
      ['sailed', 'The date sailed'],
      ['arrived', 'The date arrived'],
    ],
  },
];

function Milestones() {
  const { busy, error: actionError, run, save } = useAction();
  const [direction, setDirection] = useState<Enum<'shipment_direction'>>('export');
  const [mode, setMode] = useState<Enum<'shipment_mode'>>('bulk_vessel');
  const [open, setOpen] = useState<Row<'milestone_templates'> | 'new' | null>(null);
  const { data, error } = useQuery({
    queryKey: ['milestone-templates', direction, mode],
    queryFn: () =>
      ok(
        supabase
          .from('milestone_templates')
          .select('*')
          .eq('direction', direction)
          .eq('mode', mode)
          .order('sort_order'),
      ),
  });
  return (
    <Card title="Milestones for new shipments">
      <p className="mb-4 text-slate">
        Changes apply to shipments created from now on. Shipments already in the system keep their own list.
      </p>
      <div className="mb-4 grid gap-3 sm:max-w-lg sm:grid-cols-2">
        <Select
          label="Direction"
          value={direction}
          options={[
            ['export', 'Export from India'],
            ['import', 'Import into India'],
          ]}
          onChange={(event) => setDirection(event.target.value as typeof direction)}
        />
        <Select
          label="Mode"
          value={mode}
          options={Object.entries(modeLabel)}
          onChange={(event) => setMode(event.target.value as typeof mode)}
        />
      </div>
      <Problem error={error ?? actionError} />
      {data ? (
        <DataList
          label="Milestones"
          rows={data}
          columns={[
            { header: 'Position', cell: (row) => row.sort_order },
            { header: 'Name', cell: (row) => <span className="font-medium">{row.label}</span> },
            { header: 'Customer sees it', cell: (row) => (row.is_customer_visible ? 'Yes' : 'No') },
            { header: 'Email', cell: (row) => (row.is_key ? 'Yes' : 'No') },
            {
              header: 'Moves to',
              cell: (row) => (row.sets_status ? sentence(row.sets_status) : 'No change'),
            },
            {
              header: 'Change',
              cell: (row) => (
                <Button variant="secondary" aria-label={`Edit ${row.label}`} onClick={() => setOpen(row)}>
                  Edit
                </Button>
              ),
            },
          ]}
        />
      ) : (
        <Loading />
      )}
      <Button className="mt-4" onClick={() => setOpen('new')}>
        Add a milestone
      </Button>
      {open && (
        <Modal title={open === 'new' ? 'Add a milestone' : open.label} onClose={() => setOpen(null)}>
          <SchemaForm
            schema={MilestoneSchema}
            defaults={
              open === 'new' ? { sort_order: String((data?.at(-1)?.sort_order ?? 0) + 10) } : asFlags(open)
            }
            fields={milestoneFields}
            onSubmit={async (values) => {
              const row = { ...values, sets_status: values.sets_status as Enum<'shipment_status'> | null };
              await save(
                () =>
                  open === 'new'
                    ? ok(
                        supabase
                          .from('milestone_templates')
                          .insert({ ...row, direction, mode, code: code(values.label) }),
                      )
                    : ok(supabase.from('milestone_templates').update(row).eq('id', open.id)),
                'Milestone saved.',
              );
              setOpen(null);
            }}
            footer={
              open !== 'new' && (
                <RemoveButton
                  busy={busy}
                  onRemove={async () => {
                    if (
                      await run(
                        () => ok(supabase.from('milestone_templates').delete().eq('id', open.id)),
                        'Milestone removed.',
                      )
                    )
                      setOpen(null);
                  }}
                />
              )
            }
          />
        </Modal>
      )}
    </Card>
  );
}

function DocumentTypes() {
  const { save } = useAction();
  const { data, error } = useQuery(documentTypesQuery);
  const [open, setOpen] = useState<Row<'document_types'> | 'new' | null>(null);
  return (
    <Card title="Document types">
      <Problem error={error} />
      {data ? (
        <DataList
          label="Document types"
          rows={data.map((row) => ({ ...row, id: row.code }))}
          columns={[
            { header: 'Name', cell: (row) => <span className="font-medium">{row.label}</span> },
            { header: 'Accounts may add it', cell: (row) => (row.is_accounts_type ? 'Yes' : 'No') },
            {
              header: 'In use',
              cell: (row) => (
                <Badge tone={row.is_active ? 'leaf' : 'neutral'}>{row.is_active ? 'Yes' : 'No'}</Badge>
              ),
            },
            {
              header: 'Change',
              cell: (row) => (
                <Button variant="secondary" aria-label={`Edit ${row.label}`} onClick={() => setOpen(row)}>
                  Edit
                </Button>
              ),
            },
          ]}
        />
      ) : (
        <Loading />
      )}
      <Button className="mt-4" onClick={() => setOpen('new')}>
        Add a document type
      </Button>
      {open && (
        <Modal title={open === 'new' ? 'Add a document type' : open.label} onClose={() => setOpen(null)}>
          <SchemaForm
            schema={z.object({
              label: required(120),
              sort_order: order,
              is_accounts_type: flag,
              is_active: flag,
            })}
            defaults={open === 'new' ? { sort_order: '200' } : asFlags(open)}
            fields={[
              { name: 'label', label: 'Name', wide: true },
              { name: 'sort_order', label: 'Position', type: 'number' },
              { name: 'is_accounts_type', label: 'Accounts may add it', type: 'select', options: yesNo },
              {
                name: 'is_active',
                label: 'In use',
                type: 'select',
                options: [
                  ['yes', 'Yes'],
                  ['no', 'No'],
                ],
                hint: 'Documents already stored keep their type.',
              },
            ]}
            onSubmit={async (values) => {
              await save(
                () =>
                  open === 'new'
                    ? ok(supabase.from('document_types').insert({ ...values, code: code(values.label) }))
                    : ok(supabase.from('document_types').update(values).eq('code', open.code)),
                'Document type saved.',
              );
              setOpen(null);
            }}
          />
        </Modal>
      )}
    </Card>
  );
}

function Emails() {
  const { save } = useAction();
  const { data, error } = useQuery({
    queryKey: ['email-templates'],
    queryFn: () => ok(supabase.from('email_templates').select('*').order('label')),
  });
  const [open, setOpen] = useState<Row<'email_templates'> | null>(null);
  return (
    <Card title="Email wording">
      <p className="mb-4 text-slate">
        The details of each update, the portal link and the bank details warning are added by the system.
        Never put bank details in an email.
      </p>
      <Problem error={error} />
      {data ? (
        <DataList
          label="Email wording"
          rows={data.map((row) => ({ ...row, id: row.event }))}
          columns={[
            { header: 'Email', cell: (row) => <span className="font-medium">{row.label}</span> },
            { header: 'Subject', cell: (row) => row.subject },
            { header: 'Opening line', cell: (row) => row.intro },
            {
              header: 'Change',
              cell: (row) => (
                <Button variant="secondary" aria-label={`Edit ${row.label}`} onClick={() => setOpen(row)}>
                  Edit
                </Button>
              ),
            },
          ]}
        />
      ) : (
        <Loading />
      )}
      {open && (
        <Modal title={open.label} onClose={() => setOpen(null)}>
          <SchemaForm
            schema={z.object({ subject: required(), intro: required(2000) })}
            defaults={toFormValues(open)}
            fields={[
              {
                name: 'subject',
                label: 'Subject',
                hint: '{{title}} is replaced by the update, {{reference}} by the shipment and {{count}} by the number of updates.',
                wide: true,
              },
              { name: 'intro', label: 'Opening line', type: 'textarea' },
            ]}
            onSubmit={async (values) => {
              await save(
                () => ok(supabase.from('email_templates').update(values).eq('event', open.event)),
                'Wording saved.',
              );
              setOpen(null);
            }}
          />
        </Modal>
      )}
    </Card>
  );
}

function Company() {
  return (
    <Card title="Company profile">
      <Facts
        items={[
          ['Name', company.name],
          ['Tagline', company.tagline],
          ['Established', String(company.foundedYear)],
          ['CEO', company.ceo],
          ['Office', addressLine],
          ['Phones', company.phones.map((phone) => phone.display).join(', ')],
          ['Email', company.email],
          ['Website', company.siteUrl],
        ]}
      />
      <p className="mt-6 text-sm text-slate">
        These details are used on the website, in the portal and in emails. They are changed in one file by a
        developer, as described in the runbook, so that the three always agree.
      </p>
    </Card>
  );
}
