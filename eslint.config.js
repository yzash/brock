import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist',
      '**/.astro',
      '**/.wrangler',
      '**/*.gen.ts',
      '**/database.types.ts',
      'supabase/.temp',
      '**/test-results',
      '**/playwright-report',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node, Deno: 'readonly' } } },
  { files: ['apps/portal/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  // TypeScript already reports names that do not exist, and knows Astro's own types.
  { files: ['**/*.astro'], rules: { 'no-undef': 'off' } },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
);
