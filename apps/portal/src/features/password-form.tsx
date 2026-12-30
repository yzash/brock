import { z } from 'zod';
import { SchemaForm } from '@/components/schema-form';
import { password } from '@/lib/schema';
import { supabase } from '@/lib/supabase';

const Schema = z
  .object({ password, again: z.string() })
  .refine((values) => values.password === values.again, {
    path: ['again'],
    message: 'The two passwords are not the same',
  });

export function PasswordForm({ onDone }: { onDone: () => Promise<unknown> }) {
  return (
    <SchemaForm
      schema={Schema}
      defaults={{}}
      fields={[
        {
          name: 'password',
          label: 'New password',
          type: 'password',
          autoComplete: 'new-password',
          hint: 'At least 10 characters. A few unrelated words work well.',
          wide: true,
        },
        {
          name: 'again',
          label: 'New password again',
          type: 'password',
          autoComplete: 'new-password',
          wide: true,
        },
      ]}
      submitLabel="Save password"
      onSubmit={async (values) => {
        const { error } = await supabase.auth.updateUser({ password: values.password });
        if (error) {
          if (error.code === 'same_password')
            throw new Error('Please choose a password you have not used here before.');
          if (error.code === 'weak_password')
            throw new Error('That password is too easy to guess. Please choose another.');
          throw new Error('The password could not be saved. Please sign in again and retry.');
        }
        await onDone();
      }}
    />
  );
}
