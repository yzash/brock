import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Navigate, Outlet, redirect } from '@tanstack/react-router';
import {
  Bell,
  Building2,
  CircleUser,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Package,
  ReceiptText,
  Settings,
} from 'lucide-react';
import { type NavItem, Shell } from '@/components/shell';
import { countOf, unreadQuery } from '@/features/queries';
import { roleLabel } from '@/lib/format';
import { requireSession } from '@/lib/guard';
import { getPreview, setPreview } from '@/lib/preview';
import { SessionContext, sessionQuery } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export const Route = createFileRoute('/admin')({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSession(context.queryClient, location.href);
    if (session.profile.role === 'customer') throw redirect({ to: '/' });
    if (getPreview()) {
      // Leaving the customer's view by any route ends the preview.
      setPreview(null);
      context.queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
    }
  },
  component: AdminLayout,
});

function AdminLayout() {
  const { data: session } = useQuery(sessionQuery);
  const { data: unread } = useQuery(unreadQuery);
  const { data: open } = useQuery({
    queryKey: ['open-tickets'],
    refetchInterval: 60_000,
    queryFn: () =>
      countOf(supabase.from('tickets').select('id', { count: 'exact', head: true }).eq('status', 'open')),
  });
  if (!session) return <Navigate to="/login" />;
  const { role, full_name } = session.profile;

  const items: NavItem[] = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, bar: 'Overview' },
    { to: '/admin/shipments', label: 'Shipments', icon: Package, bar: 'Shipments' },
    { to: '/admin/customers', label: 'Customers and users', icon: Building2, bar: 'Customers' },
    { to: '/admin/documents', label: 'Documents', icon: FileText },
    { to: '/admin/invoices', label: 'Invoices and payments', icon: ReceiptText, bar: 'Invoices' },
    { to: '/admin/support', label: 'Support desk', icon: LifeBuoy, bar: 'Support', badge: open },
    ...(role === 'accounts' ? [] : [{ to: '/admin/enquiries', label: 'Enquiries', icon: Inbox }]),
    { to: '/admin/notifications', label: 'My notifications', icon: Bell, badge: unread },
    { to: '/admin/email-log', label: 'Notification log', icon: Mail },
    ...(role === 'owner'
      ? [
          { to: '/admin/settings', label: 'Settings', icon: Settings },
          { to: '/admin/audit', label: 'Audit log', icon: History },
        ]
      : []),
    { to: '/admin/profile', label: 'My profile', icon: CircleUser },
  ];
  return (
    <SessionContext value={session}>
      <Shell
        items={items}
        who={
          <>
            <p className="font-medium">{full_name}</p>
            <p className="text-slate">{roleLabel[role]}</p>
          </>
        }
      >
        <Outlet />
      </Shell>
    </SessionContext>
  );
}
