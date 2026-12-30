-- Scheduled work. The mail sender runs in an Edge Function, called once a minute and only when there is
-- mail due. Its address and shared secret come from Vault, so nothing happens until they are set
-- (see "Scheduled jobs" in docs/RUNBOOK.md).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create function private.call_send_notifications() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret');
begin
  if v_url is null or v_secret is null then return; end if;
  if not exists (
    select 1 from public.email_outbox
    where (status = 'queued' and send_after <= now())
       or (status = 'sending' and claimed_at < now() - interval '10 minutes')
       or (status = 'sent' and delivery_status = 'sent' and sent_at > now() - interval '1 day'
           and extract(minute from now())::integer % 10 = 0)
  ) then return; end if;
  perform net.http_post(
    url := v_url || '/send-notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb
  );
end $$;

select cron.schedule('send-notifications', '* * * * *', 'select private.call_send_notifications()');
-- 04:00 UTC is 09:30 in India.
select cron.schedule('overdue-invoices', '0 4 * * *', 'select private.notify_overdue_invoices()');
select cron.schedule('trim-cron-history', '30 3 * * 0',
  $$delete from cron.job_run_details where end_time < now() - interval '14 days'$$);
