import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { AuthCard } from '@/components/auth-card';
import { Captcha, captchaEnabled } from '@/components/captcha';
import { SchemaForm } from '@/components/schema-form';
import { email } from '@/lib/schema';
import { homeFor, nextStep, refreshSession, sessionQuery } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ next: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (session) throw redirect({ to: nextStep(session) ?? homeFor(session) });
  },
  component: Login,
});

const Schema = z.object({ email, password: z.string().min(1, 'Enter your password') });

function Login() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  return (
    <AuthCard
      title={
        <>
          Sign in to <em>your shipments</em>
        </>
      }
    >
      <SchemaForm
        schema={Schema}
        defaults={{}}
        fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'username', wide: true },
          {
            name: 'password',
            label: 'Password',
            type: 'password',
            autoComplete: 'current-password',
            wide: true,
          },
        ]}
        submitLabel="Sign in"
        onSubmit={async (values) => {
          if (captchaEnabled && !token) throw new Error('Please wait for the security check to finish.');
          const { error } = await supabase.auth.signInWithPassword({
            ...values,
            options: token ? { captchaToken: token } : undefined,
          });
          if (error) {
            setAttempt(attempt + 1);
            throw new Error(signInMessage(error.code, error.status));
          }
          const session = await refreshSession(client);
          if (!session) {
            throw new Error(
              'This account has been switched off. Please contact the office if this is a mistake.',
            );
          }
          // Only ever a path on this site.
          const path = next && /^\/(?![/\\])/.test(next) ? next : homeFor(session);
          await navigate({ to: nextStep(session) ?? path, search: nextStep(session) ? { next } : undefined });
        }}
        footer={
          <Link to="/forgot-password" className="link px-2 py-2.5">
            Forgot password
          </Link>
        }
      >
        <Captcha onToken={setToken} attempt={attempt} />
      </SchemaForm>
      <p className="mt-6 text-sm text-slate">
        Accounts are opened by our office. If you do not have one, please ask your contact there.
      </p>
    </AuthCard>
  );
}

function signInMessage(code: string | undefined, status: number | undefined): string {
  if (code === 'invalid_credentials') return 'The email or password is not right.';
  if (code === 'captcha_failed') return 'The security check did not pass. Please try again.';
  if (code === 'email_not_confirmed') return 'Please open the link in your invite email first.';
  if (status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
  return 'We could not sign you in. Check your connection and try again.';
}
