import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getPreview } from './preview';

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;

/**
 * While staff preview a customer, every data request carries the preview id. The database then applies
 * that customer's own policies, so the preview cannot show more or less than the customer sees.
 */
const previewFetch: typeof fetch = (input, init) => {
  const preview = getPreview();
  const url = input instanceof Request ? input.url : String(input);
  if (!preview || !/\/(rest|functions)\/v1\//.test(url)) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.set('x-customer-preview', preview.id);
  return fetch(input, { ...init, headers });
};

export const supabase = createClient<Database>(
  supabaseUrl,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
  { auth: { detectSessionInUrl: false }, global: { fetch: previewFetch } },
);

type Public = Database['public'];
export type Row<T extends keyof Public['Tables']> = Public['Tables'][T]['Row'];
export type Insert<T extends keyof Public['Tables']> = Public['Tables'][T]['Insert'];
export type Enum<T extends keyof Public['Enums']> = Public['Enums'][T];

interface Result<T> {
  data: T;
  error: { message: string; code?: string } | null;
}

/** Unwraps a Supabase response, throwing an error with a message fit for the screen. */
export async function ok<R extends Result<unknown>>(
  request: PromiseLike<R>,
): Promise<NonNullable<R['data']>> {
  const { data, error } = await request;
  if (error) throw new Error(readable(error));
  return data as NonNullable<R['data']>;
}

/** As `ok`, for a page of rows with its total. */
export async function okPage<T>(
  request: PromiseLike<Result<T[] | null> & { count: number | null }>,
): Promise<{ rows: T[]; count: number }> {
  const { data, error, count } = await request;
  if (error) throw new Error(readable(error));
  return { rows: data ?? [], count: count ?? 0 };
}

function readable({ message, code }: { message: string; code?: string }): string {
  // P0001 is raised by our own functions, with a sentence written for people.
  if (code === 'P0001') return message;
  if (code === '42501') return 'You do not have permission to do this.';
  if (code === '23505') return 'This has already been entered.';
  if (code === '23514') return 'One of the values is not allowed. Please check the form.';
  if (/fetch/i.test(message)) return 'No connection. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}

/** Calls an Edge Function and surfaces the message it returns. */
export async function invoke<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const response = (error as { context?: unknown }).context;
    const details =
      response instanceof Response
        ? ((await response.json().catch(() => null)) as { error?: string } | null)
        : null;
    throw new Error(details?.error ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}
