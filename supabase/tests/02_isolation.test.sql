-- SEC-02, POR-01, POR-02, POR-03, ADM-05: customer A sees their own records and nothing of customer B's.
begin;
\ir fixtures.psql

-- How to find the customer behind a row of each table. Null means customers must see no rows at all.
create table tests.ownership (table_name text primary key, customer_expression text, expected integer);
insert into tests.ownership values
  ('customers', 'id', 1),
  ('profiles', 'customer_id', 1),
  ('shipments', 'customer_id', 1),
  ('eta_revisions', '(select customer_id from public.shipments s where s.id = t.shipment_id)', 1),
  ('milestones', '(select customer_id from public.shipments s where s.id = t.shipment_id)', 12),
  ('containers', '(select customer_id from public.shipments s where s.id = t.shipment_id)', 1),
  ('transport_legs', '(select customer_id from public.shipments s where s.id = t.shipment_id)', 1),
  ('documents', 'customer_id', 1),
  ('invoices', 'customer_id', 1),
  ('payments', 'customer_id', 1),
  ('customer_outstanding', 'customer_id', 1),
  ('tickets', 'customer_id', 1),
  ('ticket_messages', '(select customer_id from public.tickets s where s.id = t.ticket_id)', 1),
  ('notifications', '(select customer_id from public.profiles s where s.id = t.user_id)', null),
  ('shipment_internal', null, 0),
  ('document_access_log', null, 0),
  ('email_outbox', null, 0),
  ('email_templates', null, 0),
  ('enquiries', null, 0),
  ('customer_previews', null, 0),
  ('audit_log', null, 0);
-- Settings that every signed-in user may read.
create table tests.shared (table_name text primary key);
insert into tests.shared values ('milestone_templates'), ('document_types');
grant select on tests.ownership, tests.shared to authenticated, anon;

select plan(
  1 + (select count(*)::int * 2 + count(customer_expression)::int from tests.ownership) + 2 + 8
);

select is_empty($$
  select relname::text from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v', 'p')
  except select table_name from tests.ownership except select table_name from tests.shared
$$, 'every table is covered by this test');

-- Counts rows, treating "permission denied" as none.
create function tests.visible(t text, condition text default 'true') returns integer language plpgsql as $$
declare n integer;
begin
  execute format('select count(*) from public.%I t where %s', t, condition) into n;
  return n;
exception when insufficient_privilege then return 0;
end $$;
grant execute on function tests.visible to authenticated, anon;

select tests.sign_in('a');
select is(tests.visible(table_name, format('%s is distinct from tests.id(''customer-a'')', customer_expression)), 0,
  format('customer A sees nothing of anyone else''s in %s', table_name))
from tests.ownership where customer_expression is not null order by table_name;
select case when expected is null then cmp_ok(tests.visible(table_name), '>', 0, format('customer A sees their own %s', table_name))
  else is(tests.visible(table_name), expected, format('customer A sees exactly %s rows in %s', expected, table_name)) end
from tests.ownership order by table_name;

select is(tests.visible('documents', 'title in (''Hidden'', ''On draft'')'), 0, 'hidden documents and documents on draft shipments are invisible');
select is(tests.visible('shipments', 'status = ''draft'''), 0, 'draft shipments are invisible');
select is((select count(*)::int from storage.objects), 0, 'customer A cannot list any stored file');

select tests.sign_in('a2');
select is(tests.visible('shipments'), 1, 'a second user of customer A sees the same shipment');
select is(tests.visible('profiles'), 1, 'but only their own profile');

select tests.sign_in_anon();
select is(tests.visible(table_name), 0, format('an anonymous visitor sees nothing in %s', table_name))
from tests.ownership order by table_name;
select is(tests.visible(table_name), 0, format('an anonymous visitor sees nothing in %s', table_name)) from tests.shared;
select is((select count(*)::int from storage.objects), 0, 'an anonymous visitor cannot list any stored file');

-- POR-09: access ends the moment staff act, even with a session token still in hand.
select tests.admin();
update public.profiles set is_active = false where id = tests.id('a');
select tests.sign_in('a');
select is((select sum(tests.visible(table_name))::int from tests.ownership where table_name <> 'profiles'), 0, 'a deactivated user sees nothing');
select tests.admin();
update public.customers set is_active = false where id = tests.id('customer-a');
select tests.sign_in('a2');
select is((select sum(tests.visible(table_name))::int from tests.ownership where table_name not in ('profiles', 'notifications')), 0, 'a user of a deactivated company sees nothing');
-- (their own past notifications hold no live data)
select * from finish();
rollback;
