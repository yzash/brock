import { createContextClient } from '@supabase/server/core';
import type { SupabaseContext } from '@supabase/server';
import type { z } from 'zod';

/** An error whose message is safe to show to the person using the site. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function readBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const body = await req.json().catch(() => null);
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue ? `${issue.path.join('.')}: ${issue.message}` : 'Invalid request');
  }
  return result.data;
}

/** Turns thrown errors into JSON responses and keeps unexpected details in the log only. */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await run());
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

/** Errors raised by our own database functions carry readable messages. Others do not. */
export function databaseError(error: { code?: string; message: string }): HttpError | Error {
  if (error.code === '42501') return new HttpError(403, error.message);
  if (error.code === 'P0001') return new HttpError(400, error.message);
  return new Error(`${error.code}: ${error.message}`);
}

/**
 * A client that acts as the caller and passes on the customer preview header, so that the database
 * applies the same rules here as it does to the portal itself.
 */
export function callerClient(req: Request, ctx: SupabaseContext) {
  const preview = req.headers.get('x-customer-preview');
  if (!preview) return ctx.supabase;
  return createContextClient({
    auth: { token: req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? null },
    supabaseOptions: { global: { headers: { 'x-customer-preview': preview } } },
  });
}

/**
 * Cloudflare, which fronts Supabase, sets cf-connecting-ip itself. x-forwarded-for can be started by the
 * caller, so it is only the fallback for local work.
 */
export function clientIp(req: Request): string | null {
  const ip =
    req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return ip && /^[0-9a-f.:]+$/i.test(ip) ? ip : null;
}

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-customer-preview',
};
