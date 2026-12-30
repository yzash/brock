import { Search } from 'lucide-react';
import { type InputHTMLAttributes, type SelectHTMLAttributes, useEffect, useState } from 'react';
import type { Options } from './ui';

/** Waits for a pause in typing before searching. */
export function SearchBox({
  value,
  onSearch,
  label,
}: {
  value: string;
  onSearch: (value: string) => void;
  label: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearch(text), 300);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);
  return (
    <div className="relative min-w-0 flex-1 basis-64">
      <Search
        className="pointer-events-none absolute top-3.5 left-3.5 size-4.5 text-slate"
        aria-hidden="true"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="field pl-10"
      />
    </div>
  );
}

export function FilterSelect({
  label,
  options,
  onPick,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: Options;
  onPick: (value: string) => void;
}) {
  return (
    <select
      {...props}
      aria-label={label}
      onChange={(event) => onPick(event.target.value)}
      className="field w-auto min-w-0 flex-1 basis-40 sm:max-w-60"
    >
      <option value="">{label}: all</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );
}

export function FilterDate({
  label,
  onPick,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; onPick: (value: string) => void }) {
  return (
    <label className="flex flex-1 basis-40 items-center gap-2 text-sm text-slate sm:max-w-60">
      {label}
      <input
        {...props}
        type="date"
        onChange={(event) => onPick(event.target.value)}
        className="field text-basalt"
      />
    </label>
  );
}

export const FilterBar = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-4 flex flex-wrap gap-3">{children}</div>
);
