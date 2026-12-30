import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));

/** Address and keys of the local stack, straight from the CLI so that they are written down nowhere. */
export function localStack() {
  const output = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return Object.fromEntries([...output.matchAll(/^(\w+)="(.*)"$/gm)].map(([, key, value]) => [key, value]));
}
