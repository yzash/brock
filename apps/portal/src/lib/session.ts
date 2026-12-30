import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { createContext, use } from 'react';
import { getPreview } from './preview';
import { ok, type Row, supabase } from './supabase';

export interface Session {
  profile: Row<'profiles'>;
  /** True once this sign-in has passed the authenticator step. */
  verified: boolean;
  /** True when an authenticator has been set up. */
  enrolled: boolean;
}

export const sessionQuery = queryOptions({
  queryKey: ['session'],
  // Checked often so that a deactivated user is signed out while the page is still open.
  staleTime: 30_000,
  refetchInterval: 60_000,
  queryFn: async (): Promise<Session | null> => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    const profile = await ok(
      supabase.from('profiles').select('*').eq('id', data.session.user.id).maybeSingle(),
    );
    if (!profile?.is_active) {
      await supabase.auth.signOut({ scope: 'local' });
      return null;
    }
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return { profile, verified: level?.currentLevel === 'aal2', enrolled: level?.nextLevel === 'aal2' };
  },
});

/** Where someone has to go before they can use the portal, or null when nothing is outstanding. */
export function nextStep(session: Session | null): '/login' | '/authenticator' | '/set-password' | null {
  if (!session) return '/login';
  const staff = session.profile.role !== 'customer';
  // An enrolled authenticator is asked for first: a password cannot be changed without it.
  if (staff && session.enrolled && !session.verified) return '/authenticator';
  if (session.profile.must_change_password) return '/set-password';
  if (staff && !session.verified) return '/authenticator';
  return null;
}

export const homeFor = (session: Session) => (session.profile.role === 'customer' ? '/' : '/admin');

export async function refreshSession(client: QueryClient): Promise<Session | null> {
  await client.invalidateQueries({ queryKey: sessionQuery.queryKey });
  return client.fetchQuery({ ...sessionQuery, staleTime: 0 });
}

/** Provided by the signed-in layouts, which send people to the sign-in page when a session ends. */
export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session & { readOnly: boolean; can: (...roles: string[]) => boolean } {
  const session = use(SessionContext);
  if (!session) throw new Error('Not signed in');
  const readOnly = getPreview() !== null;
  return { ...session, readOnly, can: (...roles) => !readOnly && roles.includes(session.profile.role) };
}
