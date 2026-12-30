import { withSupabase } from '@supabase/server';
import { company } from '../_shared/company.ts';
import { type OutboxRow, renderEmail, type Template } from '../_shared/email.ts';
import { HttpError, respond } from '../_shared/http.ts';

type Row = OutboxRow & { batch_id: string; to_email: string; shipment_id: string | null };

const MAX_BATCHES = 20;

function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let difference = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export default {
  // Called by the database scheduler, which proves itself with a secret used for nothing else.
  fetch: withSupabase({ auth: 'none', cors: 'disabled' }, (req, ctx) =>
    respond(async () => {
      if (!sameSecret(req.headers.get('x-cron-secret') ?? '', required('CRON_SECRET'))) {
        throw new HttpError(401, 'Not authorised');
      }
      const admin = ctx.supabaseAdmin;
      const api = Deno.env.get('RESEND_API_URL') ?? 'https://api.resend.com';
      const headers = { Authorization: `Bearer ${required('RESEND_API_KEY')}` };
      const portalUrl = Deno.env.get('PORTAL_URL') ?? company.portalUrl;
      const from = `${company.name} <${Deno.env.get('MAIL_FROM') ?? company.notificationsFrom}>`;

      const { data, error } = await admin.rpc('claim_email_batches', { p_limit: MAX_BATCHES });
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as Row[];
      const batches = Map.groupBy(rows, (row) => row.batch_id);

      const { data: templates } = await admin.from('email_templates').select('event, subject, intro');
      const shipmentIds = [...new Set(rows.flatMap((row) => row.shipment_id ?? []))];
      const { data: shipments } = await admin
        .from('shipments')
        .select('id, reference')
        .in('id', shipmentIds);
      const references = new Map((shipments ?? []).map((s) => [s.id as string, s.reference as string]));

      let sent = 0;
      for (const [batchId, batch] of batches) {
        const [first] = batch;
        if (!first) continue;
        let providerId: string | null = null;
        let failure: string | null = null;
        let retryMinutes: number | null = null;
        try {
          const email = renderEmail(
            batch,
            (templates ?? []) as Template[],
            references.get(first.shipment_id ?? '') ?? null,
            portalUrl,
          );
          const response = await fetch(`${api}/emails`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json', 'Idempotency-Key': batchId },
            body: JSON.stringify({ from, to: [first.to_email], reply_to: company.email, ...email }),
          });
          const result = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
          if (response.ok) providerId = result.id ?? null;
          else failure = `${response.status} ${result.message ?? response.statusText}`;
          // The daily allowance is used up or we are going too fast. Try again in an hour.
          if (response.status === 429) retryMinutes = 60;
        } catch (cause) {
          failure = cause instanceof Error ? cause.message : String(cause);
        }
        if (failure) console.error(`Batch ${batchId}: ${failure}`);
        else sent++;
        const { error: finishError } = await admin.rpc('finish_email_batch', {
          p_batch_id: batchId,
          p_provider_id: providerId,
          p_error: failure,
          p_retry_minutes: retryMinutes,
        });
        if (finishError) console.error(finishError.message);
      }

      // Ask the provider what became of recent messages, so the log shows bounces.
      const { data: pending } = await admin
        .from('email_outbox')
        .select('provider_id')
        .eq('status', 'sent')
        .eq('delivery_status', 'sent')
        .not('provider_id', 'is', null)
        .gte('sent_at', new Date(Date.now() - 86_400_000).toISOString())
        .limit(20);
      for (const id of new Set((pending ?? []).map((row) => row.provider_id as string))) {
        const response = await fetch(`${api}/emails/${id}`, { headers }).catch(() => null);
        const result = response?.ok ? ((await response.json()) as { last_event?: string }) : null;
        if (result?.last_event && result.last_event !== 'sent') {
          await admin
            .from('email_outbox')
            .update({ delivery_status: result.last_event })
            .eq('provider_id', id);
        }
      }
      return { batches: batches.size, sent };
    }),
  ),
};
