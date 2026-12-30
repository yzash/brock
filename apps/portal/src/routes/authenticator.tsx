import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { company } from '@bri/brand/company';
import { AuthCard } from '@/components/auth-card';
import { SchemaForm } from '@/components/schema-form';
import { Button, Loading, Problem } from '@/components/ui';
import { homeFor, nextStep, refreshSession, sessionQuery } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export const Route = createFileRoute('/authenticator')({
  validateSearch: z.object({ next: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (!session) throw redirect({ to: '/login' });
    if (session.verified) throw redirect({ to: homeFor(session) });
    return { enrolled: session.enrolled };
  },
  component: Authenticator,
});

const Schema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'Enter the 6 digits')),
});

async function factor(enrolled: boolean) {
  const { data } = await supabase.auth.mfa.listFactors();
  if (enrolled) return { id: data!.totp[0]!.id, totp: null };
  // A set-up that was started and left cannot show its code again, so it is replaced.
  for (const stale of data?.all.filter((item) => item.status === 'unverified') ?? []) {
    await supabase.auth.mfa.unenroll({ factorId: stale.id });
  }
  const { data: created, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: company.name,
  });
  if (error) throw new Error('The authenticator could not be set up. Please reload the page.');
  return { id: created.id, totp: created.totp };
}

function Authenticator() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const { enrolled } = Route.useRouteContext();
  const { data, error, isPending } = useQuery({
    queryKey: ['authenticator'],
    queryFn: () => factor(enrolled),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  return (
    <AuthCard
      title={enrolled ? 'Enter your code' : 'Set up your authenticator'}
      intro={
        enrolled
          ? 'Open your authenticator app and enter the 6 digits it shows.'
          : 'Staff accounts need a second step. Scan this with an authenticator app such as Google Authenticator or Microsoft Authenticator, then enter the 6 digits it shows.'
      }
    >
      {isPending && <Loading />}
      <Problem error={error} />
      {data && (
        <>
          {data.totp && (
            <div className="mb-6">
              <img src={data.totp.qr_code} alt="Code to scan" width={200} height={200} className="mx-auto" />
              <p className="mt-3 text-sm text-slate">
                If you cannot scan it, type this key into the app:{' '}
                <span className="font-mono break-all text-basalt">{data.totp.secret}</span>
              </p>
            </div>
          )}
          <SchemaForm
            schema={Schema}
            defaults={{}}
            fields={[{ name: 'code', label: '6-digit code', autoComplete: 'one-time-code', wide: true }]}
            submitLabel="Continue"
            onSubmit={async ({ code }) => {
              const { error: refused } = await supabase.auth.mfa.challengeAndVerify({
                factorId: data.id,
                code,
              });
              if (refused) throw new Error('That code did not work. Wait for the next one and try again.');
              const session = await refreshSession(client);
              if (!session) return navigate({ to: '/login' });
              const path = next && /^\/(?![/\\])/.test(next) ? next : homeFor(session);
              return navigate({ to: nextStep(session) ?? path, replace: true });
            }}
            footer={
              <Button
                variant="quiet"
                onClick={async () => {
                  await supabase.auth.signOut({ scope: 'local' });
                  client.clear();
                  await navigate({ to: '/login' });
                }}
              >
                Sign out
              </Button>
            }
          />
          {enrolled && (
            <p className="mt-6 text-sm text-slate">
              Lost your phone? An Owner can ask for your authenticator to be reset. The steps are in the
              runbook.
            </p>
          )}
        </>
      )}
    </AuthCard>
  );
}
