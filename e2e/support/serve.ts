import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
};

type Rule = { pattern: RegExp; set: [string, string][]; remove: string[] };

/** Reads the part of Cloudflare's _headers format that the two apps use. */
function readHeaders(directory: string): Rule[] {
  const rules: Rule[] = [];
  for (const line of readFileSync(join(directory, '_headers'), 'utf8').split('\n')) {
    if (line.startsWith('/')) {
      rules.push({ pattern: new RegExp(`^${line.trim().replaceAll('*', '.*')}$`), set: [], remove: [] });
    } else if (line.trim().startsWith('!')) {
      rules.at(-1)!.remove.push(line.trim().slice(1).trim());
    } else if (line.includes(':')) {
      const at = line.indexOf(':');
      rules.at(-1)!.set.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
    }
  }
  return rules;
}

/** Serves a build the way Cloudflare does: its _headers file, compression, and one page for every route if asked. */
export function serve(directory: string, port: number, singlePage: boolean) {
  const rules = readHeaders(directory);
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname);
    let file = join(directory, normalize(path));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    let status = 200;
    if (!existsSync(file)) {
      file = join(directory, singlePage ? 'index.html' : '404.html');
      status = singlePage ? 200 : 404;
    }
    const headers = new Map<string, string>([
      ['content-type', TYPES[extname(file)] ?? 'application/octet-stream'],
    ]);
    for (const rule of rules.filter(({ pattern }) => pattern.test(path))) {
      rule.remove.forEach((name) => headers.delete(name.toLowerCase()));
      rule.set.forEach(([name, value]) => headers.set(name.toLowerCase(), value));
    }
    let body = readFileSync(file);
    if (/text|xml/.test(headers.get('content-type')!)) {
      body = gzipSync(body);
      headers.set('content-encoding', 'gzip');
    }
    response.writeHead(status, Object.fromEntries(headers)).end(body);
  });
  return new Promise<typeof server>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
