import { company } from './company.ts';

export interface OutboxRow {
  event: string;
  title: string;
  body: string;
  link: string | null;
}
export interface Template {
  event: string;
  subject: string;
  intro: string;
}
export interface Email {
  subject: string;
  html: string;
  text: string;
}

const FOOTER = `${company.name} never announces a change of bank details by email. If a message asks you to pay into a new account, call us on ${company.phones[0].display} before you pay.`;

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}

/** One message for one or more events. Several events on one shipment use the "combined" template. */
export function renderEmail(
  rows: OutboxRow[],
  templates: Template[],
  reference: string | null,
  portalUrl: string,
): Email {
  const first = rows[0];
  if (!first) throw new Error('An email needs at least one event');
  const event = rows.length > 1 ? 'combined' : first.event;
  const template = templates.find((t) => t.event === event) ?? { event, subject: '{{title}}', intro: '' };
  const values = { title: first.title, reference: reference ?? '', count: String(rows.length) };
  // A line break in a subject could smuggle in extra headers.
  const subject = fill(template.subject, values)
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 200);
  const intro = fill(template.intro, values);
  const link = first.link ? portalUrl + first.link : null;
  const showTitle = rows.length > 1 || subject !== first.title;

  const text = [
    intro,
    ...rows.map((row) => [showTitle ? row.title : '', row.body].filter(Boolean).join('\n')),
    link ? `Open the portal: ${link}` : '',
    `${company.name}\n${company.email}\n${FOOTER}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const items = rows
    .map((row) => {
      const title = showTitle ? `<strong>${escapeHtml(row.title)}</strong>` : '';
      const body = escapeHtml(row.body).replaceAll('\n', '<br>');
      return title || body
        ? `<p style="margin:0 0 14px">${[title, body].filter(Boolean).join('<br>')}</p>`
        : '';
    })
    .join('');
  const button = link
    ? `<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#15171a;color:#ffffff;padding:12px 22px;border-radius:999px;text-decoration:none">Open in the portal</a></p>`
    : '';
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#fbfaf7;color:#15171a;font:16px/1.5 Arial,sans-serif"><div style="max-width:560px;margin:0 auto;padding:32px 20px"><p style="font:24px Georgia,serif;margin:0 0 24px">${escapeHtml(company.name)}</p><p style="margin:0 0 18px">${escapeHtml(intro)}</p>${items}${button}<p style="border-top:1px solid #e7e4dd;padding-top:16px;font-size:13px;color:#5b6068">${escapeHtml(FOOTER)}</p></div></body></html>`;
  return { subject, html, text };
}
