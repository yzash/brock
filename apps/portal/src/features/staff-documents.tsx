import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { type Column, PagedList } from '@/components/data-list';
import { SchemaForm } from '@/components/schema-form';
import { Button, Checkbox, DocumentStatus, Input, Loading, Modal, Problem, Select } from '@/components/ui';
import { ACCEPT, fileProblem, uploadFile } from '@/lib/files';
import { documentStatusLabel, formatDateTime } from '@/lib/format';
import { required } from '@/lib/schema';
import { useSession } from '@/lib/session';
import { type Enum, ok, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';
import { documentColumns, type DocumentRow, DownloadButton, fetchDocuments } from './document-list';
import { documentTypesQuery } from './queries';
import { useShare } from './use-share';

const statuses = [
  ['final', 'Final'],
  ['awaiting_approval', 'Draft, ask the customer to approve'],
  ['draft', 'Internal draft, hidden from the customer'],
] as const;
type UploadStatus = (typeof statuses)[number][0];

/** Document types the signed-in member of staff may add. */
function useMyTypes() {
  const { profile } = useSession();
  const { data = [] } = useQuery(documentTypesQuery);
  return data.filter(
    (type) =>
      type.is_active && !type.is_customer_upload && (profile.role !== 'accounts' || type.is_accounts_type),
  );
}

export async function addDocument(
  file: File,
  details: {
    customerId: string;
    shipmentId: string | null;
    type: string;
    title: string;
    status: UploadStatus;
    visible: boolean;
    replaces?: string;
  },
): Promise<string> {
  const { id, path } = await uploadFile(file, details.customerId, details.shipmentId, details.type);
  return ok(
    supabase.rpc('register_document', {
      p_id: id,
      p_customer_id: details.customerId,
      // The generated types mark this as required, but the function takes null for a general document.
      p_shipment_id: details.shipmentId as string,
      p_type: details.type,
      p_title: details.title,
      p_storage_path: path,
      p_file_name: file.name,
      p_status: details.status,
      p_visible: details.visible,
      p_replaces: details.replaces,
    }),
  );
}

/** The documents of one shipment, or a customer's general ones, with everything staff can do to them. */
export function StaffDocuments({
  customerId,
  shipmentId,
  reference,
}: {
  customerId: string;
  shipmentId: string | null;
  reference?: string;
}) {
  const { can } = useSession();
  const [uploading, setUploading] = useState(false);
  return (
    <>
      <PagedList
        label="Documents"
        queryKey={['staff-documents', customerId, shipmentId]}
        fetchPage={(from, to) =>
          fetchDocuments(
            { customer: customerId, ...(shipmentId ? { shipment: shipmentId } : { shipment: 'none' }) },
            from,
            to,
          )
        }
        empty="No documents yet."
        columns={staffDocumentColumns}
      />
      {can('owner', 'operations', 'accounts') && (
        <Button className="mt-4" onClick={() => setUploading(true)}>
          Add documents
        </Button>
      )}
      {uploading && (
        <UploadDialog
          customerId={customerId}
          shipmentId={shipmentId}
          reference={reference}
          onClose={() => setUploading(false)}
        />
      )}
    </>
  );
}

export const staffDocumentColumns: Column<DocumentRow>[] = [
  documentColumns[0]!,
  {
    header: 'Added',
    cell: (row) => `${formatDateTime(row.created_at)}${row.uploaded_by_customer ? ', by the customer' : ''}`,
  },
  {
    header: 'Status',
    cell: (row) => (
      <>
        <DocumentStatus status={row.status} />
        {!row.is_customer_visible && row.status !== 'draft' && (
          <p className="mt-1 text-sm text-slate">Hidden from the customer</p>
        )}
      </>
    ),
  },
  { header: 'Action', cell: (row) => <StaffDocumentActions document={row} /> },
];

function UploadDialog({
  customerId,
  shipmentId,
  reference,
  onClose,
}: {
  customerId: string;
  shipmentId: string | null;
  reference?: string;
  onClose: () => void;
}) {
  const types = useMyTypes();
  const share = useShare(customerId);
  const { busy, error, run } = useAction();
  const [items, setItems] = useState<{ file: File; title: string; type: string }[]>([]);
  const [problem, setProblem] = useState<Error | null>(null);
  const [status, setStatus] = useState<UploadStatus>('final');
  const [visible, setVisible] = useState(true);
  const change = (index: number, value: Partial<{ title: string; type: string }>) =>
    setItems(items.map((item, at) => (at === index ? { ...item, ...value } : item)));

  async function upload() {
    const shown = visible && status !== 'draft';
    const names = items.map((item) => item.title).join(', ');
    const remaining = [...items];
    const done = await run(
      async () => {
        while (remaining[0]) {
          const { file, title, type } = remaining[0];
          await addDocument(file, { customerId, shipmentId, type, title, status, visible });
          // If a later file fails, the ones already stored are not sent twice.
          remaining.shift();
          setItems([...remaining]);
        }
      },
      {
        text: items.length === 1 ? 'Document added.' : `${items.length} documents added.`,
        action: shown
          ? share(
              `${reference ? `${reference}: ` : ''}${names} ${status === 'awaiting_approval' ? 'needs your approval' : 'is ready'} in the portal.`,
              shipmentId ? `/shipments/${shipmentId}` : '/documents',
            )
          : undefined,
      },
    );
    if (done) onClose();
  }

  return (
    <Modal title="Add documents" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void upload();
        }}
      >
        <Input
          label="Files"
          type="file"
          multiple
          accept={ACCEPT}
          hint="PDF, JPG or PNG, up to 10 MB each. You can choose several."
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            const bad = files.map(fileProblem).find(Boolean);
            setProblem(bad ? new Error(bad) : null);
            setItems(
              files
                .filter((file) => !fileProblem(file))
                .map((file) => ({ file, title: file.name.replace(/\.[^.]+$/, '').slice(0, 200), type: '' })),
            );
          }}
        />
        <Problem error={problem} />
        {items.map((item, index) => (
          <fieldset
            key={item.file.name + index}
            className="grid gap-3 rounded-card border border-hairline bg-white p-4 sm:grid-cols-2"
          >
            <legend className="sr-only">{item.file.name}</legend>
            <Select
              label="Type"
              required
              value={item.type}
              options={[['', 'Choose a type'], ...types.map((type) => [type.code, type.label] as const)]}
              onChange={(event) => change(index, { type: event.target.value })}
            />
            <Input
              label="Title"
              required
              maxLength={200}
              value={item.title}
              onChange={(event) => change(index, { title: event.target.value })}
            />
          </fieldset>
        ))}
        <Select
          label="Status"
          value={status}
          options={statuses}
          onChange={(event) => setStatus(event.target.value as UploadStatus)}
        />
        {status === 'final' && (
          <Checkbox
            label="Show to the customer"
            checked={visible}
            onChange={(event) => setVisible(event.target.checked)}
          />
        )}
        <Problem error={error} />
        <Button type="submit" busy={busy} disabled={items.length === 0}>
          Add {items.length > 1 ? `${items.length} documents` : 'document'}
        </Button>
      </form>
    </Modal>
  );
}

function StaffDocumentActions({ document }: { document: DocumentRow }) {
  const types = useMyTypes();
  const [open, setOpen] = useState(false);
  const editable = types.some((type) => type.code === document.type);
  return (
    <div className="flex flex-wrap justify-end gap-2 md:justify-start">
      <DownloadButton document={document} />
      <Button variant="secondary" aria-label={`Manage ${document.title}`} onClick={() => setOpen(true)}>
        {editable ? 'Manage' : 'History'}
      </Button>
      {open && <ManageDialog document={document} editable={editable} onClose={() => setOpen(false)} />}
    </div>
  );
}

const Schema = z.object({
  title: required(),
  type: z.string(),
  status: z.enum(['draft', 'awaiting_approval', 'approved', 'correction_requested', 'final']),
  is_customer_visible: z.enum(['yes', 'no']),
});

function ManageDialog({
  document,
  editable,
  onClose,
}: {
  document: DocumentRow;
  editable: boolean;
  onClose: () => void;
}) {
  const types = useMyTypes();
  const share = useShare(document.customer_id);
  const { busy, error, run, save } = useAction();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>('awaiting_approval');
  const { data } = useQuery({
    queryKey: ['document-history', document.group_id],
    queryFn: () =>
      ok(
        supabase
          .from('documents')
          .select('*, document_access_log(id, created_at, profiles(full_name))')
          .eq('group_id', document.group_id)
          .order('version', { ascending: false })
          .order('created_at', { referencedTable: 'document_access_log', ascending: false }),
      ),
  });
  // The customer's own decision is kept as an option only while it stands.
  const options = Object.entries(documentStatusLabel).filter(
    ([value]) => !['approved', 'correction_requested'].includes(value) || value === document.status,
  );
  return (
    <Modal title={document.title} onClose={onClose}>
      {editable && (
        <>
          <SchemaForm
            schema={Schema}
            defaults={{
              title: document.title,
              type: document.type,
              status: document.status,
              is_customer_visible: document.is_customer_visible ? 'yes' : 'no',
            }}
            fields={[
              { name: 'title', label: 'Title' },
              {
                name: 'type',
                label: 'Type',
                type: 'select',
                options: types.map((type) => [type.code, type.label] as const),
              },
              { name: 'status', label: 'Status', type: 'select', options },
              {
                name: 'is_customer_visible',
                label: 'Show to the customer',
                type: 'select',
                options: [
                  ['yes', 'Yes'],
                  ['no', 'No'],
                ],
              },
            ]}
            onSubmit={async (values) => {
              await save(
                () =>
                  ok(
                    supabase
                      .from('documents')
                      .update({
                        title: values.title,
                        type: values.type,
                        status: values.status as Enum<'document_status'>,
                        is_customer_visible: values.is_customer_visible === 'yes',
                      })
                      .eq('id', document.id),
                  ),
                'Document saved.',
              );
              onClose();
            }}
          />
          <form
            className="mt-6 space-y-4 border-t border-hairline pt-5"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!file) return;
              const replaced = await run(
                () =>
                  addDocument(file, {
                    customerId: document.customer_id,
                    shipmentId: document.shipment_id,
                    type: document.type,
                    title: document.title,
                    status,
                    visible: status !== 'draft',
                    replaces: document.id,
                  }),
                {
                  text: `Version ${document.version + 1} added.`,
                  action:
                    status === 'draft'
                      ? undefined
                      : share(
                          `${document.shipments ? `${document.shipments.reference}: ` : ''}a new version of ${document.title} is in the portal.`,
                          document.shipment_id ? `/shipments/${document.shipment_id}` : '/documents',
                        ),
                },
              );
              if (replaced) onClose();
            }}
          >
            <h3 className="font-medium">Replace with a new version</h3>
            <Input
              label="New file"
              type="file"
              accept={ACCEPT}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <Select
              label="Status of the new version"
              value={status}
              options={statuses}
              onChange={(event) => setStatus(event.target.value as UploadStatus)}
            />
            <Problem error={error} />
            <Button type="submit" variant="secondary" busy={busy} disabled={!file}>
              Upload version {document.version + 1}
            </Button>
          </form>
        </>
      )}
      <h3 className="mt-6 mb-3 border-t border-hairline pt-5 font-medium">Versions and downloads</h3>
      {!data && <Loading />}
      <ul className="space-y-4">
        {data?.map((version) => (
          <li key={version.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                Version {version.version}, {formatDateTime(version.created_at)}
              </p>
              {!version.is_current && <DownloadButton document={version} />}
            </div>
            {version.decided_at && (
              <p className="text-[15px]">
                {documentStatusLabel[version.status]} {formatDateTime(version.decided_at)}
                {version.decision_note && `: ${version.decision_note}`}
              </p>
            )}
            <ul className="mt-1 text-sm text-slate">
              {version.document_access_log.length === 0 && <li>Not downloaded yet</li>}
              {version.document_access_log.slice(0, 20).map((entry) => (
                <li key={entry.id}>
                  Downloaded by {entry.profiles?.full_name ?? 'a removed user'},{' '}
                  {formatDateTime(entry.created_at)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
