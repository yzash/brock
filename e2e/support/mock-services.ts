import { createServer } from 'node:http';

export interface SentMail {
  to: string[];
  subject: string;
  text: string;
}
/** Stands in for Turnstile's check and for the mail provider. The local Edge Functions are pointed here. */
export function startMockServices() {
  const mail: SentMail[] = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      response.setHeader('content-type', 'application/json');
      if (request.url === '/mail') return response.end(JSON.stringify(mail));
      if (request.url === '/siteverify') {
        return response.end(JSON.stringify({ success: body.includes('test-token') }));
      }
      if (request.method === 'POST') {
        mail.push(JSON.parse(body) as SentMail);
        return response.end(JSON.stringify({ id: `mock-${mail.length}` }));
      }
      return response.end(JSON.stringify({ last_event: 'delivered' }));
    });
  });
  // All interfaces, because the Edge Functions call from inside a container.
  return new Promise<typeof server>((resolve, reject) => {
    server.once('error', reject);
    server.listen(8790, '0.0.0.0', () => resolve(server));
  });
}
