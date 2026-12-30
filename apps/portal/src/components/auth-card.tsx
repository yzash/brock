import { company } from '@bri/brand/company';
import type { ReactNode } from 'react';
import { Mark } from './mark';

export function AuthCard({
  title,
  intro,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-linear-to-br from-tide-tint via-paper to-leaf-tint px-4 py-10">
      <a href={company.siteUrl} className="mb-6 flex items-center gap-3 text-lg font-medium">
        <Mark className="h-8" />
        {company.name}
      </a>
      <div className="w-full max-w-md rounded-card border border-hairline bg-white p-6 sm:p-8">
        <h1 className="font-display text-4xl leading-tight">{title}</h1>
        {intro && <p className="mt-2 text-slate">{intro}</p>}
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-6 max-w-md text-center text-sm text-slate">
        {company.name} never announces a change of bank details by email. If you receive such a message, call{' '}
        <a href={`tel:${company.phones[0].tel}`} className="whitespace-nowrap underline underline-offset-4">
          {company.phones[0].display}
        </a>
        .
      </p>
    </main>
  );
}
