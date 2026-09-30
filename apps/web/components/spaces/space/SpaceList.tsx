'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  ListPlus,
  CheckSquare,
  Ban,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '../ui/Menu';
import { Avatar } from '../ui/Avatar';
import { StatusBadge } from '../ui/Badge';
import { EmptyState, ErrorState, PermissionDenied, SkeletonRows } from '../ui/States';
import {
  EMPTY_FILTERS,
  WorkItemTable,
  activeFilterCount,
  applyFilters,
  groupItems,
  sortItems,
  type ListFilters,
} from '../ui/WorkItemTable';
import { apiFetch, apiFetchEnvelope, useDebounced } from '../lib/api';
import { GROUP_BY, SORT_BY, WORK_ITEM_TYPES, tabHref, type Member, type WorkItem } from '../lib/space';
import { CreateWorkItemDialog } from '../dialogs/CreateWorkItemDialog';

const PAGE_LIMIT = 200;

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function FilterMenu({
  filters,
  setFilters,
  members,
  count,
}: {
  filters: ListFilters;
  setFilters: (next: ListFilters) => void;
  members: Member[];
  count: number;
}) {
  return (
    <Menu
      width="w-64"
      align="end"
      trigger={(props) => (
        <Button variant="secondary" {...props} className="pr-2.5">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Filter
          {count > 0 ? (
            <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-on">
              {count}
            </span>
          ) : null}
        </Button>
      )}
    >
      {() => (
        <div className="max-h-[420px] overflow-y-auto">
          <MenuLabel>Status</MenuLabel>
          <div className="space-y-0.5 px-1 pb-1">
            {[
              'backlog',
              'todo',
              'in_progress',
              'in_review',
              'blocked',
              'done',
            ].map((s) => (
              <label
                key={s}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[13px] text-ink-secondary transition hover:bg-slate-50 dark:hover:bg-surface-hover"
              >
                <input
                  type="checkbox"
                  checked={filters.statuses.includes(s)}
                  onChange={() =>
                    setFilters({ ...filters, statuses: toggle(filters.statuses, s) })
                  }
                  className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong accent-[var(--primary)]"
                />
                <StatusBadge status={s} />
              </label>
            ))}
          </div>

          <MenuSeparator />
          <MenuLabel>Priority</MenuLabel>
          <div className="space-y-0.5 px-1 pb-1">
            {['urgent', 'high', 'medium', 'low'].map((p) => (
              <label
                key={p}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[13px] capitalize text-ink-secondary transition hover:bg-slate-50 dark:hover:bg-surface-hover"
              >
                <input
                  type="checkbox"
                  checked={filters.priorities.includes(p)}
                  onChange={() =>
                    setFilters({ ...filters, priorities: toggle(filters.priorities, p) })
                  }
                  className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong accent-[var(--primary)]"
                />
                {p}
              </label>
            ))}
          </div>

          <MenuSeparator />
          <MenuLabel>Type</MenuLabel>
          <div className="space-y-0.5 px-1 pb-1">
            {WORK_ITEM_TYPES.map((t) => (
              <label
                key={t.key}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[13px] text-ink-secondary transition hover:bg-slate-50 dark:hover:bg-surface-hover"
              >
                <input
                  type="checkbox"
                  checked={filters.types.includes(t.key)}
                  onChange={() =>
                    setFilters({ ...filters, types: toggle(filters.types, t.key) })
                  }
                  className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong accent-[var(--primary)]"
                />
                {t.label}
              </label>
            ))}
          </div>

          {members.length > 0 ? (
            <>
              <MenuSeparator />
              <MenuLabel>Assignee</MenuLabel>
              <div className="max-h-40 space-y-0.5 overflow-y-auto px-1 pb-1">
                {members.map((m) => (
                  <label
                    key={String(m.id)}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[13px] text-ink-secondary transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                  >
                    <input
                      type="checkbox"
                      checked={filters.assignees.includes(String(m.id))}
                      onChange={() =>
                        setFilters({
                          ...filters,
                          assignees: toggle(filters.assignees, String(m.id)),
                        })
                      }
                      className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong accent-[var(--primary)]"
                    />
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate">{m.name || m.username}</span>
                  </label>
                ))}
              </div>
            </>
          ) : null}

          <MenuSeparator />
          <MenuLabel>Due date</MenuLabel>
          <div className="px-1 pb-1">
            <Select
              value={filters.due}
              onChange={(e) => setFilters({ ...filters, due: e.target.value as ListFilters['due'] })}
              className="h-8 py-1 text-[12px]"
            >
              <option value="any">Any</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="week">Due this week</option>
              <option value="none">No due date</option>
            </Select>
          </div>

          {count > 0 ? (
            <>
              <MenuSeparator />
              <div className="px-1 pb-1">
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold text-danger transition hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  Clear all filters
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}
    </Menu>
  );
}

/**
 * Revamp §11 — the List view: search, additive filter chips, grouping, sorting,
 * bulk selection, and compact rows. Filter and sort state lives in the URL so a
 * link to this view is shareable and survives refresh (§26).
 */
export function SpaceList({
  spaceId,
  spaceName,
  members,
  onOpenItem,
  onChanged,
}: {
  spaceId: string;
  spaceName?: string;
  members: Member[];
  onOpenItem: (item: WorkItem) => void;
  onChanged: () => void;
}) {
  const params = useSearchParams();

  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);

  const [search, setSearch] = useState(params.get('q') ?? '');
  const [filters, setFilters] = useState<ListFilters>(EMPTY_FILTERS);
  const [groupBy, setGroupBy] = useState(params.get('group') ?? 'none');
  const [sortBy, setSortBy] = useState(params.get('sort') ?? 'updated');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(params.get('focus'));
  const [busy, setBusy] = useState(false);
  const debounced = useDebounced(search, 200);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: WorkItem[] }>(
      `/api/v1/projects/${spaceId}/tasks?limit=${PAGE_LIMIT}&sortBy=${
        sortBy === 'updated' ? '' : sortBy
      }`,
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
        setError(err instanceof Error ? err.message : 'Could not load work items');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, sortBy, nonce]);

  // Clear the ?focus= highlight once the user has had a moment with it.
  useEffect(() => {
    if (!flashId) return;
    const t = setTimeout(() => setFlashId(null), 2400);
    return () => clearTimeout(t);
  }, [flashId]);

  // Keep the URL in sync so the view is shareable and refresh-safe (§26).
  useEffect(() => {
    const next = new URLSearchParams();
    if (debounced.trim()) next.set('q', debounced.trim());
    if (groupBy !== 'none') next.set('group', groupBy);
    if (sortBy !== 'updated') next.set('sort', sortBy);
    const query = next.toString();
    const target = query
      ? `${tabHref(spaceId, 'list')}?${query}`
      : tabHref(spaceId, 'list');
    window.history.replaceState(null, '', target);
  }, [debounced, groupBy, sortBy, spaceId]);

  const visible = useMemo(() => {
    const filtered = applyFilters(items, filters, debounced);
    return sortItems(filtered, sortBy);
  }, [items, filters, debounced, sortBy]);

  const groups = useMemo(
    () => groupItems(visible, groupBy, members),
    [visible, groupBy, members],
  );

  const filterCount = activeFilterCount(filters);

  const mutate = useCallback(
    async (item: WorkItem, patch: Record<string, unknown>) => {
      // Optimistic — the row updates immediately and rolls back on failure.
      setItems((prev) =>
        prev.map((row) => (String(row.id) === String(item.id) ? { ...row, ...patch } : row)),
      );
      try {
        await apiFetch(`/api/v1/tasks/${item.id}`, { method: 'PATCH', body: patch });
        onChanged();
      } catch (err) {
        setItems((prev) =>
          prev.map((row) => (String(row.id) === String(item.id) ? item : row)),
        );
        setError(err instanceof Error ? err.message : 'Could not update the work item');
      }
    },
    [onChanged],
  );

  const bulkArchive = async () => {
    if (selected.size === 0) return;
    setBusy(true);
    setError('');
    try {
      await Promise.all(
        Array.from(selected).map((id) =>
          apiFetch(`/api/v1/tasks/${id}`, {
            method: 'PATCH',
            body: { archivedAt: new Date().toISOString() },
          }).catch(() => null),
        ),
      );
      setSelected(new Set());
      setNonce((n) => n + 1);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) => {
      const all = visible.every((i) => prev.has(String(i.id)));
      const next = new Set(prev);
      for (const item of visible) {
        if (all) next.delete(String(item.id));
        else next.add(String(item.id));
      }
      return next;
    });

  const chips = useMemo(() => {
    const out: { label: string; onClear: () => void }[] = [];
    for (const s of filters.statuses) {
      out.push({
        label: `Status: ${s.replace(/_/g, ' ')}`,
        onClear: () => setFilters({ ...filters, statuses: filters.statuses.filter((x) => x !== s) }),
      });
    }
    for (const p of filters.priorities) {
      out.push({
        label: `Priority: ${p}`,
        onClear: () =>
          setFilters({ ...filters, priorities: filters.priorities.filter((x) => x !== p) }),
      });
    }
    for (const t of filters.types) {
      out.push({
        label: `Type: ${t}`,
        onClear: () => setFilters({ ...filters, types: filters.types.filter((x) => x !== t) }),
      });
    }
    for (const a of filters.assignees) {
      const member = members.find((m) => String(m.id) === a);
      out.push({
        label: `Assignee: ${member?.name ?? member?.username ?? 'Unknown'}`,
        onClear: () =>
          setFilters({ ...filters, assignees: filters.assignees.filter((x) => x !== a) }),
      });
    }
    if (filters.due !== 'any') {
      out.push({
        label: `Due: ${filters.due}`,
        onClear: () => setFilters({ ...filters, due: 'any' }),
      });
    }
    return out;
  }, [filters, members]);

  if (denied) return <PermissionDenied />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Revamp §11 — toolbar: search, filter, group, sort. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search in this space…"
            aria-label="Search in this space"
            className="h-9 pl-9"
          />
        </div>

        <FilterMenu
          filters={filters}
          setFilters={setFilters}
          members={members}
          count={filterCount}
        />

        <Menu
          width="w-48"
          align="end"
          trigger={(props) => (
            <Button variant="secondary" {...props} className="pr-2.5">
              {GROUP_BY.find((g) => g.value === groupBy)?.label ?? 'Group'}
            </Button>
          )}
        >
          {(close) => (
            <>
              <MenuLabel>Group by</MenuLabel>
              {GROUP_BY.map((g) => (
                <MenuItem
                  key={g.value}
                  onClick={() => {
                    close();
                    setGroupBy(g.value);
                  }}
                >
                  {g.label}
                </MenuItem>
              ))}
            </>
          )}
        </Menu>

        <Menu
          width="w-48"
          align="end"
          trigger={(props) => (
            <Button variant="secondary" {...props} className="pr-2.5">
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden />
              {SORT_BY.find((s) => s.value === sortBy)?.label ?? 'Sort'}
            </Button>
          )}
        >
          {(close) => (
            <>
              <MenuLabel>Sort by</MenuLabel>
              {SORT_BY.map((s) => (
                <MenuItem
                  key={s.value}
                  onClick={() => {
                    close();
                    setSortBy(s.value);
                  }}
                >
                  {s.label}
                </MenuItem>
              ))}
            </>
          )}
        </Menu>

        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 ? (
            <>
              <span className="text-[11px] font-semibold text-ink-muted">
                {selected.size} selected
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={bulkArchive}
                loading={busy}
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden />
                Archive
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
              <ListPlus className="h-3.5 w-3.5" aria-hidden />
              New item
            </Button>
          )}
        </div>
      </div>

      {/* Revamp §18 — active filters appear as removable chips. */}
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line-soft px-5 py-2">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onClear}
              className="inline-flex items-center gap-1 rounded-full border border-primary-border bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary transition hover:bg-primary/10"
            >
              {chip.label}
              <X className="h-3 w-3" aria-hidden />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="ml-1 text-[11px] font-semibold text-ink-muted transition hover:text-ink-primary"
          >
            Clear all
          </button>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {error && items.length === 0 ? (
          <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
        ) : loading ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <SkeletonRows rows={8} columns={4} />
          </div>
        ) : groupBy === 'none' ? (
          <WorkItemTable
            items={visible}
            members={members}
            selected={selected}
            onToggle={toggleOne}
            onToggleAll={toggleAll}
            onOpen={onOpenItem}
            onMutate={mutate}
            flashId={flashId}
            footerCount={items.length}
            emptyState={
              debounced.trim() || filterCount > 0 ? (
                <EmptyState
                  icon={<Ban className="h-5 w-5" />}
                  title="No matching work items"
                  body={
                    <>
                      Nothing matches “{debounced.trim()}” with the current filters.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setFilters(EMPTY_FILTERS);
                        }}
                        className="font-semibold text-primary hover:underline"
                      >
                        Clear search and filters
                      </button>
                    </>
                  }
                />
              ) : (
                <EmptyState
                  icon={<ListPlus className="h-5 w-5" />}
                  title="No work items yet"
                  body={
                    spaceName
                      ? `${spaceName} has no work items. Create the first one to get started.`
                      : 'Create the first work item to get started.'
                  }
                  action={
                    <Button variant="primary" onClick={() => setCreateOpen(true)}>
                      <ListPlus className="h-3.5 w-3.5" aria-hidden />
                      Create item
                    </Button>
                  }
                />
              )
            }
          />
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.key}>
                <div className="mb-2 flex items-center gap-2">
                  <h3 className="text-[12px] font-bold uppercase tracking-wider text-ink-secondary">
                    {group.label}
                  </h3>
                  <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-ink-muted dark:bg-surface-sunken">
                    {group.items.length}
                  </span>
                </div>
                <WorkItemTable
                  items={group.items}
                  members={members}
                  selected={selected}
                  onToggle={toggleOne}
                  onToggleAll={toggleAll}
                  onOpen={onOpenItem}
                  onMutate={mutate}
                  flashId={flashId}
                  footerCount={group.items.length}
                  emptyState={null}
                />
              </section>
            ))}
          </div>
        )}

        {items.length >= PAGE_LIMIT ? (
          <p className="mt-3 text-center text-[11px] text-ink-muted">
            Showing the most recent {PAGE_LIMIT} items. Narrow the search to see more.
          </p>
        ) : null}
      </div>

      {createOpen ? (
        <CreateWorkItemDialog
          spaceId={spaceId}
          open
          onClose={() => setCreateOpen(false)}
          onCreated={(item) => {
            setCreateOpen(false);
            setItems((prev) => [item, ...prev]);
            setFlashId(String(item.id));
            onChanged();
          }}
        />
      ) : null}
    </div>
  );
}
