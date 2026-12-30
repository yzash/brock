-- SEC-01, SEC-02, SEC-12: properties every table and function must have, including ones added later.
begin;
\ir fixtures.psql
select plan(9);

select is_empty($$
  select relname from pg_class c where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
$$, 'every table has row-level security');

select is_empty($$
  select c.relname, p.privilege from pg_class c, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p (privilege)
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
    and has_table_privilege('anon', c.oid, p.privilege)
$$, 'anonymous visitors have no privilege on any table or view');

select results_eq($$
  select proname::text collate "default" from pg_proc p where pronamespace = 'public'::regnamespace
    and has_function_privilege('anon', p.oid, 'execute') order by 1
$$, array['health_check'], 'anonymous visitors can call the health check and nothing else');

select is_empty($$
  select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'v'
    and not coalesce(reloptions @> array['security_invoker=true'], false)
$$, 'every view respects the caller''s policies');

select is_empty($$
  select p.oid::regprocedure from pg_proc p where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
    and not coalesce(proconfig::text like '%search_path=%', false)
$$, 'every function pins its search path');

select is_empty($$
  select grantee, table_name, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and table_name in ('audit_log', 'document_access_log')
    and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'
$$, 'no API role can write or change the logs');

select throws_ok('update public.audit_log set action = ''x''', '42501', null, 'audit rows cannot be updated, even by the database owner');
select throws_ok('delete from public.audit_log', '42501', null, 'audit rows cannot be deleted, even by the database owner');

select is_empty($$
  select t from unnest(array['customers', 'profiles', 'shipments', 'shipment_internal', 'milestones', 'containers',
    'transport_legs', 'documents', 'invoices', 'payments', 'tickets', 'enquiries']) t
  where not exists (select 1 from pg_trigger where tgrelid = ('public.' || t)::regclass and tgname = 'audit')
$$, 'business tables are audited');

select * from finish();
rollback;
