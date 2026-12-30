import { useState } from 'react';
import { z } from 'zod';
import { SchemaForm } from '@/components/schema-form';
import { useToast } from '@/components/toast';
import { Card, PageTitle } from '@/components/ui';
import { optional, required, toFormValues } from '@/lib/schema';
import { useSession } from '@/lib/session';
import { ok, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';
import { PasswordForm } from './password-form';

export function ProfilePage() {
  const { profile } = useSession();
  const { save } = useAction();
  const toast = useToast();
  const [changes, setChanges] = useState(0);
  return (
    <>
      <PageTitle title="My profile">{profile.email}</PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Your details">
          <SchemaForm
            schema={z.object({ full_name: required(120), phone: optional(30) })}
            defaults={toFormValues(profile)}
            fields={[
              { name: 'full_name', label: 'Name', autoComplete: 'name', wide: true },
              {
                name: 'phone',
                label: 'Phone',
                type: 'tel',
                autoComplete: 'tel',
                hint: 'With the country code, for example +971',
                wide: true,
              },
            ]}
            onSubmit={(values) =>
              save(
                () => ok(supabase.from('profiles').update(values).eq('id', profile.id)),
                'Your details are saved.',
              )
            }
          />
        </Card>
        <Card title="Change your password">
          <PasswordForm
            key={changes}
            onDone={async () => {
              toast('Your password is changed.');
              setChanges(changes + 1);
            }}
          />
        </Card>
      </div>
    </>
  );
}
