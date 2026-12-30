import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@/components/ui';
import { EmailPreferences, NotificationFeed } from '@/features/notifications';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/admin/notifications')({ component: Notifications });

function Notifications() {
  const { profile } = useSession();
  return (
    <>
      <PageTitle title="My notifications" />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NotificationFeed />
        </div>
        <EmailPreferences
          categories={profile.role === 'accounts' ? ['accounts', 'support'] : ['documents', 'support']}
        />
      </div>
    </>
  );
}
