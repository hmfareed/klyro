'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  ListTodo,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { AvatarStack } from '../ui/Avatar';
import { PriorityBadge, StatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState, ErrorState, PermissionDenied, Skeleton } from '../ui/States';
import { apiFetch, apiFetchEnvelope, formatDate, isOverdue, timeAgo } from '../lib/api';
import { tabHref, type Member, type Space, type WorkItem } from '../lib/space';

const PAGE_LIMIT = 200;

function StatCard({
  label,
  value,
  hint,
  Icon,
  onNavigate,
}: {
  label: string;
  value: string | number;
  hint?: string;
  Icon: React.ComponentType<{ className?: string }>;
  onNavigate?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-ink-muted">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold leading-none text-ink-primary">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-ink-muted">{hint}</p> : null}
    </>
  );

  if (!onNavigate) {
    return (
      <div className="rounded-xl border border-line bg-white p-4 dark:bg-surface-raised">
        {body}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onNavigate}
      className="rounded-xl border border-line bg-white p-4 text-left transition hover:border-line-strong hover:shadow-sm dark:bg-surface-raised"
    >
      {body}
    </button>
  );
}

function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex flex-col overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised ${className ?? ''}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-soft px-4 py-2.5">
        <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-secondary">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Revamp §10 — a compact summary of the space: progress/status, recent activity,
 * upcoming work, members. Every summary item links to the relevant work, and
 * the Overview deliberately avoids becoming an analytics dashboard.
 */
export function SpaceOverview({
  space,
  members,
  onOpenItem,
}: {
  space: Space;
  members: Member[];
  onOpenItem: (item: WorkItem) => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: WorkItem[] }>(
      `/api/v1/projects/${space.id}/tasks?limit=${PAGE_LIMIT}`,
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
        setError(err instanceof Error ? err.message : 'Could not load this space');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [space.id, nonce]);

  const stats = useMemo(() => {
    const total = items.length;
    const done = items.filter((i) => i.status === 'done').length;
    const inProgress = items.filter((i) => i.status === 'in_progress').length;
    const overdue = items.filter((i) => isOverdue(i.dueDate, i.status)).length;
    const blocked = items.filter((i) => i.status === 'blocked' || (i.blockedBy?.length ?? 0) > 0).length;
    return {
      total,
      done,
      inProgress,
      overdue,
      blocked,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [items]);

  const recent = useMemo(
    () =>
      [...items]
        .sort(
          (a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime(),
        )
        .slice(0, 6),
    [items],
  );

  const upcoming = useMemo(
    () =>
      items
        .filter((i) => i.dueDate && i.status !== 'done' && i.status !== 'canceled')
        .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
        .slice(0, 6),
    [items],
  );

  if (denied) return <PermissionDenied />;

  if (error && items.length === 0) {
    return (
      <div className="p-5">
        <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-6xl space-y-5">
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Work items"
              value={stats.total}
              hint={`${stats.done} done`}
              Icon={ListTodo}
              onNavigate={() => router.push(tabHref(space.id, 'list'))}
            />
            <StatCard
              label="In progress"
              value={stats.inProgress}
              Icon={TrendingUp}
              onNavigate={() => router.push(tabHref(space.id, 'board'))}
            />
            <StatCard
              label="Overdue"
              value={stats.overdue}
              hint={stats.overdue > 0 ? 'Needs attention' : 'Nothing overdue'}
              Icon={AlertTriangle}
            />
            <StatCard
              label="Members"
              value={members.length || space.counters?.members || 0}
              Icon={Users}
              onNavigate={() => router.push(tabHref(space.id, 'members'))}
            />
          </div>
        )}

        {/* Progress — counts are derived from live items, not stored blobs. */}
        <Panel title="Progress">
          <div className="p-4">
            {loading ? (
              <Skeleton className="h-16 w-full" />
            ) : stats.total === 0 ? (
              <EmptyState
                icon={<ListTodo className="h-5 w-5" />}
                title="No work items yet"
                body={`${space.name} has no work items. Create the first one to get started.`}
                action={
                  <Button variant="primary" onClick={() => router.push(tabHref(space.id, 'list'))}>
                    Go to List
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-surface-hover">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${stats.percent}%`,
                        backgroundColor: space.color || 'var(--primary)',
                      }}
                      role="progressbar"
                      aria-valuenow={stats.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Completion"
                    />
                  </div>
                  <span className="w-11 shrink-0 text-right text-[13px] font-bold text-ink-primary">
                    {stats.percent}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-ink-muted">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-success" aria-hidden />
                    {stats.done} done
                  </span>
                  <span>{stats.inProgress} in progress</span>
                  {stats.blocked > 0 ? (
                    <span className="flex items-center gap-1 font-semibold text-danger">
                      <AlertTriangle className="h-3 w-3" aria-hidden />
                      {stats.blocked} blocked
                    </span>
                  ) : null}
                  {stats.overdue > 0 ? (
                    <span className="font-semibold text-danger">{stats.overdue} overdue</span>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Recent activity"
            action={
              <button
                type="button"
                onClick={() => router.push(tabHref(space.id, 'list'))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition hover:underline"
              >
                View all
                <ArrowRight className="h-3 w-3" aria-hidden />
              </button>
            }
          >
            {loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12px] text-ink-muted">
                Nothing has happened in this space yet.
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {recent.map((item) => (
                  <li key={String(item.id)}>
                    <button
                      type="button"
                      onClick={() => onOpenItem(item)}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-ink-primary">
                          {item.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-2 text-[10px] text-ink-muted">
                          <Activity className="h-2.5 w-2.5" aria-hidden />
                          Updated {timeAgo(item.updatedAt)}
                        </span>
                      </span>
                      <StatusBadge status={item.status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Upcoming work"
            action={
              <button
                type="button"
                onClick={() => router.push(tabHref(space.id, 'calendar'))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition hover:underline"
              >
                Calendar
                <ArrowRight className="h-3 w-3" aria-hidden />
              </button>
            }
          >
            {loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : upcoming.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12px] text-ink-muted">
                No dated work items. Add a due date to see them here.
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {upcoming.map((item) => {
                  const overdue = isOverdue(item.dueDate, item.status);
                  return (
                    <li key={String(item.id)}>
                      <button
                        type="button"
                        onClick={() => onOpenItem(item)}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg border text-[9px] font-bold leading-none ${
                            overdue
                              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
                              : 'border-line bg-background-soft text-ink-muted'
                          }`}
                        >
                          <span className="uppercase">
                            {formatDate(item.dueDate).split(' ')[0]}
                          </span>
                          <span className="mt-0.5 text-[13px] text-ink-primary">
                            {formatDate(item.dueDate).split(' ')[1]?.replace(',', '')}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink-primary">
                            {item.title}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5">
                            <PriorityBadge priority={item.priority} />
                            <StatusBadge status={item.status} />
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <Panel
          title="Members"
          action={
            <button
              type="button"
              onClick={() => router.push(tabHref(space.id, 'members'))}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition hover:underline"
            >
              Manage
              <ArrowRight className="h-3 w-3" aria-hidden />
            </button>
          }
        >
          <div className="p-4">
            {loading ? (
              <Skeleton className="h-10 w-40" />
            ) : members.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <Users className="h-5 w-5 text-ink-muted" aria-hidden />
                <p className="text-[12px] text-ink-muted">No members yet.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => router.push(tabHref(space.id, 'members'))}
                >
                  Invite people
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <AvatarStack
                  people={members.map((m) => ({
                    id: String(m.id),
                    name: m.name,
                    avatarUrl: m.avatarUrl,
                  }))}
                  max={6}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink-primary">
                    {members.length} member{members.length === 1 ? '' : 's'}
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {members
                      .slice(0, 3)
                      .map((m) => m.name ?? m.username)
                      .filter(Boolean)
                      .join(', ')}
                    {members.length > 3 ? '…' : ''}
                  </p>
                </div>
              </div>
            )}
          </div>
        </Panel>

        {space.startDate || space.targetDate ? (
          <Panel title="Timeline">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-[12px] text-ink-secondary">
              {space.startDate ? (
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                  Starts {formatDate(space.startDate)}
                </span>
              ) : null}
              {space.targetDate ? (
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                  Target {formatDate(space.targetDate)}
                </span>
              ) : null}
            </div>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
