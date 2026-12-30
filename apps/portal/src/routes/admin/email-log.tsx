import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PagedList } from '@/components/data-list';
import { FilterBar, FilterSelect } from '@/components/filters';
import { Badge, Button, PageTitle, Problem, type Tone } from '@/components/ui';
import { formatDateTime, sentence } from '@/lib/format';
import { listSearch } from '@/lib/search';
import { useSession } from '@/lib/session';
import { type Enum, ok, okPage, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/email-log')({ validateSearch: listSearch, component: EmailLog });

const tones: Record<Enum<'email_status'>, Tone> = {
  queued: 'turmeric',
  sending: 'turmeric',
  sent: 'leaf',
  failed: 'danger',
};

function EmailLog() {
  const { can } = useSession();
  const { status } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: templates = [] } = useQuery({
    queryKey: ['email-templates'],
    queryFn: () => ok(supabase.from('email_templates').select('*').order('label')),
  });
  const labels = new Map(templates.map((template) => [template.event, template.label]));
  return (
    <>
      <PageTitle title="Notification log">
        Every email the system has sent or is about to send. Updates on one shipment wait up to 15 minutes, so
        they go out together.
      </PageTitle>
      <FilterBar>
        <FilterSelect
          label="Status"
          value={status ?? ''}
          options={Object.keys(tones).map((value) => [value, sentence(value)] as const)}
          onPick={(value) => void navigate({ search: { status: value || undefined }, replace: true })}
        />
      </FilterBar>
      <PagedList
        label="Emails"
        queryKey={['email-log', status]}
        fetchPage={(from, to) => {
          let query = supabase
            .from('email_outbox')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(from, to);
          if (status) query = query.eq('status', status as Enum<'email_status'>);
          return okPage(query);
        }}
        empty="Emails appear here as soon as something is worth telling a customer."
        columns={[
          {
            header: 'Email',
            cell: (row) => (
              <>
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-slate">{labels.get(row.event) ?? sentence(row.event)}</p>
              </>
            ),
          },
          { header: 'To', cell: (row) => <span className="break-all">{row.to_email}</span> },
          { header: 'Created', cell: (row) => formatDateTime(row.created_at) },
          { header: 'Sent', cell: (row) => formatDateTime(row.sent_at, 'Not yet') },
          {
            header: 'Status',
            cell: (row) => (
              <>
                <Badge tone={tones[row.status]}>{sentence(row.delivery_status ?? row.status)}</Badge>
                {row.last_error && (
                  <p className="mt-1 text-sm break-words text-danger-deep">{row.last_error}</p>
                )}
              </>
            ),
          },
          { header: 'Action', cell: (row) => (can('owner', 'operations') ? <Resend email={row} /> : null) },
        ]}
      />
    </>
  );
}

function Resend({ email }: { email: Row<'email_outbox'> }) {
  const { busy, error, run } = useAction();
  if (!['sent', 'failed'].includes(email.status) || email.event === 'account_invite') return null;
  return (
    <>
      <Button
        variant="secondary"
        busy={busy}
        aria-label={`Send again: ${email.title}`}
        onClick={() =>
          void run(
            () => ok(supabase.rpc('resend_email', { p_id: email.id })),
            'It will go out within a minute or two.',
          )
        }
      >
        Send again
      </Button>
      <Problem error={error} />
    </>
  );
}
