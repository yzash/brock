import { useState } from 'react';
import { z } from 'zod';
import { DataList } from '@/components/data-list';
import { SchemaForm } from '@/components/schema-form';
import { Badge, Button, Empty, Modal, Problem, Select } from '@/components/ui';
import { formatDateTime, roleLabel } from '@/lib/format';
import { email, optional, required } from '@/lib/schema';
import { useSession } from '@/lib/session';
import { type Enum, invoke, ok, type Row, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

const STAFF: Enum<'user_role'>[] = ['operations', 'accounts', 'owner'];
const methods = [
  ['invite', 'Send an invite by email'],
  ['temporary_password', 'Give me a temporary password'],
] as const;

const Schema = z.object({
  fullName: required(120),
  email,
  phone: optional(30),
  role: z.enum(['owner', 'operations', 'accounts', 'customer']),
  method: z.enum(['invite', 'temporary_password']),
});

/** Users of one customer, or the staff list when there is no customer. */
export function UserList({ users, customerId }: { users: Row<'profiles'>[]; customerId?: string }) {
  const { profile, can } = useSession();
  const { save } = useAction();
  const [adding, setAdding] = useState(false);
  const [issued, setIssued] = useState<{ name: string; password: string } | null>(null);
  const mayManage = customerId ? can('owner', 'operations') : can('owner');
  return (
    <>
      {users.length ? (
        <DataList
          label={customerId ? 'Users' : 'Staff'}
          rows={users}
          columns={[
            {
              header: 'Name',
              cell: (row) => (
                <>
                  <p className="font-medium">{row.full_name}</p>
                  <p className="text-sm break-all text-slate">{row.email}</p>
                </>
              ),
            },
            { header: 'Phone', cell: (row) => row.phone ?? 'Not set' },
            ...(customerId ? [] : [{ header: 'Role', cell: (row: Row<'profiles'>) => roleLabel[row.role] }]),
            { header: 'Last sign-in', cell: (row) => formatDateTime(row.last_sign_in_at, 'Never') },
            {
              header: 'Access',
              cell: (row) =>
                !row.is_active ? (
                  <Badge tone="danger">Deactivated</Badge>
                ) : row.last_sign_in_at ? (
                  <Badge tone="leaf">Active</Badge>
                ) : (
                  <Badge tone="turmeric">Invited</Badge>
                ),
            },
            ...(mayManage
              ? [
                  {
                    header: 'Change',
                    cell: (row: Row<'profiles'>) =>
                      row.id === profile.id ? 'You' : <UserActions user={row} onIssued={setIssued} />,
                  },
                ]
              : []),
          ]}
        />
      ) : (
        <Empty>No users yet. Add the first one to give this customer access to the portal.</Empty>
      )}
      {mayManage && (
        <Button className="mt-4" onClick={() => setAdding(true)}>
          Add a user
        </Button>
      )}
      {adding && (
        <Modal title="Add a user" onClose={() => setAdding(false)}>
          <SchemaForm
            schema={Schema}
            defaults={{ role: customerId ? 'customer' : 'operations' }}
            fields={[
              { name: 'fullName', label: 'Name' },
              { name: 'email', label: 'Email', type: 'email' },
              { name: 'phone', label: 'Phone', type: 'tel', hint: 'With the country code, for example +971' },
              {
                name: 'role',
                label: 'Role',
                type: 'select',
                options: (customerId ? (['customer'] as const) : STAFF).map(
                  (role) => [role, roleLabel[role]] as const,
                ),
              },
              {
                name: 'method',
                label: 'How do they get in?',
                type: 'select',
                options: methods,
                hint: 'Use a temporary password only when they cannot receive our email.',
                wide: true,
              },
            ]}
            submitLabel="Add user"
            onSubmit={async (values) => {
              await save(
                async () => {
                  const { temporaryPassword } = await invoke<{ temporaryPassword: string | null }>(
                    'admin-create-user',
                    {
                      ...values,
                      customerId: customerId ?? null,
                    },
                  );
                  if (temporaryPassword) setIssued({ name: values.fullName, password: temporaryPassword });
                },
                values.method === 'invite' ? `Invite sent to ${values.email}.` : undefined,
              );
              setAdding(false);
            }}
          />
        </Modal>
      )}
      {issued && (
        <Modal title="Temporary password" onClose={() => setIssued(null)}>
          <p>
            Give this to {issued.name} by phone or in person. It is shown once, and must be changed at the
            first sign-in.
          </p>
          <p className="my-5 rounded-input bg-hairline/60 p-4 text-center font-mono text-xl select-all">
            {issued.password}
          </p>
          <Button onClick={() => setIssued(null)}>I have passed it on</Button>
        </Modal>
      )}
    </>
  );
}

function UserActions({
  user,
  onIssued,
}: {
  user: Row<'profiles'>;
  onIssued: (issued: { name: string; password: string }) => void;
}) {
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const act = async (action: () => Promise<unknown>, message?: string) => {
    if (await run(action, message)) setOpen(false);
  };
  return (
    <>
      <Button variant="secondary" aria-label={`Manage ${user.full_name}`} onClick={() => setOpen(true)}>
        Manage
      </Button>
      {open && (
        <Modal title={user.full_name} onClose={() => setOpen(false)}>
          <div className="space-y-5">
            {user.role !== 'customer' && (
              <Select
                label="Role"
                value={user.role}
                disabled={busy}
                options={STAFF.map((role) => [role, roleLabel[role]] as const)}
                onChange={(event) => {
                  const role = event.target.value as Enum<'user_role'>;
                  void act(
                    () => ok(supabase.rpc('set_staff_role', { p_user_id: user.id, p_role: role })),
                    `${user.full_name} is now ${roleLabel[role]}.`,
                  );
                }}
              />
            )}
            {user.is_active && (
              <>
                {!user.last_sign_in_at && (
                  <Row
                    text="Send the invite email again. The link works for 24 hours."
                    button={
                      <Button
                        variant="secondary"
                        busy={busy}
                        onClick={() =>
                          void act(
                            () => invoke('admin-create-user', { userId: user.id, method: 'invite' }),
                            `Invite sent to ${user.email}.`,
                          )
                        }
                      >
                        Send again
                      </Button>
                    }
                  />
                )}
                <Row
                  text="For someone who cannot receive our email. This signs them out everywhere."
                  button={
                    <Button
                      variant="secondary"
                      busy={busy}
                      onClick={() =>
                        void act(async () => {
                          const { temporaryPassword } = await invoke<{ temporaryPassword: string }>(
                            'admin-create-user',
                            {
                              userId: user.id,
                              method: 'temporary_password',
                            },
                          );
                          onIssued({ name: user.full_name, password: temporaryPassword });
                        })
                      }
                    >
                      Temporary password
                    </Button>
                  }
                />
              </>
            )}
            <Row
              text={
                user.is_active
                  ? 'Deactivating ends any open session at once and blocks sign-in. Their history is kept.'
                  : 'Reactivating lets them sign in again with their own password.'
              }
              button={
                <Button
                  variant={user.is_active ? 'danger' : 'primary'}
                  busy={busy}
                  onClick={() =>
                    void act(
                      () => invoke('admin-set-user-status', { userId: user.id, active: !user.is_active }),
                      `${user.full_name} is ${user.is_active ? 'deactivated' : 'active again'}.`,
                    )
                  }
                >
                  {user.is_active ? 'Deactivate' : 'Reactivate'}
                </Button>
              }
            />
            <Problem error={error} />
          </div>
        </Modal>
      )}
    </>
  );
}

const Row = ({ text, button }: { text: string; button: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
    <p className="flex-1 basis-56 text-[15px]">{text}</p>
    {button}
  </div>
);
