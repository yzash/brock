-- Identity helpers, triggers and the checked functions through which all privileged actions pass.

-- ---------------------------------------------------------------------------
-- Who is calling
-- ---------------------------------------------------------------------------

-- Staff may ask to see the portal as a customer does by sending the id of a recorded preview. While
-- the header is present the caller has no staff rights at all, whatever its value.
create function private.preview_header() returns text
language sql stable set search_path = '' as $$
  select nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-customer-preview', '')
$$;

-- The caller's staff role, or null. Null without an authenticator session, when deactivated, or while
-- a password change is outstanding.
create function private.verified_staff_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.role <> 'customer'
    and p.is_active
    and not p.must_change_password
    and (select auth.jwt()) ->> 'aal' = 'aal2'
$$;

create function private.staff_role() returns public.user_role
language sql stable set search_path = '' as $$
  select case when private.preview_header() is null then private.verified_staff_role() end
$$;

create function private.is_staff() returns boolean
language sql stable set search_path = '' as $$
  select private.staff_role() is not null
$$;

create function private.has_role(variadic roles public.user_role[]) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(private.staff_role() = any (roles), false)
$$;

create function private.preview_customer_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select cp.customer_id
  from public.customer_previews cp
  where cp.id::text = private.preview_header()
    and cp.staff_id = (select auth.uid())
    and cp.expires_at > now()
    and private.verified_staff_role() is not null
$$;

-- The importer whose data the caller may see, or null.
create function private.my_customer_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select case
    when private.preview_header() is not null then private.preview_customer_id()
    else (
      select p.customer_id
      from public.profiles p
      join public.customers c on c.id = p.customer_id
      where p.id = (select auth.uid())
        and p.role = 'customer'
        and p.is_active
        and not p.must_change_password
        and c.is_active
    )
  end
$$;

-- Published shipments of the caller's company. Policies on child tables use this set.
create function private.my_shipment_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id
  from public.shipments s
  where s.customer_id = private.my_customer_id() and s.status <> 'draft'
$$;

-- Whose notification feed to show. In a preview, the customer's longest-standing user.
create function private.feed_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select case
    when private.preview_header() is null then (
      select p.id from public.profiles p
      where p.id = (select auth.uid()) and p.is_active and not p.must_change_password
        and (p.role = 'customer' or private.is_staff())
    )
    else (
      select p.id from public.profiles p
      where p.customer_id = private.preview_customer_id() and p.is_active
      order by p.created_at, p.id limit 1
    )
  end
$$;

create function private.assert_not_preview() returns void
language plpgsql stable set search_path = '' as $$
begin
  if private.preview_header() is not null then
    raise exception 'The customer preview is read-only' using errcode = '42501';
  end if;
end $$;

create function private.assert_role(variadic roles public.user_role[]) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.has_role(variadic roles) then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  -- Housekeeping columns are not worth an audit row on their own.
  noise text[] := array['updated_at', 'last_activity_at', 'last_sign_in_at', 'last_message_at'];
begin
  if tg_op = 'UPDATE' and (o - noise) = (n - noise) then
    return null;
  end if;
  insert into public.audit_log (actor_id, actor_email, action, table_name, record_id, old_values, new_values)
  values (
    auth.uid(),
    (select email from public.profiles where id = auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(n ->> 'id', o ->> 'id', n ->> 'shipment_id', o ->> 'shipment_id',
             n ->> 'code', o ->> 'code', n ->> 'event', o ->> 'event'),
    o, n
  );
  return null;
end $$;

create function private.forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

create trigger audit_log_append_only before update or delete or truncate on public.audit_log
  for each statement execute function private.forbid_change();
create trigger document_access_log_append_only before delete or truncate on public.document_access_log
  for each statement execute function private.forbid_change();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['customers', 'profiles', 'shipments', 'shipment_internal', 'eta_revisions',
    'milestones', 'containers', 'transport_legs', 'documents', 'invoices', 'payments', 'tickets',
    'ticket_messages', 'enquiries', 'milestone_templates', 'document_types', 'email_templates',
    'customer_previews'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function private.write_audit()', t);
  end loop;
  foreach t in array array['customers', 'profiles', 'shipments', 'shipment_internal', 'milestones',
    'containers', 'transport_legs', 'documents', 'invoices', 'payments', 'tickets', 'enquiries',
    'email_templates'] loop
    execute format('create trigger touch_updated_at before update on public.%I
      for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Notifications and email
-- ---------------------------------------------------------------------------

-- Mail about one shipment to one person waits 15 minutes from the first event, and anything that
-- happens in that window goes out in the same message.
create function private.enqueue_email(
  p_to text, p_user uuid, p_event text, p_title text, p_body text, p_link text, p_shipment uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_send_after timestamptz := now();
begin
  if p_shipment is not null then
    select min(send_after) into v_send_after
    from public.email_outbox
    where status = 'queued' and batch_id is null and to_email = p_to and shipment_id = p_shipment;
    v_send_after := coalesce(v_send_after, now() + interval '15 minutes');
  end if;
  insert into public.email_outbox (to_email, user_id, event, title, body, link, shipment_id, send_after)
  values (p_to, p_user, p_event, p_title, coalesce(p_body, ''), p_link, p_shipment, v_send_after);
end $$;

create function private.notify_user(
  p_user uuid, p_category public.notification_category, p_event text, p_title text, p_body text,
  p_link text, p_shipment uuid, p_email boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
begin
  select * into p from public.profiles where id = p_user and is_active;
  if not found then return; end if;
  insert into public.notifications (user_id, category, title, body, link, shipment_id)
  values (p_user, p_category, p_title, coalesce(p_body, ''), p_link, p_shipment);
  if p_email and coalesce((p.email_preferences ->> p_category::text)::boolean, true) then
    perform private.enqueue_email(p.email, p.id, p_event, p_title, p_body, p_link, p_shipment);
  end if;
end $$;

create function private.notify_customer(
  p_customer uuid, p_category public.notification_category, p_event text, p_title text, p_body text,
  p_link text, p_shipment uuid, p_email boolean
) returns void
language sql security definer set search_path = '' as $$
  select private.notify_user(p.id, p_category, p_event, p_title, p_body, p_link, p_shipment, p_email)
  from public.profiles p
  join public.customers c on c.id = p.customer_id and c.is_active
  where p.customer_id = p_customer and p.is_active
$$;

create function private.notify_staff(
  p_roles public.user_role[], p_category public.notification_category, p_event text, p_title text,
  p_body text, p_link text, p_shipment uuid, p_email boolean
) returns void
language sql security definer set search_path = '' as $$
  select private.notify_user(p.id, p_category, p_event, p_title, p_body, p_link, p_shipment, p_email)
  from public.profiles p
  where p.role = any (p_roles) and p.role <> 'customer' and p.is_active
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

-- Keeps the profile in step with the login, and lifts the forced password change once the user has
-- chosen their own.
create function private.on_auth_user_updated() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set
    email = coalesce(new.email, email),
    last_sign_in_at = new.last_sign_in_at,
    must_change_password = must_change_password
      and new.encrypted_password is not distinct from old.encrypted_password
  where id = new.id;
  return null;
end $$;
create trigger sync_profile after update of email, encrypted_password, last_sign_in_at on auth.users
  for each row execute function private.on_auth_user_updated();

create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.is_active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.is_active) then
    perform pg_advisory_xact_lock(hashtext('keep_one_owner'));
    if not exists (select 1 from public.profiles where role = 'owner' and is_active and id <> old.id) then
      raise exception 'There must be at least one active Owner';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_owner before update or delete on public.profiles
  for each row execute function private.keep_one_owner();

-- Owners manage everyone. Operations manage customer users only.
create function private.can_manage(p_role public.user_role) returns boolean
language sql stable set search_path = '' as $$
  select private.has_role('owner') or (p_role = 'customer' and private.has_role('operations'))
$$;

create function public.can_manage_role(p_role public.user_role) returns boolean
language sql stable set search_path = '' as $$
  select private.can_manage(p_role)
$$;

-- Called by the admin-create-user function, as the signed-in staff member, once the login exists.
create function public.create_profile(
  p_user_id uuid, p_full_name text, p_phone text, p_role public.user_role, p_customer_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage(p_role) then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  insert into public.profiles (id, email, full_name, phone, role, customer_id, must_change_password)
  select u.id, u.email, trim(p_full_name), nullif(trim(p_phone), ''), p_role, p_customer_id, true
  from auth.users u where u.id = p_user_id;
  if not found then raise exception 'Login not found'; end if;
end $$;

-- After staff issue a temporary password: sign the user out everywhere and force a new one.
create function public.require_password_change(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role;
begin
  select role into v_role from public.profiles where id = p_user_id;
  if v_role is null or not private.can_manage(v_role) then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  update public.profiles set must_change_password = true where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
end $$;

create function public.set_user_active(p_user_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role;
begin
  select role into v_role from public.profiles where id = p_user_id;
  if v_role is null or not private.can_manage(v_role) then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own access';
  end if;
  update public.profiles set is_active = p_active where id = p_user_id;
  if not p_active then
    delete from auth.sessions where user_id = p_user_id;
  end if;
end $$;

create function public.set_staff_role(p_user_id uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_role('owner');
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own role';
  end if;
  if p_role = 'customer' then
    raise exception 'A staff account cannot become a customer account';
  end if;
  update public.profiles set role = p_role where id = p_user_id and role <> 'customer';
  if not found then raise exception 'Staff account not found'; end if;
end $$;

create function public.start_customer_preview(p_customer_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.is_staff() then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  insert into public.customer_previews (staff_id, customer_id) values (auth.uid(), p_customer_id)
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Shipments
-- ---------------------------------------------------------------------------

-- Matches company.referencePrefix in packages/brand/src/company.ts. A unit test compares the two.
create function private.reference_prefix() returns text
language sql immutable set search_path = '' as $$ select 'BRI' $$;

create function private.before_shipment_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_year integer := extract(year from now() at time zone 'Asia/Kolkata');
  v_next integer;
begin
  insert into private.reference_counters as c (year, last_value) values (v_year, 1)
  on conflict (year) do update set last_value = c.last_value + 1
  returning last_value into v_next;
  new.reference := format('%s-%s-%s', private.reference_prefix(), v_year, lpad(v_next::text, 5, '0'));
  new.last_activity_at := now();
  new.published_at := case when new.status <> 'draft' then now() end;
  return new;
end $$;
create trigger before_insert before insert on public.shipments
  for each row execute function private.before_shipment_insert();

create function private.before_shipment_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := nullif(trim(current_setting('app.revision_reason', true)), '');
begin
  if new.customer_id <> old.customer_id and (
    old.published_at is not null
    or exists (select 1 from public.documents where shipment_id = old.id)
    or exists (select 1 from public.invoices where shipment_id = old.id)
  ) then
    raise exception 'The customer cannot be changed once a shipment is published or has documents or invoices';
  end if;
  new.reference := old.reference;
  if new.status <> 'draft' and old.published_at is null then
    new.published_at := now();
  end if;
  -- Once a customer has seen a date, changing it needs a reason and leaves a record.
  if old.published_at is not null then
    if new.etd is distinct from old.etd then
      if v_reason is null and old.etd is not null then
        raise exception 'Give a reason when changing the ETD of a published shipment';
      end if;
      insert into public.eta_revisions (shipment_id, field, old_value, new_value, reason, changed_by)
      values (old.id, 'etd', old.etd, new.etd, coalesce(v_reason, 'First date given'), auth.uid());
    end if;
    if new.eta is distinct from old.eta then
      if v_reason is null and old.eta is not null then
        raise exception 'Give a reason when changing the ETA of a published shipment';
      end if;
      insert into public.eta_revisions (shipment_id, field, old_value, new_value, reason, changed_by)
      values (old.id, 'eta', old.eta, new.eta, coalesce(v_reason, 'First date given'), auth.uid());
    end if;
  end if;
  new.last_activity_at := now();
  return new;
end $$;
create trigger before_update before update on public.shipments
  for each row execute function private.before_shipment_update();

create function private.after_shipment_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.milestones (shipment_id, code, label, sort_order, is_key, is_customer_visible,
                                   sets_status, sets_date)
    select new.id, t.code, t.label, t.sort_order, t.is_key, t.is_customer_visible, t.sets_status, t.sets_date
    from public.milestone_templates t
    where t.direction = new.direction and t.mode = new.mode;
  end if;
  if new.status <> 'draft' and (tg_op = 'INSERT' or old.published_at is null) then
    perform private.notify_customer(new.customer_id, 'shipment', 'shipment_published',
      format('Booking confirmed: %s', new.reference),
      format('%s, %s %s. You can now follow this shipment in the portal.',
             new.product, trim_scale(new.quantity), new.quantity_unit),
      '/shipments/' || new.id, new.id, true);
  elsif tg_op = 'UPDATE' and new.status <> old.status and new.status in ('on_hold', 'cancelled') then
    perform private.notify_customer(new.customer_id, 'shipment', 'shipment_stopped',
      format('%s is %s', new.reference, case new.status when 'on_hold' then 'on hold' else 'cancelled' end),
      new.status_reason, '/shipments/' || new.id, new.id, true);
  end if;
  return null;
end $$;
create trigger after_change after insert or update on public.shipments
  for each row execute function private.after_shipment_change();

-- Any change to a shipment's parts counts as an update for the stale shipment list.
create function private.touch_shipment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.shipments set last_activity_at = now()
  where id = case when tg_op = 'DELETE' then old.shipment_id else new.shipment_id end;
  return null;
end $$;
create trigger touch_shipment after update or delete on public.milestones
  for each row execute function private.touch_shipment();
create trigger touch_shipment after insert or update or delete on public.containers
  for each row execute function private.touch_shipment();
create trigger touch_shipment after insert or update or delete on public.transport_legs
  for each row execute function private.touch_shipment();
create trigger touch_shipment after insert or update on public.documents
  for each row execute function private.touch_shipment();

create function public.complete_milestone(
  p_milestone_id uuid, p_actual_at timestamptz default now(), p_remark text default null,
  p_notify boolean default true
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.milestones;
  s public.shipments;
  v_first_time boolean;
  v_day date;
  v_order public.shipment_status[] := array['booked', 'at_origin', 'in_transit', 'arrived', 'completed']::public.shipment_status[];
begin
  perform private.assert_role('owner', 'operations');
  select * into m from public.milestones where id = p_milestone_id for update;
  if not found then raise exception 'Milestone not found'; end if;
  select * into s from public.shipments where id = m.shipment_id for update;
  p_actual_at := coalesce(p_actual_at, now());
  v_first_time := m.actual_at is null;
  v_day := (p_actual_at at time zone 'Asia/Kolkata')::date;

  update public.milestones
  set actual_at = p_actual_at, remark = nullif(trim(p_remark), '')
  where id = m.id;

  -- A milestone moves the shipment forward, never back, and never publishes a draft.
  update public.shipments set
    status = case
      when m.sets_status is not null and status = any (v_order)
        and array_position(v_order, m.sets_status) > array_position(v_order, status)
      then m.sets_status else status end,
    sailed_on = case when m.sets_date = 'sailed' then v_day else sailed_on end,
    arrived_on = case when m.sets_date = 'arrived' then v_day else arrived_on end
  where id = s.id;

  if p_notify and v_first_time and m.is_customer_visible and s.status <> 'draft' then
    perform private.notify_customer(s.customer_id, 'shipment', 'milestone_reached',
      format('%s: %s', s.reference, m.label), nullif(trim(p_remark), ''),
      '/shipments/' || s.id, s.id, m.is_key);
  end if;
end $$;

create function public.revise_schedule(
  p_shipment_id uuid, p_etd date, p_eta date, p_reason text, p_notify boolean default true
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.shipments;
  v_changes text;
begin
  perform private.assert_role('owner', 'operations');
  select * into s from public.shipments where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found'; end if;
  if s.etd is not distinct from p_etd and s.eta is not distinct from p_eta then return; end if;
  perform set_config('app.revision_reason', coalesce(p_reason, ''), true);
  update public.shipments set etd = p_etd, eta = p_eta where id = s.id;
  perform set_config('app.revision_reason', '', true);

  if p_notify and s.status <> 'draft' then
    v_changes := concat_ws('. ',
      case when s.etd is distinct from p_etd
        then 'ETD ' || coalesce(to_char(p_etd, 'FMDD Mon YYYY'), 'to be confirmed') end,
      case when s.eta is distinct from p_eta
        then 'ETA ' || coalesce(to_char(p_eta, 'FMDD Mon YYYY'), 'to be confirmed') end,
      nullif(trim(p_reason), ''));
    perform private.notify_customer(s.customer_id, 'schedule', 'schedule_changed',
      format('%s: dates changed', s.reference), v_changes, '/shipments/' || s.id, s.id, true);
  end if;
end $$;

create function public.duplicate_shipment(p_shipment_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_role('owner', 'operations');
  insert into public.shipments (reference, customer_id, direction, mode, product, grade, quantity,
    quantity_unit, incoterm, shipping_line, load_port, discharge_port, final_destination)
  select '', customer_id, direction, mode, product, grade, quantity, quantity_unit, incoterm,
    shipping_line, load_port, discharge_port, final_destination
  from public.shipments where id = p_shipment_id
  returning id into v_id;
  if v_id is null then raise exception 'Shipment not found'; end if;
  insert into public.shipment_internal (shipment_id, supplier_name, cost_currency)
  select v_id, supplier_name, cost_currency from public.shipment_internal where shipment_id = p_shipment_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Documents. Rows are only ever created here, after checking that the file is really there.
-- ---------------------------------------------------------------------------

create function public.register_document(
  p_id uuid, p_customer_id uuid, p_shipment_id uuid, p_type text, p_title text, p_storage_path text,
  p_file_name text, p_status public.document_status, p_visible boolean, p_replaces uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_object record;
  v_previous public.documents;
begin
  if not (private.has_role('owner', 'operations') or (private.has_role('accounts') and exists (
    select 1 from public.document_types where code = p_type and is_accounts_type))) then
    raise exception 'You do not have permission to add this type of document' using errcode = '42501';
  end if;
  if p_status not in ('draft', 'awaiting_approval', 'final') then
    raise exception 'Only the customer can approve or return a document';
  end if;
  select o.metadata into v_object from storage.objects o
  where o.bucket_id = 'documents' and o.name = p_storage_path;
  if not found then raise exception 'The uploaded file was not found'; end if;

  if p_replaces is not null then
    select * into v_previous from public.documents where id = p_replaces and is_current for update;
    if not found or v_previous.customer_id <> p_customer_id
       or v_previous.shipment_id is distinct from p_shipment_id or v_previous.type <> p_type then
      raise exception 'The document to replace was not found on this shipment';
    end if;
    update public.documents set is_current = false where id = v_previous.id;
  end if;

  insert into public.documents (id, customer_id, shipment_id, type, title, file_name, storage_path,
    mime_type, size_bytes, group_id, version, status, is_customer_visible, uploaded_by)
  values (p_id, p_customer_id, p_shipment_id, p_type, trim(p_title), p_file_name, p_storage_path,
    v_object.metadata ->> 'mimetype', (v_object.metadata ->> 'size')::bigint,
    coalesce(v_previous.group_id, p_id), coalesce(v_previous.version, 0) + 1,
    p_status, p_visible and p_status <> 'draft', auth.uid());
  return p_id;
end $$;

create function public.register_customer_upload(
  p_id uuid, p_shipment_id uuid, p_title text, p_storage_path text, p_file_name text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_customer uuid := private.my_customer_id();
  v_object record;
begin
  perform private.assert_not_preview();
  if v_customer is null or p_shipment_id not in (select private.my_shipment_ids()) then
    raise exception 'Shipment not found' using errcode = '42501';
  end if;
  select o.metadata into v_object from storage.objects o
  where o.bucket_id = 'documents' and o.name = p_storage_path and o.owner_id = auth.uid()::text
    and starts_with(o.name, format('%s/%s/customer_upload/', v_customer, p_shipment_id));
  if not found then raise exception 'The uploaded file was not found'; end if;
  insert into public.documents (id, customer_id, shipment_id, type, title, file_name, storage_path,
    mime_type, size_bytes, group_id, status, is_customer_visible, uploaded_by, uploaded_by_customer)
  values (p_id, v_customer, p_shipment_id, 'customer_upload', trim(p_title), p_file_name, p_storage_path,
    v_object.metadata ->> 'mimetype', (v_object.metadata ->> 'size')::bigint, p_id, 'final', true,
    auth.uid(), true);
  return p_id;
end $$;

create function public.decide_document(p_document_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.documents;
  v_reference text;
begin
  perform private.assert_not_preview();
  select * into d from public.documents
  where id = p_document_id and is_current and is_customer_visible
    and customer_id = private.my_customer_id()
    and (shipment_id is null or shipment_id in (select private.my_shipment_ids()))
  for update;
  if not found then raise exception 'Document not found' using errcode = '42501'; end if;
  if d.status <> 'awaiting_approval' then
    raise exception 'This document is not waiting for approval';
  end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) = 0 then
    raise exception 'Say what needs correcting';
  end if;
  perform set_config('app.document_decision', 'on', true);
  update public.documents set
    status = case when p_approve then 'approved' else 'correction_requested' end::public.document_status,
    decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '')
  where id = d.id;
  perform set_config('app.document_decision', '', true);
  select reference into v_reference from public.shipments where id = d.shipment_id;
  perform private.notify_staff(array['owner', 'operations']::public.user_role[], 'documents',
    'document_decided',
    format('%s %s%s', d.title, case when p_approve then 'approved' else 'returned for correction' end,
           coalesce(': ' || v_reference, '')),
    p_note, '/admin/shipments/' || d.shipment_id, d.shipment_id, true);
end $$;

create function private.before_document_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'correction_requested')
     and coalesce(current_setting('app.document_decision', true), '') <> 'on' then
    raise exception 'Only the customer can approve or return a document';
  end if;
  if new.status = 'draft' then
    new.is_customer_visible := false;
  end if;
  return new;
end $$;
create trigger before_update before update on public.documents
  for each row execute function private.before_document_update();

create function private.after_document_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  s public.shipments;
  v_shown boolean := new.is_customer_visible and new.is_current;
  v_newly_shown boolean;
begin
  v_newly_shown := v_shown and (tg_op = 'INSERT' or not old.is_customer_visible);
  if not v_newly_shown and tg_op = 'UPDATE' and v_shown
     and new.status = 'awaiting_approval' and old.status <> 'awaiting_approval' then
    v_newly_shown := true;
  end if;
  select * into s from public.shipments where id = new.shipment_id;
  if new.uploaded_by_customer then
    if tg_op = 'INSERT' then
      perform private.notify_staff(array['owner', 'operations']::public.user_role[], 'documents',
        'document_uploaded', format('Customer uploaded %s: %s', new.title, s.reference), null,
        '/admin/shipments/' || s.id, s.id, false);
    end if;
  elsif v_newly_shown and s.status is distinct from 'draft' and not exists (
    select 1 from public.document_types where code = new.type and is_accounts_type
  ) then
    -- Invoices and receipts are announced when the invoice or payment itself is recorded.
    perform private.notify_customer(new.customer_id, 'documents', 'document_uploaded',
      format('%s%s%s', coalesce(s.reference || ': ', ''), new.title,
             case when new.status = 'awaiting_approval' then ' needs your approval' else ' is available' end),
      null, case when s.id is null then '/documents' else '/shipments/' || s.id end, s.id, true);
  end if;
  return null;
end $$;
create trigger after_change after insert or update on public.documents
  for each row execute function private.after_document_change();

-- ---------------------------------------------------------------------------
-- Invoices and payments
-- ---------------------------------------------------------------------------

create function private.settle_invoice(p_invoice uuid) returns void
language sql security definer set search_path = '' as $$
  update public.invoices i set
    amount_paid = t.paid,
    status = case
      when i.status = 'cancelled' then i.status
      when t.paid >= i.amount then 'paid'
      when t.paid > 0 then 'partially_paid'
      else 'issued'
    end::public.invoice_status
  from (select coalesce(sum(amount), 0) as paid from public.payments where invoice_id = p_invoice) t
  where i.id = p_invoice
$$;

create function private.after_payment_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.invoices;
begin
  if tg_op <> 'INSERT' then perform private.settle_invoice(old.invoice_id); end if;
  if tg_op <> 'DELETE' then perform private.settle_invoice(new.invoice_id); end if;
  if tg_op = 'INSERT' then
    select * into i from public.invoices where id = new.invoice_id;
    perform private.notify_customer(new.customer_id, 'accounts', 'payment_recorded',
      format('Payment received against invoice %s', i.number),
      format('%s %s received on %s', new.currency, to_char(new.amount, 'FM999,999,999,990.00'),
             to_char(new.paid_on, 'FMDD Mon YYYY')),
      '/accounts', null, true);
  end if;
  return null;
end $$;
create trigger after_change after insert or update or delete on public.payments
  for each row execute function private.after_payment_change();

create function private.before_payment_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.invoices where id = new.invoice_id and status = 'cancelled') then
    raise exception 'This invoice is cancelled';
  end if;
  return new;
end $$;
create trigger before_insert before insert on public.payments
  for each row execute function private.before_payment_insert();

create function private.after_invoice_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.amount <> old.amount or (old.status = 'cancelled' and new.status <> 'cancelled') then
      perform private.settle_invoice(new.id);
    end if;
    return null;
  end if;
  if new.shipment_id is not null and exists (
    select 1 from public.shipments where id = new.shipment_id and status = 'draft') then
    return null;
  end if;
  perform private.notify_customer(new.customer_id, 'accounts', 'invoice_recorded',
    format('Invoice %s recorded', new.number),
    format('%s %s%s', new.currency, to_char(new.amount, 'FM999,999,999,990.00'),
           coalesce(', due ' || to_char(new.due_date, 'FMDD Mon YYYY'), '')),
    '/accounts', null, true);
  return null;
end $$;
create trigger after_change after insert or update on public.invoices
  for each row execute function private.after_invoice_change();

create function private.notify_overdue_invoices() returns void
language plpgsql security definer set search_path = '' as $$
declare
  i record;
  v_body text;
begin
  for i in
    select inv.*, c.name as customer_name from public.invoices inv
    join public.customers c on c.id = inv.customer_id
    left join public.shipments s on s.id = inv.shipment_id
    where inv.status in ('issued', 'partially_paid') and inv.type in ('commercial', 'debit_note')
      and inv.due_date <= current_date - 7 and inv.overdue_notified_at is null
      and s.status is distinct from 'draft'
    for update of inv
  loop
    v_body := format('%s %s was due on %s', i.currency,
      to_char(i.amount - i.amount_paid, 'FM999,999,999,990.00'), to_char(i.due_date, 'FMDD Mon YYYY'));
    perform private.notify_customer(i.customer_id, 'accounts', 'invoice_overdue',
      format('Invoice %s is overdue', i.number), v_body, '/accounts', null, true);
    perform private.notify_staff(array['accounts']::public.user_role[], 'accounts', 'invoice_overdue',
      format('%s: invoice %s is overdue', i.customer_name, i.number), v_body, '/admin/invoices', null, true);
    update public.invoices set overdue_notified_at = now() where id = i.id;
  end loop;
end $$;

-- Proformas are requests, not debts, so they are left out. Credit notes reduce the balance.
create view public.customer_outstanding with (security_invoker = true) as
  select customer_id, currency,
    sum(case when type = 'credit_note' then -1 else 1 end * greatest(amount - amount_paid, 0)) as outstanding,
    sum(greatest(amount - amount_paid, 0))
      filter (where type <> 'credit_note' and due_date < current_date) as overdue
  from public.invoices
  where status in ('issued', 'partially_paid') and type <> 'proforma'
  group by customer_id, currency;

-- ---------------------------------------------------------------------------
-- Support desk
-- ---------------------------------------------------------------------------

create function public.create_ticket(
  p_category public.ticket_category, p_subject text, p_body text, p_shipment_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_customer uuid := private.my_customer_id();
  v_id uuid;
  v_name text;
begin
  perform private.assert_not_preview();
  if v_customer is null or (p_shipment_id is not null
     and p_shipment_id not in (select private.my_shipment_ids())) then
    raise exception 'Shipment not found' using errcode = '42501';
  end if;
  if (select count(*) from public.tickets where created_by = auth.uid()
      and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many queries in the last hour. Please reply on an existing one.';
  end if;
  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.tickets (customer_id, shipment_id, category, subject, created_by)
  values (v_customer, p_shipment_id, p_category, trim(p_subject), auth.uid()) returning id into v_id;
  insert into public.ticket_messages (ticket_id, author_id, author_name, is_staff, body)
  values (v_id, auth.uid(), v_name, false, trim(p_body));
  perform private.notify_staff(array['owner', 'operations', 'accounts']::public.user_role[], 'support',
    'ticket_reply', format('New query: %s', trim(p_subject)), left(p_body, 200),
    '/admin/support/' || v_id, null, true);
  return v_id;
end $$;

create function public.reply_to_ticket(p_ticket_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.tickets;
  v_staff boolean := private.is_staff();
  v_name text;
begin
  perform private.assert_not_preview();
  select * into t from public.tickets
  where id = p_ticket_id and (v_staff or customer_id = private.my_customer_id()) for update;
  if not found then raise exception 'Query not found' using errcode = '42501'; end if;
  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.ticket_messages (ticket_id, author_id, author_name, is_staff, body)
  values (t.id, auth.uid(), v_name, v_staff, trim(p_body));
  update public.tickets set last_message_at = now(),
    status = case when v_staff then 'answered' else 'open' end::public.ticket_status
  where id = t.id;
  if v_staff then
    perform private.notify_customer(t.customer_id, 'support', 'ticket_reply',
      format('Reply on: %s', t.subject), left(p_body, 200), '/support/' || t.id, null, true);
  elsif t.assigned_to is not null then
    perform private.notify_user(t.assigned_to, 'support', 'ticket_reply',
      format('Reply on: %s', t.subject), left(p_body, 200), '/admin/support/' || t.id, null, true);
  else
    perform private.notify_staff(array['owner', 'operations', 'accounts']::public.user_role[], 'support',
      'ticket_reply', format('Reply on: %s', t.subject), left(p_body, 200),
      '/admin/support/' || t.id, null, true);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Enquiries and the email sender (service role only)
-- ---------------------------------------------------------------------------

create function public.record_enquiry(p_enquiry jsonb, p_ip inet, p_office_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e public.enquiries;
begin
  if p_ip is not null then
    perform pg_advisory_xact_lock(hashtext('enquiry:' || host(p_ip)));
    if (select count(*) from public.enquiries where ip_address = p_ip
        and created_at > now() - interval '1 hour') >= 5 then
      raise exception 'rate_limited' using errcode = 'P0429';
    end if;
  end if;
  insert into public.enquiries (name, company, country, email, phone, products, quantity, quantity_unit,
    destination_port, message, ip_address)
  values (p_enquiry ->> 'name', p_enquiry ->> 'company', p_enquiry ->> 'country', p_enquiry ->> 'email',
    p_enquiry ->> 'phone',
    array(select jsonb_array_elements_text(coalesce(p_enquiry -> 'products', '[]'::jsonb))),
    (p_enquiry ->> 'quantity')::numeric, p_enquiry ->> 'quantity_unit', p_enquiry ->> 'destination_port',
    p_enquiry ->> 'message', p_ip)
  returning * into e;
  perform private.enqueue_email(p_office_email, null, 'enquiry_received',
    format('%s, %s: %s', e.company, e.country, array_to_string(e.products, ', ')),
    concat_ws(E'\n', 'Name: ' || e.name, 'Company: ' || e.company, 'Country: ' || e.country,
      'Email: ' || e.email, 'Phone: ' || e.phone,
      'Quantity: ' || trim_scale(e.quantity) || ' ' || e.quantity_unit,
      'Destination port: ' || e.destination_port, e.message),
    '/admin/enquiries', null);
  perform private.enqueue_email(e.email, null, 'enquiry_acknowledged',
    'We have received your enquiry', '', null, null);
  perform private.notify_staff(array['owner', 'operations']::public.user_role[], 'enquiries',
    'enquiry_received', format('New enquiry: %s, %s', e.company, e.country),
    array_to_string(e.products, ', '), '/admin/enquiries', null, false);
  return e.id;
end $$;

create function public.convert_enquiry(p_enquiry_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e public.enquiries;
  v_id uuid;
begin
  perform private.assert_role('owner', 'operations');
  select * into e from public.enquiries where id = p_enquiry_id for update;
  if not found then raise exception 'Enquiry not found'; end if;
  if e.customer_id is not null then return e.customer_id; end if;
  insert into public.customers (name, country) values (e.company, e.country) returning id into v_id;
  update public.enquiries set customer_id = v_id, status = 'won' where id = e.id;
  return v_id;
end $$;

-- Claims due mail in batches. A batch is one message. It keeps its id on every retry, which is also
-- the idempotency key given to the mail provider, so a retry can never send twice.
create function public.claim_email_batches(p_limit integer) returns setof public.email_outbox
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('claim_email_batches'));
  update public.email_outbox set status = 'queued'
  where status = 'sending' and claimed_at < now() - interval '10 minutes';

  with groups as (
    select gen_random_uuid() as new_batch, to_email, shipment_id
    from public.email_outbox
    where status = 'queued' and batch_id is null and shipment_id is not null and send_after <= now()
    group by to_email, shipment_id
  )
  update public.email_outbox o set batch_id = g.new_batch
  from groups g
  where o.status = 'queued' and o.batch_id is null
    and o.to_email = g.to_email and o.shipment_id = g.shipment_id;
  update public.email_outbox set batch_id = gen_random_uuid()
  where status = 'queued' and batch_id is null and shipment_id is null and send_after <= now();

  return query
  update public.email_outbox o set status = 'sending', claimed_at = now(), attempts = o.attempts + 1
  where o.batch_id in (
    select e.batch_id from public.email_outbox e
    where e.status = 'queued' and e.batch_id is not null and e.send_after <= now()
    group by e.batch_id order by min(e.created_at) limit p_limit
  ) and o.status = 'queued'
  returning o.*;
end $$;

create function public.finish_email_batch(
  p_batch_id uuid, p_provider_id text, p_error text, p_retry_minutes integer default null
) returns void
language sql security definer set search_path = '' as $$
  update public.email_outbox set
    status = case when p_error is null then 'sent' when attempts >= 5 then 'failed'
                  else 'queued' end::public.email_status,
    sent_at = case when p_error is null then now() end,
    provider_id = p_provider_id,
    delivery_status = case when p_error is null then 'sent' end,
    last_error = left(p_error, 500),
    send_after = case when p_error is null then send_after
      else now() + make_interval(mins => coalesce(p_retry_minutes, (2 ^ attempts)::integer)) end
  where batch_id = p_batch_id and status = 'sending'
$$;

create function public.resend_email(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_role('owner', 'operations');
  update public.email_outbox set status = 'queued', attempts = 0, send_after = now(), batch_id = null,
    sent_at = null, provider_id = null, delivery_status = null, last_error = null
  where id = p_id and status in ('sent', 'failed') and event <> 'account_invite';
  if not found then raise exception 'This email cannot be sent again from here'; end if;
end $$;

-- Figures for the admin overview that are not visible through ordinary tables.
create function public.usage_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'storage_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects
                      where bucket_id = 'documents'),
    'emails_today', (select count(distinct coalesce(batch_id, id)) from public.email_outbox
                     where sent_at >= date_trunc('day', now()))
  );
end $$;

-- For the uptime check and keep-alive job. Runs a real query and reveals nothing.
create function public.health_check() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.document_types)
$$;
