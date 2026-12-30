import { Download } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import type { Column } from '@/components/data-list';
import { SchemaForm } from '@/components/schema-form';
import { Button, DocumentStatus, Input, Modal, Problem, Select } from '@/components/ui';
import { ACCEPT, downloadDocument, uploadFile } from '@/lib/files';
import { formatDate } from '@/lib/format';
import { useSession } from '@/lib/session';
import { ok, okPage, type Enum, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';
import { useQuery } from '@tanstack/react-query';
import { documentTypesQuery, shipmentOptionsQuery } from './queries';

const FIELDS = '*, document_types(label), shipments(id, reference), customers(name)' as const;
export interface DocumentFilter {
  q?: string;
  type?: string;
  /** A shipment id, or `none` for documents that belong to no shipment. */
  shipment?: string;
  customer?: string;
  status?: string;
  from?: string;
  to?: string;
}

/** Current versions only. */
export function fetchDocuments(filter: DocumentFilter, first: number, last: number) {
  let query = supabase
    .from('documents')
    .select(FIELDS, { count: 'exact' })
    .eq('is_current', true)
    .order('created_at', { ascending: false })
    .range(first, last);
  if (filter.type) query = query.eq('type', filter.type);
  if (filter.shipment === 'none') query = query.is('shipment_id', null);
  else if (filter.shipment) query = query.eq('shipment_id', filter.shipment);
  if (filter.customer) query = query.eq('customer_id', filter.customer);
  if (filter.status) query = query.eq('status', filter.status as Enum<'document_status'>);
  if (filter.from) query = query.gte('created_at', new Date(`${filter.from}T00:00`).toISOString());
  if (filter.to) query = query.lte('created_at', new Date(`${filter.to}T23:59:59`).toISOString());
  return okPage(query);
}
export type DocumentRow = Awaited<ReturnType<typeof fetchDocuments>>['rows'][number];

export function DownloadButton({
  document,
  label = 'Download',
}: {
  document: { id: string; title: string };
  label?: string;
}) {
  const { busy, error, run } = useAction();
  return (
    <>
      <Button
        variant="secondary"
        busy={busy}
        aria-label={`${label} ${document.title}`}
        onClick={() => void run(() => downloadDocument(document.id))}
      >
        <Download className="size-4" aria-hidden="true" />
        {label}
      </Button>
      <Problem error={error} />
    </>
  );
}

export const documentColumns: Column<DocumentRow>[] = [
  {
    header: 'Document',
    cell: (row) => (
      <>
        <p className="font-medium">{row.title}</p>
        <p className="text-sm text-slate">
          {row.document_types.label}
          {row.version > 1 && `, version ${row.version}`}
        </p>
        {row.decision_note && <p className="mt-1 text-sm">Note: {row.decision_note}</p>}
      </>
    ),
  },
  { header: 'Added', cell: (row) => formatDate(row.created_at) },
  { header: 'Status', cell: (row) => <DocumentStatus status={row.status} /> },
];

/** Download, and approve or return when the document is waiting for the customer. */
export function CustomerDocumentActions({ document }: { document: Row<'documents'> }) {
  const { can } = useSession();
  const { busy, error, run, save } = useAction();
  const [returning, setReturning] = useState(false);
  const decide = (approve: boolean, note?: string) =>
    ok(supabase.rpc('decide_document', { p_document_id: document.id, p_approve: approve, p_note: note }));
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
      <DownloadButton document={document} />
      {document.status === 'awaiting_approval' && can('customer') && (
        <>
          <Button
            busy={busy}
            aria-label={`Approve ${document.title}`}
            onClick={() =>
              void run(() => decide(true), `${document.title} approved. Our team has been told.`)
            }
          >
            Approve
          </Button>
          <Button
            variant="secondary"
            aria-label={`Request a correction to ${document.title}`}
            onClick={() => setReturning(true)}
          >
            Request a correction
          </Button>
        </>
      )}
      <Problem error={error} />
      {returning && (
        <Modal title="Request a correction" onClose={() => setReturning(false)}>
          <SchemaForm
            schema={z.object({ note: z.string().trim().min(1, 'Say what needs correcting').max(2000) })}
            defaults={{}}
            fields={[
              {
                name: 'note',
                label: `What needs correcting in ${document.title}?`,
                type: 'textarea',
                hint: 'For example: the consignee address should read Block 4, not Block 14.',
              },
            ]}
            submitLabel="Send to our team"
            onSubmit={async ({ note }) => {
              await save(
                () => decide(false, note),
                'Your note has been sent. You will hear when a new version is ready.',
              );
              setReturning(false);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/** Upload by a customer against one of their shipments. */
export function CustomerUpload({ shipmentId, onClose }: { shipmentId?: string; onClose: () => void }) {
  const { profile } = useSession();
  const { busy, error, run } = useAction();
  const { data: shipments = [] } = useQuery(shipmentOptionsQuery());
  const [shipment, setShipment] = useState(shipmentId ?? '');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  return (
    <Modal title="Upload a document" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!file) return;
          const uploaded = await run(async () => {
            const { id, path } = await uploadFile(file, profile.customer_id!, shipment, 'customer_upload');
            await ok(
              supabase.rpc('register_customer_upload', {
                p_id: id,
                p_shipment_id: shipment,
                p_title: title.trim(),
                p_storage_path: path,
                p_file_name: file.name,
              }),
            );
          }, `${title.trim()} uploaded. Our team has been told.`);
          if (uploaded) onClose();
        }}
      >
        <p className="text-slate">
          Send us documents from your side, such as an LC copy or an import permit.
        </p>
        {!shipmentId && (
          <Select
            label="Shipment"
            required
            value={shipment}
            onChange={(event) => setShipment(event.target.value)}
            options={[['', 'Choose a shipment'], ...shipments]}
          />
        )}
        <Input
          label="What is it?"
          required
          maxLength={200}
          placeholder="LC copy"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Input
          label="File"
          required
          type="file"
          accept={ACCEPT}
          hint="PDF, JPG or PNG, up to 10 MB"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <Problem error={error} />
        <Button type="submit" busy={busy}>
          Upload
        </Button>
      </form>
    </Modal>
  );
}

export function useDocumentTypeOptions() {
  const { data = [] } = useQuery(documentTypesQuery);
  return data.map((type) => [type.code, type.label] as const);
}
