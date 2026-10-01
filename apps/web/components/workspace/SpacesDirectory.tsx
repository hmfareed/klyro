'use client';

import React, { useMemo, useState } from 'react';
import { LayoutGrid, Plus, Search, Globe, Lock, Users, CheckSquare, Clock, Star } from 'lucide-react';

/**
 * Spaces directory — per `02-sections/spaces.md` + `Klyro revamp/revamp.md` §5:
 * list with name, description, project/task count, member avatars, last activity;
 * search (instant), filter (mine/all/archived), sort (last activity/name/created);
 * Create space. Empty state explains what a Space is.
 *
 * Note: in the current model a Space is backed by a Project record
 * (project == space workspace). This component treats them as one.
 */
export function SpacesDirectory({
  projects,
  members,
  tasks,
  currentUserId,
  canCreate = true,
  starredIds = [],
  onToggleStar,
  onSelect,
  onCreate,
}: {
  projects: any[];
  members: any[];
  tasks: any[];
  currentUserId?: string | null;
  /** Registry gate (space.create). When false, creation CTAs explain why instead. */
  canCreate?: boolean;
  starredIds?: string[];
  onToggleStar?: (id: string) => void;
  onSelect: (project: any) => void;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'archived'>('all');
  const [sort, setSort] = useState<'last_activity' | 'name' | 'created'>('last_activity');

  const taskCountByProject = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      const pid = t.projectId?.id || t.projectId?._id || t.projectId;
      if (!pid) continue;
      const e = map.get(pid) || { total: 0, done: 0 };
      e.total += 1;
      if (t.status === 'done') e.done += 1;
      map.set(pid, e);
    }
    return map;
  }, [tasks]);

  const lastActivityByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      const pid = t.projectId?.id || t.projectId?._id || t.projectId;
      if (!pid) continue;
      const ts = t.updatedAt ? +new Date(t.updatedAt) : 0;
      if (ts > (map.get(pid) || 0)) map.set(pid, ts);
    }
    return map;
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = projects.filter((p) => {
      if (filter === 'archived' && p.status !== 'archived') return false;
      if (filter !== 'archived' && p.status === 'archived' && filter === 'mine') {
        // mine excludes archived by default
      }
      if (filter === 'mine' && currentUserId) {
        const lead = p.leadId || p.lead?.id || p.ownerId || p.createdBy;
        const isMember = members.some((m: any) => (m.user?.id || m.userId) === currentUserId);
        if (lead !== currentUserId && !isMember) return false;
      }
      if (filter !== 'archived' && p.status === 'archived') return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.key?.toLowerCase().includes(q)
      );
    });
    list = [...list].sort((a, b) => {
      if (sort === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sort === 'created') return +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0);
      const la = lastActivityByProject.get(a.id || a._id) || +new Date(a.updatedAt || a.createdAt || 0);
      const lb = lastActivityByProject.get(b.id || b._id) || +new Date(b.updatedAt || b.createdAt || 0);
      return lb - la;
    });
    return list;
  }, [projects, search, filter, sort, currentUserId, members, lastActivityByProject]);

  const archivedCount = projects.filter((p) => p.status === 'archived').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Spaces</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Separate workspaces for projects, teams, or initiatives.
          </p>
        </div>
        {canCreate ? (
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold shadow-sm transition self-start"
          >
            <Plus className="w-4 h-4" /> Create space
          </button>
        ) : (
          <p className="text-[11px] text-slate-400 self-start">Ask an admin to create a space.</p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search spaces…"
            aria-label="Search spaces"
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs focus:outline-none focus:border-[#0C66E4]"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            aria-label="Filter spaces"
            className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0C66E4]"
          >
            <option value="all">All spaces</option>
            <option value="mine">Mine</option>
            <option value="archived">Archived{archivedCount > 0 ? ` (${archivedCount})` : ''}</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            aria-label="Sort spaces"
            className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0C66E4]"
          >
            <option value="last_activity">Last activity</option>
            <option value="name">Name</option>
            <option value="created">Created date</option>
          </select>
        </div>
      </div>

      {filtered.length > 0 ? (
        <ul className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-[#F4F7FB] dark:divide-zinc-800 shadow-sm">
          {filtered.map((p) => {
            const pid = p.id || p._id;
            const counts = taskCountByProject.get(pid) || { total: 0, done: 0 };
            const lastTs = lastActivityByProject.get(pid);
            const visibility = p.visibility === 'public' ? 'Shared' : p.visibility === 'private' ? 'Private' : 'Organization';
            return (
              <li key={pid}>
                <div className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50/80 dark:hover:bg-zinc-900/60 transition text-left group">
                  <button
                    type="button"
                    onClick={() => onSelect(p)}
                    aria-label={`Open ${p.name}`}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
                  >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0"
                    style={{ backgroundColor: p.color || '#0C66E4' }}
                  >
                    {(p.key ? p.key.slice(0, 2) : p.name ? p.name.slice(0, 1) : 'S').toUpperCase()}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="text-[13px] font-bold truncate">{p.name}</span>
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                          visibility === 'Private'
                            ? 'bg-slate-100 text-slate-500 border-slate-200'
                            : visibility === 'Shared'
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                              : 'bg-blue-50 text-blue-600 border-blue-100'
                        }`}
                      >
                        {visibility}
                      </span>
                    </span>
                    <span className="block text-[11px] text-slate-400 truncate mt-0.5">
                      {p.description || 'No description.'}
                    </span>
                  </span>
                  <span className="hidden md:flex items-center gap-1 text-[11px] text-slate-400 w-28 shrink-0">
                    <CheckSquare className="w-3.5 h-3.5" /> {counts.total} items
                  </span>
                  <span className="hidden sm:flex items-center -space-x-1.5 shrink-0" title="Members">
                    {(members.slice(0, 3)).map((m: any, i: number) => (
                      <span
                        key={i}
                        className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 border-2 border-white flex items-center justify-center text-[9px] font-bold"
                      >
                        {(m.user?.name || 'U').slice(0, 1).toUpperCase()}
                      </span>
                    ))}
                    {members.length === 0 && (
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Users className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </span>
                  <span className="hidden lg:flex items-center gap-1 text-[11px] text-slate-400 w-28 shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    {lastTs ? new Date(lastTs).toLocaleDateString() : 'Recently'}
                  </span>
                  </button>
                  {onToggleStar && (
                    <button
                      type="button"
                      onClick={() => onToggleStar(pid)}
                      aria-label={starredIds.includes(pid) ? `Unstar ${p.name}` : `Star ${p.name}`}
                      title={starredIds.includes(pid) ? 'Unstar' : 'Star'}
                      className={`shrink-0 p-1 rounded transition ${
                        starredIds.includes(pid)
                          ? 'text-amber-500 hover:text-amber-600'
                          : 'text-slate-300 hover:text-amber-500 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${starredIds.includes(pid) ? 'fill-current' : ''}`} />
                    </button>
                  )}
                  <span className="text-slate-300 shrink-0" aria-hidden>
                    {p.visibility === 'public' ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : projects.length === 0 ? (
        <div className="py-16 text-center space-y-3 bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
          <LayoutGrid className="w-12 h-12 text-[#0C66E4] mx-auto opacity-70" />
          <h3 className="text-base font-bold">No spaces yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            A Space is a dedicated workspace for a project, team, or initiative — with its own work items, members, and settings.
          </p>
          {canCreate ? (
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-[#0052CC] transition"
            >
              <Plus className="w-4 h-4" /> Create space
            </button>
          ) : (
            <p className="text-[11px] text-slate-400">Ask an admin to create a space.</p>
          )}
        </div>
      ) : (
        <div className="py-12 text-center bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl">
          <p className="text-xs font-semibold text-slate-600">No results for “{search}”</p>
          <button type="button" onClick={() => { setSearch(''); setFilter('all'); }} className="mt-2 text-xs font-semibold text-[#0C66E4] hover:underline">
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
