'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  MoreHorizontal,
  LayoutGrid,
  Users,
  CheckSquare,
  FolderKanban,
  Archive,
  Lock,
  Globe,
} from 'lucide-react';
import { Button } from '@/components/spaces/ui/Button';
import { Input, Select } from '@/components/spaces/ui/Input';
import { Menu, MenuItem, MenuSeparator } from '@/components/spaces/ui/Menu';
import { SpaceIcon } from '@/components/spaces/ui/SpaceIcon';
import { Tag } from '@/components/spaces/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '@/components/spaces/ui/States';
import { useSpaces, sortSpaces } from '@/components/spaces/lib/SpacesContext';
import { CreateSpaceDialog } from '@/components/spaces/dialogs/CreateSpaceDialog';
import { timeAgo } from '@/components/spaces/lib/api';
import type { Space } from '@/components/spaces/lib/space';

type Filter = 'all' | 'active' | 'archived' | 'planning';
type Sort = 'activity' | 'name' | 'created';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'planning', label: 'Planning' },
  { value: 'archived', label: 'Archived' },
];

const SORTS: { value: Sort; label: string }[] = [
  { value: 'activity', label: 'Last activity' },
  { value: 'name', label: 'Name' },
  { value: 'created', label: 'Created date' },
];

function matchesFilter(space: Space, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'archived') return space.status === 'archived';
  if (filter === 'planning') return space.status === 'planning';
  return space.status === 'active';
}

/**
 * Revamp §5 — the Spaces page with no space selected: title, explanation, a
 * primary Create action, live search, filter and sort, and clean rows rather
 * than large cards.
 */
export default function SpacesPage() {
  const router = useRouter();
  const { spaces, loading, error, reload, upsert } = useSpaces();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('activity');
  const [createOpen, setCreateOpen] = useState(false);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let list = spaces.filter((space) => {
      if (!matchesFilter(space, filter)) return false;
      if (!needle) return true;
      return (
        space.name?.toLowerCase().includes(needle) ||
        space.description?.toLowerCase().includes(needle) ||
        space.key?.toLowerCase().includes(needle) ||
        (space.tags ?? []).some((t) => t.toLowerCase().includes(needle))
      );
    });

    if (sort === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'created') {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
      );
    } else {
      list = sortSpaces(list);
    }
    return list;
  }, [spaces, search, filter, sort]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-b border-line-soft px-6 py-5">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-ink-primary">Spaces</h1>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
                Spaces are separate workspaces for a project, product, team, client, or
                initiative. Everything inside a space &mdash; work items, files, and members
                &mdash; belongs to that space alone.
              </p>
            </div>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Create space
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search spaces…"
                aria-label="Search spaces"
                className="h-9 pl-9"
              />
            </div>

            <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-surface-sunken">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  aria-pressed={filter === f.value}
                  className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold transition ${
                    filter === f.value
                      ? 'bg-white text-primary shadow-sm dark:bg-surface-raised'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              aria-label="Sort spaces"
              className="h-9 w-auto min-w-[150px]"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      <div className="flex-1 px-6 py-5">
        <div className="mx-auto max-w-6xl">
          {error && spaces.length === 0 ? (
            <ErrorState
              title="Could not load your spaces"
              message={error}
              onRetry={reload}
            />
          ) : loading && spaces.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 dark:bg-surface-raised"
                >
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-48" />
                    <Skeleton className="h-3 w-80 opacity-60" />
                  </div>
                  <Skeleton className="h-6 w-24" />
                </div>
              ))}
            </div>
          ) : spaces.length === 0 ? (
            <EmptyState
              icon={<LayoutGrid className="h-5 w-5" />}
              title="No spaces yet"
              body="A space is a dedicated workspace for a project, product, team, client, or initiative. Create your first one to get started."
              action={
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Create space
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No matching spaces"
              body={
                search.trim()
                  ? `Nothing matches “${search.trim()}” with the ${filter === 'all' ? 'All' : filter} filter.`
                  : `You have no ${filter} spaces.`
              }
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setFilter('all');
                  }}
                >
                  Clear search and filters
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {visible.map((space) => {
                const counts = space.progress?.counts;
                const percent = space.progress?.percent ?? 0;
                return (
                  <li key={String(space.id)}>
                    <div className="group relative flex items-start gap-3 rounded-xl border border-line bg-white p-4 transition hover:border-line-strong hover:shadow-sm dark:bg-surface-raised">
                      <button
                        type="button"
                        onClick={() => router.push(`/spaces/${space.id}`)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <SpaceIcon space={space} size="md" />

                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[14px] font-bold text-ink-primary">
                              {space.name}
                            </span>
                            {space.key ? (
                              <span className="rounded border border-line px-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                                {space.key}
                              </span>
                            ) : null}
                            {space.status && space.status !== 'active' ? (
                              <Tag tone={space.status === 'archived' ? 'neutral' : 'primary'}>
                                {space.status}
                              </Tag>
                            ) : null}
                            {space.visibility === 'private' ? (
                              <Lock className="h-3 w-3 text-ink-muted" aria-label="Private" />
                            ) : space.visibility === 'public' ? (
                              <Globe className="h-3 w-3 text-success" aria-label="Public" />
                            ) : null}
                          </span>

                          <span className="mt-1 line-clamp-1 block text-[12px] text-ink-muted">
                            {space.description || 'No description yet.'}
                          </span>

                          <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                            <span className="flex items-center gap-1">
                              <CheckSquare className="h-3 w-3" aria-hidden />
                              {counts?.done ?? 0}/{counts?.total ?? 0} done
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" aria-hidden />
                              {space.counters?.members ?? 0} members
                            </span>
                            <span>Updated {timeAgo(space.updatedAt) || '—'}</span>
                          </span>

                          {counts && (counts.total ?? 0) > 0 ? (
                            <span className="mt-2 flex items-center gap-2">
                              <span className="h-1.5 max-w-[240px] flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-surface-hover">
                                <span
                                  className="block h-full rounded-full"
                                  style={{
                                    width: `${percent}%`,
                                    backgroundColor: space.color ?? 'var(--primary)',
                                  }}
                                />
                              </span>
                              <span className="text-[10px] font-bold text-ink-muted">
                                {percent}%
                              </span>
                            </span>
                          ) : null}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <Menu
                          width="w-48"
                          trigger={(props) => (
                            <button
                              type="button"
                              {...props}
                              aria-label={`Actions for ${space.name}`}
                              className="rounded-lg p-1.5 text-ink-muted opacity-0 transition hover:bg-slate-100 hover:text-ink-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100"
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden />
                            </button>
                          )}
                        >
                          {(close) => (
                            <>
                              <MenuItem
                                onClick={() => {
                                  close();
                                  router.push(`/spaces/${space.id}`);
                                }}
                              >
                                <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Open space
                              </MenuItem>
                              <MenuItem
                                onClick={() => {
                                  close();
                                  router.push(`/spaces/${space.id}/list`);
                                }}
                              >
                                <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                View work items
                              </MenuItem>
                              <MenuItem
                                onClick={() => {
                                  close();
                                  router.push(`/spaces/${space.id}/members`);
                                }}
                              >
                                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Members
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem
                                onClick={() => {
                                  close();
                                  router.push(`/spaces/${space.id}/settings`);
                                }}
                              >
                                Space settings
                              </MenuItem>
                              <MenuItem
                                disabled
                                onClick={() => {
                                  close();
                                }}
                              >
                                <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Duplicate space
                              </MenuItem>
                            </>
                          )}
                        </Menu>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {visible.length > 0 ? (
            <p className="mt-4 text-center text-[11px] text-ink-muted">
              {visible.length} space{visible.length === 1 ? '' : 's'}
            </p>
          ) : null}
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
