'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import {
  WORK_PRIORITIES,
  WORK_STATUSES,
  type WorkPriority,
  type WorkStatus,
} from '../lib/space';

export { WORK_PRIORITIES, WORK_STATUSES };
export type { WorkPriority, WorkStatus };

/**
 * Presentation only. The wire contract (`TaskStatusSchema` / `TaskPrioritySchema`
 * in @klyro/types) lives in ../lib/space — these tables only map values to
 * colour and a non-colour glyph so status is never communicated by colour alone
 * (revamp §22).
 */
type Tone = {
  label: string;
  className: string;
  glyph: string;
};

const NEUTRAL: Tone = {
  label: 'Unknown',
  className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line',
  glyph: '○',
};

const STATUS_TONES: Record<string, Tone> = {
  backlog: { label: 'Backlog', className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line', glyph: '○' },
  planned: { label: 'Planned', className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line', glyph: '○' },
  ready: { label: 'Ready', className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900', glyph: '◔' },
  todo: { label: 'To Do', className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line', glyph: '○' },
  in_progress: { label: 'In Progress', className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900', glyph: '◑' },
  in_review: { label: 'Review', className: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900', glyph: '◕' },
  blocked: { label: 'Blocked', className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900', glyph: '⊘' },
  done: { label: 'Done', className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900', glyph: '●' },
  canceled: { label: 'Canceled', className: 'bg-slate-100 text-slate-500 border-slate-200 line-through dark:bg-surface-sunken dark:text-slate-400 dark:border-line', glyph: '⊗' },
};

const PRIORITY_TONES: Record<string, Tone> = {
  urgent: { label: 'Urgent', className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900', glyph: '↑↑' },
  high: { label: 'High', className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900', glyph: '↑' },
  medium: { label: 'Medium', className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line', glyph: '→' },
  low: { label: 'Low', className: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-surface-sunken dark:text-slate-400 dark:border-line', glyph: '↓' },
  none: { label: 'No priority', className: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-surface-sunken dark:text-slate-400 dark:border-line', glyph: '—' },
  no_priority: { label: 'No priority', className: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-surface-sunken dark:text-slate-400 dark:border-line', glyph: '—' },
};

const NO_PRIORITY: Tone = {
  label: 'No priority',
  className: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-surface-sunken dark:text-slate-400 dark:border-line',
  glyph: '—',
};

export const statusTone = (status?: string | null): Tone =>
  (status && STATUS_TONES[status]) || NEUTRAL;

export const priorityTone = (priority?: string | null): Tone =>
  (priority && PRIORITY_TONES[priority]) || NO_PRIORITY;

/** Revamp §11 column order: Assignee, Status, Priority, Due date, Updated. */
export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const tone = statusTone(status);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        tone.className,
        className,
      )}
    >
      <span aria-hidden className="text-[9px] leading-none">
        {tone.glyph}
      </span>
      {tone.label}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority?: string | null;
  className?: string;
}) {
  const tone = priorityTone(priority);
  return (
    <span
      title={`Priority: ${tone.label}`}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        tone.className,
        className,
      )}
    >
      <span aria-hidden className="text-[9px] leading-none">
        {tone.glyph}
      </span>
      {tone.label}
    </span>
  );
}

export function Tag({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-surface-sunken dark:text-slate-300 dark:border-line',
    primary: 'bg-primary-soft text-primary border-primary-border',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
    warning: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
    danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
  } as const;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
