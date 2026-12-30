import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Writes Cloudflare's _headers file. No third-party script may run on this origin. */
function securityHeaders(env: Record<string, string>): Plugin {
  const origin = (url: string | undefined) => (url ? new URL(url).origin : '');
  return {
    name: 'security-headers',
    apply: 'build',
    generateBundle() {
      const connect = ["'self'", origin(env.VITE_SUPABASE_URL), origin(env.VITE_SENTRY_DSN)];
      const policy = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        `connect-src ${connect.filter(Boolean).join(' ')}`,
        `frame-src ${origin(env.VITE_TURNSTILE_FRAME_URL) || "'none'"}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; ');
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: `/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  if (mode === 'production' && !env.VITE_SUPABASE_URL) throw new Error('VITE_SUPABASE_URL must be set');
  return {
    plugins: [
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      tailwindcss(),
      securityHeaders(env),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { assetsInlineLimit: 0 },
    server: { port: 5173, strictPort: true, host: '127.0.0.1' },
    preview: { port: 5173, strictPort: true, host: '127.0.0.1' },
  };
});
