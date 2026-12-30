// Creates the first Owner account, or another one if everyone is locked out. The person receives an
// invite email and sets their own password and authenticator.
// SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/create-owner.mjs name@company.com "Full Name"
import { createClient } from '@supabase/supabase-js';

const [email, fullName] = process.argv.slice(2);
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!email || !fullName || !url || !key) {
  console.error(
    'Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/create-owner.mjs <email> "<full name>"',
  );
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.admin.inviteUserByEmail(email);
if (error) throw error;
const { error: profileError } = await supabase
  .from('profiles')
  .insert({ id: data.user.id, email: data.user.email, full_name: fullName, role: 'owner' });
if (profileError) {
  await supabase.auth.admin.deleteUser(data.user.id);
  throw profileError;
}
console.log(`Invite sent to ${email}`);
