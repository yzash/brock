// Puts a small PDF behind each demo document so that downloads work. For local use and staging only.
// Local: node scripts/seed-demo-files.mjs
// Staging: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/seed-demo-files.mjs
import { createClient } from '@supabase/supabase-js';
import { localStack } from './env.mjs';

const local = process.env.SUPABASE_URL ? {} : localStack();
const url = process.env.SUPABASE_URL ?? local.API_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? local.SECRET_KEY;
const supabase = createClient(url, key, { auth: { persistSession: false } });

export function pdf(text) {
  const content = `BT /F1 24 Tf 72 720 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  return `${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
}

const { data, error } = await supabase
  .from('documents')
  .select('title, storage_path')
  .gte('id', '30000000-0000-4000-8000-000000000000')
  .lte('id', '30000000-0000-4000-8000-ffffffffffff');
if (error) throw error;
for (const document of data) {
  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(document.storage_path, pdf(`${document.title} (demo)`), {
      contentType: 'application/pdf',
      upsert: true,
    });
  if (uploadError) throw uploadError;
}
console.log(`Uploaded ${data.length} demo files`);
