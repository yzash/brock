// Copies the private document files out of storage, or back into it.
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/files.mjs download <folder> [file listing what is already copied]
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/files.mjs upload <folder>
// Files are never changed once stored, so anything already copied is skipped.
import { createClient } from '@supabase/supabase-js';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';

const [action, folder, listing] = process.argv.slice(2);
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!['download', 'upload'].includes(action) || !folder || !url || !key) {
  console.error(
    'Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/files.mjs download|upload <folder>',
  );
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const bucket = supabase.storage.from('documents');
const TYPES = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.png': 'image/png' };
let copied = 0;

if (action === 'download') {
  const done = new Set(listing ? (await readFile(listing, 'utf8')).split('\n').filter(Boolean) : []);
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('documents')
      .select('storage_path')
      .order('id')
      .range(from, from + 999);
    if (error) throw error;
    for (const { storage_path: path } of data) {
      if (done.has(path)) continue;
      const file = await bucket.download(path);
      if (file.error) throw new Error(`${path}: ${file.error.message}`);
      await mkdir(dirname(join(folder, path)), { recursive: true });
      await writeFile(join(folder, path), Buffer.from(await file.data.arrayBuffer()));
      copied++;
    }
    if (data.length < 1000) break;
  }
} else {
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = join(entry.parentPath, entry.name);
    const { error } = await bucket.upload(relative(folder, full), await readFile(full), {
      contentType: TYPES[extname(full)],
      upsert: true,
    });
    if (error) throw new Error(`${full}: ${error.message}`);
    copied++;
  }
}
console.log(`${action === 'download' ? 'Downloaded' : 'Uploaded'} ${copied} files`);
