-- SEC-04, SEC-07, ADM-01, ADM-07 and the roles table.
begin;
\ir fixtures.psql
select plan(43);

-- Without the authenticator step nothing is readable.
select tests.sign_in('owner', 'aal1');
select is((select count(*)::int from customers), 0, 'aal1 owner sees no customers');
select is((select count(*)::int from shipments), 0, 'aal1 owner sees no shipments');
select is((select count(*)::int from documents), 0, 'aal1 owner sees no documents');
select is((select count(*)::int from invoices), 0, 'aal1 owner sees no invoices');
select is((select count(*)::int from audit_log), 0, 'aal1 owner sees no audit log');
select is((select count(*)::int from enquiries), 0, 'aal1 owner sees no enquiries');
select is((select count(*)::int from notifications), 0, 'aal1 owner sees no notifications');
select is((select count(*)::int from profiles), 1, 'aal1 owner sees only their own profile');
select throws_ok($$select usage_summary()$$, '42501', null, 'aal1 owner cannot call staff functions');
select throws_ok($$select start_customer_preview(tests.id('customer-a'))$$, '42501', null, 'aal1 owner cannot preview');

-- Owner
select tests.sign_in('owner', 'aal2');
select is((select count(*)::int from shipments where customer_id in (tests.id('customer-a'), tests.id('customer-b'))), 4, 'owner sees all shipments, drafts included');
select isnt_empty('select 1 from audit_log', 'owner reads the audit log');
select lives_ok($$select set_staff_role(tests.id('accounts'), 'operations')$$, 'owner changes a staff role');
select lives_ok($$select set_staff_role(tests.id('accounts'), 'accounts')$$, 'and back');
select throws_ok($$select set_staff_role(tests.id('owner'), 'operations')$$, 'You cannot change your own role');
select throws_ok($$select set_user_active(tests.id('owner'), false)$$, 'You cannot change your own access');
select throws_ok($$select set_staff_role(tests.id('ops'), 'customer')$$, 'A staff account cannot become a customer account');

-- Operations
select tests.sign_in('ops', 'aal2');
select is((select count(*)::int from audit_log), 0, 'operations cannot read the audit log');
select isnt_empty('select 1 from invoices', 'operations can view invoices');
select throws_ok($$insert into invoices (customer_id, number, issue_date, currency, amount) values (tests.id('customer-a'), 'X', now(), 'USD', 1)$$, '42501', null, 'operations cannot record invoices');
select lives_ok($$insert into shipments (customer_id, direction, mode, product, quantity) values (tests.id('customer-a'), 'export', 'container', 'Salt', 5)$$, 'operations creates a shipment');
select lives_ok($$insert into customers (name, country) values ('Importer C', 'UAE')$$, 'operations creates a customer');
select throws_ok($$select set_staff_role(tests.id('accounts'), 'owner')$$, '42501', null, 'operations cannot change roles');
select throws_ok($$select set_user_active(tests.id('accounts'), false)$$, '42501', null, 'operations cannot deactivate staff');
select throws_ok($$update profiles set role = 'owner' where id = tests.id('ops')$$, '42501', null, 'operations cannot promote themselves');
select throws_ok($$update documents set status = 'approved' where id = tests.id('doc-a')$$, 'Only the customer can approve or return a document');
select throws_ok($$select decide_document(tests.id('doc-a'), true)$$, '42501', null, 'staff cannot approve through the function either');
select is((select can_manage_role('operations')), false, 'operations cannot create staff accounts');
select is((select can_manage_role('customer')), true, 'operations can create customer users');

-- Accounts
select tests.sign_in('accounts', 'aal2');
select isnt_empty('select 1 from shipments', 'accounts can view shipments');
select throws_ok($$insert into shipments (customer_id, direction, mode, product, quantity) values (tests.id('customer-a'), 'export', 'container', 'Salt', 5)$$, '42501', null, 'accounts cannot create shipments');
select is_empty($$update shipments set product = 'x' returning 1$$, 'accounts cannot edit shipments');
select lives_ok($$insert into invoices (customer_id, number, issue_date, currency, amount) values (tests.id('customer-a'), 'INV-9', now(), 'USD', 1)$$, 'accounts records an invoice');
select throws_ok($$select register_document(gen_random_uuid(), tests.id('customer-a'), tests.id('shipment-a'), 'packing_list', 'P', tests.id('customer-a') || '/doc', 'p.pdf', 'final', true)$$, '42501', null, 'accounts cannot add shipping documents');
select throws_ok($$select complete_milestone((select id from milestones limit 1))$$, '42501', null, 'accounts cannot update milestones');
select throws_ok($$insert into customers (name, country) values ('Importer D', 'UAE')$$, '42501', null, 'accounts cannot create customers');

-- Preview: the database treats the staff member as that customer, and nothing can be written.
select tests.sign_in('ops', 'aal2');
select set_config('tests.preview', start_customer_preview(tests.id('customer-a'))::text, true);
select tests.sign_in('ops', 'aal2', current_setting('tests.preview'));
select results_eq('select id from shipments', $$values (tests.id('shipment-a'))$$, 'preview shows exactly what customer A sees');
select is((select count(*)::int from shipment_internal), 0, 'preview hides staff-only data');
select throws_ok($$select create_ticket('other', 'Test', 'Test')$$, '42501', 'The customer preview is read-only');
select is_empty($$update shipments set product = 'x' returning 1$$, 'preview cannot edit');
select tests.sign_in('b', 'aal1', current_setting('tests.preview'));
select is((select count(*)::int from shipments), 0, 'a customer gains nothing by sending someone''s preview id');
select tests.admin();
select isnt_empty($$select 1 from audit_log where table_name = 'customer_previews' and actor_id = tests.id('ops')$$, 'the preview is in the audit log');

update profiles set must_change_password = true where id = tests.id('ops');
select tests.sign_in('ops', 'aal2');
select is((select count(*)::int from customers), 0, 'staff with an outstanding password change see nothing');

select * from finish();
rollback;
