import { withSupabase } from '@supabase/server';
import { z } from 'zod';
import {
  callerClient,
  clientIp,
  cors,
  databaseError,
  HttpError,
  readBody,
  respond,
} from '../_shared/http.ts';

const Body = z.object({ documentId: z.uuid() });
const LINK_SECONDS = 60;

export default {
  fetch: withSupabase({ auth: 'user', cors }, (req, ctx) =>
    respond(async () => {
      const { documentId } = await readBody(req, Body);
      // Read as the caller: if policy hides the row, there is no document as far as they are concerned.
      const { data: document, error } = await callerClient(req, ctx)
        .from('documents')
        .select('id, storage_path, file_name')
        .eq('id', documentId)
        .maybeSingle();
      if (error) throw databaseError(error);
      if (!document) throw new HttpError(404, 'Document not found');

      // Logged before the link exists, so there is never an unlogged link.
      const { error: logError } = await ctx.supabaseAdmin.from('document_access_log').insert({
        document_id: document.id,
        user_id: ctx.userClaims?.id,
        ip_address: clientIp(req),
      });
      if (logError) throw new Error(logError.message);

      const { data, error: signError } = await ctx.supabaseAdmin.storage
        .from('documents')
        .createSignedUrl(document.storage_path, LINK_SECONDS, { download: document.file_name });
      if (signError) throw signError;
      return { url: data.signedUrl };
    }),
  ),
};
