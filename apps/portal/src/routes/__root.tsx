import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';
import { company } from '@bri/brand/company';
import { buttonClass, Problem } from '@/components/ui';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: () => (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="font-display text-5xl">Page not found</h1>
      <p className="mt-3 mb-6 text-slate">The link may be old, or the page may have moved.</p>
      <Link to="/" className={buttonClass()}>
        Go to the start page
      </Link>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="mx-auto max-w-md space-y-4 px-5 py-24">
      <Problem error={error} />
      <button type="button" className={buttonClass()} onClick={reset}>
        Try again
      </button>
    </div>
  ),
});

function Root() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  useEffect(() => {
    const page = path.split('/').find((part) => part && part !== 'admin');
    const name = page ? page.replaceAll('-', ' ') : path === '/admin' ? 'overview' : 'dashboard';
    document.title = `${name.charAt(0).toUpperCase()}${name.slice(1)} | ${company.name}`;
  }, [path]);
  return <Outlet />;
}
