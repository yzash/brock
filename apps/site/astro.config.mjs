import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';
import { company } from '../../packages/brand/src/company.ts';
import { contentCheck } from './integrations/content.mjs';
import { securityHeaders } from './integrations/headers.mjs';

try {
  process.loadEnvFile();
} catch {
  // No .env file. The defaults below suit local work.
}
const { env } = process;
const production = env.SITE_ENV === 'production';

if (production) {
  for (const name of [
    'PUBLIC_SUPABASE_URL',
    'PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'PUBLIC_TURNSTILE_SITE_KEY',
  ]) {
    if (!env[name]) throw new Error(`${name} must be set for a production build`);
  }
}

export default defineConfig({
  site: company.siteUrl,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({ filter: (page) => !page.includes('/verify/') }),
    contentCheck({ production }),
    securityHeaders({
      supabaseUrl: env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321',
      portalUrl: env.PUBLIC_PORTAL_URL ?? company.portalUrl,
    }),
  ],
  // Keeps the space between words when a sentence is wrapped over two lines in the source.
  compressHTML: true,
  // Keeps every script and stylesheet in its own file, so the security policy needs no inline exceptions.
  build: { inlineStylesheets: 'never' },
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
  env: {
    schema: {
      SITE_ENV: envField.string({ context: 'server', access: 'public', optional: true }),
      PUBLIC_SUPABASE_URL: envField.string({
        context: 'client',
        access: 'public',
        default: 'http://127.0.0.1:54321',
      }),
      PUBLIC_SUPABASE_PUBLISHABLE_KEY: envField.string({ context: 'client', access: 'public', default: '' }),
      // Cloudflare's published test key, which always passes.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({
        context: 'client',
        access: 'public',
        default: '1x00000000000000000000AA',
      }),
      PUBLIC_PORTAL_URL: envField.string({ context: 'client', access: 'public', default: company.portalUrl }),
      PUBLIC_CF_ANALYTICS_TOKEN: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
});
