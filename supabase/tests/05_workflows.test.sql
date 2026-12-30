-- POR-04, SEC-12, SEC-13 and the notification rules.
begin;
\ir fixtures.psql
select plan(36);

select matches((select reference from shipments where id = tests.id('shipment-a')), '^BRI-[0-9]{4}-[0-9]{5}$', 'references follow the agreed format');
select is((select count(distinct reference)::int from shipments), (select count(*)::int from shipments), 'references are unique');
select is_empty($$select direction, mode from unnest(enum_range(null::shipment_direction)) direction, unnest(enum_range(null::shipment_mode)) mode
  except select direction, mode from milestone_templates$$, 'every kind of shipment has a milestone template');

-- Milestones
delete from email_outbox; delete from notifications;
select tests.sign_in('ops', 'aal2');
select complete_milestone((select id from milestones where shipment_id = tests.id('shipment-a') and code = 'gated_in'));
select tests.admin();
select is((select count(*)::int from notifications where user_id in (tests.id('a'), tests.id('a2'))), 2, 'both users of the customer are told in the app');
select is((select count(*)::int from email_outbox), 0, 'an ordinary milestone is not emailed');
select tests.sign_in('ops', 'aal2');
select complete_milestone((select id from milestones where shipment_id = tests.id('shipment-a') and code = 'vessel_sailed'), '2027-01-11 06:00+00');
select results_eq($$select status::text, sailed_on from shipments where id = tests.id('shipment-a')$$, $$values ('in_transit', '2027-01-11'::date)$$, 'sailing moves the shipment on and records the date');
select tests.admin();
select is((select count(*)::int from email_outbox where event = 'milestone_reached'), 2, 'a key milestone is emailed to both users');
select is((select count(*)::int from notifications where user_id = tests.id('b')), 0, 'customer B hears nothing');
select tests.sign_in('ops', 'aal2');
select complete_milestone((select id from milestones where shipment_id = tests.id('shipment-a') and code = 'stuffing_completed'));
select is((select status::text from shipments where id = tests.id('shipment-a')), 'in_transit', 'a late entry never moves the shipment back');
select complete_milestone((select id from milestones where shipment_id = tests.id('draft-a') and code = 'vessel_sailed'));
select is((select status::text from shipments where id = tests.id('draft-a')), 'draft', 'a milestone never publishes a draft');

-- Schedule
select throws_ok($$update shipments set eta = '2027-03-01' where id = tests.id('shipment-a')$$, 'Give a reason when changing the ETA of a published shipment');
select lives_ok($$select revise_schedule(tests.id('shipment-a'), '2027-01-10', '2027-02-05', 'Port congestion')$$, 'staff revise the ETA with a reason');
select tests.sign_in('a');
select results_eq($$select old_value, new_value, reason, changed_by from eta_revisions where shipment_id = tests.id('shipment-a') and new_value is not null$$,
  $$values ('2027-01-30'::date, '2027-02-05'::date, 'Port congestion', tests.id('ops'))$$, 'the customer sees the old date, new date and reason');
select tests.admin();

-- Combining rule
select is((select count(distinct send_after)::int from email_outbox where to_email = 'a@test.example'), 1, 'later events join the first event''s window');
select is((select count(*)::int from claim_email_batches(10)), 0, 'nothing is sent inside the window');
update email_outbox set send_after = now() - interval '1 second';
select results_eq($$select count(*)::int, count(distinct batch_id)::int from claim_email_batches(10)$$, $$values (4, 2)$$, 'two events for two users go out as two messages');
select is((select count(*)::int from claim_email_batches(10)), 0, 'a claimed batch is not claimed twice');
select finish_email_batch(batch_id, null, 'Provider down') from (select distinct batch_id from email_outbox where to_email = 'a@test.example') b;
select is((select count(*)::int from email_outbox where status = 'queued' and send_after > now()), 2, 'a failed batch is queued for later');
update email_outbox set send_after = now(), attempts = 4 where status = 'queued';
select is((select count(*)::int from claim_email_batches(10)), 2, 'and is claimed again');
select finish_email_batch(batch_id, null, 'Provider down') from (select distinct batch_id from email_outbox where to_email = 'a@test.example') b;
select is((select count(*)::int from email_outbox where status = 'failed'), 2, 'after five attempts it is marked failed');

-- Documents
insert into storage.objects (bucket_id, name, metadata) values ('documents', tests.id('customer-a') || '/v2', '{"size": 20, "mimetype": "application/pdf"}');
select tests.sign_in('ops', 'aal2');
select lives_ok($$select register_document(tests.id('doc-a-v2'), tests.id('customer-a'), tests.id('shipment-a'), 'bill_of_lading', 'Draft B/L', tests.id('customer-a') || '/v2', 'bl2.pdf', 'awaiting_approval', true, tests.id('doc-a'))$$, 'staff replace a document');
select throws_ok($$select register_document(gen_random_uuid(), tests.id('customer-a'), tests.id('shipment-a'), 'other', 'X', tests.id('customer-b') || '/doc', 'x.pdf', 'final', true)$$, '23514', null, 'a document cannot point into another customer''s folder');
select throws_ok($$select register_document(gen_random_uuid(), tests.id('customer-a'), tests.id('shipment-b'), 'other', 'X', tests.id('customer-a') || '/v2b', 'x.pdf', 'final', true)$$, 'The uploaded file was not found');
select tests.sign_in('a');
select results_eq($$select id, version from documents where type = 'bill_of_lading'$$, $$values (tests.id('doc-a-v2'), 2)$$, 'the customer sees only the current version');

-- Invoices
select results_eq($$select status::text, amount_paid from invoices$$, $$values ('partially_paid', 400.00)$$, 'payments settle the invoice');
select results_eq($$select currency, outstanding from customer_outstanding$$, $$values ('USD', 600.00)$$, 'outstanding is amount less payments');
select tests.admin();
select throws_ok($$insert into payments (invoice_id, customer_id, paid_on, currency, amount) values (tests.id('invoice-a'), tests.id('customer-a'), now(), 'EUR', 1)$$, '23503', null, 'a payment must be in the invoice''s currency');
insert into payments (invoice_id, customer_id, paid_on, currency, amount) values (tests.id('invoice-a'), tests.id('customer-a'), now(), 'USD', 600);
select is((select status::text from invoices where id = tests.id('invoice-a')), 'paid', 'full payment marks it paid');
delete from notifications;
update invoices set due_date = current_date - 8, issue_date = current_date - 30 where id = tests.id('invoice-b');
select private.notify_overdue_invoices();
select private.notify_overdue_invoices();
select is((select count(*)::int from notifications where user_id = tests.id('b')), 1, 'an overdue invoice is announced once');
select is((select count(*)::int from notifications where user_id = tests.id('accounts') and title like 'Importer B: %'), 1, 'and accounts staff are told');

-- Deactivation
insert into auth.sessions (id, user_id) values (gen_random_uuid(), tests.id('b'));
select tests.sign_in('ops', 'aal2');
select lives_ok($$select set_user_active(tests.id('b'), false)$$, 'staff deactivate a customer user');
select tests.admin();
select is((select count(*)::int from auth.sessions where user_id = tests.id('b')), 0, 'their sessions are gone');

-- Audit
select results_eq($$select actor_email, old_values ->> 'is_active', new_values ->> 'is_active' from audit_log
  where table_name = 'profiles' and record_id = tests.id('b')::text and action = 'update' order by id desc limit 1$$,
  $$values ('ops@test.example', 'true', 'false')$$, 'the audit log records who, what, before and after');

-- Enquiries
select lives_ok($$select record_enquiry('{"name":"N","company":"C","country":"UAE","email":"n@x.example"}', '10.0.0.1', 'office@test.example') from generate_series(1, 5)$$, 'five enquiries an hour are accepted');
select throws_ok($$select record_enquiry('{"name":"N","company":"C","country":"UAE","email":"n@x.example"}', '10.0.0.1', 'office@test.example')$$, 'P0429', null, 'the sixth is refused');
select throws_ok($$update profiles set is_active = false where role = 'owner'$$, 'There must be at least one active Owner');

select * from finish();
rollback;
