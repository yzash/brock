import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { AuthCard } from '@/components/auth-card';
import { Captcha, captchaEnabled } from '@/components/captcha';
import { SchemaForm } from '@/components/schema-form';
import { email } from '@/lib/schema';
import { supabase } from '@/lib/supabase';

export const Route = createFileRoute('/forgot-password')({ component: ForgotPassword });

function ForgotPassword() {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState(false);
  return (
    <AuthCard
      title="Forgot password"
      intro={
        sent
          ? 'If there is an account with that address, a link is on its way. It works for 24 hours. Please check your spam folder too.'
          : 'Enter your email and we will send a link to choose a new password.'
      }
    >
      {!sent && (
        <SchemaForm
          schema={z.object({ email })}
          defaults={{}}
          fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'username', wide: true }]}
          submitLabel="Send the link"
          onSubmit={async (values) => {
            if (captchaEnabled && !token) throw new Error('Please wait for the security check to finish.');
            const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
              captchaToken: token ?? undefined,
            });
            if (error) {
              setAttempt(attempt + 1);
              throw new Error(
                error.status === 429
                  ? 'A link was requested a moment ago. Please wait a minute and try again.'
                  : 'The link could not be sent. Please try again.',
              );
            }
            setSent(true);
          }}
        >
          <Captcha onToken={setToken} attempt={attempt} />
        </SchemaForm>
      )}
      <p className="mt-6">
        <Link to="/login" className="link">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
