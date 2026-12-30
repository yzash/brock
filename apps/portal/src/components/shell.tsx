import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { type LucideIcon, LogOut, Menu } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { company } from '@bri/brand/company';
import { supabase } from '@/lib/supabase';
import { Mark } from './mark';
import { cn, IconButton, Modal } from './ui';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /** Shown in the bar at the bottom of a phone, under this shorter name. */
  bar?: string;
}

/** The frame around every signed-in page: a side menu on wide screens, a bottom bar on a phone. */
export function Shell({
  items,
  who,
  banner,
  children,
}: {
  items: NavItem[];
  who: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const isActive = (to: string) => (to === '/' || to === '/admin' ? path === to : path.startsWith(to));
  const bar = items.filter((item) => item.bar);

  const list = (
    <ul className="space-y-0.5">
      {items.map(({ to, label, icon: Icon, badge }) => (
        <li key={to}>
          <Link
            to={to}
            onClick={() => setOpen(false)}
            aria-current={isActive(to) ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-input px-3 text-[15px] hover:bg-hairline/60',
              isActive(to) && 'bg-tide-tint font-medium text-tide-deep hover:bg-tide-tint',
            )}
          >
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <Count value={badge} />
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-basalt focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-hairline bg-white p-4 lg:flex">
        <Brand />
        <nav aria-label="Main" className="flex-1">
          {list}
        </nav>
        <Account who={who} />
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-hairline bg-white px-4 py-2 lg:hidden">
          <Brand />
          <IconButton label="Open the menu" onClick={() => setOpen(true)}>
            <Menu className="size-6" />
          </IconButton>
        </header>
        {banner}
        <main id="main" className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
          {children}
        </main>
      </div>
      <nav
        aria-label="Shortcuts"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-hairline bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {bar.map(({ to, bar: short, icon: Icon, badge }) => (
          <Link
            key={to}
            to={to}
            aria-current={isActive(to) ? 'page' : undefined}
            className={cn(
              'relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs',
              isActive(to) ? 'font-medium text-tide-deep' : 'text-slate',
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {short}
            <span className="absolute top-1.5 left-1/2 ml-2">
              <Count value={badge} />
            </span>
          </Link>
        ))}
      </nav>
      {open && (
        <Modal title="Menu" onClose={() => setOpen(false)}>
          <nav aria-label="Main">{list}</nav>
          <div className="mt-4 border-t border-hairline pt-4">
            <Account who={who} />
          </div>
        </Modal>
      )}
    </div>
  );
}

const Count = ({ value }: { value?: number }) =>
  value ? (
    <span className="rounded-full bg-tide px-2 py-0.5 text-xs font-medium text-white">
      {value > 99 ? '99+' : value}
    </span>
  ) : null;

const Brand = () => (
  <Link to="/" className="flex min-h-11 items-center gap-2.5 px-2 font-medium">
    <Mark className="h-7" />
    {company.name}
  </Link>
);

function Account({ who }: { who: ReactNode }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-2 pl-2">
      <div className="min-w-0 flex-1 text-sm break-words">{who}</div>
      <IconButton
        label="Sign out"
        onClick={async () => {
          await supabase.auth.signOut({ scope: 'local' });
          client.clear();
          await navigate({ to: '/login' });
        }}
      >
        <LogOut className="size-5" />
      </IconButton>
    </div>
  );
}
