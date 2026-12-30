import { writeFileSync } from 'node:fs';

/** Writes Cloudflare's _headers file. The only page another site may frame is /verify/, and only by the portal. */
export function securityHeaders({ supabaseUrl, portalUrl }) {
  const policy = (extra) =>
    Object.entries({
      'default-src': "'self'",
      'script-src': "'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
      'style-src': "'self'",
      'img-src': "'self' data:",
      'font-src': "'self'",
      'connect-src': `'self' https://cloudflareinsights.com ${supabaseUrl}`,
      'frame-src': 'https://challenges.cloudflare.com https://www.openstreetmap.org',
      'object-src': "'none'",
      'base-uri': "'none'",
      'form-action': "'self'",
      'frame-ancestors': "'none'",
      ...extra,
    })
      .map(([name, value]) => `${name} ${value}`)
      .join('; ');
  return {
    name: 'security-headers',
    hooks: {
      'astro:build:done': ({ dir }) => {
        writeFileSync(
          new URL('_headers', dir),
          `/*
  Content-Security-Policy: ${policy({})}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
/verify/*
  ! Content-Security-Policy
  ! X-Frame-Options
  Content-Security-Policy: ${policy({ 'frame-ancestors': portalUrl })}
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`,
        );
      },
    },
  };
}
