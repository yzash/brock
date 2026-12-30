import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { localStack, root } from '../../scripts/env.mjs';
import { startMockServices } from './mock-services.ts';
import { serve } from './serve.ts';

export const SITE = 'http://127.0.0.1:4321';
export const PORTAL = 'http://127.0.0.1:5173';

/** Builds both apps against the local stack, then serves them until the tests are done. */
export default async function setup() {
  const stack = localStack();
  const run = promisify(execFile);
  const build = (name: string, env: Record<string, string>) =>
    run('pnpm', ['--filter', name, 'build'], { cwd: root, env: { ...process.env, ...env } });
  await Promise.all([
    build('@bri/portal', {
      VITE_SUPABASE_URL: stack.API_URL!,
      VITE_SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY!,
      VITE_TURNSTILE_FRAME_URL: `${SITE}/verify/`,
      VITE_SENTRY_DSN: '',
    }),
    build('@bri/site', {
      SITE_ENV: '',
      PUBLIC_SUPABASE_URL: stack.API_URL!,
      PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY!,
      PUBLIC_PORTAL_URL: PORTAL,
    }),
  ]);
  const servers = await Promise.all([
    serve(join(root, 'apps/portal/dist'), 5173, true),
    serve(join(root, 'apps/site/dist'), 4321, false),
    startMockServices(),
  ]);
  return () => servers.forEach((server) => server.close());
}
