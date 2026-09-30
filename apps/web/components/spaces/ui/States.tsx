'use client';

import React from 'react';
import { AlertTriangle, Lock, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

/** Revamp §21 — subtle skeleton rows, never a blocking spinner. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-slate-200/70 dark:bg-surface-hover', className)}
    />
  );
}

export function SkeletonRows({
  rows = 8,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line-soft">
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-4 w-4 rounded" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-1/2 opacity-60" />
          </div>
          {Array.from({ length: columns - 1 }).map((__, col) => (
            <Skeleton key={col} className="h-5 w-20 rounded-full" />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function StateFrame({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        {icon}
      </span>
      <p className="text-sm font-bold text-ink-primary">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{body}</p>
      {action ? <div className="mt-4 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
  action?: React.ReactNode;
}) {
  return <StateFrame icon={icon} title={title} body={body} action={action} />;
}

/**
 * Revamp §21 — network error must offer Retry *without* resetting the view or
 * filter state, so the retry handler is passed down from the owning view.
 */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <StateFrame
      icon={<AlertTriangle className="h-5 w-5" />}
      title={title}
      body={message}
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        ) : null
      }
    />
  );
}

/** Revamp §21 — permission denied explains and offers a safe way out. */
export function PermissionDenied({ message }: { message?: string }) {
  return (
    <StateFrame
      icon={<Lock className="h-5 w-5" />}
      title="You don't have access to this space"
      body={
        message ??
        'Ask a space owner to invite you, or head back to your spaces to continue.'
      }
    />
  );
}
