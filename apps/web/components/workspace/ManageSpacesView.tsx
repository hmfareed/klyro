'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Star,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Archive,
  ArchiveRestore,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';

export interface ManageSpacesViewProps {
  /** All projects in scope (including archived — filterable). */
  projects: any[];
  /** Unfiltered tasks, used for the "last work update" column. */
  tasks: any[];
  /** Workspace members, used to resolve the space lead. */
  members: any[];
  orgId?: string | null;
  currentProjectId?: string | null;
  canCreate: boolean;
  onOpenProject: (p: any) => void;
  onCreateProject: () => void;
  onDeleteProject: (id: string) => Promise<{ deleted: string[]; failed: { id: string; error: string }[] }>;
  onProjectUpdated: (updated: any) => void;
  starredIds: string[];
  onToggleStar: (id: string) => void;
  spaceIdOf: (p: any) => string;
  getSpaceColor: (seed: string) => string;
}

const PAGE_SIZE = 9;

const STATUS_OPTS = ['all', 'planning', 'active', 'paused', 'completed', 'archived'] as const;
const STATUS_LABEL: Record<string, string> = {
  planning: 'Planning',
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

function relativeTime(ts: number | null): string {
  if (!ts) return '—';
  const diff = Date.now() - ts;
  if (diff < 0) return 'Upcoming';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'Last week' : `${weeks} weeks ago`;
  }
  if (days < 60) return 'Last month';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ManageSpacesView(props: ManageSpacesViewProps) {
  const {
    projects,
    tasks,
    members,
    orgId,
    currentProjectId,
    canCreate,
    onOpenProject,
    onCreateProject,
    onDeleteProject,
    onProjectUpdated,
    starredIds,
    onToggleStar,
    spaceIdOf,
    getSpaceColor,
  } = props;

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(0);
  const [menuFor, setMenuFor] = useState<{ id: string; x: number; y: number } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const leadOf = (p: any): string | null => {
    const raw = p.ownerId;
    const oid = raw ? String((raw as any)?.id || (raw as any)?._id || raw) : '';
    if (!oid) return null;
    const m = (members || []).find((mm: any) => {
      const cand = [mm.userId?.id, mm.userId?._id, mm.userId, mm.id, mm._id]
        .filter(Boolean)
        .map(String);
      return cand.includes(oid);
    });
    if (!m) return null;
    return m.user?.name || m.user?.username || m.name || m.username || null;
  };

  const lastUpdateOf = (pid: string): number | null => {
    let latest: number | null = null;
    for (const t of tasks || []) {
      const tpid = t.projectId?.id || t.projectId?._id || t.projectId;
      if (!tpid || String(tpid) !== pid) continue;
      const ts = t.updatedAt || t.createdAt;
      if (!ts) continue;
      const ms = new Date(ts).getTime();
      if (Number.isNaN(ms)) continue;
      if (latest === null || ms > latest) latest = ms;
    }
    return latest;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (projects || []).filter((p) => {
      if (statusFilter !== 'all' && String(p.status || 'active') !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.key || '').toLowerCase().includes(q)
      );
    });
  }, [projects, query, statusFilter]);

  const sorted = useMemo(() => {
    const next = [...filtered];
    next.sort((a, b) =>
      sortAsc
        ? String(a.name || '').localeCompare(String(b.name || ''))
        : String(b.name || '').localeCompare(String(a.name || ''))
    );
    return next;
  }, [filtered, sortAsc]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const rangeStart = sorted.length === 0 ? 0 : safePage * PAGE_SIZE + 1;
  const rangeEnd = Math.min(sorted.length, safePage * PAGE_SIZE + PAGE_SIZE);

  const closeMenu = () => {
    setMenuFor(null);
    setConfirmDeleteId(null);
  };

  const openMenu = (id: string, anchor: HTMLElement) => {
    const r = anchor.getBoundingClientRect();
    setConfirmDeleteId(null);
    setMenuFor({
      id,
      x: Math.max(8, Math.min(r.right - 224, window.innerWidth - 232)),
      y: Math.min(r.bottom + 6, window.innerHeight - 190),
    });
  };

  const copyLink = async (p: any) => {
    const pid = spaceIdOf(p);
    const sp = new URLSearchParams();
    if (orgId) sp.set('org', String(orgId));
    sp.set('view', 'Spaces');
    sp.set('project', pid);
    const url = `${window.location.origin}/workspace?${sp.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(pid);
      window.setTimeout(() => setCopiedId((prev) => (prev === pid ? null : prev)), 2000);
    } catch {
      setActionError('Could not copy link — clipboard unavailable.');
    }
  };

  const toggleArchive = async (p: any) => {
    const pid = spaceIdOf(p);
    const next = p.status === 'archived' ? 'active' : 'archived';
    setBusyId(pid);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/projects/${encodeURIComponent(pid)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not update space');
      if (json.data) onProjectUpdated(json.data);
      closeMenu();
    } catch (err: any) {
      setActionError(err?.message || 'Could not update space');
    } finally {
      setBusyId(null);
    }
  };

  const removeProject = async (p: any) => {
    const pid = spaceIdOf(p);
    if (confirmDeleteId !== pid) {
      setConfirmDeleteId(pid);
      return;
    }
    setBusyId(pid);
    setActionError(null);
    try {
      const result = await onDeleteProject(pid);
      if (result.failed.length > 0) {
        setActionError(result.failed[0]?.error || 'Could not delete space');
      } else {
        closeMenu();
      }
    } catch (err: any) {
      setActionError(err?.message || 'Could not delete space');
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Manage Spaces</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {sorted.length} space{sorted.length === 1 ? '' : 's'}
            {statusFilter !== 'all' ? ` · filtered by ${STATUS_LABEL[statusFilter] || statusFilter}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateProject}
          disabled={!canCreate}
          title={canCreate ? 'Create space' : 'You do not have permission to create spaces'}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create space</span>
        </button>
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search spaces"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by status"
          className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#0C66E4]"
        >
          {STATUS_OPTS.map((s) => (
            <option key={s} value={s}>
              {s === 'all' ? 'All statuses' : STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>

      {actionError && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EDF1F7] dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 text-slate-400 dark:text-zinc-500 font-semibold divide-x divide-[#EDF1F7] dark:divide-zinc-800">
                <th className="py-3 px-4 w-10">
                  <Star className="w-4 h-4" aria-label="Starred" />
                </th>
                <th className="py-3 px-4 font-medium">
                  <button
                    type="button"
                    onClick={() => setSortAsc((v) => !v)}
                    title={sortAsc ? 'Sort descending' : 'Sort ascending'}
                    className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-zinc-200 transition"
                  >
                    Name
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${sortAsc ? '' : 'rotate-180'}`} />
                  </button>
                </th>
                <th className="py-3 px-4 font-medium">Key</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Lead</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">Last work update</th>
                <th className="py-3 px-4 font-medium text-right">Space URL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F7] dark:divide-zinc-800">
              {pageRows.map((p) => {
                const pid = spaceIdOf(p);
                const starred = starredIds.includes(pid);
                const lead = leadOf(p);
                const updated = lastUpdateOf(pid);
                const archived = p.status === 'archived';
                const isCurrent = currentProjectId && String(currentProjectId) === pid;
                return (
                  <tr
                    key={pid}
                    className={`transition divide-x divide-[#EDF1F7] dark:divide-zinc-800 ${
                      isCurrent ? 'bg-[#E9F2FF]/60 dark:bg-[#0C66E4]/10' : 'hover:bg-slate-50/80 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onToggleStar(pid)}
                        aria-label={starred ? `Unstar ${p.name}` : `Star ${p.name}`}
                        title={starred ? 'Unstar' : 'Star'}
                        className={`p-1 rounded transition ${
                          starred ? 'text-amber-500 hover:text-amber-600' : 'text-slate-300 dark:text-zinc-600 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${starred ? 'fill-current' : ''}`} />
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p)}
                        title={`Open ${p.name}`}
                        className="flex items-center gap-2.5 min-w-0 text-left group"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm"
                          style={{ backgroundColor: p.color || getSpaceColor(p.name || p.key || 'S') }}
                        >
                          {(p.key ? p.key.slice(0, 2) : p.name ? p.name.slice(0, 1) : 'S').toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#0C66E4] dark:text-[#579DFF] group-hover:underline truncate">
                            {p.name}
                          </span>
                          {archived && (
                            <span className="inline-block mt-0.5 px-1.5 py-px rounded text-[10px] font-bold uppercase tracking-wide bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                              Archived
                            </span>
                          )}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                        {p.key || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-zinc-300 font-medium capitalize">
                      {p.visibility || 'workspace'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-zinc-300 font-medium">
                      {lead || <span className="text-slate-300 dark:text-zinc-600">—</span>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-500 dark:text-zinc-400">
                      {relativeTime(updated)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (menuFor?.id === pid) closeMenu();
                          else openMenu(pid, e.currentTarget as HTMLElement);
                        }}
                        aria-label={`Actions for ${p.name}`}
                        aria-expanded={menuFor?.id === pid}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {sorted.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">No spaces found</p>
            <p className="text-[11px] text-slate-400 mt-1">Try a different search or filter.</p>
          </div>
        )}
        {pageCount > 1 && (
          <div className="flex items-center justify-between border-t border-[#EDF1F7] dark:border-zinc-800 px-4 py-2">
            <span className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {sorted.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((v) => Math.max(0, v - 1))}
                disabled={safePage === 0}
                aria-label="Previous page"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="min-w-[28px] text-center text-[11px] font-bold text-[#0C66E4] border border-[#0C66E4]/40 rounded-lg px-1.5 py-1 tabular-nums">
                {safePage + 1}
              </span>
              <button
                type="button"
                onClick={() => setPage((v) => Math.min(pageCount - 1, v + 1))}
                disabled={safePage >= pageCount - 1}
                aria-label="Next page"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Row actions popup */}
      {menuFor && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeMenu} />
          <div
            className="fixed z-50 w-56 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl py-1.5"
            style={{ left: menuFor.x, top: menuFor.y }}
          >
            {(() => {
              const p = sorted.find((x) => spaceIdOf(x) === menuFor.id) || projects.find((x) => spaceIdOf(x) === menuFor.id);
              if (!p) return null;
              const pid = spaceIdOf(p);
              const archived = p.status === 'archived';
              const busy = busyId === pid;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      onOpenProject(p);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
                  >
                    <span className="font-semibold text-[#0C66E4]">Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyLink(p)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
                  >
                    {copiedId === pid ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-slate-400" />}
                    <span>{copiedId === pid ? 'Copied!' : 'Copy space URL'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleArchive(p)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left disabled:opacity-50"
                  >
                    {archived ? <ArchiveRestore className="w-4 h-4 text-slate-400" /> : <Archive className="w-4 h-4 text-slate-400" />}
                    <span>{archived ? 'Unarchive space' : 'Archive space'}</span>
                  </button>
                  <div className="my-1 border-t border-[#EDF1F7] dark:border-zinc-800" />
                  {confirmDeleteId === pid ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeProject(p)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-bold text-white bg-rose-500 hover:bg-rose-600 transition text-left disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Confirm delete</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="w-full px-3 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white transition text-left"
                      >
                        Keep space
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void removeProject(p)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition text-left"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete space</span>
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </>
      )}
    </div>
  );
}
