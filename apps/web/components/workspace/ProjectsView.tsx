'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FolderKanban,
  Plus,
  Search,
  Users,
  CheckSquare,
  Globe,
  Lock,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Share2,
  KeyRound,
  Trash2,
  X,
  Code2,
} from 'lucide-react';

interface ProjectsViewProps {
  projects: any[];
  onSelectProject: (project: any) => void;
  onCreateProject: () => void;
  onShareProject?: (project: any) => void;
  onJoinProject?: () => void;
  onDeleteProjects?: (ids: string[]) => Promise<{ deleted: string[]; failed: { id: string; error: string }[] }>;
  currentWorkspaceId?: string | null;
  onSelectDevelopment?: (project: any) => void;
  /** projects.md: health is computed from task signals; pass workspace tasks for live health. */
  tasks?: any[];
  currentUserId?: string | null;
  /** Registry gate (project.create). Hides creation CTAs; the list stays browsable. */
  canCreate?: boolean;
  /** Deep links (?ps= ?ph= ?mine=). Applied to initial filter state. */
  initialStatus?: string;
  initialHealth?: string;
  initialMine?: boolean;
  onFiltersChange?: (f: { status: string; health: string; mine: boolean }) => void;
}

export function projectHealth(project: any, projectTasks: any[]): 'On track' | 'At risk' | 'Off track' {
  if (project.health === 'On track' || project.health === 'At risk' || project.health === 'Off track') {
    return project.health;
  }
  const open = projectTasks.filter((t) => t.status !== 'done');
  const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
  if (overdue >= 3 || (open.length > 0 && overdue / open.length > 0.5)) return 'Off track';
  if (overdue > 0) return 'At risk';
  const dueSoon = open.filter((t) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate).getTime() - Date.now();
    return d > 0 && d < 7 * 86400000;
  }).length;
  if (open.length >= 5 && dueSoon / open.length > 0.3) return 'At risk';
  return 'On track';
}

export function ProjectsView({
  projects,
  onSelectProject,
  onCreateProject,
  onShareProject,
  onJoinProject,
  onDeleteProjects,
  currentWorkspaceId,
  onSelectDevelopment,
  tasks = [],
  currentUserId = null,
  canCreate = true,
  initialStatus,
  initialHealth,
  initialMine,
  onFiltersChange,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const STATUS_OPTS = ['all', 'Planned', 'Active', 'On hold', 'Completed', 'Archived'];
  const HEALTH_OPTS = ['all', 'On track', 'At risk', 'Off track'];
  // Live URL wins (restores filters when returning to the tab), then props.
  const liveParam = (name: string, fallback?: string): string | null => {
    if (typeof window !== 'undefined') {
      const v = new URLSearchParams(window.location.search).get(name);
      if (v) return v;
    }
    return fallback ?? null;
  };
  const [filterStatus, setFilterStatus] = useState(() => {
    const v = liveParam('ps', initialStatus);
    return v && STATUS_OPTS.includes(v) ? v : 'all';
  });
  const [filterHealth, setFilterHealth] = useState(() => {
    const v = liveParam('ph', initialHealth);
    return v && HEALTH_OPTS.includes(v) ? v : 'all';
  });
  const [mineOnly, setMineOnly] = useState(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mine')) {
      return new URLSearchParams(window.location.search).get('mine') === '1';
    }
    return initialMine === true;
  });

  // Report filter state up so the page can mirror it into the URL (?ps= ?ph= ?mine=).
  const filtersRef = useRef({ status: filterStatus, health: filterHealth, mine: mineOnly });
  useEffect(() => {
    const next = { status: filterStatus, health: filterHealth, mine: mineOnly };
    const prev = filtersRef.current;
    if (prev.status !== next.status || prev.health !== next.health || prev.mine !== next.mine) {
      filtersRef.current = next;
      onFiltersChange?.(next);
    }
  }, [filterStatus, filterHealth, mineOnly, onFiltersChange]);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<any[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const tasksByProject = (pid: string) =>
    tasks.filter((t) => {
      const tp = t.projectId?.id || t.projectId?._id || t.projectId;
      return tp === pid;
    });

  const filtered = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.name?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.key?.toLowerCase().includes(q);
    // projects.md lifecycle: Planned > Active > On hold > Completed > Archived
    const matchStatus = filterStatus === 'all' || (p.status || 'Active') === filterStatus;
    const matchHealth = filterHealth === 'all' || projectHealth(p, tasksByProject(projectIdOf(p))) === filterHealth;
    const matchMine =
      !mineOnly ||
      !currentUserId ||
      (p.leadId || p.lead?.id || p.ownerId || p.createdBy) === currentUserId;
    return matchSearch && matchStatus && matchHealth && matchMine;
  });

  const projectIdOf = (p: any) => p.id || p._id;

  const toggleSelect = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const confirmDelete = async () => {
    if (!pendingDelete || !onDeleteProjects) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const result = await onDeleteProjects(pendingDelete.map(projectIdOf));
      const deletedSet = new Set(result.deleted);
      setSelected((prev) => prev.filter((s) => !deletedSet.has(s)));
      if (result.failed.length > 0) {
        setDeleteError(
          `${result.failed.length} project${result.failed.length > 1 ? 's' : ''} could not be deleted (${result.failed[0].error})`
        );
      }
      if (result.deleted.length === pendingDelete.length) {
        setSelectMode(false);
      }
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Search Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Workspace Projects</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your initiatives, milestones, and cross-functional deliverables.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter projects"
              className="bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary w-56"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter by status"
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-primary"
          >
            <option value="all">All statuses</option>
            <option value="Planned">Planned</option>
            <option value="Active">Active</option>
            <option value="On hold">On hold</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </select>
          <select
            value={filterHealth}
            onChange={(e) => setFilterHealth(e.target.value)}
            aria-label="Filter by health"
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-primary"
          >
            <option value="all">All health</option>
            <option value="On track">On track</option>
            <option value="At risk">At risk</option>
            <option value="Off track">Off track</option>
          </select>
          <button
            type="button"
            onClick={() => setMineOnly((v) => !v)}
            aria-pressed={mineOnly}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold transition ${mineOnly ? 'bg-primary-soft border-primary/40 text-primary' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'}`}
          >
            My projects
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={onCreateProject}
              className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New Project</span>
            </button>
          )}

          {onJoinProject && (
            <button
              type="button"
              onClick={onJoinProject}
              className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-white border border-slate-200 hover:border-primary/50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>Join Project</span>
            </button>
          )}

          {onDeleteProjects && !selectMode && projects.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectMode(true);
                setDeleteError('');
              }}
              className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-white border border-slate-200 hover:border-rose-300 hover:text-rose-600 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Delete</span>
            </button>
          )}

          {onDeleteProjects && selectMode && (
            <>
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() => setPendingDelete(projects.filter((p) => selected.includes(projectIdOf(p))))}
                className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Delete selected ({selected.length})</span>
              </button>
              <button
                type="button"
                disabled={filtered.length === 0}
                onClick={() => setPendingDelete([...filtered])}
                className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <span>Delete all ({filtered.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectMode(false);
                  setSelected([]);
                }}
                className="flex items-center justify-center gap-1.5 h-10 min-w-[140px] px-4 whitespace-nowrap bg-white border border-slate-200 text-slate-500 rounded-xl text-xs font-semibold transition"
              >
                <X className="w-4 h-4 shrink-0" />
                <span>Cancel</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Projects Grid */}
      {deleteError && (
        <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
          {deleteError}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((p) => {
          const progress = p.progress?.percent ?? p.progress ?? 0;
          const counts = p.progress?.counts || { total: 0, done: 0, inProgress: 0 };
          const color = p.color || '#2563EB';
          const health = projectHealth(p, tasksByProject(projectIdOf(p)));
          const healthCls =
            health === 'On track'
              ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
              : health === 'At risk'
                ? 'bg-amber-50 text-amber-600 border-amber-100'
                : 'bg-rose-50 text-rose-600 border-rose-100';

          return (
            <div
              key={p.id || p._id}
              onClick={() => (selectMode ? toggleSelect(projectIdOf(p)) : onSelectProject(p))}
              className={`bg-white border rounded-2xl p-5 shadow-[0_1px_3px_rgba(16,24,40,0.03)] hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between space-y-4 group ${
                selectMode && selected.includes(projectIdOf(p))
                  ? 'border-rose-400 ring-1 ring-rose-200'
                  : 'border-line-soft hover:border-primary/40'
              }`}
            >
              <div className="space-y-3">
                {/* Header Icon + Key & Visibility */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    {selectMode && (
                      <input
                        type="checkbox"
                        checked={selected.includes(projectIdOf(p))}
                        onChange={() => toggleSelect(projectIdOf(p))}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 rounded accent-rose-600 cursor-pointer"
                        aria-label={`Select ${p.name}`}
                      />
                    )}
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-base shadow-sm"
                      style={{ backgroundColor: color }}
                    >
                      {p.name?.slice(0, 1).toUpperCase() || 'P'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
                      {p.key || 'KLY'}
                    </span>
                    {(p.workspaceId?.toString?.() || p.workspaceId) !== currentWorkspaceId && currentWorkspaceId && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                        title="You joined this project via key"
                      >
                        Joined
                      </span>
                    )}
                    {onSelectDevelopment && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDevelopment(p);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-blue-50 transition"
                        title="Development & VCS"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onShareProject && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShareProject(p);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-blue-50 transition"
                        title="Share project"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onDeleteProjects && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteError('');
                          setPendingDelete([p]);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="text-slate-400 text-xs">
                      {p.visibility === 'public' ? (
                        <span title="Public">
                          <Globe className="w-3.5 h-3.5 text-emerald-500" />
                        </span>
                      ) : (
                        <span title="Workspace Only">
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Name & Desc + health */}
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-bold text-slate-900 group-hover:text-primary transition leading-snug truncate">
                      {p.name}
                    </h3>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${healthCls}`}>
                      {health}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {p.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              {/* Progress & Stats */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 font-medium">Progress</span>
                    <span className="font-bold text-slate-900">{progress}%</span>
                  </div>
                  <div className="w-full bg-[#E9EEF5] rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{ width: `${progress}%`, backgroundColor: color }}
                    />
                  </div>
                </div>

                {/* Stats row */}
                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                      <span>{counts.done ?? 0}/{counts.total ?? 0}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{p.counters?.members ?? 1}</span>
                    </span>
                  </div>

                  <span className="flex items-center gap-1 text-[11px] font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-3">
            <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">No projects match your search</h4>
            <p className="text-xs text-slate-400">Try adjusting your filters{canCreate ? ' or create a new project' : ''}.</p>
            {canCreate && (
              <button
                type="button"
                onClick={onCreateProject}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Create Project</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Delete confirmation */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>
                  Delete {pendingDelete.length} project{pendingDelete.length > 1 ? 's' : ''}?
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {pendingDelete.slice(0, 8).map((p) => (
                  <p key={projectIdOf(p)} className="text-xs font-semibold text-slate-800 truncate">
                    {(p.key ? `${p.key} · ` : '') + p.name}
                  </p>
                ))}
                {pendingDelete.length > 8 && (
                  <p className="text-xs text-slate-400">…and {pendingDelete.length - 8} more</p>
                )}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                This permanently deletes the project{pendingDelete.length > 1 ? 's' : ''} with all
                tasks, roadmaps, milestones, labels, comments and invites. This cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 shadow-md transition"
              >
                {deleting ? 'Deleting…' : `Delete ${pendingDelete.length > 1 ? `(${pendingDelete.length})` : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
