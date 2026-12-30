import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { AuthCard } from '@/components/auth-card';
import { PasswordForm } from '@/features/password-form';
import { homeFor, nextStep, refreshSession, sessionQuery } from '@/lib/session';

export const Route = createFileRoute('/set-password')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (!session) throw redirect({ to: '/login' });
    if (nextStep(session) === '/authenticator' && session.enrolled) {
      throw redirect({ to: '/authenticator', search: { next: '/set-password' } });
    }
  },
  component: SetPassword,
});

function SetPassword() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return (
    <AuthCard title="Choose your password" intro="Only you will know it. Our staff cannot see it.">
      <PasswordForm
        onDone={async () => {
          const session = await refreshSession(client);
          await navigate({ to: session ? (nextStep(session) ?? homeFor(session)) : '/login', replace: true });
        }}
      />
    </AuthCard>
  );
}
