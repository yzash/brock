import { createContext, type ReactNode, use, useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './ui';

export interface Message {
  text: string;
  action?: { label: string; href: string };
}
const ToastContext = createContext<(message: Message | string) => void>(() => {});
export const useToast = () => use(ToastContext);

/** One message at a time, kept until dismissed or replaced, so there is time to use its action. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const show = useCallback(
    (next: Message | string) => setMessage(typeof next === 'string' ? { text: next } : next),
    [],
  );
  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex justify-center lg:bottom-6"
      >
        {message && (
          <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-basalt py-2 pr-2 pl-5 text-white shadow-lg">
            <span className="flex-1 py-1.5">{message.text}</span>
            {message.action && (
              <a
                href={message.action.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center rounded-full bg-white px-4 text-[15px] font-medium text-basalt"
              >
                {message.action.label}
              </a>
            )}
            <IconButton label="Dismiss" onClick={() => setMessage(null)} className="hover:bg-white/15">
              <X className="size-5" />
            </IconButton>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
