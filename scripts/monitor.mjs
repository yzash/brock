// Checks that the website, the portal and the database answer. Exits with an error if one does not,
// which makes GitHub email whoever watches the workflow. Asking the database a question also stops a
// Free plan project from being paused.
const { SITE_URL, PORTAL_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
const checks = [
  ['Website', SITE_URL, {}],
  ['Portal', PORTAL_URL, {}],
  [
    'Database',
    SUPABASE_URL && `${SUPABASE_URL}/rest/v1/rpc/health_check`,
    {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY ?? '', 'content-type': 'application/json' },
      body: '{}',
    },
  ],
];

async function answers(name, url, options) {
  if (!url) throw new Error('its address is not set');
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  if (name === 'Database') {
    if ((await response.json()) !== true) throw new Error('has no reference data');
  } else if (!response.headers.get('content-security-policy')) {
    throw new Error('is missing its security headers');
  }
}

for (const [name, url, options] of checks) {
  for (let attempt = 1; ; attempt++) {
    try {
      await answers(name, url, options);
      console.log(`${name}: working`);
      break;
    } catch (error) {
      if (attempt === 3) {
        console.error(`${name}: ${error.message}`);
        process.exitCode = 1;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}
