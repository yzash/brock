import { z } from 'zod';
import { SchemaForm } from '@/components/schema-form';
import { Badge, cn, type Tone } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { type Enum, ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

const tones: Record<Enum<'ticket_status'>, [Tone, string]> = {
  open: ['turmeric', 'Waiting for us'],
  answered: ['leaf', 'Answered'],
  closed: ['neutral', 'Closed'],
};
export function TicketStatus({ status, staff }: { status: Enum<'ticket_status'>; staff?: boolean }) {
  const [tone, label] = tones[status];
  return <Badge tone={tone}>{staff && status === 'open' ? 'Needs a reply' : label}</Badge>;
}

export const ticketQuery = (id: string) => ({
  queryKey: ['ticket', id],
  refetchInterval: 30_000,
  queryFn: () =>
    ok(
      supabase
        .from('tickets')
        .select('*, shipments(id, reference), customers(id, name), ticket_messages(*)')
        .eq('id', id)
        .order('created_at', { referencedTable: 'ticket_messages' })
        .maybeSingle(),
    ),
});

export function Thread({ messages }: { messages: Row<'ticket_messages'>[] }) {
  return (
    <ul className="space-y-3">
      {messages.map((message) => (
        <li
          key={message.id}
          className={cn(
            'max-w-2xl rounded-card p-4',
            message.is_staff ? 'bg-tide-tint' : 'ml-auto border border-hairline bg-white',
          )}
        >
          <p className="mb-1 text-sm text-slate">
            {message.author_name}
            {message.is_staff && ' (our team)'}, {formatDateTime(message.created_at)}
          </p>
          <p className="break-words whitespace-pre-wrap">{message.body}</p>
        </li>
      ))}
    </ul>
  );
}

export function ReplyForm({ ticketId, onSent }: { ticketId: string; onSent?: () => void }) {
  const { save } = useAction();
  return (
    <SchemaForm
      schema={z.object({ body: z.string().trim().min(1, 'Write a message').max(5000) })}
      defaults={{}}
      fields={[{ name: 'body', label: 'Reply', type: 'textarea' }]}
      submitLabel="Send reply"
      onSubmit={async ({ body }) => {
        await save(
          () => ok(supabase.rpc('reply_to_ticket', { p_ticket_id: ticketId, p_body: body })),
          'Reply sent.',
        );
        onSent?.();
      }}
    />
  );
}
