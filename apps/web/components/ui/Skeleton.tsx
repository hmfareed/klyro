'use client';

import React from 'react';

/**
 * Subtle skeleton rows for loading states (global-shell.md: every page must
 * handle loading with skeletons, not blocking spinners).
 */
export function SkeletonRow({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${className}`} aria-hidden>
      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-800 animate-pulse shrink-0" />
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="h-3 w-2/5 rounded bg-slate-100 dark:bg-zinc-800 animate-pulse" />
        <div className="h-2 w-1/4 rounded bg-slate-100 dark:bg-zinc-800 animate-pulse" />
      </div>
      <div className="h-5 w-14 rounded-full bg-slate-100 dark:bg-zinc-800 animate-pulse shrink-0" />
    </div>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="bg-white dark:bg-black border border-line rounded-2xl overflow-hidden divide-y divide-[#F4F7FB] dark:divide-zinc-800">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} />
      ))}
    </div>
  );
}

export function SkeletonCards({ cards = 4 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 space-y-2">
          <div className="h-2.5 w-1/2 rounded bg-slate-100 dark:bg-zinc-800 animate-pulse" />
          <div className="h-7 w-1/4 rounded bg-slate-100 dark:bg-zinc-800 animate-pulse" />
          <div className="h-2 w-2/3 rounded bg-slate-100 dark:bg-zinc-800 animate-pulse" />
        </div>
      ))}
    </div>
  );
}
