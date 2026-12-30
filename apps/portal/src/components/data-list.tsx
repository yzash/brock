import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Button, cn, Empty, Loading, Problem } from './ui';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

/** A table on wide screens. On a phone each row becomes a card with its labels beside the values. */
export function DataList<T extends { id: string | number }>({
  rows,
  columns,
  label,
}: {
  rows: T[];
  columns: Column<T>[];
  label: string;
}) {
  return (
    <div className="md:overflow-x-auto md:rounded-card md:border md:border-hairline md:bg-white">
      <table aria-label={label} className="block w-full text-left text-[15px] md:table">
        <thead className="sr-only md:not-sr-only">
          <tr className="border-b border-hairline text-sm text-slate">
            {columns.map(({ header }) => (
              <th key={header} scope="col" className="px-4 py-3 font-medium first:pl-6 last:pr-6">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block space-y-3 md:table-row-group">
          {rows.map((row) => (
            <tr
              key={row.id}
              className="block rounded-card border border-hairline bg-white p-4 md:table-row md:rounded-none md:border-0 md:border-b md:last:border-b-0"
            >
              {columns.map(({ header, cell, className }) => (
                <td
                  key={header}
                  className={cn(
                    'flex items-baseline justify-between gap-6 py-1.5 text-right md:table-cell md:px-4 md:py-3.5 md:text-left md:first:pl-6 md:last:pr-6',
                    className,
                  )}
                >
                  <span aria-hidden="true" className="shrink-0 text-sm text-slate md:hidden">
                    {header}
                  </span>
                  <div className="min-w-0 break-words">{cell(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const PAGE_SIZE = 25;

/** Fetches and shows one page of 25 rows at a time. Give it a new `queryKey` when a filter changes. */
export function PagedList<T extends { id: string | number }>({
  queryKey,
  fetchPage,
  columns,
  label,
  empty,
}: {
  queryKey: readonly unknown[];
  fetchPage: (from: number, to: number) => Promise<{ rows: T[]; count: number }>;
  columns: Column<T>[];
  label: string;
  empty: ReactNode;
}) {
  const filter = JSON.stringify(queryKey);
  const [position, setPosition] = useState({ filter, page: 0 });
  const page = position.filter === filter ? position.page : 0;
  const { data, error, isPending } = useQuery({
    queryKey: [...queryKey, 'page', page],
    queryFn: () => fetchPage(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
  });
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (data.count === 0) return <Empty>{empty}</Empty>;
  const pages = Math.ceil(data.count / PAGE_SIZE);
  return (
    <>
      <DataList rows={data.rows} columns={columns} label={label} />
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
          <Button
            variant="secondary"
            disabled={page === 0}
            onClick={() => setPosition({ filter, page: page - 1 })}
          >
            Previous
          </Button>
          <span className="text-slate">
            Page {page + 1} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page + 1 >= pages}
            onClick={() => setPosition({ filter, page: page + 1 })}
          >
            Next
          </Button>
        </nav>
      )}
    </>
  );
}
