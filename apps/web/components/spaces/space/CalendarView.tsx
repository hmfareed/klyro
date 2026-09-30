'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CalendarClock, Ban } from 'lucide-react';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/Badge';
import { EmptyState, ErrorState, PermissionDenied, SkeletonRows } from '../ui/States';
import { apiFetch, apiFetchEnvelope, isOverdue } from '../lib/api';
import { type WorkItem } from '../lib/space';
import { cn } from '@/lib/utils';

const PAGE_LIMIT = 200;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monday-start ISO-ish helpers — avoids pulling in a date library for a month grid. */
function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7; // Mon = 0
  return addDays(d, -day);
}
function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * Revamp §14 — work items with due dates on a month grid, an "Unscheduled" area
 * for undated items, click-to-open, and drag-to-reschedule (which updates the
 * due date). Week view is supported; day view can come later.
 */
export function CalendarView({
  spaceId,
  onOpenItem,
}: {
  spaceId: string;
  onOpenItem: (item: WorkItem) => void;
}) {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [cursor, setCursor] = useState(() => new Date());
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: WorkItem[] }>(
      `/api/v1/projects/${spaceId}/tasks?limit=${PAGE_LIMIT}`,
      { signal: controller.signal },
    )
      .then((json) => {
        if (!active) return;
        setItems(Array.isArray(json?.data) ? json.data : []);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = (err as { status?: number })?.status ?? 0;
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Could not load the calendar');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, nonce]);

  /** Bucket items by due date, ignoring items already done/cancelled. */
  const byDay = useMemo(() => {
    const map = new Map<string, WorkItem[]>();
    for (const item of items) {
      if (!item.dueDate || item.status === 'done' || item.status === 'canceled') continue;
      const t = new Date(item.dueDate);
      if (Number.isNaN(t.getTime())) continue;
      const key = isoDay(t);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [items]);

  const unscheduled = useMemo(
    () =>
      items.filter(
        (i) => !i.dueDate && i.status !== 'done' && i.status !== 'canceled',
      ),
    [items],
  );

  const days = useMemo(() => {
    if (mode === 'week') {
      const start = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = startOfMonth(cursor);
    const gridStart = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [cursor, mode]);

  const reschedule = async (item: WorkItem, day: string) => {
    setSaving(String(item.id));
    setItems((prev) =>
      prev.map((row) =>
        String(row.id) === String(item.id)
          ? { ...row, dueDate: new Date(`${day}T12:00:00`).toISOString() }
          : row,
      ),
    );
    try {
      await apiFetch(`/api/v1/tasks/${item.id}`, {
        method: 'PATCH',
        body: { dueDate: new Date(`${day}T12:00:00`).toISOString() },
      });
    } catch (err) {
      setItems((prev) =>
        prev.map((row) => (String(row.id) === String(item.id) ? item : row)),
      );
      setError(err instanceof Error ? err.message : 'Could not change the due date');
    } finally {
      setSaving(null);
    }
  };

  if (denied) return <PermissionDenied />;

  if (error && items.length === 0) {
    return (
      <div className="p-5">
        <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
      </div>
    );
  }

  const title =
    mode === 'month'
      ? cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${days[0]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${days[
          6
        ]!.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3">
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            aria-label="Previous period"
            onClick={() =>
              setCursor((c) =>
                mode === 'month'
                  ? new Date(c.getFullYear(), c.getMonth() - 1, 1)
                  : addDays(c, -7),
              )
            }
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label="Next period"
            onClick={() =>
              setCursor((c) =>
                mode === 'month'
                  ? new Date(c.getFullYear(), c.getMonth() + 1, 1)
                  : addDays(c, 7),
              )
            }
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>

        <h2 className="min-w-[180px] flex-1 text-[14px] font-bold text-ink-primary">{title}</h2>

        <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-surface-sunken">
          {(['month', 'week'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] font-bold capitalize transition',
                mode === m
                  ? 'bg-white text-primary shadow-sm dark:bg-surface-raised'
                  : 'text-ink-muted hover:text-ink-primary',
              )}
            >
              {m}
            </button>
          ))}
        </div>

        <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
          Today
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-5">
        {loading ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <SkeletonRows rows={6} columns={2} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_260px]">
            <div>
              <div className="mb-1 grid grid-cols-7 gap-px">
                {WEEKDAYS.map((d) => (
                  <div
                    key={d}
                    className="py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-ink-muted"
                  >
                    {d}
                  </div>
                ))}
              </div>

              <div
                className={cn(
                  'grid gap-px overflow-hidden rounded-xl border border-line bg-line-soft',
                  mode === 'month' ? 'grid-cols-7' : 'grid-cols-1',
                )}
              >
                {days.map((day) => {
                  const key = isoDay(day);
                  const list = byDay.get(key) ?? [];
                  const isToday = sameDay(day, new Date());
                  const outside =
                    mode === 'month' && day.getMonth() !== cursor.getMonth();
                  const isTarget = dropTarget === key;

                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dropTarget !== key) setDropTarget(key);
                      }}
                      onDragLeave={() => setDropTarget((t) => (t === key ? null : t))}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id = e.dataTransfer.getData('text/plain');
                        setDropTarget(null);
                        const item = items.find((i) => String(i.id) === id);
                        if (item && !isSameDate(item.dueDate, day)) void reschedule(item, key);
                      }}
                      className={cn(
                        'min-h-[92px] p-1.5 transition',
                        mode === 'month' ? 'bg-white dark:bg-surface-raised' : 'bg-white dark:bg-surface-raised',
                        outside && 'bg-background-soft dark:bg-surface-sunken/40',
                        isTarget && 'bg-primary-soft ring-2 ring-inset ring-primary/30',
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span
                          className={cn(
                            'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold',
                            isToday
                              ? 'bg-primary text-primary-on'
                              : outside
                                ? 'text-ink-muted'
                                : 'text-ink-secondary',
                          )}
                        >
                          {day.getDate()}
                        </span>
                        {saving && list.some((i) => String(i.id) === saving) ? (
                          <span className="text-[9px] font-semibold text-ink-muted">…</span>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        {list.slice(0, mode === 'month' ? 3 : 20).map((item) => (
                          <button
                            key={String(item.id)}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData('text/plain', String(item.id))
                            }
                            onClick={() => onOpenItem(item)}
                            className={cn(
                              'w-full truncate rounded border-l-2 bg-slate-100 px-1.5 py-1 text-left text-[11px] font-medium text-ink-primary transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-hover dark:hover:bg-surface-hover',
                              isOverdue(item.dueDate, item.status) && 'border-l-danger',
                            )}
                            title={item.title}
                          >
                            {item.title}
                          </button>
                        ))}
                        {list.length > 3 && mode === 'month' ? (
                          <p className="px-1 text-[10px] font-semibold text-ink-muted">
                            +{list.length - 3} more
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Revamp §14 — undated items live in an "Unscheduled" area. */}
            <aside className="flex flex-col overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
              <div className="flex items-center gap-2 border-b border-line-soft px-3 py-2.5">
                <Ban className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink-secondary">
                  Unscheduled
                </h3>
                <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-ink-muted dark:bg-surface-sunken">
                  {unscheduled.length}
                </span>
              </div>
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
                {unscheduled.length === 0 ? (
                  <p className="px-2 py-6 text-center text-[11px] text-ink-muted">
                    Everything has a due date.
                  </p>
                ) : (
                  unscheduled.map((item) => (
                    <button
                      key={String(item.id)}
                      type="button"
                      onClick={() => onOpenItem(item)}
                      className="w-full rounded-lg border border-line p-2 text-left transition hover:border-line-strong hover:bg-slate-50 dark:hover:bg-surface-hover"
                    >
                      <p className="truncate text-[12px] font-semibold text-ink-primary">
                        {item.title}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <StatusBadge status={item.status} />
                        <CalendarClock className="h-3 w-3 text-ink-muted" aria-hidden />
                        <span className="text-[10px] text-ink-muted">No due date</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </aside>
          </div>
        )}

        {items.length === 0 && !loading ? (
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title="Nothing scheduled"
            body="Add a due date to a work item and it will appear on the calendar."
          />
        ) : null}
      </div>
    </div>
  );
}

function isSameDate(value: string | null | undefined, day: Date): boolean {
  if (!value) return false;
  const t = new Date(value);
  return !Number.isNaN(t.getTime()) && sameDay(t, day);
}
