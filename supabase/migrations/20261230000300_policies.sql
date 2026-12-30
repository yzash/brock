-- Who can do what. Grants say which operations a signed-in user may attempt. Policies say on which rows.
-- Anonymous visitors are granted nothing except the health check.
--
-- "(select private.x())" is evaluated once per query instead of once per row.

grant usage on schema private to authenticated;
grant execute on function private.preview_header(), private.verified_staff_role(), private.staff_role(),
  private.is_staff(), private.has_role(public.user_role[]), private.preview_customer_id(),
  private.my_customer_id(), private.my_shipment_ids(), private.feed_user_id(),
  private.can_manage(public.user_role) to authenticated;

grant execute on function public.health_check() to anon, authenticated;
grant execute on function
  public.can_manage_role(public.user_role),
  public.create_profile(uuid, text, text, public.user_role, uuid),
  public.require_password_change(uuid),
  public.set_user_active(uuid, boolean),
  public.set_staff_role(uuid, public.user_role),
  public.start_customer_preview(uuid),
  public.complete_milestone(uuid, timestamptz, text, boolean),
  public.revise_schedule(uuid, date, date, text, boolean),
  public.duplicate_shipment(uuid),
  public.register_document(uuid, uuid, uuid, text, text, text, text, public.document_status, boolean, uuid),
  public.register_customer_upload(uuid, uuid, text, text, text),
  public.decide_document(uuid, boolean, text),
  public.create_ticket(public.ticket_category, text, text, uuid),
  public.reply_to_ticket(uuid, text),
  public.convert_enquiry(uuid),
  public.resend_email(uuid),
  public.usage_summary()
to authenticated;

-- Edge Functions, with the secret key, get only what they use.
grant execute on function
  public.record_enquiry(jsonb, inet, text),
  public.claim_email_batches(integer),
  public.finish_email_batch(uuid, text, text, integer)
to service_role;
grant select on public.shipments, public.profiles, public.email_templates, public.email_outbox,
  public.documents, public.customers to service_role;
grant insert on public.document_access_log, public.profiles, public.email_outbox to service_role;
grant update (delivery_status) on public.email_outbox to service_role;

-- Customers and users -------------------------------------------------------

grant select, insert, update on public.customers to authenticated;
create policy "read own company or all as staff" on public.customers for select to authenticated
  using ((select private.is_staff()) or id = (select private.my_customer_id()));
create policy "owner and operations create" on public.customers for insert to authenticated
  with check ((select private.has_role('owner', 'operations')));
create policy "owner and operations edit" on public.customers for update to authenticated
  using ((select private.has_role('owner', 'operations')))
  with check ((select private.has_role('owner', 'operations')));

-- Role, customer link and active flag have no column grant, so no policy mistake could expose them.
grant select on public.profiles to authenticated;
grant update (full_name, phone, email_preferences) on public.profiles to authenticated;
create policy "read own profile or all as staff" on public.profiles for select to authenticated
  using ((select private.is_staff()) or id = (select auth.uid()));
create policy "edit own name, phone and preferences" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and is_active and (select private.preview_header()) is null)
  with check (id = (select auth.uid()));

-- Shipments -----------------------------------------------------------------

grant select, insert, update, delete on public.shipments to authenticated;
create policy "read own published or all as staff" on public.shipments for select to authenticated
  using (
    (select private.is_staff())
    or (customer_id = (select private.my_customer_id()) and status <> 'draft')
  );
create policy "owner and operations create" on public.shipments for insert to authenticated
  with check ((select private.has_role('owner', 'operations')));
create policy "owner and operations edit" on public.shipments for update to authenticated
  using ((select private.has_role('owner', 'operations')))
  with check ((select private.has_role('owner', 'operations')));
create policy "owner and operations delete unpublished drafts" on public.shipments for delete to authenticated
  using ((select private.has_role('owner', 'operations')) and status = 'draft' and published_at is null);

grant select, insert, update on public.shipment_internal to authenticated;
create policy "staff read" on public.shipment_internal for select to authenticated
  using ((select private.is_staff()));
create policy "owner and operations create" on public.shipment_internal for insert to authenticated
  with check ((select private.has_role('owner', 'operations')));
create policy "owner and operations edit" on public.shipment_internal for update to authenticated
  using ((select private.has_role('owner', 'operations')))
  with check ((select private.has_role('owner', 'operations')));

grant select on public.eta_revisions to authenticated;
create policy "read own or all as staff" on public.eta_revisions for select to authenticated
  using ((select private.is_staff()) or shipment_id in (select private.my_shipment_ids()));

grant select, insert, update, delete on public.milestones, public.containers, public.transport_legs
  to authenticated;
create policy "read own visible or all as staff" on public.milestones for select to authenticated
  using (
    (select private.is_staff())
    or (is_customer_visible and shipment_id in (select private.my_shipment_ids()))
  );
create policy "read own or all as staff" on public.containers for select to authenticated
  using ((select private.is_staff()) or shipment_id in (select private.my_shipment_ids()));
create policy "read own or all as staff" on public.transport_legs for select to authenticated
  using ((select private.is_staff()) or shipment_id in (select private.my_shipment_ids()));
do $$
declare t text;
begin
  foreach t in array array['milestones', 'containers', 'transport_legs'] loop
    execute format('create policy "owner and operations create" on public.%I for insert to authenticated
      with check ((select private.has_role(''owner'', ''operations'')))', t);
    execute format('create policy "owner and operations edit" on public.%I for update to authenticated
      using ((select private.has_role(''owner'', ''operations'')))
      with check ((select private.has_role(''owner'', ''operations'')))', t);
    execute format('create policy "owner and operations delete" on public.%I for delete to authenticated
      using ((select private.has_role(''owner'', ''operations'')))', t);
  end loop;
end $$;

-- Documents. No insert: rows are created by register_document and register_customer_upload.
grant select on public.documents to authenticated;
grant update (type, title, status, is_customer_visible) on public.documents to authenticated;
create policy "read own visible or all as staff" on public.documents for select to authenticated
  using (
    (select private.is_staff())
    or (
      customer_id = (select private.my_customer_id()) and is_customer_visible and is_current
      and (shipment_id is null or shipment_id in (select private.my_shipment_ids()))
    )
  );
create policy "staff edit, accounts only their types" on public.documents for update to authenticated
  using (
    (select private.has_role('owner', 'operations'))
    or ((select private.has_role('accounts'))
        and type in (select code from public.document_types where is_accounts_type))
  )
  with check (
    (select private.has_role('owner', 'operations'))
    or ((select private.has_role('accounts'))
        and type in (select code from public.document_types where is_accounts_type))
  );

grant select on public.document_access_log to authenticated;
create policy "staff read" on public.document_access_log for select to authenticated
  using ((select private.is_staff()));

-- Files. Nobody has a read policy, staff included, so every download is checked and logged by the
-- get-document-url function. Paths are customer/shipment-or-general/type/file.
create policy "documents: staff upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (
      (select private.has_role('owner', 'operations'))
      or ((select private.has_role('accounts')) and (storage.foldername(name))[3] in
          (select code from public.document_types where is_accounts_type))
    )
  );
create policy "documents: customers upload to own shipments" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (select private.preview_header()) is null
    and (storage.foldername(name))[1] = (select private.my_customer_id())::text
    and (storage.foldername(name))[2] in (select private.my_shipment_ids()::text)
    and (storage.foldername(name))[3] = 'customer_upload'
  );

-- Invoices and payments -----------------------------------------------------

grant select on public.invoices, public.payments, public.customer_outstanding to authenticated;
grant insert (id, customer_id, shipment_id, number, type, issue_date, due_date, currency, amount, document_id),
  update (shipment_id, number, type, issue_date, due_date, amount, status, document_id)
  on public.invoices to authenticated;
grant insert (id, invoice_id, customer_id, paid_on, currency, amount, mode, bank_reference, document_id),
  delete on public.payments to authenticated;
create policy "read own or all as staff" on public.invoices for select to authenticated
  using (
    (select private.is_staff())
    or (customer_id = (select private.my_customer_id())
        and (shipment_id is null or shipment_id in (select private.my_shipment_ids())))
  );
create policy "owner and accounts create" on public.invoices for insert to authenticated
  with check ((select private.has_role('owner', 'accounts')));
create policy "owner and accounts edit" on public.invoices for update to authenticated
  using ((select private.has_role('owner', 'accounts')))
  with check ((select private.has_role('owner', 'accounts')));
create policy "read own or all as staff" on public.payments for select to authenticated
  using ((select private.is_staff()) or invoice_id in (select id from public.invoices));
create policy "owner and accounts create" on public.payments for insert to authenticated
  with check ((select private.has_role('owner', 'accounts')));
create policy "owner and accounts delete" on public.payments for delete to authenticated
  using ((select private.has_role('owner', 'accounts')));

-- Support. Messages are written by create_ticket and reply_to_ticket.
grant select on public.tickets, public.ticket_messages to authenticated;
grant update (status, assigned_to, category) on public.tickets to authenticated;
create policy "read own or all as staff" on public.tickets for select to authenticated
  using ((select private.is_staff()) or customer_id = (select private.my_customer_id()));
create policy "staff assign and close" on public.tickets for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "read own or all as staff" on public.ticket_messages for select to authenticated
  using ((select private.is_staff()) or ticket_id in (
    select id from public.tickets where customer_id = (select private.my_customer_id())));

-- Notifications and email ---------------------------------------------------

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "read own feed" on public.notifications for select to authenticated
  using (user_id = (select private.feed_user_id()));
create policy "mark own as read" on public.notifications for update to authenticated
  using (user_id = (select private.feed_user_id()) and (select private.preview_header()) is null)
  with check (user_id = (select private.feed_user_id()));

grant select on public.email_outbox to authenticated;
create policy "staff read" on public.email_outbox for select to authenticated
  using ((select private.is_staff()));

grant select, update on public.enquiries to authenticated;
create policy "owner and operations read" on public.enquiries for select to authenticated
  using ((select private.has_role('owner', 'operations')));
create policy "owner and operations edit" on public.enquiries for update to authenticated
  using ((select private.has_role('owner', 'operations')))
  with check ((select private.has_role('owner', 'operations')));

-- Settings and logs ---------------------------------------------------------

grant select, insert, update, delete on public.milestone_templates to authenticated;
grant select, insert, update on public.document_types to authenticated;
grant select, update on public.email_templates to authenticated;
create policy "signed-in users read" on public.milestone_templates for select to authenticated using (true);
create policy "signed-in users read" on public.document_types for select to authenticated using (true);
create policy "staff read" on public.email_templates for select to authenticated
  using ((select private.is_staff()));
create policy "owner creates" on public.milestone_templates for insert to authenticated
  with check ((select private.has_role('owner')));
create policy "owner edits" on public.milestone_templates for update to authenticated
  using ((select private.has_role('owner'))) with check ((select private.has_role('owner')));
create policy "owner deletes" on public.milestone_templates for delete to authenticated
  using ((select private.has_role('owner')));
create policy "owner creates" on public.document_types for insert to authenticated
  with check ((select private.has_role('owner')));
create policy "owner edits" on public.document_types for update to authenticated
  using ((select private.has_role('owner'))) with check ((select private.has_role('owner')));
create policy "owner edits" on public.email_templates for update to authenticated
  using ((select private.has_role('owner'))) with check ((select private.has_role('owner')));

grant select on public.customer_previews to authenticated;
create policy "staff read" on public.customer_previews for select to authenticated
  using ((select private.is_staff()));

grant select on public.audit_log to authenticated;
create policy "owner reads" on public.audit_log for select to authenticated
  using ((select private.has_role('owner')));
