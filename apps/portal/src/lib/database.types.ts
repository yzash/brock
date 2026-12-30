
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": string,"actor_email": string | null,"actor_id": string | null,"created_at": string,"id": number,"new_values": Json | null,"old_values": Json | null,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_email"?: string | null,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_email"?: string | null,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_values"?: Json | null,"old_values"?: Json | null,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"containers": {
                  Row: {
                    "container_number": string,"created_at": string,"gross_weight_kg": number | null,"id": string,"net_weight_kg": number | null,"seal_number": string | null,"shipment_id": string,"size_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "container_number": string,"created_at"?: string,"gross_weight_kg"?: number | null,"id"?: string,"net_weight_kg"?: number | null,"seal_number"?: string | null,"shipment_id": string,"size_type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "container_number"?: string,"created_at"?: string,"gross_weight_kg"?: number | null,"id"?: string,"net_weight_kg"?: number | null,"seal_number"?: string | null,"shipment_id"?: string,"size_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "containers_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_previews": {
                  Row: {
                    "created_at": string,"customer_id": string,"expires_at": string,"id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_id": string,"expires_at"?: string,"id"?: string,"staff_id": string
                  }
                  Update: {
                    "created_at"?: string,"customer_id"?: string,"expires_at"?: string,"id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_previews_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_previews_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"country": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"country": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"country"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_access_log": {
                  Row: {
                    "created_at": string,"document_id": string,"id": number,"ip_address": unknown,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id": string,"id"?: never,"ip_address"?: unknown,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string,"id"?: never,"ip_address"?: unknown,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_access_log_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"document_types": {
                  Row: {
                    "code": string,"is_accounts_type": boolean,"is_active": boolean,"is_customer_upload": boolean,"label": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_accounts_type"?: boolean,"is_active"?: boolean,"is_customer_upload"?: boolean,"label": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"is_accounts_type"?: boolean,"is_active"?: boolean,"is_customer_upload"?: boolean,"label"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"customer_id": string,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"file_name": string,"group_id": string,"id": string,"is_current": boolean,"is_customer_visible": boolean,"mime_type": string | null,"shipment_id": string | null,"size_bytes": number | null,"status": Database["public"]['Enums']["document_status"],"storage_path": string,"title": string,"type": string,"updated_at": string,"uploaded_by": string | null,"uploaded_by_customer": boolean,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_id": string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"file_name": string,"group_id": string,"id"?: string,"is_current"?: boolean,"is_customer_visible"?: boolean,"mime_type"?: string | null,"shipment_id"?: string | null,"size_bytes"?: number | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path": string,"title": string,"type": string,"updated_at"?: string,"uploaded_by"?: string | null,"uploaded_by_customer"?: boolean,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"customer_id"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"file_name"?: string,"group_id"?: string,"id"?: string,"is_current"?: boolean,"is_customer_visible"?: boolean,"mime_type"?: string | null,"shipment_id"?: string | null,"size_bytes"?: number | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string,"title"?: string,"type"?: string,"updated_at"?: string,"uploaded_by"?: string | null,"uploaded_by_customer"?: boolean,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_shipment_id_customer_id_fkey"
      columns: ["shipment_id","customer_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id","customer_id"]
    },{
      foreignKeyName: "documents_type_fkey"
      columns: ["type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "attempts": number,"batch_id": string | null,"body": string,"claimed_at": string | null,"created_at": string,"delivery_status": string | null,"event": string,"id": string,"last_error": string | null,"link": string | null,"provider_id": string | null,"send_after": string,"sent_at": string | null,"shipment_id": string | null,"status": Database["public"]['Enums']["email_status"],"title": string,"to_email": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"batch_id"?: string | null,"body"?: string,"claimed_at"?: string | null,"created_at"?: string,"delivery_status"?: string | null,"event": string,"id"?: string,"last_error"?: string | null,"link"?: string | null,"provider_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["email_status"],"title": string,"to_email": string,"user_id"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"batch_id"?: string | null,"body"?: string,"claimed_at"?: string | null,"created_at"?: string,"delivery_status"?: string | null,"event"?: string,"id"?: string,"last_error"?: string | null,"link"?: string | null,"provider_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["email_status"],"title"?: string,"to_email"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_outbox_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_templates": {
                  Row: {
                    "event": string,"intro": string,"label": string,"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event": string,"intro": string,"label": string,"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "event"?: string,"intro"?: string,"label"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"enquiries": {
                  Row: {
                    "company": string,"country": string,"created_at": string,"customer_id": string | null,"destination_port": string | null,"email": string,"id": string,"ip_address": unknown,"message": string | null,"name": string,"phone": string | null,"products": (string)[],"quantity": number | null,"quantity_unit": string | null,"status": Database["public"]['Enums']["enquiry_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company": string,"country": string,"created_at"?: string,"customer_id"?: string | null,"destination_port"?: string | null,"email": string,"id"?: string,"ip_address"?: unknown,"message"?: string | null,"name": string,"phone"?: string | null,"products"?: (string)[],"quantity"?: number | null,"quantity_unit"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"updated_at"?: string
                  }
                  Update: {
                    "company"?: string,"country"?: string,"created_at"?: string,"customer_id"?: string | null,"destination_port"?: string | null,"email"?: string,"id"?: string,"ip_address"?: unknown,"message"?: string | null,"name"?: string,"phone"?: string | null,"products"?: (string)[],"quantity"?: number | null,"quantity_unit"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiries_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"eta_revisions": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"field": string,"id": string,"new_value": string | null,"old_value": string | null,"reason": string,"shipment_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"field": string,"id"?: string,"new_value"?: string | null,"old_value"?: string | null,"reason": string,"shipment_id": string
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"field"?: string,"id"?: string,"new_value"?: string | null,"old_value"?: string | null,"reason"?: string,"shipment_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eta_revisions_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eta_revisions_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "amount": number,"amount_paid": number,"created_at": string,"currency": string,"customer_id": string,"document_id": string | null,"due_date": string | null,"id": string,"issue_date": string,"number": string,"overdue_notified_at": string | null,"shipment_id": string | null,"status": Database["public"]['Enums']["invoice_status"],"type": Database["public"]['Enums']["invoice_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"amount_paid"?: number,"created_at"?: string,"currency": string,"customer_id": string,"document_id"?: string | null,"due_date"?: string | null,"id"?: string,"issue_date": string,"number": string,"overdue_notified_at"?: string | null,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"type"?: Database["public"]['Enums']["invoice_type"],"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"amount_paid"?: number,"created_at"?: string,"currency"?: string,"customer_id"?: string,"document_id"?: string | null,"due_date"?: string | null,"id"?: string,"issue_date"?: string,"number"?: string,"overdue_notified_at"?: string | null,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"type"?: Database["public"]['Enums']["invoice_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_document_id_customer_id_fkey"
      columns: ["document_id","customer_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","customer_id"]
    },{
      foreignKeyName: "invoices_shipment_id_customer_id_fkey"
      columns: ["shipment_id","customer_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id","customer_id"]
    }
                  ]
                },"milestone_templates": {
                  Row: {
                    "code": string,"direction": Database["public"]['Enums']["shipment_direction"],"id": string,"is_customer_visible": boolean,"is_key": boolean,"label": string,"mode": Database["public"]['Enums']["shipment_mode"],"sets_date": string | null,"sets_status": Database["public"]['Enums']["shipment_status"] | null,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"direction": Database["public"]['Enums']["shipment_direction"],"id"?: string,"is_customer_visible"?: boolean,"is_key"?: boolean,"label": string,"mode": Database["public"]['Enums']["shipment_mode"],"sets_date"?: string | null,"sets_status"?: Database["public"]['Enums']["shipment_status"] | null,"sort_order": number
                  }
                  Update: {
                    "code"?: string,"direction"?: Database["public"]['Enums']["shipment_direction"],"id"?: string,"is_customer_visible"?: boolean,"is_key"?: boolean,"label"?: string,"mode"?: Database["public"]['Enums']["shipment_mode"],"sets_date"?: string | null,"sets_status"?: Database["public"]['Enums']["shipment_status"] | null,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"milestones": {
                  Row: {
                    "actual_at": string | null,"code": string,"id": string,"is_customer_visible": boolean,"is_key": boolean,"label": string,"planned_on": string | null,"remark": string | null,"sets_date": string | null,"sets_status": Database["public"]['Enums']["shipment_status"] | null,"shipment_id": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_at"?: string | null,"code": string,"id"?: string,"is_customer_visible"?: boolean,"is_key"?: boolean,"label": string,"planned_on"?: string | null,"remark"?: string | null,"sets_date"?: string | null,"sets_status"?: Database["public"]['Enums']["shipment_status"] | null,"shipment_id": string,"sort_order": number,"updated_at"?: string
                  }
                  Update: {
                    "actual_at"?: string | null,"code"?: string,"id"?: string,"is_customer_visible"?: boolean,"is_key"?: boolean,"label"?: string,"planned_on"?: string | null,"remark"?: string | null,"sets_date"?: string | null,"sets_status"?: Database["public"]['Enums']["shipment_status"] | null,"shipment_id"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestones_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"category": Database["public"]['Enums']["notification_category"],"created_at": string,"id": string,"link": string | null,"read_at": string | null,"shipment_id": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"category": Database["public"]['Enums']["notification_category"],"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"shipment_id"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"category"?: Database["public"]['Enums']["notification_category"],"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"shipment_id"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"bank_reference": string | null,"created_at": string,"currency": string,"customer_id": string,"document_id": string | null,"id": string,"invoice_id": string,"mode": Database["public"]['Enums']["payment_mode"],"paid_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"bank_reference"?: string | null,"created_at"?: string,"currency": string,"customer_id": string,"document_id"?: string | null,"id"?: string,"invoice_id": string,"mode"?: Database["public"]['Enums']["payment_mode"],"paid_on": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"bank_reference"?: string | null,"created_at"?: string,"currency"?: string,"customer_id"?: string,"document_id"?: string | null,"id"?: string,"invoice_id"?: string,"mode"?: Database["public"]['Enums']["payment_mode"],"paid_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_document_id_customer_id_fkey"
      columns: ["document_id","customer_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","customer_id"]
    },{
      foreignKeyName: "payments_invoice_id_customer_id_currency_fkey"
      columns: ["invoice_id","customer_id","currency"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id","customer_id","currency"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"customer_id": string | null,"email": string,"email_preferences": NonNullable<Json>,"full_name": string,"id": string,"is_active": boolean,"last_sign_in_at": string | null,"must_change_password": boolean,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_id"?: string | null,"email": string,"email_preferences"?: NonNullable<Json>,"full_name": string,"id": string,"is_active"?: boolean,"last_sign_in_at"?: string | null,"must_change_password"?: boolean,"phone"?: string | null,"role": Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"customer_id"?: string | null,"email"?: string,"email_preferences"?: NonNullable<Json>,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_sign_in_at"?: string | null,"must_change_password"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"shipment_internal": {
                  Row: {
                    "cost_currency": string | null,"notes": string | null,"shipment_id": string,"supplier_cost": number | null,"supplier_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_currency"?: string | null,"notes"?: string | null,"shipment_id": string,"supplier_cost"?: number | null,"supplier_name"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "cost_currency"?: string | null,"notes"?: string | null,"shipment_id"?: string,"supplier_cost"?: number | null,"supplier_name"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipment_internal_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: true
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                },"shipments": {
                  Row: {
                    "arrived_on": string | null,"bill_of_entry_date": string | null,"bill_of_entry_number": string | null,"bl_date": string | null,"bl_number": string | null,"bl_quantity": number | null,"booking_date": string | null,"booking_number": string | null,"contract_reference": string | null,"created_at": string,"customer_id": string,"direction": Database["public"]['Enums']["shipment_direction"],"discharge_port": string | null,"duty_status": string | null,"eta": string | null,"etd": string | null,"final_destination": string | null,"grade": string | null,"id": string,"incoterm": string | null,"last_activity_at": string,"leo_date": string | null,"load_port": string | null,"mode": Database["public"]['Enums']["shipment_mode"],"out_of_charge_date": string | null,"product": string,"published_at": string | null,"quantity": number,"quantity_moved_to_port": number | null,"quantity_unit": string,"reference": string,"sailed_on": string | null,"shipping_bill_date": string | null,"shipping_bill_number": string | null,"shipping_line": string | null,"status": Database["public"]['Enums']["shipment_status"],"status_reason": string | null,"updated_at": string,"vessel_imo": string | null,"vessel_name": string | null,"voyage": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "arrived_on"?: string | null,"bill_of_entry_date"?: string | null,"bill_of_entry_number"?: string | null,"bl_date"?: string | null,"bl_number"?: string | null,"bl_quantity"?: number | null,"booking_date"?: string | null,"booking_number"?: string | null,"contract_reference"?: string | null,"created_at"?: string,"customer_id": string,"direction": Database["public"]['Enums']["shipment_direction"],"discharge_port"?: string | null,"duty_status"?: string | null,"eta"?: string | null,"etd"?: string | null,"final_destination"?: string | null,"grade"?: string | null,"id"?: string,"incoterm"?: string | null,"last_activity_at"?: string,"leo_date"?: string | null,"load_port"?: string | null,"mode": Database["public"]['Enums']["shipment_mode"],"out_of_charge_date"?: string | null,"product": string,"published_at"?: string | null,"quantity": number,"quantity_moved_to_port"?: number | null,"quantity_unit"?: string,"reference": string,"sailed_on"?: string | null,"shipping_bill_date"?: string | null,"shipping_bill_number"?: string | null,"shipping_line"?: string | null,"status"?: Database["public"]['Enums']["shipment_status"],"status_reason"?: string | null,"updated_at"?: string,"vessel_imo"?: string | null,"vessel_name"?: string | null,"voyage"?: string | null
                  }
                  Update: {
                    "arrived_on"?: string | null,"bill_of_entry_date"?: string | null,"bill_of_entry_number"?: string | null,"bl_date"?: string | null,"bl_number"?: string | null,"bl_quantity"?: number | null,"booking_date"?: string | null,"booking_number"?: string | null,"contract_reference"?: string | null,"created_at"?: string,"customer_id"?: string,"direction"?: Database["public"]['Enums']["shipment_direction"],"discharge_port"?: string | null,"duty_status"?: string | null,"eta"?: string | null,"etd"?: string | null,"final_destination"?: string | null,"grade"?: string | null,"id"?: string,"incoterm"?: string | null,"last_activity_at"?: string,"leo_date"?: string | null,"load_port"?: string | null,"mode"?: Database["public"]['Enums']["shipment_mode"],"out_of_charge_date"?: string | null,"product"?: string,"published_at"?: string | null,"quantity"?: number,"quantity_moved_to_port"?: number | null,"quantity_unit"?: string,"reference"?: string,"sailed_on"?: string | null,"shipping_bill_date"?: string | null,"shipping_bill_number"?: string | null,"shipping_line"?: string | null,"status"?: Database["public"]['Enums']["shipment_status"],"status_reason"?: string | null,"updated_at"?: string,"vessel_imo"?: string | null,"vessel_name"?: string | null,"voyage"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shipments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_messages": {
                  Row: {
                    "author_id": string | null,"author_name": string,"body": string,"created_at": string,"id": string,"is_staff": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_name": string,"body": string,"created_at"?: string,"id"?: string,"is_staff": boolean,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"author_name"?: string,"body"?: string,"created_at"?: string,"id"?: string,"is_staff"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"tickets": {
                  Row: {
                    "assigned_to": string | null,"category": Database["public"]['Enums']["ticket_category"],"created_at": string,"created_by": string | null,"customer_id": string,"id": string,"last_message_at": string,"number": number,"shipment_id": string | null,"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"category": Database["public"]['Enums']["ticket_category"],"created_at"?: string,"created_by"?: string | null,"customer_id": string,"id"?: string,"last_message_at"?: string,"number"?: never,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"category"?: Database["public"]['Enums']["ticket_category"],"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"id"?: string,"last_message_at"?: string,"number"?: never,"shipment_id"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tickets_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_shipment_id_customer_id_fkey"
      columns: ["shipment_id","customer_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id","customer_id"]
    }
                  ]
                },"transport_legs": {
                  Row: {
                    "created_at": string,"delivered_at": string | null,"destination": string,"dispatched_at": string | null,"id": string,"lr_date": string | null,"lr_document_id": string | null,"lr_number": string | null,"origin": string,"quantity": number | null,"shipment_id": string,"transporter": string,"truck_number": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"delivered_at"?: string | null,"destination": string,"dispatched_at"?: string | null,"id"?: string,"lr_date"?: string | null,"lr_document_id"?: string | null,"lr_number"?: string | null,"origin": string,"quantity"?: number | null,"shipment_id": string,"transporter": string,"truck_number"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"delivered_at"?: string | null,"destination"?: string,"dispatched_at"?: string | null,"id"?: string,"lr_date"?: string | null,"lr_document_id"?: string | null,"lr_number"?: string | null,"origin"?: string,"quantity"?: number | null,"shipment_id"?: string,"transporter"?: string,"truck_number"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transport_legs_lr_document_id_fkey"
      columns: ["lr_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transport_legs_shipment_id_fkey"
      columns: ["shipment_id"]
isOneToOne: false
      referencedRelation: "shipments"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "customer_outstanding": {
                  Row: {
                    "currency": string,"customer_id": string,"outstanding": number | null,"overdue": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "invoices_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "can_manage_role":
{ Args: { "p_role": Database["public"]['Enums']["user_role"] }; Returns: boolean
                           },
"claim_email_batches":
{ Args: { "p_limit": number }; Returns: {
              "attempts": number,
"batch_id": string | null,
"body": string,
"claimed_at": string | null,
"created_at": string,
"delivery_status": string | null,
"event": string,
"id": string,
"last_error": string | null,
"link": string | null,
"provider_id": string | null,
"send_after": string,
"sent_at": string | null,
"shipment_id": string | null,
"status": Database["public"]['Enums']["email_status"],
"title": string,
"to_email": string,
"user_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "email_outbox"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_milestone":
{ Args: { "p_actual_at"?: string,"p_milestone_id": string,"p_notify"?: boolean,"p_remark"?: string }; Returns: undefined
                           },
"convert_enquiry":
{ Args: { "p_enquiry_id": string }; Returns: string
                           },
"create_profile":
{ Args: { "p_customer_id": string,"p_full_name": string,"p_phone": string,"p_role": Database["public"]['Enums']["user_role"],"p_user_id": string }; Returns: undefined
                           },
"create_ticket":
{ Args: { "p_body": string,"p_category": Database["public"]['Enums']["ticket_category"],"p_shipment_id"?: string,"p_subject": string }; Returns: string
                           },
"decide_document":
{ Args: { "p_approve": boolean,"p_document_id": string,"p_note"?: string }; Returns: undefined
                           },
"duplicate_shipment":
{ Args: { "p_shipment_id": string }; Returns: string
                           },
"finish_email_batch":
{ Args: { "p_batch_id": string,"p_error": string,"p_provider_id": string,"p_retry_minutes"?: number }; Returns: undefined
                           },
"health_check":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"record_enquiry":
{ Args: { "p_enquiry": Json,"p_ip": unknown,"p_office_email": string }; Returns: string
                           },
"register_customer_upload":
{ Args: { "p_file_name": string,"p_id": string,"p_shipment_id": string,"p_storage_path": string,"p_title": string }; Returns: string
                           },
"register_document":
{ Args: { "p_customer_id": string,"p_file_name": string,"p_id": string,"p_replaces"?: string,"p_shipment_id": string,"p_status": Database["public"]['Enums']["document_status"],"p_storage_path": string,"p_title": string,"p_type": string,"p_visible": boolean }; Returns: string
                           },
"reply_to_ticket":
{ Args: { "p_body": string,"p_ticket_id": string }; Returns: undefined
                           },
"require_password_change":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"resend_email":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revise_schedule":
{ Args: { "p_eta": string,"p_etd": string,"p_notify"?: boolean,"p_reason": string,"p_shipment_id": string }; Returns: undefined
                           },
"set_staff_role":
{ Args: { "p_role": Database["public"]['Enums']["user_role"],"p_user_id": string }; Returns: undefined
                           },
"set_user_active":
{ Args: { "p_active": boolean,"p_user_id": string }; Returns: undefined
                           },
"start_customer_preview":
{ Args: { "p_customer_id": string }; Returns: string
                           },
"usage_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            "document_status": "draft"|"awaiting_approval"|"approved"|"correction_requested"|"final","email_status": "queued"|"sending"|"sent"|"failed","enquiry_status": "new"|"contacted"|"quoted"|"won"|"lost","invoice_status": "issued"|"partially_paid"|"paid"|"cancelled","invoice_type": "proforma"|"commercial"|"debit_note"|"credit_note","notification_category": "shipment"|"schedule"|"documents"|"accounts"|"support"|"enquiries","payment_mode": "bank_transfer"|"letter_of_credit"|"cheque"|"other","shipment_direction": "export"|"import","shipment_mode": "bulk_vessel"|"container"|"road_rail","shipment_status": "draft"|"booked"|"at_origin"|"in_transit"|"arrived"|"completed"|"on_hold"|"cancelled","ticket_category": "documents"|"delay"|"quality"|"payment"|"other","ticket_status": "open"|"answered"|"closed","user_role": "owner"|"operations"|"accounts"|"customer"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "document_status": ["draft", "awaiting_approval", "approved", "correction_requested", "final"],"email_status": ["queued", "sending", "sent", "failed"],"enquiry_status": ["new", "contacted", "quoted", "won", "lost"],"invoice_status": ["issued", "partially_paid", "paid", "cancelled"],"invoice_type": ["proforma", "commercial", "debit_note", "credit_note"],"notification_category": ["shipment", "schedule", "documents", "accounts", "support", "enquiries"],"payment_mode": ["bank_transfer", "letter_of_credit", "cheque", "other"],"shipment_direction": ["export", "import"],"shipment_mode": ["bulk_vessel", "container", "road_rail"],"shipment_status": ["draft", "booked", "at_origin", "in_transit", "arrived", "completed", "on_hold", "cancelled"],"ticket_category": ["documents", "delay", "quality", "payment", "other"],"ticket_status": ["open", "answered", "closed"],"user_role": ["owner", "operations", "accounts", "customer"]
          }
        }
} as const
