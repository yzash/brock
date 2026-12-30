-- Settings the Owner can later edit in the admin panel.

insert into public.document_types (code, label, sort_order, is_accounts_type, is_customer_upload) values
  ('proforma_invoice', 'Proforma invoice', 10, true, false),
  ('sales_contract', 'Sales contract', 20, false, false),
  ('commercial_invoice', 'Commercial invoice', 30, true, false),
  ('packing_list', 'Packing list', 40, false, false),
  ('bill_of_lading', 'Bill of lading', 50, false, false),
  ('certificate_of_origin', 'Certificate of origin', 60, false, false),
  ('phytosanitary_certificate', 'Phytosanitary certificate', 70, false, false),
  ('fumigation_certificate', 'Fumigation certificate', 80, false, false),
  ('quality_certificate', 'Quality or analysis certificate', 90, false, false),
  ('survey_report', 'Weight or draft survey report', 100, false, false),
  ('insurance_certificate', 'Insurance certificate', 110, false, false),
  ('shipping_bill', 'Shipping Bill copy', 120, false, false),
  ('bill_of_entry', 'Bill of Entry copy', 130, false, false),
  ('lr_copy', 'LR copy', 140, false, false),
  ('payment_receipt', 'Payment receipt', 150, true, false),
  ('customer_upload', 'Customer upload (LC copy, import permit)', 160, false, true),
  ('other', 'Other', 170, false, false);

insert into public.milestone_templates
  (direction, mode, code, label, sort_order, is_key, sets_status, sets_date) values
  ('export', 'bulk_vessel', 'order_confirmed', 'Order confirmed', 10, false, null, null),
  ('export', 'bulk_vessel', 'dispatch_started', 'Cargo dispatch to port started', 20, false, 'at_origin', null),
  ('export', 'bulk_vessel', 'cargo_ready', 'Cargo ready at port', 30, false, 'at_origin', null),
  ('export', 'bulk_vessel', 'vessel_nominated', 'Vessel nominated', 40, false, null, null),
  ('export', 'bulk_vessel', 'shipping_bill_filed', 'Shipping Bill filed', 50, false, null, null),
  ('export', 'bulk_vessel', 'vessel_berthed', 'Vessel berthed', 60, false, null, null),
  ('export', 'bulk_vessel', 'leo_granted', 'LEO granted', 70, false, null, null),
  ('export', 'bulk_vessel', 'loading_completed', 'Loading completed', 80, false, null, null),
  ('export', 'bulk_vessel', 'vessel_sailed', 'Vessel sailed', 90, true, 'in_transit', 'sailed'),
  ('export', 'bulk_vessel', 'bl_issued', 'B/L issued', 100, false, null, null),
  ('export', 'bulk_vessel', 'arrived', 'Arrived at discharge port', 110, true, 'arrived', 'arrived'),
  ('export', 'bulk_vessel', 'discharged', 'Discharge completed', 120, true, 'completed', null),
  ('export', 'container', 'order_confirmed', 'Order confirmed', 10, false, null, null),
  ('export', 'container', 'booking_confirmed', 'Booking confirmed with shipping line', 20, false, null, null),
  ('export', 'container', 'empties_collected', 'Empty containers collected', 30, false, 'at_origin', null),
  ('export', 'container', 'stuffing_completed', 'Stuffing completed', 40, false, 'at_origin', null),
  ('export', 'container', 'gated_in', 'Containers gated in at port', 50, false, null, null),
  ('export', 'container', 'shipping_bill_filed', 'Shipping Bill filed', 60, false, null, null),
  ('export', 'container', 'leo_granted', 'LEO granted', 70, false, null, null),
  ('export', 'container', 'loaded', 'Loaded on vessel', 80, false, null, null),
  ('export', 'container', 'vessel_sailed', 'Vessel sailed', 90, true, 'in_transit', 'sailed'),
  ('export', 'container', 'bl_issued', 'B/L issued', 100, false, null, null),
  ('export', 'container', 'arrived', 'Arrived at discharge port', 110, true, 'arrived', 'arrived'),
  ('export', 'container', 'delivered', 'Delivered', 120, true, 'completed', null),
  -- The PRD gives no template for overland exports. This one needs the office to confirm it.
  ('export', 'road_rail', 'order_confirmed', 'Order confirmed', 10, false, null, null),
  ('export', 'road_rail', 'loading_completed', 'Loading completed', 20, false, 'at_origin', null),
  ('export', 'road_rail', 'shipping_bill_filed', 'Shipping Bill filed', 30, false, null, null),
  ('export', 'road_rail', 'leo_granted', 'LEO granted', 40, false, null, null),
  ('export', 'road_rail', 'dispatched', 'Dispatched', 50, true, 'in_transit', 'sailed'),
  ('export', 'road_rail', 'delivered', 'Delivered', 60, true, 'completed', 'arrived');

insert into public.milestone_templates
  (direction, mode, code, label, sort_order, is_key, sets_status, sets_date)
select 'import', m.mode, t.* from (values
  ('vessel_sailed', 'Vessel sailed from load port', 10, true, 'in_transit'::public.shipment_status, 'sailed'),
  ('arrived', 'Arrived at Indian port', 20, true, 'arrived', 'arrived'),
  ('boe_filed', 'Bill of Entry filed', 30, false, null, null),
  ('duty_paid', 'Duty paid', 40, false, null, null),
  ('out_of_charge', 'Out of charge granted', 50, false, null, null),
  ('discharged', 'Discharge completed', 60, true, null, null),
  ('dispatch_started', 'Dispatch to buyer started', 70, false, null, null),
  ('delivered', 'Delivered', 80, true, 'completed', null)
) t cross join unnest(enum_range(null::public.shipment_mode)) as m (mode);

insert into public.email_templates (event, label, subject, intro) values
  ('shipment_published', 'Booking confirmed', '{{title}}', 'Your booking is confirmed.'),
  ('shipment_stopped', 'Shipment on hold or cancelled', '{{title}}', 'The status of your shipment has changed.'),
  ('milestone_reached', 'Key milestone reached', '{{title}}', 'There is progress on your shipment.'),
  ('schedule_changed', 'ETD or ETA changed', '{{title}}', 'The dates for your shipment have changed.'),
  ('document_uploaded', 'Document uploaded', '{{title}}', 'A document has been added to your shipment.'),
  ('document_decided', 'Document approved or returned', '{{title}}', 'A customer has responded to a draft document.'),
  ('invoice_recorded', 'Invoice recorded', '{{title}}', 'An invoice has been added to your account.'),
  ('payment_recorded', 'Payment recorded', '{{title}}', 'We have recorded a payment. Thank you.'),
  ('invoice_overdue', 'Invoice overdue', '{{title}}', 'This invoice is more than seven days past its due date.'),
  ('ticket_reply', 'Support query', '{{title}}', 'There is a new message on a support query.'),
  ('enquiry_received', 'Website enquiry (office)', 'New enquiry: {{title}}', 'A new enquiry has arrived from the website.'),
  ('enquiry_acknowledged', 'Website enquiry (buyer)', '{{title}}',
   'Thank you for your enquiry. Our team will reply with grades, packing and pricing.'),
  ('combined', 'Several updates on one shipment', '{{reference}}: {{count}} updates', 'Here is what has changed on your shipment.');

-- The private bucket. It has no read policy for anyone: every download goes through get-document-url.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
