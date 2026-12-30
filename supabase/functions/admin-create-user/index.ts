import { withSupabase } from '@supabase/server';
import { z } from 'zod';
import { cors, databaseError, HttpError, readBody, respond } from '../_shared/http.ts';

const Method = z.enum(['invite', 'temporary_password']);
const Body = z.union([
  z.object({
    email: z.email().max(254),
    fullName: z.string().trim().min(1).max(120),
    phone: z.string().trim().max(30).nullish(),
    role: z.enum(['owner', 'operations', 'accounts', 'customer']),
    customerId: z.uuid().nullish(),
    method: Method,
  }),
  /** For someone who already has an account: send the invite again, or issue a temporary password. */
  z.object({ userId: z.uuid(), method: Method }),
]);

/** 16 characters without look-alikes, so it can be read out over the phone. About 91 bits. */
function temporaryPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const limit = 256 - (256 % alphabet.length);
  let result = '';
  while (result.length < 16) {
    for (const byte of crypto.getRandomValues(new Uint8Array(32))) {
      if (byte < limit && result.length < 16) result += alphabet[byte % alphabet.length];
    }
  }
  return result;
}

export default {
  fetch: withSupabase({ auth: 'user', cors }, (req, ctx) =>
    respond(async () => {
      const body = await readBody(req, Body);
      const admin = ctx.supabaseAdmin;
      const existing = 'userId' in body;

      let target: { email: string; role: string };
      if (existing) {
        // Read as the caller, so someone they cannot see cannot be targeted.
        const { data, error } = await ctx.supabase
          .from('profiles')
          .select('email, role')
          .eq('id', body.userId)
          .maybeSingle();
        if (error) throw databaseError(error);
        if (!data) throw new HttpError(404, 'User not found');
        target = data;
      } else {
        if ((body.role === 'customer') !== Boolean(body.customerId)) {
          throw new HttpError(400, 'Choose a customer for a customer user, and none for staff');
        }
        target = { email: body.email.toLowerCase(), role: body.role };
      }

      const { data: allowed, error: roleError } = await ctx.supabase.rpc('can_manage_role', {
        p_role: target.role,
      });
      if (roleError) throw databaseError(roleError);
      if (!allowed) throw new HttpError(403, 'You do not have permission to do this');

      const password = body.method === 'temporary_password' ? temporaryPassword() : undefined;

      if (existing) {
        if (password) {
          const { error } = await admin.auth.admin.updateUserById(body.userId, {
            password,
            email_confirm: true,
          });
          if (error) throw error;
          const { error: flagError } = await ctx.supabase.rpc('require_password_change', {
            p_user_id: body.userId,
          });
          if (flagError) throw databaseError(flagError);
        } else {
          const { error } = await admin.auth.admin.inviteUserByEmail(target.email);
          if (error?.code === 'email_exists') {
            throw new HttpError(
              409,
              'This person has already accepted an invite. They can use "Forgot password" on the sign-in page.',
            );
          }
          if (error) throw error;
        }
      } else {
        const { data, error } = password
          ? await admin.auth.admin.createUser({ email: target.email, password, email_confirm: true })
          : await admin.auth.admin.inviteUserByEmail(target.email);
        if (error?.code === 'email_exists') {
          throw new HttpError(409, 'There is already an account with this email address');
        }
        if (error || !data.user) throw error ?? new Error('No user returned');
        const { error: profileError } = await ctx.supabase.rpc('create_profile', {
          p_user_id: data.user.id,
          p_full_name: body.fullName,
          p_phone: body.phone ?? null,
          p_role: body.role,
          p_customer_id: body.customerId ?? null,
        });
        if (profileError) {
          // Leave no login behind without a profile.
          await admin.auth.admin.deleteUser(data.user.id);
          throw databaseError(profileError);
        }
      }

      if (!password) {
        // Supabase Auth sends the message itself. This row only makes it show in the notification log.
        await admin.from('email_outbox').insert({
          to_email: target.email,
          event: 'account_invite',
          title: 'Account invite',
          status: 'sent',
          sent_at: new Date().toISOString(),
        });
      }
      return { temporaryPassword: password ?? null };
    }),
  ),
};
