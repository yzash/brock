import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Navigate, Outlet, redirect } from '@tanstack/react-router';
import {
  Bell,
  CalendarCheck,
  CircleUser,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  Package,
  ReceiptText,
  ShieldCheck,
  Ship,
  Truck,
} from 'lucide-react';
import { type NavItem, Shell } from '@/components/shell';
import { Button, Empty } from '@/components/ui';
import { unreadQuery } from '@/features/queries';
import { requireSession } from '@/lib/guard';
import { getPreview, setPreview } from '@/lib/preview';
import { SessionContext, sessionQuery } from '@/lib/session';
import { ok, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer')({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSession(context.queryClient, location.href);
    if (session.profile.role !== 'customer' && !getPreview()) throw redirect({ to: '/admin' });
  },
  component: CustomerLayout,
});

function CustomerLayout() {
  const { data: session } = useQuery(sessionQuery);
  const { data: unread } = useQuery(unreadQuery);
  const { data: customer, isPending } = useQuery({
    queryKey: ['own-company'],
    queryFn: () => ok(supabase.from('customers').select('name').limit(1).maybeSingle()),
  });
  const preview = getPreview();
  if (!session) return <Navigate to="/login" />;

  const items: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, bar: 'Home' },
    { to: '/shipments', label: 'Shipment Tracking', icon: Package, bar: 'Track' },
    { to: '/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/documents', label: 'Documents Centre', icon: FileText, bar: 'Documents' },
    { to: '/customs', label: 'Customs Clearance', icon: ShieldCheck },
    { to: '/transport', label: 'Transportation', icon: Truck },
    { to: '/vessels', label: 'Vessel Information', icon: Ship },
    { to: '/accounts', label: 'Accounts and Invoices', icon: ReceiptText, bar: 'Invoices' },
    { to: '/notifications', label: 'Notifications', icon: Bell, bar: 'Alerts', badge: unread },
    { to: '/support', label: 'Help and Support', icon: LifeBuoy },
    { to: '/profile', label: 'My profile', icon: CircleUser },
  ];
  return (
    <SessionContext value={session}>
      <Shell
        items={preview ? items.filter((item) => item.to !== '/profile') : items}
        who={
          <>
            <p className="font-medium">{session.profile.full_name}</p>
            <p className="text-slate">{customer?.name}</p>
          </>
        }
        banner={
          preview && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 bg-turmeric-tint px-4 py-2 text-turmeric-deep sm:px-6 lg:px-10"
            >
              <span>
                You are viewing the portal as <strong>{preview.customerName}</strong>. Nothing can be changed.
              </span>
              <Button variant="secondary" onClick={() => exitPreview(preview.customerId)}>
                Exit preview
              </Button>
            </div>
          )
        }
      >
        {!isPending && !customer ? (
          <Empty>
            {preview
              ? 'This preview has ended. Exit and start it again.'
              : 'Your company account is not active at the moment. Please contact our office.'}
          </Empty>
        ) : (
          <Outlet />
        )}
      </Shell>
    </SessionContext>
  );
}

/** A full page load, so nothing fetched during the preview stays in memory. */
function exitPreview(customerId: string) {
  setPreview(null);
  window.location.assign(`/admin/customers/${customerId}`);
}
