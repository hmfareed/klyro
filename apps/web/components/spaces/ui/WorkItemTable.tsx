'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBookmarks } from '../lib/BookmarksContext';
import { Avatar, UnassignedAvatar } from './Avatar';
import { PriorityBadge, StatusBadge, statusTone } from './Badge';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from './Menu';
import { timeAgo, isOverdue } from '../lib/api';
import { WORK_PRIORITIES, WORK_STATUSES, workItemHref, type Member, type WorkItem } from '../lib/space';

export interface ListFilters {
  statuses: string[];
  priorities: string[];
  assignees: string[];
  types: string[];
  due: 'any' | 'overdue' | 'today' | 'week' | 'none';
}

export const EMPTY_FILTERS: ListFilters = {
  statuses: [],
  priorities: [],
  assignees: [],
  types: [],
  due: 'any',
};

export function activeFilterCount(f: ListFilters): number {
  return (
    f.statuses.length +
    f.priorities.length +
    f.assignees.length +
    f.types.length +
    (f.due === 'any' ? 0 : 1)
  );
}

/** Revamp §18 — filters are additive and each active one is a removable chip. */
export function applyFilters(items: WorkItem[], f: ListFilters, term: string): WorkItem[] {
  const needle = term.trim().toLowerCase();
  const now = Date.now();
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const endOfWeek = now + 7 * 86400000;

  return items.filter((item) => {
    if (needle) {
      const haystack = [item.title, item.key, item.description, ...(item.labelIds ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    if (f.statuses.length && !f.statuses.includes(item.status ?? '')) return false;
    if (f.priorities.length && !f.priorities.includes(item.priority ?? '')) return false;
    if (f.types.length && !f.types.includes(item.type ?? '')) return false;
    if (f.assignees.length) {
      const ids = item.assigneeIds ?? [];
      if (!f.assignees.some((id) => ids.includes(id))) return false;
    }
    if (f.due === 'overdue' && !isOverdue(item.dueDate, item.status)) return false;
    if (f.due === 'none' && item.dueDate) return false;
    if (f.due === 'today') {
      if (!item.dueDate) return false;
      const t = new Date(item.dueDate).getTime();
      if (t < now || t > endOfToday.getTime()) return false;
    }
    if (f.due === 'week') {
      if (!item.dueDate) return false;
      const t = new Date(item.dueDate).getTime();
      if (t < now || t > endOfWeek) return false;
    }
    return true;
  });
}

const PRIORITY_RANK: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  no_priority: 4,
  none: 4,
};

export function sortItems(items: WorkItem[], sortBy: string): WorkItem[] {
  const out = [...items];
  switch (sortBy) {
    case 'created':
      return out.sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
      );
    case 'due':
      return out.sort((a, b) => {
        const at = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bt = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return at - bt;
      });
    case 'priority':
      return out.sort(
        (a, b) =>
          (PRIORITY_RANK[a.priority ?? 'no_priority'] ?? 5) -
          (PRIORITY_RANK[b.priority ?? 'no_priority'] ?? 5),
      );
    case 'key':
      return out.sort((a, b) =>
        (a.key ?? '').localeCompare(b.key ?? '', undefined, { numeric: true }),
      );
    case 'updated':
    default:
      return out.sort(
        (a, b) =>
          new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime(),
      );
  }
}

export interface Group {
  key: string;
  label: string;
  items: WorkItem[];
}

export function groupItems(items: WorkItem[], groupBy: string, members: Member[]): Group[] {
  if (groupBy === 'none') return [{ key: 'all', label: '', items }];

  const bucket = (key: string, label: string) => {
    const list = items.filter((item) => {
      if (groupBy === 'status') return (item.status ?? 'todo') === key;
      if (groupBy === 'priority') return (item.priority ?? 'no_priority') === key;
      if (groupBy === 'type') return (item.type ?? 'task') === key;
      if (groupBy === 'assignee') {
        const ids = item.assigneeIds ?? [];
        return key === '__none__' ? ids.length === 0 : ids.includes(key);
      }
      return false;
    });
    return { key, label, items: list };
  };

  let groups: Group[];
  if (groupBy === 'status') {
    groups = WORK_STATUSES.map((s) => bucket(s, statusTone(s).label));
  } else if (groupBy === 'priority') {
    groups = WORK_PRIORITIES.map((p) => bucket(p, p === 'no_priority' ? 'No priority' : p[0]!.toUpperCase() + p.slice(1)));
  } else if (groupBy === 'type') {
    groups = ['task', 'bug', 'feature', 'chore'].map((t) =>
      bucket(t, t[0]!.toUpperCase() + t.slice(1)),
    );
  } else {
    groups = members
      .filter((m) => items.some((i) => (i.assigneeIds ?? []).includes(String(m.id))))
      .map((m) => bucket(String(m.id), m.name || m.username || 'Member'));
    groups.push(bucket('__none__', 'Unassigned'));
  }

  // Preserve canonical order, drop empty groups.
  return groups.filter((g) => g.items.length > 0);
}

function assigneeOf(item: WorkItem, members: Member[]): Member | null {
  const ids = item.assigneeIds ?? [];
  if (ids.length === 0) return null;
  return members.find((m) => ids.includes(String(m.id))) ?? null;
}

/** Revamp §11 first column: bulk-selection checkbox. */
function SelectBox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        aria-label={label}
        onChange={onChange}
        onClick={(e) => e.stopPropagation()}
        className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-line-strong bg-white transition checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 dark:bg-transparent"
        ref={(el) => {
          if (el) el.indeterminate = Boolean(indeterminate);
        }}
      />
      <svg
        className="pointer-events-none absolute h-3 w-3 text-primary-on opacity-0 peer-checked:opacity-100"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <polyline points="2,6.5 4.5,9 10,3" />
      </svg>
      <span
        className={cn(
          'pointer-events-none absolute h-[2px] w-2 rounded-full bg-primary-on opacity-0',
          indeterminate && 'opacity-100',
        )}
        aria-hidden
      />
    </span>
  );
}

/**
 * Revamp §11 — compact, readable rows with meaningful column headers:
 * checkbox, title/key, assignee, status, priority, due date, updated, actions.
 */
export function WorkItemTable({
  items,
  members,
  selected,
  onToggle,
  onToggleAll,
  onOpen,
  flashId,
  onMutate,
  emptyState,
  footerCount,
}: {
  items: WorkItem[];
  members: Member[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  onOpen: (item: WorkItem) => void;
  flashId?: string | null;
  onMutate: (item: WorkItem, patch: Record<string, unknown>) => void;
  emptyState: React.ReactNode;
  footerCount?: number;
}) {
  const allSelected = items.length > 0 && items.every((i) => selected.has(String(i.id)));
  const someSelected = items.some((i) => selected.has(String(i.id)));

  if (items.length === 0) return <>{emptyState}</>;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line-soft text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <th scope="col" className="w-10 px-3 py-2.5">
                <SelectBox
                  checked={allSelected}
                  indeterminate={!allSelected && someSelected}
                  onChange={onToggleAll}
                  label="Select all work items"
                />
              </th>
              <th scope="col" className="px-2 py-2.5 font-bold">
                Title
              </th>
              <th scope="col" className="w-[168px] px-3 py-2.5 font-bold">
                Assignee
              </th>
              <th scope="col" className="w-[124px] px-3 py-2.5 font-bold">
                Status
              </th>
              <th scope="col" className="w-[104px] px-3 py-2.5 font-bold">
                Priority
              </th>
              <th scope="col" className="w-[116px] px-3 py-2.5 font-bold">
                Due date
              </th>
              <th scope="col" className="w-[104px] px-3 py-2.5 font-bold">
                Updated
              </th>
              <th scope="col" className="w-10 px-3 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {items.map((item) => {
              const id = String(item.id);
              const isSelected = selected.has(id);
              const assignee = assigneeOf(item, members);
              const overdue = isOverdue(item.dueDate, item.status);

              return (
                <tr
                  key={id}
                  tabIndex={0}
                  onClick={() => onOpen(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpen(item);
                    }
                  }}
                  className={cn(
                    'group cursor-pointer transition',
                    isSelected ? 'bg-primary-soft/50' : 'hover:bg-slate-50 dark:hover:bg-surface-hover',
                    flashId === id && 'animate-[klyro-rise_600ms_ease]',
                  )}
                >
                  <td className="px-3 py-2.5 align-middle">
                    <SelectBox
                      checked={isSelected}
                      onChange={() => onToggle(id)}
                      label={`Select ${item.key ?? item.title}`}
                    />
                  </td>

                  <td className="px-2 py-2.5 align-middle">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-7 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--border)' }}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          {item.key ? (
                            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                              {item.key}
                            </span>
                          ) : null}
                          <span className="truncate text-[13px] font-semibold text-ink-primary">
                            {item.title}
                          </span>
                          {item.blockedBy?.length ? (
                            <span
                              title="Blocked"
                              className="shrink-0 text-[10px] font-bold text-danger"
                            >
                              ⊘ Blocked
                            </span>
                          ) : null}
                        </span>
                        {item.description ? (
                          <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    {assignee ? (
                      <span className="flex items-center gap-1.5">
                        <Avatar
                          name={assignee.name}
                          avatarUrl={assignee.avatarUrl}
                          size="xs"
                        />
                        <span className="truncate text-[12px] text-ink-secondary">
                          {assignee.name || assignee.username}
                        </span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                        <UnassignedAvatar size="xs" />
                        Unassigned
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    <StatusBadge status={item.status} />
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    <PriorityBadge priority={item.priority} />
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    {item.dueDate ? (
                      <span
                        className={cn(
                          'text-[12px]',
                          overdue ? 'font-semibold text-danger' : 'text-ink-secondary',
                        )}
                      >
                        {new Date(item.dueDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    ) : (
                      <span className="text-[12px] text-ink-muted">—</span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    <span className="text-[12px] text-ink-muted">{timeAgo(item.updatedAt)}</span>
                  </td>

                  <td className="px-3 py-2.5 align-middle">
                    <RowMenu item={item} onMutate={onMutate} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-line-soft px-4 py-2.5 text-[11px] font-medium text-ink-muted">
        {footerCount ?? items.length} item{(footerCount ?? items.length) === 1 ? '' : 's'}
        {selected.size > 0 ? ` · ${selected.size} selected` : ''}
      </div>
    </div>
  );
}

function RowMenu({
  item,
  onMutate,
}: {
  item: WorkItem;
  onMutate: (item: WorkItem, patch: Record<string, unknown>) => void;
}) {
  const { isBookmarked, toggle: toggleBookmark } = useBookmarks();
  const marked = isBookmarked('task', String(item.id));

  return (
    <Menu
      width="w-52"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Actions for ${item.key ?? item.title}`}
          onClick={(e) => e.stopPropagation()}
          className="rounded-lg p-1.5 text-ink-muted opacity-0 transition hover:bg-slate-200 hover:text-ink-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 [&:hover]:opacity-100"
        >
          <MoreHorizontalIcon />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Move to</MenuLabel>
          {WORK_STATUSES.map((s) => (
            <MenuItem
              key={s}
              disabled={item.status === s}
              onClick={() => {
                close();
                onMutate(item, { status: s });
              }}
            >
              <StatusBadge status={s} />
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              toggleBookmark({
                workspaceId: String(item.workspaceId ?? ''),
                resourceType: 'task',
                resourceId: String(item.id),
                title: item.title,
                subtitle: item.key,
                url: workItemHref(item.projectId ?? '', String(item.id)),
              }).catch(() => {
                /* the store rolls the optimistic update back on its own */
              });
            }}
          >
            <Bookmark
              className={cn(
                'h-3.5 w-3.5 shrink-0',
                marked && 'fill-current text-amber-500',
              )}
              aria-hidden
            />
            {marked ? 'Remove from bookmarks' : 'Add to bookmarks'}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              onMutate(item, { archivedAt: new Date().toISOString() });
            }}
          >
            Archive item
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function MoreHorizontalIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}
