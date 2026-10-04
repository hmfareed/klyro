'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Link2,
  Plus,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  ArrowRight,
  ShieldAlert,
  Search,
  GripVertical,
} from 'lucide-react';

export interface DependencyTaskSummary {
  id: string;
  key: string;
  title: string;
  status: string;
  priority: string;
  assignee?: {
    id?: string;
    name?: string;
    avatarUrl?: string;
  } | null;
}

interface TaskDependenciesProps {
  taskId: string;
  workspaceId?: string;
  taskTitle?: string;
  taskDescription?: string;
  /** Bundle-seeded data from the parent (avoids a second fetch on open). */
  initialDependencies?: {
    blockedBy: DependencyTaskSummary[];
    blocks: DependencyTaskSummary[];
    relatesTo?: DependencyTaskSummary[];
    duplicates?: DependencyTaskSummary[];
    isBlocked: boolean;
    unresolvedBlockersCount: number;
  } | null;
  /** When false the parent bundle is still pending — hold stale content. */
  relationsReady?: boolean;
  onDependenciesChanged?: () => void;
  onSelectTask?: (taskId: string) => void;
}

const STATUS_CONFIG: Record<string, { label: string; badge: string }> = {
  done: { label: 'Done', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  in_progress: { label: 'In Progress', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  in_review: { label: 'In Review', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  todo: { label: 'To Do', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  blocked: { label: 'Blocked', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  backlog: { label: 'Backlog', badge: 'bg-slate-50 text-slate-500 border-slate-200' },
  planned: { label: 'Planned', badge: 'bg-slate-50 text-slate-600 border-slate-200' },
  ready: { label: 'Ready', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  canceled: { label: 'Canceled', badge: 'bg-slate-100 text-slate-400 border-slate-200' },
};

export type RelationType = 'blocked_by' | 'blocks' | 'relates_to' | 'duplicates';

export function TaskDependencies({
  taskId,
  workspaceId,
  taskTitle,
  taskDescription,
  initialDependencies,
  relationsReady = true,
  onDependenciesChanged,
  onSelectTask,
}: TaskDependenciesProps) {
  const [dependencies, setDependencies] = useState<{
    blockedBy: DependencyTaskSummary[];
    blocks: DependencyTaskSummary[];
    relatesTo?: DependencyTaskSummary[];
    duplicates?: DependencyTaskSummary[];
    isBlocked: boolean;
    unresolvedBlockersCount: number;
  }>(
    initialDependencies ?? {
      blockedBy: [],
      blocks: [],
      relatesTo: [],
      duplicates: [],
      isBlocked: false,
      unresolvedBlockersCount: 0,
    }
  );

  const [loading, setLoading] = useState(!initialDependencies);
  const [loaded, setLoaded] = useState(!!initialDependencies);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [relationType, setRelationType] = useState<RelationType>('blocked_by');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableTasks, setAvailableTasks] = useState<any[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline Kai — related-work suggestions inside the add panel.
  const [depKai, setDepKai] = useState<null | {
    items: any[];
    expanded: boolean;
    loading: boolean;
    error: string | null;
  }>(null);
  const depKaiAuto = useRef(false);

  useEffect(() => {
    if (taskId) {
      setDepKai(null);
      depKaiAuto.current = false;
      if (!relationsReady) return; // bundle pending — hold stale content, no flash
      if (initialDependencies) {
        setDependencies({
          blockedBy: initialDependencies.blockedBy || [],
          blocks: initialDependencies.blocks || [],
          relatesTo: initialDependencies.relatesTo || [],
          duplicates: initialDependencies.duplicates || [],
          isBlocked: Boolean(initialDependencies.isBlocked),
          unresolvedBlockersCount: initialDependencies.unresolvedBlockersCount || 0,
        });
        setLoaded(true);
        setLoading(false);
        setFetchError(null);
        return;
      }
      void fetchDependencies();
    }
  }, [taskId, relationsReady, initialDependencies]);

  const fetchDependencies = async () => {
    if (!taskId) return;
    try {
      setLoading(true);
      setFetchError(null);
      const res = await fetch(`/api/v1/tasks/${taskId}/dependencies`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to load dependencies');
      }
      const json = await res.json();
      if (json.data) {
        setDependencies({
          blockedBy: json.data.blockedBy || [],
          blocks: json.data.blocks || [],
          relatesTo: json.data.relatesTo || [],
          duplicates: json.data.duplicates || [],
          isBlocked: Boolean(json.data.isBlocked),
          unresolvedBlockersCount: json.data.unresolvedBlockersCount || 0,
        });
      }
      setLoaded(true);
    } catch (err: any) {
      setFetchError(err.message || 'Failed to load dependencies');
    } finally {
      setLoading(false);
    }
  };

  const loadCandidateTasks = async () => {
    if (!workspaceId) return;
    try {
      setLoadingTasks(true);
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/tasks?limit=100`);
      if (res.ok) {
        const json = await res.json();
        const tasks = json.data || json.tasks || [];
        const existingIds = new Set([
          taskId,
          ...(dependencies.blockedBy || []).map((d) => d.id),
          ...(dependencies.blocks || []).map((d) => d.id),
          ...(dependencies.relatesTo || []).map((d) => d.id),
          ...(dependencies.duplicates || []).map((d) => d.id),
        ]);
        setAvailableTasks(tasks.filter((t: any) => !existingIds.has(t.id || t._id)));
      }
    } catch {
      // ignore
    } finally {
      setLoadingTasks(false);
    }
  };

  const handleOpenAddForm = () => {
    setErrorMsg(null);
    setSearchQuery('');
    setShowAddForm(true);
    loadCandidateTasks();
  };

  const handleAddDependency = async (targetTaskId: string) => {
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/dependencies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetTaskId,
          type: relationType,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to add dependency');
      }

      setDependencies(json.data);
      setShowAddForm(false);
      onDependenciesChanged?.();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating dependency');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveDependency = async (depId: string, type: RelationType) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/dependencies/${depId}?type=${type}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchDependencies();
        onDependenciesChanged?.();
      }
    } catch {
      // ignore
    }
  };

  const runDepKai = async () => {
    if (!workspaceId) return;
    setDepKai({ items: [], expanded: false, loading: true, error: null });
    try {
      const keywords = String(taskTitle || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 3)
        .join(' ');
      if (!keywords) throw new Error('Not enough context to search.');
      const res = await fetch(
        `/api/v1/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(keywords)}&limit=10`
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Search failed');
      const raw = Array.isArray(json.data) ? json.data : json.data?.items || [];
      const existingIds = new Set([
        taskId,
        ...(dependencies.blockedBy || []).map((d) => d.id),
        ...(dependencies.blocks || []).map((d) => d.id),
        ...(dependencies.relatesTo || []).map((d) => d.id),
        ...(dependencies.duplicates || []).map((d) => d.id),
      ]);
      const items = raw
        .filter(
          (it: any) =>
            (it.id || it._id) &&
            (it.category === 'task' || it.category === 'work' || it.type === 'task' || it.key) &&
            !existingIds.has(String(it.id || it._id))
        )
        .slice(0, 6);
      if (items.length === 0) throw new Error('Kai found no related work.');
      setDepKai({ items, expanded: false, loading: false, error: null });
    } catch (err: any) {
      setDepKai({ items: [], expanded: false, loading: false, error: err?.message || 'Kai search failed' });
    }
  };

  // Rainbow-ringed "Mako is thinking" pill.
  const kaiThinkingPill = (label: string) => (
    <div className="mako-rainbow-border animate-pulse">
      <div className="mako-rainbow-inner flex items-center gap-2 px-3 py-2 bg-white dark:bg-zinc-950">
        <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
        <span className="text-[11px] font-bold text-[#4338CA] dark:text-indigo-200">{label}</span>
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6366F1] shrink-0" />
      </div>
    </div>
  );

  const filteredCandidates = availableTasks.filter((t: any) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const titleMatch = (t.title || '').toLowerCase().includes(q);
    const keyMatch = (t.key || `KLY-${t.number || ''}`).toLowerCase().includes(q);
    return titleMatch || keyMatch;
  });

  const totalDepsCount =
    (dependencies.blockedBy || []).length +
    (dependencies.blocks || []).length +
    (dependencies.relatesTo || []).length +
    (dependencies.duplicates || []).length;

  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h4 className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
          <Link2 className="w-4 h-4 text-slate-500 shrink-0" />
          <span>Dependencies</span>
          {loaded && !fetchError && (
            <span className="text-slate-400 font-normal">({totalDepsCount})</span>
          )}
        </h4>

        {!showAddForm && (
          <button
            type="button"
            onClick={handleOpenAddForm}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0C66E4] hover:bg-blue-50 border border-blue-200/80 rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add link</span>
          </button>
        )}
      </div>

      <div
        className="border border-slate-200 rounded-xl p-3 bg-white w-full max-w-full space-y-2.5 cursor-text"
        title="Click anywhere to link — Kai will find related work"
        onClick={(e) => {
          if (showAddForm) return;
          if ((e.target as HTMLElement).closest('button, input, a, textarea, select')) return;
          handleOpenAddForm();
        }}
      >
        {/* Warning banner if currently blocked */}
      {dependencies.isBlocked && (
        <div className="flex items-center gap-2.5 p-2.5 bg-rose-50 border border-rose-200/80 rounded-xl text-rose-800 text-[12px] font-medium">
          <ShieldAlert className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="font-semibold">
              Blocked by {dependencies.unresolvedBlockersCount} unfinished task
              {dependencies.unresolvedBlockersCount > 1 ? 's' : ''}.
            </span>
            <span className="text-[12px] text-rose-600 block sm:inline sm:ml-1">
              Complete blocking tasks before marking this task as done.
            </span>
          </div>
        </div>
      )}

      {/* Error alert with retry */}
      {fetchError && (
        <div className="flex items-center justify-between p-3 bg-rose-50 border border-rose-200 rounded-xl text-[12px] text-rose-700">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchDependencies()}
            className="ml-3 px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 font-semibold text-[11px] transition shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Add form submit error */}
      {errorMsg && (
        <div className="flex items-center gap-2 p-2.5 text-[12px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:bg-rose-100 rounded text-rose-400 hover:text-rose-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add Dependency Selector Popover / Panel */}
      {showAddForm && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
            <span className="text-[12px] font-bold text-slate-700">Link another task</span>
            <div className="flex items-center gap-1">
              {!depKai && (
                <button
                  type="button"
                  onClick={() => void runDepKai()}
                  title="Ask Mako to find related work"
                  className="p-1 rounded-lg hover:bg-slate-200/50 transition"
                >
                  <img src="/brand/kai-logo.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Relation Type Picker: 4 relation types */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {[
              { id: 'blocked_by' as const, label: 'Is blocked by' },
              { id: 'blocks' as const, label: 'Blocks' },
              { id: 'relates_to' as const, label: 'Relates to' },
              { id: 'duplicates' as const, label: 'Duplicates' },
            ].map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => setRelationType(rel.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition text-center truncate ${
                  relationType === rel.id
                    ? 'bg-primary text-white border-primary shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {rel.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (depKai || depKaiAuto.current) return;
                depKaiAuto.current = true;
                void runDepKai();
              }}
              placeholder="Search tasks by key or title…"
              className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
              autoFocus
            />
          </div>

          {/* Kai suggestions */}
          {depKai?.loading && kaiThinkingPill('Mako is finding related work…')}
          {depKai && !depKai.loading && depKai.error && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[12px] font-medium text-rose-700">
              <span className="flex-1 truncate">{depKai.error}</span>
              <button type="button" onClick={() => void runDepKai()} className="font-bold underline shrink-0">
                Retry
              </button>
              <button type="button" onClick={() => setDepKai(null)} className="font-bold underline shrink-0">
                Dismiss
              </button>
            </div>
          )}
          {depKai && !depKai.loading && !depKai.error && depKai.items.length > 0 && !depKai.expanded && (
            <button
              type="button"
              onClick={() => setDepKai((p) => (p ? { ...p, expanded: true } : p))}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE] hover:shadow-[0_0_18px_rgba(99,102,241,0.35)] transition text-left"
            >
              <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
              <span className="flex-1 text-[11px] font-bold text-[#4338CA]">Kai found {depKai.items.length} related tasks</span>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9D4FE] text-[11px] font-bold text-[#4338CA]">
                View {depKai.items.length} suggestion{depKai.items.length === 1 ? '' : 's'}
              </span>
            </button>
          )}

          {depKai?.expanded ? (
            <div className="space-y-1">
              <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                {depKai.items.map((t: any) => {
                  const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.todo;
                  return (
                    <div
                      key={t.id || t._id}
                      onClick={() => !submitting && handleAddDependency(t.id || t._id)}
                      className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200/80 hover:border-primary/50 hover:bg-blue-50/40 cursor-pointer transition text-[12px]"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <span className="font-bold text-primary flex-shrink-0">
                          {t.key || 'Task'}
                        </span>
                        <span className="text-slate-800 truncate font-medium">{t.title}</span>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border flex-shrink-0 ${cfg.badge}`}>
                        {cfg.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => void runDepKai()}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#4338CA] hover:bg-white transition"
                >
                  Refine
                </button>
                <button
                  type="button"
                  onClick={() => setDepKai(null)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-white transition"
                >
                  Ignore
                </button>
              </div>
            </div>
          ) : (
          <>
          {/* Task candidate list */}
          <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
            {loadingTasks ? (
              <div className="flex items-center justify-center py-4 text-[12px] text-slate-400 gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading workspace tasks…</span>
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="text-center py-4 text-[12px] text-slate-400 italic">
                {searchQuery ? 'No matching tasks found' : 'No available tasks in this workspace'}
              </div>
            ) : (
              filteredCandidates.map((t: any) => {
                const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.todo;
                return (
                  <div
                    key={t.id || t._id}
                    onClick={() => !submitting && handleAddDependency(t.id || t._id)}
                    className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200/80 hover:border-primary/50 hover:bg-blue-50/40 cursor-pointer transition text-[12px]"
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <span className="font-bold text-primary flex-shrink-0">
                        {t.key || `KLY-${t.number || '0'}`}
                      </span>
                      <span className="text-slate-800 truncate font-medium">{t.title}</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border flex-shrink-0 ${cfg.badge}`}
                    >
                      {cfg.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
          </>
          )}
        </div>
      )}

      {/* Dependencies List */}
      {!loaded && loading ? (
        <div className="space-y-2">
          <div className="h-9 bg-slate-100 animate-pulse rounded-xl" />
          <div className="h-9 bg-slate-100 animate-pulse rounded-xl" />
        </div>
      ) : loaded && totalDepsCount === 0 && !showAddForm && !fetchError ? (
        <div className="py-1 space-y-1">
          <p className="text-[12px] text-slate-400 italic">No dependencies yet.</p>
            <p className="text-[12px] text-slate-400">Connect related work to understand blockers. Click anywhere here — Kai will find some.</p>
          <button
            type="button"
            onClick={handleOpenAddForm}
            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0C66E4] hover:bg-blue-50 border border-blue-200/60 rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add link</span>
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {/* Render all dependencies in unified list */}
          {[
            ...(dependencies.blocks || []).map((dep) => ({
              ...dep,
              relationType: 'blocks' as const,
              label: 'Blocks',
              badgeCls: 'bg-rose-50 text-rose-600 border-rose-100',
            })),
            ...(dependencies.blockedBy || []).map((dep) => ({
              ...dep,
              relationType: 'blocked_by' as const,
              label: 'Depends on',
              badgeCls: 'bg-blue-50 text-blue-600 border-blue-100',
            })),
            ...(dependencies.relatesTo || []).map((dep) => ({
              ...dep,
              relationType: 'relates_to' as const,
              label: 'Relates to',
              badgeCls: 'bg-purple-50 text-purple-600 border-purple-100',
            })),
            ...(dependencies.duplicates || []).map((dep) => ({
              ...dep,
              relationType: 'duplicates' as const,
              label: 'Duplicates',
              badgeCls: 'bg-amber-50 text-amber-600 border-amber-100',
            })),
          ].map((dep) => {
            const isDone = dep.status === 'done' || dep.status === 'canceled';

            return (
              <div
                key={`${dep.relationType}-${dep.id}`}
                className="group flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 transition text-[12px]"
              >
                <div className="flex items-center gap-2 min-w-0 pr-2 flex-1">
                  <GripVertical className="w-3.5 h-3.5 text-slate-300 opacity-60 group-hover:opacity-100 shrink-0" />
                  <button
                    type="button"
                    onClick={() => onSelectTask?.(dep.id)}
                    className="font-bold text-[#0C66E4] hover:underline shrink-0"
                  >
                    {dep.key}
                  </button>
                  <span
                    onClick={() => onSelectTask?.(dep.id)}
                    className={`font-medium truncate transition ${
                      onSelectTask ? 'cursor-pointer hover:text-[#0C66E4]' : ''
                    } ${isDone ? 'line-through text-slate-400' : 'text-slate-800'}`}
                  >
                    {dep.title}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${dep.badgeCls}`}
                  >
                    {dep.label}
                  </span>

                  {dep.assignee && (
                    <span
                      title={`Assigned to ${dep.assignee.name || 'Member'}`}
                      className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[9px] overflow-hidden shrink-0"
                    >
                      {dep.assignee.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={dep.assignee.avatarUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (dep.assignee.name || '?').slice(0, 1).toUpperCase()
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveDependency(dep.id, dep.relationType as any)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 rounded transition"
                    title="Remove dependency"
                    aria-label={`Remove ${dep.key} dependency`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
