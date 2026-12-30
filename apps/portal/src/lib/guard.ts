import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import { nextStep, sessionQuery } from './session';

/** Lets a fully signed-in user through and sends anyone else to the step they still have to finish. */
export async function requireSession(client: QueryClient, href: string) {
  const session = await client.fetchQuery(sessionQuery);
  const step = nextStep(session);
  if (!session || step) {
    throw redirect({ to: step ?? '/login', search: step === '/set-password' ? undefined : { next: href } });
  }
  return session;
}
