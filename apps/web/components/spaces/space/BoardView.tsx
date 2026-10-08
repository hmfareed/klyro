'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Plus, GripVertical, AlertTriangle, Check } from 'lucide-react';
import { Button } from '../ui/Button';
import { Avatar, UnassignedAvatar } from '../ui/Avatar';
import { PriorityBadge, statusTone } from '../ui/Badge';
import { EmptyState, ErrorState, PermissionDenied, Skeleton } from '../ui/States';
import { apiFetch, apiFetchEnvelope, isOverdue } from '../lib/api';
import { type Member, workItemHref, type WorkItem } from '../lib/space';
import { BookmarkToggle } from '@/components/bookmarks/BookmarkToggle';
import { CreateWorkItemDialog } from '../dialogs/CreateWorkItemDialog';
import { cn } from '@/lib/utils';

/** Columns the board shows, in workflow order (§13). */
const BOARD_COLUMNS = ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done'] as const;

const PAGE_LIMIT = 200;

function Card({
  item,
  members,
  onOpen,
  onDragStart,
  isDragging,
}: {
  item: WorkItem;
  members: Member[];
  onOpen: (item: WorkItem) => void;
  onDragStart: (id: string) => void;
  isDragging: boolean;
}) {
  const ids = item.assigneeIds ?? [];
  const assignee = members.find((m) => ids.includes(String(m.id))) ?? null;
  const overdue = isOverdue(item.dueDate, item.status);

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(item.id));
        onDragStart(String(item.id));
      }}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(item);
      }}
      tabIndex={0}
      role="button"
      aria-label={`${item.key ?? ''} ${item.title}`}
      className={cn(
        'group cursor-pointer rounded-lg border border-line bg-white p-2.5 shadow-sm transition hover:border-line-strong hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-raised',
        isDragging && 'opacity-40',
      )}
    >
      <div className="flex items-start gap-1.5">
        <GripVertical
          className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-grab text-ink-muted opacity-0 transition group-hover:opacity-100"
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          {item.key ? (
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">
              {item.key}
            </p>
          ) : null}
          <p className="mt-0.5 line-clamp-3 text-[13px] font-semibold leading-snug text-ink-primary">
            {item.title}
          </p>
        </div>
        <BookmarkToggle
          workspaceId={item.workspaceId}
          resourceType="task"
          resourceId={String(item.id)}
          title={item.title}
          subtitle={item.key}
          url={workItemHref(item.projectId ?? '', String(item.id))}
          size="sm"
          className="shrink-0 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-5">
        <PriorityBadge priority={item.priority} />
        {item.dueDate ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
              overdue
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-line bg-background-soft text-ink-muted',
            )}
          >
            <CalendarClock className="h-2.5 w-2.5" aria-hidden />
            {new Date(item.dueDate).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        ) : null}
      </div>

      <div className="mt-2 flex items-center justify-between pl-5">
        {assignee ? (
          <Avatar name={assignee.name} avatarUrl={assignee.avatarUrl} size="xs" />
        ) : (
          <UnassignedAvatar size="xs" />
        )}
        {item.blockedBy?.length ? (
          <span className="text-[10px] font-bold text-danger">⊘ Blocked</span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Revamp §13 — columns per status, cards show key/title/assignee/priority/due
 * date, drag-and-drop changes status, and the change is persisted with
 * lightweight feedback. Uses the same filter model as the List view.
 */
export function BoardView({
  spaceId,
  members,
  onOpenItem,
  onChanged,
}: {
  spaceId: string;
  members: Member[];
  onOpenItem: (item: WorkItem) => void;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [createIn, setCreateIn] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: WorkItem[] }>(
      `/api/v1/projects/${spaceId}/tasks?limit=${PAGE_LIMIT}&sortBy=boardOrder`,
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
        setError(err instanceof Error ? err.message : 'Could not load the board');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, nonce]);

  const byStatus = useMemo(() => {
    const map = new Map<string, WorkItem[]>();
    for (const column of BOARD_COLUMNS) map.set(column, []);
    for (const item of items) {
      const key = BOARD_COLUMNS.includes(item.status as any) ? item.status! : 'todo';
      map.get(key)!.push(item);
    }
    return map;
  }, [items]);

  const move = useCallback(
    async (itemId: string, status: string) => {
      const item = items.find((i) => String(i.id) === itemId);
      if (!item || item.status === status) return;

      // Optimistic: the card lands in the new column immediately.
      setItems((prev) =>
        prev.map((row) => (String(row.id) === itemId ? { ...row, status } : row)),
      );
      setSaved(String(itemId));
      window.setTimeout(() => setSaved(null), 1600);

      try {
        // The server permission-checks the status change (§13, §19).
        await apiFetch(`/api/v1/tasks/${itemId}`, { method: 'PATCH', body: { status } });
        onChanged();
      } catch (err) {
        setItems((prev) =>
          prev.map((row) => (String(row.id) === itemId ? item : row)),
        );
        setError(err instanceof Error ? err.message : 'Could not move the work item');
      }
    },
    [items, onChanged],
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
    <div className="flex min-h-0 flex-1 flex-col">
      {error ? (
        <p className="flex items-center gap-2 border-b border-line-soft bg-red-50 px-5 py-2 text-[11px] font-medium text-danger dark:bg-red-950/40">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden p-5">
        {loading ? (
          <div className="flex h-full gap-3">
            {BOARD_COLUMNS.map((c) => (
              <div key={c} className="w-[280px] shrink-0 space-y-2">
                <Skeleton className="h-6 w-28" />
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-lg" />
                ))}
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Plus className="h-5 w-5" />}
            title="Nothing on the board yet"
            body="Create a work item and it will appear in To Do. Drag cards between columns to change their status."
            action={
              <Button variant="primary" onClick={() => setCreateIn('todo')}>
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Create item
              </Button>
            }
          />
        ) : (
          <div className="flex h-full gap-3">
            {BOARD_COLUMNS.map((column) => {
              const list = byStatus.get(column) ?? [];
              const tone = statusTone(column);
              const isTarget = dropTarget === column && dragging !== null;

              return (
                <div
                  key={column}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dropTarget !== column) setDropTarget(column);
                  }}
                  onDragLeave={() => setDropTarget((t) => (t === column ? null : t))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain');
                    setDropTarget(null);
                    setDragging(null);
                    if (id) void move(id, column);
                  }}
                  className={cn(
                    'flex h-full w-[280px] shrink-0 flex-col rounded-xl border bg-background-soft transition dark:bg-surface-sunken/40',
                    isTarget ? 'border-primary ring-2 ring-primary/25' : 'border-line-soft',
                  )}
                >
                  <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden className="text-[10px] text-ink-muted">
                        {tone.glyph}
                      </span>
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink-secondary">
                        {tone.label}
                      </h3>
                      <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-ink-muted dark:bg-surface-hover">
                        {list.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCreateIn(column)}
                      aria-label={`Create item in ${tone.label}`}
                      className="rounded-md p-1 text-ink-muted transition hover:bg-slate-200 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                    {list.map((item) => (
                      <Card
                        key={String(item.id)}
                        item={item}
                        members={members}
                        onOpen={onOpenItem}
                        onDragStart={setDragging}
                        isDragging={dragging === String(item.id)}
                      />
                    ))}
                    {list.length === 0 ? (
                      <p className="px-2 py-6 text-center text-[11px] text-ink-muted">
                        {isTarget ? 'Drop here' : 'No items'}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {saved ? (
        <span className="pointer-events-none fixed bottom-5 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink-primary px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg">
          <Check className="h-3 w-3" aria-hidden />
          Status updated
        </span>
      ) : null}

      {createIn ? (
        <CreateWorkItemDialog
          spaceId={spaceId}
          open
          defaultType="task"
          onClose={() => setCreateIn(null)}
          onCreated={(item) => {
            setCreateIn(null);
            setItems((prev) => [
              { ...item, status: item.status ?? createIn },
              ...prev,
            ]);
            onChanged();
          }}
        />
      ) : null}
    </div>
  );
}
