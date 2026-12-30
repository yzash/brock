import { zodResolver } from '@hookform/resolvers/zod';
import { Fragment, type ReactNode } from 'react';
import { type DefaultValues, type FieldValues, type Path, type Resolver, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button, cn, Input, type Options, Problem, Select, Textarea } from './ui';

export interface FormField<N extends string> {
  name: N;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'password' | 'date' | 'datetime-local' | 'number' | 'textarea' | 'select';
  options?: Options;
  hint?: ReactNode;
  wide?: boolean;
  autoComplete?: string;
  /** Suggestions for a free-text field. */
  suggestions?: readonly string[];
  /** Starts a new headed section of the form at this field. */
  section?: string;
}

/** A form described by a Zod schema and a list of fields. Values reach `onSubmit` already validated. */
export function SchemaForm<S extends z.ZodType<FieldValues, FieldValues>>({
  schema,
  fields,
  defaults,
  submitLabel = 'Save',
  onSubmit,
  children,
  footer,
}: {
  schema: S;
  fields: readonly FormField<Extract<keyof z.input<S>, string>>[];
  defaults: Record<string, string>;
  submitLabel?: string;
  onSubmit: (values: z.output<S>) => Promise<unknown>;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<S>, unknown, z.output<S>>({
    resolver: zodResolver(schema) as unknown as Resolver<z.input<S>, unknown, z.output<S>>,
    // Defaults without a field are carried through to `onSubmit` unchanged.
    defaultValues: {
      ...defaults,
      ...Object.fromEntries(
        fields.map(({ name, options }) => [name, defaults[name] ?? options?.[0]?.[0] ?? '']),
      ),
    } as DefaultValues<z.input<S>>,
  });
  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        try {
          await onSubmit(values);
        } catch (error) {
          setError('root', { message: error instanceof Error ? error.message : 'Something went wrong' });
        }
      })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ name, type = 'text', options, wide, suggestions, section, ...field }) => {
          const props = {
            ...field,
            ...register(name as unknown as Path<z.input<S>>),
            error: errors[name]?.message as string | undefined,
            className: cn((wide || type === 'textarea') && 'sm:col-span-2'),
          };
          const list = suggestions ? `list-${name}` : undefined;
          return (
            <Fragment key={name}>
              {section && (
                <h2 className="mt-4 border-t border-hairline pt-6 text-lg font-medium first:mt-0 first:border-0 first:pt-0 sm:col-span-2">
                  {section}
                </h2>
              )}
              {type === 'textarea' ? (
                <Textarea {...props} />
              ) : type === 'select' ? (
                <Select {...props} options={options ?? []} />
              ) : (
                <Input
                  {...props}
                  type={type === 'number' ? 'text' : type}
                  inputMode={type === 'number' ? 'decimal' : undefined}
                  list={list}
                />
              )}
              {suggestions && (
                <datalist id={list}>
                  {suggestions.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              )}
            </Fragment>
          );
        })}
      </div>
      {children}
      <div className="mt-5 space-y-4">
        {errors.root && <Problem error={new Error(errors.root.message)} />}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" busy={isSubmitting}>
            {submitLabel}
          </Button>
          {footer}
        </div>
      </div>
    </form>
  );
}
