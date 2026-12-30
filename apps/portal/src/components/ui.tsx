import { clsx, type ClassValue } from 'clsx';
import { X } from 'lucide-react';
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useEffect,
  useId,
  useRef,
} from 'react';
import { twMerge } from 'tailwind-merge';
import type { Enum } from '@/lib/supabase';
import { documentStatusLabel, isOverdue, sentence, statusLabel } from '@/lib/format';

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));

const buttonStyles = {
  primary: 'bg-basalt text-white hover:bg-tide-deep',
  secondary: 'border border-basalt/25 bg-white hover:border-basalt',
  quiet: 'hover:bg-hairline/70',
  danger: 'bg-danger text-white hover:bg-danger-deep',
};
export function buttonClass(variant: keyof typeof buttonStyles = 'primary', className?: string) {
  return cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors disabled:opacity-50',
    buttonStyles[variant],
    className,
  );
}

export function Button({
  variant,
  busy,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy}
      className={buttonClass(variant, className)}
    >
      {busy ? 'Please wait' : children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn('grid size-11 shrink-0 place-items-center rounded-full hover:bg-hairline/70', className)}
    >
      {children}
    </button>
  );
}

interface FieldProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
}
function FieldShell({
  id,
  label,
  error,
  hint,
  className,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[15px] font-medium">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-note`} className="mt-1 text-sm text-slate">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-note`} role="alert" className="mt-1 text-sm text-danger-deep">
          {error}
        </p>
      )}
    </div>
  );
}
const describe = (id: string, { error, hint }: FieldProps) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || hint ? `${id}-note` : undefined,
});

export function Input({
  label,
  error,
  hint,
  className,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const field = { label, error, hint, className };
  return (
    <FieldShell id={id} {...field}>
      <input {...props} {...describe(id, field)} className="field" />
    </FieldShell>
  );
}
export function Textarea({
  label,
  error,
  hint,
  className,
  ...props
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const field = { label, error, hint, className };
  return (
    <FieldShell id={id} {...field}>
      <textarea rows={3} {...props} {...describe(id, field)} className="field" />
    </FieldShell>
  );
}
export type Options = readonly (readonly [value: string, label: string])[];
export function Select({
  label,
  error,
  hint,
  className,
  options,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options: Options }) {
  const id = useId();
  const field = { label, error, hint, className };
  return (
    <FieldShell id={id} {...field}>
      <select {...props} {...describe(id, field)} className="field">
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}
export function Checkbox({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-[15px]">
      <input type="checkbox" {...props} className="size-5 shrink-0 accent-tide" />
      {label}
    </label>
  );
}

const tones = {
  tide: 'bg-tide-tint text-tide-deep',
  turmeric: 'bg-turmeric-tint text-turmeric-deep',
  leaf: 'bg-leaf-tint text-leaf-deep',
  danger: 'bg-danger-tint text-danger-deep',
  neutral: 'bg-hairline text-basalt',
};
export type Tone = keyof typeof tones;
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn('inline-block rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap', tones[tone])}
    >
      {children}
    </span>
  );
}

const shipmentTone: Record<Enum<'shipment_status'>, Tone> = {
  draft: 'neutral',
  booked: 'turmeric',
  at_origin: 'turmeric',
  in_transit: 'tide',
  arrived: 'tide',
  completed: 'leaf',
  on_hold: 'danger',
  cancelled: 'neutral',
};
export const ShipmentStatus = ({ status }: { status: Enum<'shipment_status'> }) => (
  <Badge tone={shipmentTone[status]}>{statusLabel[status]}</Badge>
);
const documentTone: Record<Enum<'document_status'>, Tone> = {
  draft: 'neutral',
  awaiting_approval: 'turmeric',
  approved: 'leaf',
  correction_requested: 'danger',
  final: 'leaf',
};
export const DocumentStatus = ({ status }: { status: Enum<'document_status'> }) => (
  <Badge tone={documentTone[status]}>{documentStatusLabel[status]}</Badge>
);
export function InvoiceStatus({
  invoice,
}: {
  invoice: { status: Enum<'invoice_status'>; due_date: string | null };
}) {
  if (isOverdue(invoice)) return <Badge tone="danger">Overdue</Badge>;
  const tone = {
    issued: 'turmeric',
    partially_paid: 'turmeric',
    paid: 'leaf',
    cancelled: 'neutral',
  } as const;
  return <Badge tone={tone[invoice.status]}>{sentence(invoice.status)}</Badge>;
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-card border border-hairline bg-white p-5 sm:p-6', className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-medium">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({
  title,
  children,
  action,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
        {children && <div className="mt-1 text-slate">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-card border border-dashed border-slate/40 p-8 text-center text-slate">{children}</p>
  );
}
export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-input bg-danger-tint px-4 py-3 text-danger-deep">
      {error instanceof Error ? error.message : 'Something went wrong. Please try again.'}
    </p>
  );
}
export const Loading = () => (
  <p role="status" className="py-10 text-center text-slate">
    Loading
  </p>
);

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2.5 overflow-hidden rounded-full bg-hairline"
    >
      <div className="h-full rounded-full bg-leaf" style={{ width: `${value}%` }} />
    </div>
  );
}

/** Label and value pairs. */
export function Facts({
  items,
  className,
}: {
  items: readonly (readonly [string, ReactNode])[];
  className?: string;
}) {
  return (
    <dl className={cn('grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-3', className)}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-slate">{label}</dt>
          <dd className="mt-0.5 break-words">{value ?? 'Not set'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto rounded-card bg-paper p-5 text-basalt sm:p-7"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={id} className="font-display text-3xl">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose} className="-mt-1.5 -mr-2">
          <X className="size-5" />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
