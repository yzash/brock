import { withSupabase } from '@supabase/server';
import { z } from 'zod';
import { cors, databaseError, readBody, respond } from '../_shared/http.ts';

const Body = z.object({ userId: z.uuid(), active: z.boolean() });

export default {
  fetch: withSupabase({ auth: 'user', cors }, (req, ctx) =>
    respond(async () => {
      const { userId, active } = await readBody(req, Body);
      // Checks the caller's rights, flips the flag every policy reads, and deletes the user's sessions.
      const { error } = await ctx.supabase.rpc('set_user_active', { p_user_id: userId, p_active: active });
      if (error) throw databaseError(error);
      // Also stop new sign-ins at the login server.
      const { error: banError } = await ctx.supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: active ? 'none' : '876000h',
      });
      if (banError) throw banError;
      return { ok: true };
    }),
  ),
};
