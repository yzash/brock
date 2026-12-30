import { invoke, supabase, supabaseUrl } from './supabase';

export const ACCEPT = 'application/pdf,image/jpeg,image/png';
const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};
const MAX_BYTES = 10 * 1024 * 1024;

export function fileProblem(file: File): string | null {
  if (!(file.type in EXTENSIONS)) return `${file.name} is not a PDF, JPG or PNG.`;
  if (file.size > MAX_BYTES) return `${file.name} is larger than 10 MB.`;
  return null;
}

/** Uploads into customer/shipment-or-general/type/id, the layout that the storage policies rely on. */
export async function uploadFile(file: File, customerId: string, shipmentId: string | null, type: string) {
  const problem = fileProblem(file);
  if (problem) throw new Error(problem);
  const id = crypto.randomUUID();
  const path = `${customerId}/${shipmentId ?? 'general'}/${type}/${id}.${EXTENSIONS[file.type]}`;
  const { error } = await supabase.storage.from('documents').upload(path, file, { contentType: file.type });
  if (error) throw new Error(`${file.name} could not be uploaded. Please try again.`);
  return { id, path };
}

/** Asks for a 60-second link, which is checked and logged on the server, and follows it. */
export async function downloadDocument(documentId: string) {
  const { url } = await invoke<{ url: string }>('get-document-url', { documentId });
  const signed = new URL(url);
  // Locally the server knows itself by a name that the browser cannot reach.
  window.location.assign(new URL(signed.pathname + signed.search, supabaseUrl));
}
