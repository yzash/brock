import { withSupabase } from '@supabase/server';
import { z } from 'zod';
import { company } from '../_shared/company.ts';
import { clientIp, cors, HttpError, readBody, respond } from '../_shared/http.ts';

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullish();

const Enquiry = z.object({
  name: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(200),
  country: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  phone: optional(40),
  products: z.array(z.string().trim().min(1).max(120)).max(40),
  quantity: z.number().positive().max(100_000_000).nullish(),
  quantity_unit: optional(20),
  destination_port: optional(120),
  message: optional(4000),
  turnstileToken: z.string().min(1, 'Please complete the check that you are human'),
  /** Honeypot. People never see this field, so anything in it came from a bot. */
  website: z.string().optional(),
});

async function verifyTurnstile(token: string, ip: string | null) {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) throw new Error('TURNSTILE_SECRET_KEY is not set');
  const url =
    Deno.env.get('TURNSTILE_VERIFY_URL') ?? 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, response: token, ...(ip && { remoteip: ip }) }),
  });
  const result = (await response.json()) as { success: boolean };
  if (!result.success) {
    throw new HttpError(403, 'The check that you are human did not pass. Please try again.');
  }
}

export default {
  fetch: withSupabase({ auth: 'none', cors }, (req, ctx) =>
    respond(async () => {
      const { turnstileToken, website, ...enquiry } = await readBody(req, Enquiry);
      if (website) return { ok: true };
      const ip = clientIp(req);
      await verifyTurnstile(turnstileToken, ip);
      const { error } = await ctx.supabaseAdmin.rpc('record_enquiry', {
        p_enquiry: enquiry,
        p_ip: ip,
        p_office_email: Deno.env.get('OFFICE_EMAIL') ?? company.email,
      });
      if (error?.code === 'P0429') {
        throw new HttpError(429, `Too many enquiries from this address. Please email ${company.email}.`);
      }
      if (error) throw new Error(error.message);
      return { ok: true };
    }),
  ),
};
