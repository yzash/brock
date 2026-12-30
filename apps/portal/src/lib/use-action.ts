import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type Message, useToast } from '@/components/toast';

/** Runs a change, then refreshes everything on screen. Keeps track of the busy state and any error. */
export function useAction() {
  const client = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  /** For forms, which show the error themselves. */
  async function save(action: () => Promise<unknown>, message?: Message | string) {
    await action();
    await client.invalidateQueries();
    if (message) toast(message);
  }
  /** For buttons. Returns whether it worked. */
  async function run(action: () => Promise<unknown>, message?: Message | string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await save(action, message);
      return true;
    } catch (caught) {
      setError(caught);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, save };
}
