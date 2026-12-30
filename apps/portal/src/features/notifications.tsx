import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Badge, Button, Card, Checkbox, cn, Empty, Loading, Problem } from '@/components/ui';
import { formatDateTime, sentence } from '@/lib/format';
import { sessionQuery, useSession } from '@/lib/session';
import { type Enum, ok, okPage, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';
import { PAGE_SIZE } from '@/components/data-list';

export function NotificationFeed() {
  const { readOnly } = useSession();
  const navigate = useNavigate();
  const { run, error: actionError } = useAction();
  const [shown, setShown] = useState(PAGE_SIZE);
  const { data, error } = useQuery({
    queryKey: ['notifications', shown],
    placeholderData: (previous) => previous,
    queryFn: () =>
      okPage(
        supabase
          .from('notifications')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .range(0, shown - 1),
      ),
  });
  const now = () => new Date().toISOString();
  if (error) return <Problem error={error} />;
  if (!data) return <Loading />;
  if (data.count === 0)
    return <Empty>Updates appear here as your shipments and documents move forward.</Empty>;
  return (
    <>
      <Problem error={actionError} />
      {!readOnly && data.rows.some((row) => !row.read_at) && (
        <Button
          variant="secondary"
          className="mb-4"
          onClick={() =>
            void run(() => ok(supabase.from('notifications').update({ read_at: now() }).is('read_at', null)))
          }
        >
          Mark all as read
        </Button>
      )}
      <ul className="space-y-2">
        {data.rows.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              className={cn(
                'flex w-full flex-col gap-1 rounded-card border border-hairline bg-white p-4 text-left hover:border-tide',
                !row.read_at && 'border-tide/40 bg-tide-tint/50',
              )}
              onClick={async () => {
                if (!row.read_at && !readOnly) {
                  await run(() =>
                    ok(supabase.from('notifications').update({ read_at: now() }).eq('id', row.id)),
                  );
                }
                if (row.link) await navigate({ to: row.link });
              }}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className={cn(!row.read_at && 'font-medium')}>{row.title}</span>
                {!row.read_at && <Badge tone="tide">New</Badge>}
              </span>
              {row.body && <span className="text-[15px] text-slate">{row.body}</span>}
              <span className="text-sm text-slate">
                {sentence(row.category)}, {formatDateTime(row.created_at)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {data.count > data.rows.length && (
        <Button variant="secondary" className="mt-4" onClick={() => setShown(shown + PAGE_SIZE)}>
          Show older
        </Button>
      )}
    </>
  );
}

const choices: Record<Enum<'notification_category'>, string> = {
  shipment: 'Bookings and key milestones',
  schedule: 'Changes to ETD and ETA',
  documents: 'New documents and approvals',
  accounts: 'Invoices, payments and reminders',
  support: 'Replies to queries',
  enquiries: 'Website enquiries',
};

export function EmailPreferences({ categories }: { categories: Enum<'notification_category'>[] }) {
  const { profile } = useSession();
  const { busy, error, run } = useAction();
  const { data } = useQuery(sessionQuery);
  const preferences = (data?.profile ?? profile).email_preferences as Record<string, boolean>;
  return (
    <Card title="Email me about">
      {categories.map((category) => (
        <Checkbox
          key={category}
          label={choices[category]}
          disabled={busy}
          checked={preferences[category] ?? true}
          onChange={(event) =>
            void run(() =>
              ok(
                supabase
                  .from('profiles')
                  .update({ email_preferences: { ...preferences, [category]: event.target.checked } })
                  .eq('id', profile.id),
              ),
            )
          }
        />
      ))}
      <Problem error={error} />
      <p className="mt-2 text-sm text-slate">
        Everything still appears on this page, whatever you choose here.
      </p>
    </Card>
  );
}
