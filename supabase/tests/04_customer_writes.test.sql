-- SEC-07, SEC-08, POR-06, POR-08: the few things a customer may write, and everything they may not.
begin;
\ir fixtures.psql
select plan(39);
select tests.sign_in('a');

select throws_ok($$update profiles set role = 'owner' where id = tests.id('a')$$, '42501', null, 'cannot change own role');
select throws_ok($$update profiles set customer_id = tests.id('customer-b') where id = tests.id('a')$$, '42501', null, 'cannot change own customer');
select throws_ok($$update profiles set must_change_password = false where id = tests.id('a')$$, '42501', null, 'cannot clear the password flag');
select throws_ok($$update profiles set is_active = true where id = tests.id('a')$$, '42501', null, 'cannot change own active flag');
select lives_ok($$update profiles set full_name = 'New name', phone = '123' where id = tests.id('a')$$, 'can change own name and phone');
select is_empty($$update profiles set full_name = 'x' where id = tests.id('a2') returning 1$$, 'cannot edit a colleague');

select throws_ok(format('insert into %I default values', t), '42501', null, 'cannot insert into ' || t)
from unnest(array['customers', 'shipments', 'milestones', 'documents', 'invoices', 'payments', 'tickets', 'ticket_messages', 'notifications', 'audit_log']) t;
select is_empty($$update shipments set product = 'x' returning 1$$, 'cannot edit shipments');
select is_empty($$update invoices set amount = 1 returning 1$$, 'cannot edit invoices');
select is_empty($$update documents set title = 'x' returning 1$$, 'cannot edit documents');
select is_empty($$delete from containers returning 1$$, 'cannot delete containers');

select throws_ok($$select decide_document(tests.id('doc-b'), true)$$, '42501', null, 'cannot approve customer B''s document');
select throws_ok($$select decide_document(tests.id('hidden-doc-a'), true)$$, '42501', null, 'cannot approve a hidden document');
select throws_ok($$select decide_document(tests.id('doc-a'), false, ' ')$$, 'Say what needs correcting');
select lives_ok($$select decide_document(tests.id('doc-a'), false, 'Wrong consignee')$$, 'can return own draft with a note');
select results_eq($$select status::text, decided_by, decision_note from documents where id = tests.id('doc-a')$$,
  $$values ('correction_requested', tests.id('a'), 'Wrong consignee')$$, 'the decision, user and note are recorded');
select throws_ok($$select decide_document(tests.id('doc-a'), true)$$, 'This document is not waiting for approval');

select throws_ok($$select create_ticket('delay', 'Where is it', 'Hello', tests.id('shipment-b'))$$, '42501', null, 'cannot raise a query on customer B''s shipment');
select lives_ok($$select create_ticket('delay', 'Where is it', 'Hello', tests.id('shipment-a'))$$, 'can raise a query on own shipment');
select throws_ok($$select reply_to_ticket(tests.id('ticket-b'), 'Hi')$$, '42501', null, 'cannot reply on customer B''s query');
select lives_ok($$select reply_to_ticket(tests.id('ticket-a'), 'Hi')$$, 'can reply on own query');

select throws_ok($$update notifications set title = 'x'$$, '42501', null, 'cannot edit a notification');
select lives_ok($$update notifications set read_at = now()$$, 'can mark notifications read');

-- Storage
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('documents', '%s/%s/customer_upload/x.pdf', '%s')$$, tests.id('customer-b'), tests.id('shipment-b'), tests.id('a')), '42501', null, 'cannot upload to customer B''s folder');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('documents', '%s/%s/bill_of_lading/x.pdf', '%s')$$, tests.id('customer-a'), tests.id('shipment-a'), tests.id('a')), '42501', null, 'cannot upload in place of a staff document');
select lives_ok(format($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('documents', '%s/%s/customer_upload/x.pdf', '%s', '{"size": 1}')$$, tests.id('customer-a'), tests.id('shipment-a'), tests.id('a')), 'can upload to own shipment');
select lives_ok(format($$select register_customer_upload(gen_random_uuid(), tests.id('shipment-a'), 'LC copy', '%s/%s/customer_upload/x.pdf', 'x.pdf')$$, tests.id('customer-a'), tests.id('shipment-a')), 'and register it');
select throws_ok(format($$select register_customer_upload(gen_random_uuid(), tests.id('shipment-a'), 'Stolen', '%s/doc', 'x.pdf')$$, tests.id('customer-b')), 'The uploaded file was not found', 'cannot register someone else''s file');

-- A temporary or invited password must be replaced before anything is readable.
select tests.admin();
update profiles set must_change_password = true where id = tests.id('a');
select tests.sign_in('a');
select is((select count(*)::int from shipments), 0, 'nothing is readable until the password is changed');
select tests.admin();
update auth.users set encrypted_password = 'y' where id = tests.id('a');
select is((select must_change_password from profiles where id = tests.id('a')), false, 'choosing a password lifts the block');

select * from finish();
rollback;
