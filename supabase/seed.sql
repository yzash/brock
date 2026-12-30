-- Demo data for local work and staging. Never run against production.
-- Every demo account has the password "demo-password-1". Staff enrol an authenticator at first sign-in.

create function pg_temp.demo_user(p_id uuid, p_email text) returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at,
    updated_at, raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token,
    email_change_token_new, email_change)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email,
    extensions.crypt('demo-password-1', extensions.gen_salt('bf')), now(), now(), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text, 'email',
    jsonb_build_object('sub', p_id, 'email', p_email, 'email_verified', true), now(), now());
$$;

select pg_temp.demo_user(v.id::uuid, v.email) from (values
  ('00000000-0000-4000-8000-000000000001', 'owner@demo.example'),
  ('00000000-0000-4000-8000-000000000002', 'operations@demo.example'),
  ('00000000-0000-4000-8000-000000000003', 'accounts@demo.example'),
  ('00000000-0000-4000-8000-000000000011', 'buyer@gulf-spice.example'),
  ('00000000-0000-4000-8000-000000000012', 'accounts@gulf-spice.example'),
  ('00000000-0000-4000-8000-000000000021', 'buyer@hanoi-minerals.example')
) v (id, email);

insert into public.customers (id, name, country, address) values
  ('10000000-0000-4000-8000-000000000001', 'Gulf Spice Trading (demo)', 'United Arab Emirates', 'Deira, Dubai'),
  ('10000000-0000-4000-8000-000000000002', 'Hanoi Minerals (demo)', 'Vietnam', 'Hai Phong');

insert into public.profiles (id, email, full_name, phone, role, customer_id, must_change_password) values
  ('00000000-0000-4000-8000-000000000001', 'owner@demo.example', 'Demo Owner', null, 'owner', null, false),
  ('00000000-0000-4000-8000-000000000002', 'operations@demo.example', 'Demo Operations', null, 'operations', null, false),
  ('00000000-0000-4000-8000-000000000003', 'accounts@demo.example', 'Demo Accounts', null, 'accounts', null, false),
  ('00000000-0000-4000-8000-000000000011', 'buyer@gulf-spice.example', 'Demo Buyer', '+971500000000', 'customer', '10000000-0000-4000-8000-000000000001', false),
  ('00000000-0000-4000-8000-000000000012', 'accounts@gulf-spice.example', 'Demo Buyer Accounts', null, 'customer', '10000000-0000-4000-8000-000000000001', false),
  ('00000000-0000-4000-8000-000000000021', 'buyer@hanoi-minerals.example', 'Demo Minerals Buyer', null, 'customer', '10000000-0000-4000-8000-000000000002', false);

insert into public.shipments (id, reference, customer_id, direction, mode, status, product, grade, quantity,
  quantity_unit, incoterm, contract_reference, booking_number, booking_date, shipping_line, load_port,
  discharge_port, final_destination, vessel_name, vessel_imo, voyage, etd, eta, sailed_on, arrived_on,
  bl_number, bl_date, bl_quantity, quantity_moved_to_port, shipping_bill_number, shipping_bill_date, leo_date)
values
  ('20000000-0000-4000-8000-000000000001', '', '10000000-0000-4000-8000-000000000001', 'export', 'container', 'in_transit',
   'Cumin seed', 'Demo grade', 54, 'MT', 'CIF', 'PO-DEMO-118', 'BKG-DEMO-7781', current_date - 24, 'Demo Line', 'Mundra',
   'Jebel Ali', 'Dubai', 'DEMO VOYAGER', '1234567', '052W', current_date - 4, current_date + 6, current_date - 4, null,
   'DEMOBL000118', current_date - 3, 54, null, 'SB-DEMO-1', current_date - 7, current_date - 6),
  ('20000000-0000-4000-8000-000000000002', '', '10000000-0000-4000-8000-000000000001', 'export', 'container', 'booked',
   'Turmeric fingers', 'Demo grade', 27, 'MT', 'FOB', 'PO-DEMO-121', 'BKG-DEMO-7802', current_date - 3, 'Demo Line', 'Mundra',
   'Jebel Ali', 'Dubai', null, null, null, current_date + 15, current_date + 25, null, null, null, null, null, null, null, null, null),
  ('20000000-0000-4000-8000-000000000003', '', '10000000-0000-4000-8000-000000000001', 'export', 'container', 'completed',
   'Sesame seed', 'Demo grade', 19, 'MT', 'CIF', 'PO-DEMO-097', 'BKG-DEMO-7411', current_date - 80, 'Demo Line', 'Mundra',
   'Jebel Ali', 'Dubai', 'DEMO TRADER', '1234568', '047W', current_date - 60, current_date - 50, current_date - 60, current_date - 50,
   'DEMOBL000097', current_date - 59, 19, null, 'SB-DEMO-0', current_date - 63, current_date - 62),
  ('20000000-0000-4000-8000-000000000011', '', '10000000-0000-4000-8000-000000000002', 'export', 'bulk_vessel', 'at_origin',
   'Bentonite', 'Demo grade', 12000, 'MT', 'FOB', 'PO-DEMO-H11', 'FIX-DEMO-11', current_date - 12, null, 'Kandla',
   'Hai Phong', 'Hai Phong', 'DEMO BULKER', '1234569', '11', current_date + 5, current_date + 22, null, null, null, null, null, 7400, null, null, null),
  ('20000000-0000-4000-8000-000000000012', '', '10000000-0000-4000-8000-000000000002', 'export', 'bulk_vessel', 'draft',
   'Salt, washed industrial', null, 20000, 'MT', 'FOB', null, null, null, null, 'Kandla', 'Hai Phong', null, null, null, null,
   null, null, null, null, null, null, null, null, null, null, null);

update public.milestones m set actual_at = now() - make_interval(days => greatest(1, 26 - m.sort_order / 4))
from public.shipments s where s.id = m.shipment_id and (
  (s.id = '20000000-0000-4000-8000-000000000001' and m.sort_order <= 100)
  or (s.id = '20000000-0000-4000-8000-000000000002' and m.sort_order <= 20)
  or s.id = '20000000-0000-4000-8000-000000000003'
  or (s.id = '20000000-0000-4000-8000-000000000011' and m.sort_order <= 20));

insert into public.eta_revisions (shipment_id, field, old_value, new_value, reason, changed_by, created_at) values
  ('20000000-0000-4000-8000-000000000001', 'eta', current_date + 3, current_date + 6, 'Berth congestion at the load port',
   '00000000-0000-4000-8000-000000000002', now() - interval '4 days');

insert into public.shipment_internal (shipment_id, supplier_name, notes) values
  ('20000000-0000-4000-8000-000000000001', 'Demo Supplier', 'Staff-only note. Customers never see this.');

insert into public.containers (shipment_id, container_number, size_type, seal_number, gross_weight_kg, net_weight_kg) values
  ('20000000-0000-4000-8000-000000000001', 'DEMU1000001', '20GP', 'SEAL001', 27350, 27000),
  ('20000000-0000-4000-8000-000000000001', 'DEMU1000002', '20GP', 'SEAL002', 27350, 27000);

insert into public.transport_legs (shipment_id, transporter, truck_number, lr_number, lr_date, origin, destination, dispatched_at, delivered_at, quantity) values
  ('20000000-0000-4000-8000-000000000001', 'Demo Roadways', 'GJ12XX0001', 'LR-501', current_date - 12, 'Unjha', 'Mundra', now() - interval '12 days', now() - interval '11 days', 27),
  ('20000000-0000-4000-8000-000000000001', 'Demo Roadways', 'GJ12XX0002', 'LR-502', current_date - 12, 'Unjha', 'Mundra', now() - interval '12 days', now() - interval '11 days', 27);

insert into public.documents (id, customer_id, shipment_id, type, title, file_name, storage_path, mime_type, group_id, status, uploaded_by)
select d.id::uuid, s.customer_id, s.id, d.type, d.title, d.file_name,
  format('%s/%s/%s/%s.pdf', s.customer_id, s.id, d.type, d.id), 'application/pdf', d.id::uuid,
  d.status::public.document_status, '00000000-0000-4000-8000-000000000002'
from (values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'bill_of_lading', 'Draft B/L', 'draft-bl.pdf', 'awaiting_approval'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'packing_list', 'Packing list', 'packing-list.pdf', 'final'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'commercial_invoice', 'Invoice DEMO-118', 'invoice-118.pdf', 'final'),
  ('30000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000011', 'sales_contract', 'Sales contract', 'contract.pdf', 'final')
) d (id, shipment_id, type, title, file_name, status) join public.shipments s on s.id = d.shipment_id::uuid;

insert into public.invoices (id, customer_id, shipment_id, number, issue_date, due_date, currency, amount, document_id) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'DEMO-118', current_date - 5, current_date + 25, 'USD', 100000, '30000000-0000-4000-8000-000000000003'),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'DEMO-097', current_date - 60, current_date - 15, 'USD', 30000, null),
  ('40000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000011', 'DEMO-H11', current_date - 2, current_date + 28, 'USD', 80000, null);
insert into public.payments (invoice_id, customer_id, paid_on, currency, amount, bank_reference) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', current_date - 2, 'USD', 40000, 'TT-DEMO-1');

with t as (
  insert into public.tickets (customer_id, shipment_id, category, subject, created_by)
  values ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'documents',
    'Consignee name on the draft B/L', '00000000-0000-4000-8000-000000000011') returning id
)
insert into public.ticket_messages (ticket_id, author_id, author_name, is_staff, body)
select id, '00000000-0000-4000-8000-000000000011', 'Demo Buyer', false,
  'Please can you confirm the consignee will be our Dubai entity?' from t;

insert into public.enquiries (name, company, country, email, products, quantity, quantity_unit, destination_port, message) values
  ('Demo Enquirer', 'Demo Foods', 'Kenya', 'enquirer@demo.example', array['Cumin'], 26, 'MT', 'Mombasa', 'Please quote CIF.');

-- Inserting the demo records queued real notifications. Keep the feed, drop the mail.
delete from public.email_outbox;
insert into public.email_outbox (to_email, event, title, status, sent_at, delivery_status) values
  ('buyer@gulf-spice.example', 'shipment_published', 'Booking confirmed (demo)', 'sent', now() - interval '1 day', 'delivered');
