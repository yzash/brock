import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { AuthCard } from '@/components/auth-card';
import { Button, Problem } from '@/components/ui';
import { refreshSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export const Route = createFileRoute('/auth/confirm')({
  validateSearch: z.object({
    token_hash: z.coerce.string().catch(''),
    type: z.enum(['invite', 'recovery']).catch('recovery'),
  }),
  component: Confirm,
});

/** The link works once. It is used on a button press, because mail scanners open links by themselves. */
function Confirm() {
  const { token_hash, type } = Route.useSearch();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  async function open() {
    setBusy(true);
    const { error: refused } = await supabase.auth.verifyOtp({ token_hash, type });
    const session = refused ? null : await refreshSession(client);
    if (session) return navigate({ to: '/set-password', replace: true });
    setBusy(false);
    setError(
      new Error(
        refused
          ? 'This link has expired or has already been used.'
          : 'This account has been switched off. Please contact the office if this is a mistake.',
      ),
    );
  }
  return (
    <AuthCard
      title={type === 'invite' ? 'Welcome' : 'Choose a new password'}
      intro={
        type === 'invite'
          ? 'Your account is ready. Continue to choose a password.'
          : 'Continue to set a new password for your account.'
      }
    >
      {error ? (
        <div className="space-y-4">
          <Problem error={error} />
          <Link to="/forgot-password" className="link">
            Get a new link
          </Link>
        </div>
      ) : (
        <Button busy={busy} onClick={() => void open()}>
          Continue
        </Button>
      )}
    </AuthCard>
  );
}
