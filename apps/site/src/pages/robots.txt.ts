import { company } from '@bri/brand/company';
import type { APIRoute } from 'astro';
import { isProduction } from '../lib/products';

export const GET: APIRoute = () =>
  new Response(
    isProduction
      ? `User-agent: *\nAllow: /\nDisallow: /verify/\n\nSitemap: ${company.siteUrl}/sitemap-index.xml\n`
      : 'User-agent: *\nDisallow: /\n',
  );
