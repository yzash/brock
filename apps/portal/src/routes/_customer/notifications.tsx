import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@/components/ui';
import { EmailPreferences, NotificationFeed } from '@/features/notifications';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/_customer/notifications')({ component: Notifications });

function Notifications() {
  const { readOnly } = useSession();
  return (
    <>
      <PageTitle title="Notifications" />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NotificationFeed />
        </div>
        {!readOnly && (
          <EmailPreferences categories={['shipment', 'schedule', 'documents', 'accounts', 'support']} />
        )}
      </div>
    </>
  );
}
