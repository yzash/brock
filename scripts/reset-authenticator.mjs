// Removes a person's authenticator, for when their phone is lost. They set up a new one at their next
// sign-in. Confirm who is asking by phone first: this removes the second lock on their account.
// SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/reset-authenticator.mjs name@company.com
import { createClient } from '@supabase/supabase-js';

const [email] = process.argv.slice(2);
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!email || !url || !key) {
  console.error(
    'Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/reset-authenticator.mjs <email>',
  );
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data: profile, error } = await supabase.from('profiles').select('id').eq('email', email).single();
if (error) throw error;
const { data, error: listError } = await supabase.auth.admin.mfa.listFactors({ userId: profile.id });
if (listError) throw listError;
for (const { id } of data.factors) {
  const { error: removeError } = await supabase.auth.admin.mfa.deleteFactor({ userId: profile.id, id });
  if (removeError) throw removeError;
}
console.log(`Removed ${data.factors.length} from ${email}`);
