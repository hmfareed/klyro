'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FolderKanban, Plus, LayoutGrid } from 'lucide-react';
import { Button } from '@/components/spaces/ui/Button';
import { Input, Select } from '@/components/spaces/ui/Input';
import { SpaceIcon } from '@/components/spaces/ui/SpaceIcon';
import { Tag } from '@/components/spaces/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '@/components/spaces/ui/States';
import { CreateSpaceDialog } from '@/components/spaces/dialogs/CreateSpaceDialog';
import { useSpaces, sortSpaces } from '@/components/spaces/lib/SpacesContext';
import { apiFetchEnvelope, timeAgo } from '@/components/spaces/lib/api';
import { tabHref, type WorkItem } from '@/components/spaces/lib/space';
import { useAuth } from '@/lib/auth-context';

const PAGE_LIMIT = 100;

/**
 * A Space *is* a Project, so this page is the portfolio view: every space you
 * can see, with cross-space filters. Opening a row enters that space's
 * workspace, which is the only place work items are managed (§2, §26).
 */
export default function ProjectsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { spaces, loading, error, reload, upsert } = useSpaces();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<'activity' | 'name' | 'progress'>('activity');
  const [createOpen, setCreateOpen] = useState(false);

  // Health roll-up needs live item counts, so sample the active spaces.
  const [counts, setCounts] = useState<Record<string, WorkItem[]>>({});
  const [counting, setCounting] = useState(false);

  const active = useMemo(
    () => sortSpaces(spaces.filter((s) => s.status !== 'archived')),
    [spaces],
  );

  useEffect(() => {
    if (active.length === 0) return;
    const controller = new AbortController();
    let alive = true;
    setCounting(true);

    Promise.all(
      active.slice(0, 12).map(async (space) => {
        try {
          const json = await apiFetchEnvelope<{ data?: WorkItem[] }>(
            `/api/v1/projects/${space.id}/tasks?limit=${PAGE_LIMIT}`,
            { signal: controller.signal },
          );
          return [String(space.id), Array.isArray(json?.data) ? json.data : []] as const;
        } catch {
          return [String(space.id), [] as WorkItem[]] as const;
        }
      }),
    ).then((pairs) => {
      if (!alive) return;
      setCounts(Object.fromEntries(pairs));
    });

    return () => {
      alive = false;
      controller.abort();
    };
  }, [active]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let list = active.filter((space) => {
      if (status !== 'all' && (space.status ?? 'active') !== status) return false;
      if (!needle) return true;
      return (
        space.name?.toLowerCase().includes(needle) ||
        space.description?.toLowerCase().includes(needle) ||
        space.key?.toLowerCase().includes(needle)
      );
    });

    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'progress') {
      list = [...list].sort(
        (a, b) => (b.progress?.percent ?? 0) - (a.progress?.percent ?? 0),
      );
    }
    return list;
  }, [active, search, status, sort]);

  const totals = useMemo(() => {
    let done = 0;
    let open = 0;
    let overdue = 0;
    for (const list of Object.values(counts)) {
      for (const item of list) {
        if (item.status === 'done') done += 1;
        else open += 1;
        if (item.dueDate && item.status !== 'done' && new Date(item.dueDate).getTime() < Date.now()) {
          overdue += 1;
        }
      }
    }
    return { done, open, overdue };
  }, [counts]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-b border-line-soft px-6 py-5">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-ink-primary">Projects</h1>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
                Every space you can see, rolled up into one portfolio.
                {user?.name ? ` Signed in as ${user.name}.` : ''}
              </p>
            </div>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              New space
            </Button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Open items', value: counting ? '—' : totals.open },
              { label: 'Done', value: counting ? '—' : totals.done },
              { label: 'Overdue', value: counting ? '—' : totals.overdue },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-line bg-white p-3.5 dark:bg-surface-raised"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  {stat.label}
                </p>
                <p className="mt-1 text-xl font-bold leading-none text-ink-primary">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects…"
                aria-label="Search projects"
                className="h-9"
              />
            </div>

            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="h-9 w-auto min-w-[140px]"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="planning">Planning</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </Select>

            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="Sort projects"
              className="h-9 w-auto min-w-[150px]"
            >
              <option value="activity">Last activity</option>
              <option value="name">Name</option>
              <option value="progress">Progress</option>
            </Select>
          </div>
        </div>
      </div>

      <div className="flex-1 px-6 py-5">
        <div className="mx-auto max-w-6xl">
          {error && spaces.length === 0 ? (
            <ErrorState title="Could not load projects" message={error} onRetry={reload} />
          ) : loading && spaces.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={spaces.length === 0 ? <LayoutGrid className="h-5 w-5" /> : <FolderKanban className="h-5 w-5" />}
              title={spaces.length === 0 ? 'No projects yet' : 'No matching projects'}
              body={
                spaces.length === 0
                  ? 'A project is a Klyro space. Create your first one to get started.'
                  : 'Try a different search term or status filter.'
              }
              action={
                spaces.length === 0 ? (
                  <Button variant="primary" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    New space
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch('');
                      setStatus('all');
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((space) => {
                const items = counts[String(space.id)] ?? [];
                const done = items.filter((i) => i.status === 'done').length;
                const percent =
                  space.progress?.percent ??
                  (items.length > 0 ? Math.round((done / items.length) * 100) : 0);
                return (
                  <button
                    key={String(space.id)}
                    type="button"
                    onClick={() => router.push(tabHref(String(space.id), ''))}
                    className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 text-left transition hover:border-line-strong hover:shadow-sm dark:bg-surface-raised"
                  >
                    <div className="flex items-start gap-2.5">
                      <SpaceIcon space={space} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold text-ink-primary">
                          {space.name}
                        </p>
                        {space.key ? (
                          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                            {space.key}
                          </p>
                        ) : null}
                      </div>
                      {space.status && space.status !== 'active' ? (
                        <Tag tone={space.status === 'archived' ? 'neutral' : 'primary'}>
                          {space.status}
                        </Tag>
                      ) : null}
                    </div>

                    <p className="line-clamp-2 min-h-[32px] text-[12px] leading-relaxed text-ink-muted">
                      {space.description || 'No description yet.'}
                    </p>

                    <div className="mt-auto space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-surface-hover">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${percent}%`,
                              backgroundColor: space.color ?? 'var(--primary)',
                            }}
                          />
                        </span>
                        <span className="text-[10px] font-bold text-ink-muted">{percent}%</span>
                      </div>
                      <p className="flex items-center justify-between text-[10px] text-ink-muted">
                        <span>
                          {items.length > 0 ? `${done}/${items.length} done` : 'No items yet'}
                        </span>
                        <span>{timeAgo(space.updatedAt) || '—'}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {createOpen ? (
        <CreateSpaceDialog
          onClose={() => setCreateOpen(false)}
          onCreated={(space) => {
            upsert(space);
            setCreateOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
