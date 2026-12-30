-- Tables. Row-level security is switched on for every table here and nothing is granted, so until the
-- policies migration runs nobody can read or write anything through the API.

-- New objects reach nobody by default. Each later migration grants what it means to.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;

create schema private;
comment on schema private is 'Policy helpers and trigger functions. Not exposed by the API.';

create type public.user_role as enum ('owner', 'operations', 'accounts', 'customer');
create type public.shipment_direction as enum ('export', 'import');
create type public.shipment_mode as enum ('bulk_vessel', 'container', 'road_rail');
create type public.shipment_status as enum
  ('draft', 'booked', 'at_origin', 'in_transit', 'arrived', 'completed', 'on_hold', 'cancelled');
create type public.document_status as enum
  ('draft', 'awaiting_approval', 'approved', 'correction_requested', 'final');
create type public.invoice_type as enum ('proforma', 'commercial', 'debit_note', 'credit_note');
create type public.invoice_status as enum ('issued', 'partially_paid', 'paid', 'cancelled');
create type public.payment_mode as enum ('bank_transfer', 'letter_of_credit', 'cheque', 'other');
create type public.ticket_category as enum ('documents', 'delay', 'quality', 'payment', 'other');
create type public.ticket_status as enum ('open', 'answered', 'closed');
create type public.enquiry_status as enum ('new', 'contacted', 'quoted', 'won', 'lost');
create type public.notification_category as enum
  ('shipment', 'schedule', 'documents', 'accounts', 'support', 'enquiries');
create type public.email_status as enum ('queued', 'sending', 'sent', 'failed');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 200),
  country text not null,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.customers enable row level security;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  phone text check (phone is null or length(phone) <= 30),
  role public.user_role not null,
  customer_id uuid references public.customers (id),
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  email_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(email_preferences) = 'object'),
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_link_matches_role check ((role = 'customer') = (customer_id is not null))
);
alter table public.profiles enable row level security;
create index profiles_customer_id_idx on public.profiles (customer_id);

create table public.milestone_templates (
  id uuid primary key default gen_random_uuid(),
  direction public.shipment_direction not null,
  mode public.shipment_mode not null,
  code text not null check (code ~ '^[a-z0-9_]+$'),
  label text not null check (length(trim(label)) between 1 and 120),
  sort_order integer not null,
  is_key boolean not null default false,
  is_customer_visible boolean not null default true,
  sets_status public.shipment_status
    check (sets_status in ('at_origin', 'in_transit', 'arrived', 'completed')),
  sets_date text check (sets_date in ('sailed', 'arrived')),
  unique (direction, mode, code)
);
alter table public.milestone_templates enable row level security;
comment on column public.milestone_templates.is_key is 'Key milestones are emailed as well as shown in the app.';

create table public.document_types (
  code text primary key check (code ~ '^[a-z0-9_]+$'),
  label text not null,
  sort_order integer not null default 0,
  is_accounts_type boolean not null default false,
  is_customer_upload boolean not null default false,
  is_active boolean not null default true
);
alter table public.document_types enable row level security;
comment on column public.document_types.is_accounts_type is 'Accounts staff may only upload these types.';

create table public.email_templates (
  event text primary key,
  label text not null,
  subject text not null check (length(subject) between 1 and 200),
  intro text not null check (length(intro) between 1 and 2000),
  updated_at timestamptz not null default now()
);
alter table public.email_templates enable row level security;

create table private.reference_counters (year integer primary key, last_value integer not null);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid not null references public.customers (id),
  direction public.shipment_direction not null,
  mode public.shipment_mode not null,
  status public.shipment_status not null default 'draft',
  status_reason text,
  product text not null check (length(trim(product)) between 1 and 200),
  grade text,
  quantity numeric(14, 3) not null check (quantity > 0),
  quantity_unit text not null default 'MT',
  incoterm text,
  contract_reference text,
  booking_number text,
  booking_date date,
  shipping_line text,
  load_port text,
  discharge_port text,
  final_destination text,
  vessel_name text,
  vessel_imo text check (vessel_imo ~ '^[0-9]{7}$'),
  voyage text,
  etd date,
  eta date,
  sailed_on date,
  arrived_on date,
  bl_number text,
  bl_date date,
  bl_quantity numeric(14, 3) check (bl_quantity > 0),
  quantity_moved_to_port numeric(14, 3) check (quantity_moved_to_port >= 0),
  shipping_bill_number text,
  shipping_bill_date date,
  leo_date date,
  bill_of_entry_number text,
  bill_of_entry_date date,
  duty_status text check (duty_status in ('not_assessed', 'assessed', 'paid', 'exempt')),
  out_of_charge_date date,
  published_at timestamptz,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reason_when_stopped check
    (status not in ('on_hold', 'cancelled') or length(trim(coalesce(status_reason, ''))) > 0),
  constraint eta_after_etd check (eta is null or etd is null or eta >= etd),
  -- Lets child tables prove that their customer is the shipment's customer.
  unique (id, customer_id)
);
alter table public.shipments enable row level security;
create index shipments_customer_id_idx on public.shipments (customer_id, created_at desc);
create index shipments_status_idx on public.shipments (status, last_activity_at);

create table public.shipment_internal (
  shipment_id uuid primary key references public.shipments (id) on delete cascade,
  supplier_name text,
  supplier_cost numeric(16, 2),
  cost_currency text check (cost_currency ~ '^[A-Z]{3}$'),
  notes text,
  updated_at timestamptz not null default now()
);
alter table public.shipment_internal enable row level security;
comment on table public.shipment_internal is 'Staff only. Never add a customer policy to this table.';

create table public.eta_revisions (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  field text not null check (field in ('etd', 'eta')),
  old_value date,
  new_value date,
  reason text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.eta_revisions enable row level security;
create index eta_revisions_shipment_id_idx on public.eta_revisions (shipment_id, created_at desc);
create index eta_revisions_changed_by_idx on public.eta_revisions (changed_by);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  code text not null,
  label text not null,
  sort_order integer not null,
  is_key boolean not null default false,
  is_customer_visible boolean not null default true,
  sets_status public.shipment_status,
  sets_date text check (sets_date in ('sailed', 'arrived')),
  planned_on date,
  actual_at timestamptz,
  remark text,
  updated_at timestamptz not null default now(),
  unique (shipment_id, code)
);
alter table public.milestones enable row level security;

create table public.containers (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  container_number text not null check (container_number ~ '^[A-Z]{4}[0-9]{7}$'),
  size_type text not null default '20GP',
  seal_number text,
  gross_weight_kg numeric(12, 2) check (gross_weight_kg > 0),
  net_weight_kg numeric(12, 2) check (net_weight_kg > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shipment_id, container_number)
);
alter table public.containers enable row level security;
create index containers_number_idx on public.containers (container_number);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  shipment_id uuid,
  type text not null references public.document_types (code),
  title text not null check (length(trim(title)) between 1 and 200),
  file_name text not null,
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  group_id uuid not null,
  version integer not null default 1,
  is_current boolean not null default true,
  status public.document_status not null default 'final',
  is_customer_visible boolean not null default true,
  uploaded_by uuid references public.profiles (id) on delete set null,
  uploaded_by_customer boolean not null default false,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (shipment_id, customer_id) references public.shipments (id, customer_id),
  unique (id, customer_id),
  unique (group_id, version),
  -- A document can only ever point at a file in its own customer's folder.
  constraint path_in_customer_folder check (starts_with(storage_path, customer_id::text || '/'))
);
alter table public.documents enable row level security;
create index documents_customer_id_idx on public.documents (customer_id, created_at desc);
create index documents_shipment_id_idx on public.documents (shipment_id, customer_id);
create index documents_type_idx on public.documents (type);
create index documents_uploaded_by_idx on public.documents (uploaded_by);
create index documents_decided_by_idx on public.documents (decided_by);
create unique index documents_one_current_idx on public.documents (group_id) where is_current;

create table public.document_access_log (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id),
  user_id uuid references public.profiles (id) on delete set null,
  ip_address inet,
  created_at timestamptz not null default now()
);
alter table public.document_access_log enable row level security;
create index document_access_log_document_id_idx on public.document_access_log (document_id, created_at desc);
create index document_access_log_user_id_idx on public.document_access_log (user_id);

create table public.transport_legs (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  transporter text not null,
  truck_number text,
  lr_number text,
  lr_date date,
  lr_document_id uuid references public.documents (id) on delete set null,
  origin text not null,
  destination text not null,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  quantity numeric(14, 3) check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.transport_legs enable row level security;
create index transport_legs_shipment_id_idx on public.transport_legs (shipment_id);
create index transport_legs_lr_document_id_idx on public.transport_legs (lr_document_id);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  shipment_id uuid,
  number text not null check (length(trim(number)) between 1 and 60),
  type public.invoice_type not null default 'commercial',
  issue_date date not null,
  due_date date,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount numeric(16, 2) not null check (amount > 0),
  amount_paid numeric(16, 2) not null default 0,
  status public.invoice_status not null default 'issued',
  document_id uuid,
  overdue_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (shipment_id, customer_id) references public.shipments (id, customer_id),
  foreign key (document_id, customer_id) references public.documents (id, customer_id),
  unique (type, number),
  unique (id, customer_id, currency)
);
alter table public.invoices enable row level security;
create index invoices_customer_id_idx on public.invoices (customer_id, issue_date desc);
create index invoices_shipment_id_idx on public.invoices (shipment_id, customer_id);
create index invoices_document_id_idx on public.invoices (document_id, customer_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null,
  customer_id uuid not null references public.customers (id),
  paid_on date not null,
  currency text not null,
  amount numeric(16, 2) not null check (amount > 0),
  mode public.payment_mode not null default 'bank_transfer',
  bank_reference text,
  document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The payment's customer and currency are always the invoice's.
  foreign key (invoice_id, customer_id, currency) references public.invoices (id, customer_id, currency),
  foreign key (document_id, customer_id) references public.documents (id, customer_id)
);
alter table public.payments enable row level security;
create index payments_invoice_id_idx on public.payments (invoice_id, customer_id, currency);
create index payments_customer_id_idx on public.payments (customer_id, paid_on desc);
create index payments_document_id_idx on public.payments (document_id, customer_id);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid not null references public.customers (id),
  shipment_id uuid,
  category public.ticket_category not null,
  subject text not null check (length(trim(subject)) between 3 and 200),
  status public.ticket_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (shipment_id, customer_id) references public.shipments (id, customer_id)
);
alter table public.tickets enable row level security;
create index tickets_customer_id_idx on public.tickets (customer_id, last_message_at desc);
create index tickets_shipment_id_idx on public.tickets (shipment_id, customer_id);
create index tickets_assigned_to_idx on public.tickets (assigned_to);
create index tickets_created_by_idx on public.tickets (created_by);

create table public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null,
  is_staff boolean not null,
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
alter table public.ticket_messages enable row level security;
create index ticket_messages_ticket_id_idx on public.ticket_messages (ticket_id, created_at);
create index ticket_messages_author_id_idx on public.ticket_messages (author_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category public.notification_category not null,
  title text not null,
  body text not null default '',
  link text,
  shipment_id uuid references public.shipments (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index notifications_user_id_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_shipment_id_idx on public.notifications (shipment_id);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  user_id uuid references public.profiles (id) on delete set null,
  event text not null,
  title text not null,
  body text not null default '',
  link text,
  shipment_id uuid references public.shipments (id) on delete cascade,
  status public.email_status not null default 'queued',
  send_after timestamptz not null default now(),
  attempts integer not null default 0,
  batch_id uuid,
  claimed_at timestamptz,
  sent_at timestamptz,
  provider_id text,
  delivery_status text,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.email_outbox enable row level security;
create index email_outbox_due_idx on public.email_outbox (send_after) where status in ('queued', 'sending');
create index email_outbox_created_at_idx on public.email_outbox (created_at desc);
create index email_outbox_batch_id_idx on public.email_outbox (batch_id);
create index email_outbox_user_id_idx on public.email_outbox (user_id);
create index email_outbox_shipment_id_idx on public.email_outbox (shipment_id);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) <= 120),
  company text not null check (length(company) <= 200),
  country text not null check (length(country) <= 80),
  email text not null check (length(email) <= 254),
  phone text check (length(phone) <= 40),
  products text[] not null default '{}',
  quantity numeric(14, 3) check (quantity > 0),
  quantity_unit text,
  destination_port text check (length(destination_port) <= 120),
  message text check (length(message) <= 4000),
  status public.enquiry_status not null default 'new',
  customer_id uuid references public.customers (id),
  ip_address inet,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.enquiries enable row level security;
create index enquiries_status_idx on public.enquiries (status, created_at desc);
create index enquiries_ip_idx on public.enquiries (ip_address, created_at desc);
create index enquiries_customer_id_idx on public.enquiries (customer_id);

create table public.customer_previews (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles (id) on delete cascade,
  customer_id uuid not null references public.customers (id),
  expires_at timestamptz not null default now() + interval '1 hour',
  created_at timestamptz not null default now()
);
alter table public.customer_previews enable row level security;
create index customer_previews_staff_id_idx on public.customer_previews (staff_id);
create index customer_previews_customer_id_idx on public.customer_previews (customer_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text,
  action text not null,
  table_name text not null,
  record_id text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
create index audit_log_created_at_idx on public.audit_log (created_at desc);
create index audit_log_record_idx on public.audit_log (table_name, record_id);
create index audit_log_actor_id_idx on public.audit_log (actor_id);
