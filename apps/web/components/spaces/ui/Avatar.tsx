'use client';

import React from 'react';
import { cn } from '@/lib/utils';

const SIZES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-11 w-11 text-sm',
} as const;

function initials(name?: string | null, fallback = '?'): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

/**
 * Revamp §11 — assignee renders from the user record (id → avatar), never from
 * a typed-in name, so an avatar change propagates everywhere.
 */
export function Avatar({
  name,
  avatarUrl,
  size = 'sm',
  className,
  title,
}: {
  name?: string | null;
  avatarUrl?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  title?: string;
}) {
  const label = name?.trim() || 'Unassigned';

  return (
    <span
      title={title ?? label}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-slate-200 font-bold uppercase text-slate-600 ring-1 ring-inset ring-black/5 dark:bg-surface-hover dark:text-slate-200',
        SIZES[size],
        className,
      )}
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={label} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function UnassignedAvatar({ size = 'sm' }: { size?: keyof typeof SIZES }) {
  return (
    <span
      title="Unassigned"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-ink-muted',
        SIZES[size],
      )}
    >
      <span aria-hidden className="text-[10px]">
        —
      </span>
      <span className="sr-only">Unassigned</span>
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = 'xs',
}: {
  people: { id?: string; name?: string | null; avatarUrl?: string | null }[];
  max?: number;
  size?: keyof typeof SIZES;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;

  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((person, index) => (
        <Avatar
          key={person.id ?? index}
          name={person.name}
          avatarUrl={person.avatarUrl}
          size={size}
          className="ring-2 ring-white dark:ring-surface-raised"
        />
      ))}
      {rest > 0 ? (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600 ring-2 ring-white dark:bg-surface-hover dark:text-slate-300 dark:ring-surface-raised',
            SIZES[size],
          )}
        >
          +{rest}
          <span className="sr-only">more members</span>
        </span>
      ) : null}
    </div>
  );
}
