'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Bug,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Flag,
  MoreHorizontal,
  Play,
  Plus,
  X,
} from 'lucide-react';

interface Sprint {
  id: string;
  name: string;
  goal?: string;
  status: 'planned' | 'active' | 'completed' | 'cancelled' | string;
  startDate?: string;
  endDate?: string;
  taskCount?: number;
  completedTaskCount?: number;
  totalStoryPoints?: number;
  completedStoryPoints?: number;
}

interface BurndownPoint {
  dayNumber: number;
  idealPoints: number;
  actualPoints: number;
}

function sprintIdOf(t: any): string | null {
  const raw = t?.sprintId;
  if (!raw) return null;
  if (typeof raw === 'string') return raw || null;
  const id = (raw as any).id || (raw as any)._id;
  return id ? String(id) : null;
}

function fmtDate(v?: string): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function pointsOf(t: any): number {
  return typeof t.storyPoints === 'number' && !Number.isNaN(t.storyPoints) ? t.storyPoints : 0;
}

const STATUS_STYLE: Record<string, string> = {
  planned: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  active: 'bg-blue-50 text-[#0C66E4] border-blue-200 dark:bg-[#0C66E4]/15 dark:text-[#579DFF] dark:border-[#0C66E4]/30',
  completed: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/60',
  cancelled: 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-zinc-800 dark:text-zinc-500 dark:border-zinc-700',
};

const ROW_STATUS_STYLE: Record<string, string> = {
  backlog: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  todo: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  planned: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  ready: 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900/60',
  in_progress: 'bg-blue-50 text-[#0C66E4] border-blue-200 dark:bg-[#0C66E4]/15 dark:text-[#579DFF] dark:border-[#0C66E4]/30',
  in_review: 'bg-purple-50 text-purple-600 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/60',
  blocked: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/60',
  done: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/60',
};

const STATUS_OPTIONS = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'in_review', label: 'In Review' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done' },
];

function TypeIcon({ type }: { type?: string }) {
  const t = String(type || 'task').toLowerCase();
  if (t === 'bug') return <Bug className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
  if (t === 'story' || t === 'feature') return <Bookmark className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
  return <CheckSquare className="w-3.5 h-3.5 text-[#0C66E4] shrink-0" />;
}

/**
 * Jira-style backlog: sprint panels stacked above the backlog panel, with a
 * scoped toolbar and a visible/estimate footer. Rows are compact and inline
 * editable (status) — never the full table. Bulk-select moves items between
 * panels; per-panel + Create files new items straight into that sprint.
 */
export function SprintPanels({
  projectId,
  workspaceId,
  tasks,
  onChanged,
  onSelectTask,
  onMoveStatus,
  assigneeOf,
}: {
  projectId: string;
  workspaceId: string | null;
  tasks: any[];
  onChanged: () => Promise<void> | void;
  onSelectTask: (task: any) => void;
  onMoveStatus: (taskId: string, status: string) => Promise<void> | void;
  assigneeOf: (task: any) => any;
}) {
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [backlogOpen, setBacklogOpen] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [weeks, setWeeks] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Selection (bulk moves), toolbar, menus, pickers
  const [selected, setSelected] = useState<string[]>([]);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [menuSprint, setMenuSprint] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<string>('backlog');
  const [creatingIn, setCreatingIn] = useState<string | null>(null);
  const [createTitle, setCreateTitle] = useState('');
  const [burndown, setBurndown] = useState<Record<string, BurndownPoint[]>>({});
  const [burndownOpen, setBurndownOpen] = useState<Record<string, boolean>>({});
  const [burndownLoading, setBurndownLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints`);
      if (!res.ok) return;
      const json = await res.json();
      const list: Sprint[] = json.data || [];
      setSprints(list);
      setExpanded((prev) => {
        const next = { ...prev };
        for (const s of list) {
          if (!(s.id in next)) next[s.id] = s.status === 'active' || s.status === 'planned';
        }
        return next;
      });
    } catch {
      /* offline */
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    setSprints([]);
    setBurndown({});
    setSelected([]);
    load();
  }, [load]);

  const refresh = async () => {
    await load();
    await onChanged();
  };

  const tasksBySprint = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const t of tasks || []) {
      const sid = sprintIdOf(t);
      if (!sid) continue;
      if (!m.has(sid)) m.set(sid, []);
      m.get(sid)!.push(t);
    }
    return m;
  }, [tasks]);

  const backlogItems = useMemo(
    () => (tasks || []).filter((t) => (t.status || 'todo') === 'backlog' && !sprintIdOf(t)),
    [tasks]
  );

  const assigneeOptions = useMemo(() => {
    const seen = new Map<string, any>();
    for (const t of tasks || []) {
      try {
        const a = assigneeOf(t);
        const aid = a ? String((a as any).id ?? (a as any)._id ?? (a as any).userId ?? (a as any).email ?? '') : '';
        if (aid && !seen.has(aid)) seen.set(aid, a);
      } catch {
        /* resolver not ready */
      }
    }
    return [...seen.entries()];
  }, [tasks, assigneeOf]);

  const rowVisible = useCallback(
    (t: any) => {
      if (query.trim() && !`${t.key || ''} ${t.title || ''}`.toLowerCase().includes(query.trim().toLowerCase())) return false;
      if (assigneeFilter !== 'all') {
        try {
          const a = assigneeOf(t);
          const aid = a ? String((a as any).id ?? (a as any)._id ?? (a as any).userId ?? (a as any).email ?? '') : '';
          if (aid !== assigneeFilter) return false;
        } catch {
          return false;
        }
      }
      return true;
    },
    [query, assigneeFilter, assigneeOf]
  );

  const ordered = useMemo(() => {
    const rank = (s: Sprint) =>
      s.status === 'active' ? 0 : s.status === 'planned' ? 1 : s.status === 'completed' ? 2 : 3;
    return [...sprints].sort((a, b) => rank(a) - rank(b));
  }, [sprints]);

  const activeSprint = sprints.find((s) => s.status === 'active') || null;
  const plannedSprints = sprints.filter((s) => s.status === 'planned');

  // Footer: visible vs total across every panel.
  const allRows = useMemo(() => {
    const rows: any[] = [];
    for (const s of ordered) rows.push(...(tasksBySprint.get(s.id) || []));
    rows.push(...backlogItems);
    return rows;
  }, [ordered, tasksBySprint, backlogItems]);
  const visibleRows = useMemo(() => allRows.filter(rowVisible), [allRows, rowVisible]);
  const estSum = (list: any[]) => list.reduce((s, t) => s + pointsOf(t), 0);

  const estBadges = (items: any[]) => {
    const todoPts = items.filter((t) => ['backlog', 'todo', 'planned', 'ready'].includes(t.status || 'todo')).reduce((s, t) => s + pointsOf(t), 0);
    const progPts = items.filter((t) => ['in_progress', 'in_review', 'blocked'].includes(t.status)).reduce((s, t) => s + pointsOf(t), 0);
    const donePts = items.filter((t) => t.status === 'done').reduce((s, t) => s + pointsOf(t), 0);
    return (
      <span className="hidden sm:inline-flex items-center gap-1 shrink-0" aria-label={`${todoPts} to do, ${progPts} in progress, ${donePts} done`}>
        <span className="min-w-6 text-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold text-slate-500 tabular-nums">{todoPts}</span>
        <span className="min-w-6 text-center px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-[#0C66E4]/15 text-[10px] font-bold text-[#0C66E4] dark:text-[#579DFF] tabular-nums">{progPts}</span>
        <span className="min-w-6 text-center px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{donePts}</span>
      </span>
    );
  };

  const toggleSelect = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleSelectAll = (ids: string[]) =>
    setSelected((prev) => {
      const all = ids.every((id) => prev.includes(id));
      return all ? prev.filter((x) => !ids.includes(x)) : [...new Set([...prev, ...ids])];
    });

  const mutate = async (fn: () => Promise<Response>, okMsg?: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fn();
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || okMsg || 'Action failed');
      setSelected([]);
      await refresh();
      return json;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    if (!name.trim() || busy) return;
    const now = new Date();
    await mutate(() =>
      fetch(`/api/v1/projects/${projectId}/sprints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim().slice(0, 80),
          goal: goal.trim().slice(0, 300),
          startDate: now.toISOString(),
          endDate: new Date(now.getTime() + Math.max(1, weeks) * 7 * 86400000).toISOString(),
        }),
      })
    );
    setName('');
    setGoal('');
    setWeeks(2);
    setShowCreate(false);
  };

  const start = (id: string) =>
    mutate(() => fetch(`/api/v1/projects/${projectId}/sprints/${id}/start`, { method: 'POST' }), 'Could not start sprint');

  const complete = (id: string) =>
    mutate(
      () =>
        fetch(`/api/v1/projects/${projectId}/sprints/${id}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moveRemainingTo: moveTarget }),
        }),
      'Could not complete sprint'
    ).then((json) => {
      if (json) setCompleting(null);
    });

  const saveEdit = async (id: string) => {
    if (!editName.trim() || busy) return;
    await mutate(() =>
      fetch(`/api/v1/projects/${projectId}/sprints/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim().slice(0, 80),
          goal: editGoal.trim().slice(0, 300),
          startDate: editStart ? new Date(editStart).toISOString() : undefined,
          endDate: editEnd ? new Date(editEnd).toISOString() : undefined,
        }),
      })
    );
    setEditing(null);
    setMenuSprint(null);
  };

  const removeSprint = (id: string) =>
    mutate(() => fetch(`/api/v1/projects/${projectId}/sprints/${id}`, { method: 'DELETE' }), 'Could not delete sprint').then(
      (json) => {
        if (json) {
          setConfirmDelete(null);
          setMenuSprint(null);
        }
      }
    );

  const addTasks = (sprintId: string, taskIds: string[]) => {
    if (taskIds.length === 0) return;
    return mutate(() =>
      fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds }),
      })
    );
  };

  const removeTask = (sprintId: string, taskId: string) =>
    mutate(() =>
      fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/tasks`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: [taskId] }),
      })
    );

  const moveSelectedHere = (sprintId: string) => {
    const inTarget = new Set((tasksBySprint.get(sprintId) || []).map((t: any) => String(t.id || t._id)));
    const ids = selected.filter((id) => !inTarget.has(id));
    if (ids.length === 0) {
      setSelected([]);
      return;
    }
    addTasks(sprintId, ids);
  };

  const moveSelectedToBacklog = async () => {
    if (selected.length === 0 || busy) return;
    // Group selected ids by the sprint holding them, then unassign per sprint.
    const bySprint = new Map<string, string[]>();
    for (const t of tasks || []) {
      const id = String(t.id || t._id);
      if (!selected.includes(id)) continue;
      const sid = sprintIdOf(t);
      if (!sid) continue;
      if (!bySprint.has(sid)) bySprint.set(sid, []);
      bySprint.get(sid)!.push(id);
    }
    if (bySprint.size === 0) {
      setSelected([]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      for (const [sid, ids] of bySprint) {
        const res = await fetch(`/api/v1/projects/${projectId}/sprints/${sid}/tasks`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskIds: ids }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error || 'Could not move items');
        }
      }
      setSelected([]);
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const createInSprint = async (sprintId: string | null) => {
    const title = createTitle.trim();
    if (!title || !workspaceId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.slice(0, 500), status: 'backlog' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not create item');
      const newId = String(json.data?.id || json.data?._id || '');
      if (sprintId && newId) {
        const res2 = await fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskIds: [newId] }),
        });
        if (!res2.ok) {
          const j2 = await res2.json().catch(() => ({}));
          throw new Error(j2.error || 'Created, but could not file into sprint');
        }
      }
      setCreateTitle('');
      setCreatingIn(null);
      setSelected([]);
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleBurndown = async (sprintId: string) => {
    const open = !burndownOpen[sprintId];
    setBurndownOpen((prev) => ({ ...prev, [sprintId]: open }));
    if (!open || burndown[sprintId]) return;
    setBurndownLoading(sprintId);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/burndown`);
      if (res.ok) {
        const json = await res.json();
        setBurndown((prev) => ({ ...prev, [sprintId]: json.data?.points || [] }));
      }
    } catch {
      /* offline */
    } finally {
      setBurndownLoading(null);
    }
  };

  const renderBurndown = (points: BurndownPoint[]) => {
    if (!points || points.length === 0) {
      return <p className="text-[11px] text-slate-400 py-2">Not enough data for a burndown yet.</p>;
    }
    const W = 260;
    const H = 90;
    const max = Math.max(1, ...points.map((p) => Math.max(p.idealPoints, p.actualPoints)));
    const x = (i: number) => (points.length <= 1 ? 0 : (i / (points.length - 1)) * (W - 8) + 4);
    const y = (v: number) => H - 6 - (v / max) * (H - 16);
    const line = (pick: (p: BurndownPoint) => number) =>
      points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(pick(p)).toFixed(1)}`).join(' ');
    return (
      <div className="pt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[300px] h-[90px]" role="img" aria-label="Sprint burndown">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="4" x2={W - 4} y1={H * f} y2={H * f} strokeWidth="1" className="stroke-slate-100 dark:stroke-zinc-800" />
          ))}
          <path d={line((p) => p.idealPoints)} fill="none" strokeWidth="1.5" strokeDasharray="4 3" className="stroke-slate-300 dark:stroke-zinc-600" />
          <path d={line((p) => p.actualPoints)} fill="none" strokeWidth="2" className="stroke-[#0C66E4]" />
        </svg>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1"><span className="w-4 h-0 border-t-2 border-dashed border-slate-300" /> Ideal</span>
          <span className="inline-flex items-center gap-1"><span className="w-4 h-0 border-t-2 border-[#0C66E4]" /> Remaining</span>
        </div>
      </div>
    );
  };

  const renderRow = (t: any, opts: { container: string | null; removable: boolean; showAdd?: boolean }) => {
    const id = String(t.id || t._id);
    const checked = selected.includes(id);
    let assignee: any = null;
    try {
      assignee = assigneeOf(t);
    } catch {
      assignee = null;
    }
    const due = t.dueDate ? new Date(t.dueDate) : null;
    const dueValid = due && !Number.isNaN(due.getTime());
    const overdue = dueValid && (t.status || 'todo') !== 'done' && (due as Date) < new Date();
    return (
      <li key={id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-900 transition">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggleSelect(id)}
          aria-label={`Select ${t.title}`}
          className="w-3.5 h-3.5 rounded accent-[#0C66E4] shrink-0"
        />
        <TypeIcon type={t.type} />
        <button
          type="button"
          onClick={() => onSelectTask(t)}
          className="flex-1 min-w-0 text-left flex items-baseline gap-2"
        >
          <span className="text-[11px] font-mono text-slate-400 shrink-0">{t.key || id.slice(-6).toUpperCase()}</span>
          <span className="text-xs font-medium text-slate-700 dark:text-zinc-200 truncate hover:text-[#0C66E4] transition">{t.title}</span>
        </button>
        <select
          value={t.status || 'todo'}
          onChange={(e) => onMoveStatus(id, e.target.value)}
          aria-label={`Status of ${t.title}`}
          onClick={(e) => e.stopPropagation()}
          className={`text-[11px] font-bold border rounded-lg pl-2 pr-6 py-1 appearance-none cursor-pointer focus:outline-none focus:border-[#0C66E4] shrink-0 ${ROW_STATUS_STYLE[t.status] || ROW_STATUS_STYLE.todo}`}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {dueValid ? (
          <span className={`hidden md:inline-flex items-center gap-1 text-[11px] shrink-0 ${overdue ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
            <CalendarIcon className="w-3 h-3" />
            {(due as Date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        ) : null}
        <span className="hidden sm:inline-block min-w-6 text-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold text-slate-500 tabular-nums shrink-0" title="Estimate">
          {pointsOf(t) > 0 ? pointsOf(t) : '–'}
        </span>
        {assignee ? (
          <span
            title={(assignee as any).name || (assignee as any).username || 'Assignee'}
            className="w-6 h-6 rounded-full bg-[#0C66E4] text-white flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden"
          >
            {(assignee as any).avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(assignee as any).avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              String((assignee as any).name || (assignee as any).username || '?').slice(0, 1).toUpperCase()
            )}
          </span>
        ) : (
          <span className="w-6 h-6 rounded-full border border-dashed border-slate-300 dark:border-zinc-700 shrink-0 hidden sm:block" />
        )}
        {opts.removable && opts.container && (
          <button
            type="button"
            onClick={() => removeTask(opts.container as string, id)}
            disabled={busy}
            title="Move back to backlog"
            aria-label={`Remove ${t.title} from sprint`}
            className="p-1 text-slate-300 hover:text-rose-500 transition shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {opts.showAdd && plannedSprints.length > 0 && (
          <span className="flex items-center gap-1 shrink-0">
            {pickFor === id ? (
              <select
                autoFocus
                value=""
                onChange={(e) => {
                  if (e.target.value) addTasks(e.target.value, [id]);
                  setPickFor(null);
                }}
                onBlur={() => setPickFor(null)}
                aria-label={`Move ${t.title} to sprint`}
                className="text-[11px] font-semibold border border-[#0C66E4] rounded-lg px-1.5 py-1 focus:outline-none max-w-[140px]"
              >
                <option value="">Move to…</option>
                {plannedSprints.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                onClick={() => setPickFor(id)}
                title="Move to sprint"
                aria-label={`Move ${t.title} to sprint`}
                className="p-1 text-slate-300 hover:text-[#0C66E4] transition"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </span>
        )}
      </li>
    );
  };

  const panelHead = (
    key: string,
    title: React.ReactNode,
    count: number,
    items: any[],
    opts: {
      dates?: string;
      onAddDates?: () => void;
      badge?: React.ReactNode;
      actions?: React.ReactNode;
      checked: boolean;
      onToggleAll: () => void;
    }
  ) => (
    <div className="flex items-center gap-2 px-3 sm:px-4 py-2.5">
      <input
        type="checkbox"
        checked={opts.checked}
        onChange={opts.onToggleAll}
        aria-label={`Select all in ${typeof title === 'string' ? title : 'panel'}`}
        className="w-3.5 h-3.5 rounded accent-[#0C66E4] shrink-0"
      />
      {key !== '__backlog__' ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }))}
          aria-label="Collapse panel"
          className="p-0.5 text-slate-400 hover:text-slate-700 transition shrink-0"
        >
          {(expanded[key] ?? true) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setBacklogOpen((v) => !v)}
          aria-label="Collapse backlog"
          className="p-0.5 text-slate-400 hover:text-slate-700 transition shrink-0"
        >
          {backlogOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      )}
      <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">{title}</span>
      {opts.dates ? (
        <span className="text-[11px] text-slate-400 shrink-0 hidden sm:block">{opts.dates}</span>
      ) : (
        opts.onAddDates && (
          <button type="button" onClick={opts.onAddDates} className="text-[11px] font-semibold text-slate-400 hover:text-[#0C66E4] shrink-0 hidden sm:block">
            + Add dates
          </button>
        )
      )}
      <span className="text-[11px] text-slate-400 shrink-0">({count} work item{count === 1 ? '' : 's'})</span>
      <span className="ml-auto flex items-center gap-1.5 shrink-0">
        {estBadges(items)}
        {opts.badge}
        {opts.actions}
      </span>
    </div>
  );

  if (loading) {
    return (
      <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 text-[11px] text-slate-400">
        Loading backlog…
      </div>
    );
  }

  return (
    <div className="space-y-3" onClick={() => setMenuSprint(null)}>
      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 rounded-xl px-3 py-2">{error}</p>
      )}

      {/* Toolbar: scoped search + assignee */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-md">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search backlog…"
            aria-label="Search backlog"
            className="w-full bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl pl-3 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
          />
        </div>
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          aria-label="Filter by assignee"
          className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 focus:outline-none focus:border-[#0C66E4]"
        >
          <option value="all">All assignees</option>
          {assigneeOptions.map(([aid, a]: [string, any]) => (
            <option key={aid} value={aid}>{a.name || a.username || 'Assignee'}</option>
          ))}
        </select>
        {selected.length > 0 && (
          <span className="inline-flex items-center gap-2 text-[11px] font-bold text-[#0C66E4]">
            {selected.length} selected
            <button
              type="button"
              onClick={moveSelectedToBacklog}
              disabled={busy}
              className="px-2.5 py-1 rounded-lg bg-[#E9F2FF] dark:bg-[#0C66E4]/20 hover:bg-[#d8e9ff] transition"
            >
              Back to backlog
            </button>
            <button type="button" onClick={() => setSelected([])} className="font-semibold text-slate-400 hover:text-slate-600">
              Clear
            </button>
          </span>
        )}
      </div>

      {/* Sprint panels */}
      {ordered.map((s) => {
        const items = tasksBySprint.get(s.id) || [];
        const visibleItems = items.filter(rowVisible);
        const open = items.filter((t) => t.status !== 'done' && t.status !== 'canceled');
        const isOpen = expanded[s.id] ?? (s.status === 'active' || s.status === 'planned');
        const canEdit = s.status === 'planned';
        const allChecked = visibleItems.length > 0 && visibleItems.every((t) => selected.includes(String(t.id || t._id)));
        return (
          <div key={s.id} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
            {panelHead(
              s.id,
              s.name,
              items.length,
              items,
              {
                dates: s.startDate ? `${fmtDate(s.startDate)} – ${fmtDate(s.endDate)}` : '',
                onAddDates: !s.startDate && canEdit ? () => openEdit(s) : undefined,
                badge: (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide ${STATUS_STYLE[s.status] || STATUS_STYLE.planned}`}>
                    {s.status}
                  </span>
                ),
                actions: (
                  <>
                    {selected.length > 0 && canEdit && (
                      <button
                        type="button"
                        onClick={() => moveSelectedHere(s.id)}
                        disabled={busy}
                        className="px-2.5 py-1 rounded-lg bg-[#E9F2FF] dark:bg-[#0C66E4]/20 text-[#0C66E4] dark:text-[#579DFF] text-[11px] font-bold hover:bg-[#d8e9ff] transition"
                      >
                        Move {selected.length} here
                      </button>
                    )}
                    {s.status === 'planned' && (
                      <button
                        type="button"
                        onClick={() => start(s.id)}
                        disabled={busy || Boolean(activeSprint)}
                        title={activeSprint ? 'Finish the active sprint first' : 'Start sprint'}
                        className="px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-40 text-white rounded-xl text-[11px] font-bold transition"
                      >
                        Start sprint
                      </button>
                    )}
                    {s.status === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCompleting(completing === s.id ? null : s.id);
                            setMoveTarget('backlog');
                          }}
                          className="px-3 py-1.5 border border-slate-200 dark:border-zinc-700 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:border-[#0C66E4] hover:text-[#0C66E4] transition"
                        >
                          Complete sprint
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBurndown(s.id)}
                          aria-label="Toggle burndown"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0C66E4] transition"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <span className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuSprint(menuSprint === s.id ? null : s.id);
                        }}
                        aria-label={`Options for ${s.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      {menuSprint === s.id && (
                        <span className="absolute right-0 top-full mt-1 z-30 w-44 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl p-1.5 flex flex-col" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => openEdit(s)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-300 transition">
                            Edit name, goal & dates
                          </button>
                          {s.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDelete(s.id);
                                setMenuSprint(null);
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold text-rose-600 transition"
                            >
                              Delete sprint
                            </button>
                          )}
                        </span>
                      )}
                    </span>
                  </>
                ),
                checked: allChecked,
                onToggleAll: () => toggleSelectAll(visibleItems.map((t: any) => String(t.id || t._id))),
              }
            )}

            {/* Inline edit */}
            {editing === s.id && (
              <div className="mx-3 sm:mx-4 mb-3 p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2" onClick={(e) => e.stopPropagation()}>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Sprint name"
                  maxLength={80}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#0C66E4]"
                />
                <input
                  value={editGoal}
                  onChange={(e) => setEditGoal(e.target.value)}
                  placeholder="Sprint goal (optional)"
                  maxLength={300}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#0C66E4]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[11px] text-slate-500">Start <input type="date" value={editStart} onChange={(e) => setEditStart(e.target.value)} className="bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1 text-[11px] focus:outline-none" /></label>
                  <label className="text-[11px] text-slate-500">End <input type="date" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} className="bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1 text-[11px] focus:outline-none" /></label>
                  <span className="flex-1" />
                  <button type="button" onClick={() => saveEdit(s.id)} disabled={busy || !editName.trim()} className="px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition">Save</button>
                  <button type="button" onClick={() => setEditing(null)} className="px-2 py-1.5 text-[11px] font-semibold text-slate-500">Cancel</button>
                </div>
              </div>
            )}

            {/* Delete confirm */}
            {confirmDelete === s.id && (
              <div className="mx-3 sm:mx-4 mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/60 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <span className="text-[11px] text-rose-700 dark:text-rose-300">Delete “{s.name}”? Its items return to the backlog.</span>
                <span className="flex-1" />
                <button type="button" onClick={() => removeSprint(s.id)} disabled={busy} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold transition">Delete</button>
                <button type="button" onClick={() => setConfirmDelete(null)} className="px-2 py-1.5 text-[11px] font-semibold text-slate-500">Keep</button>
              </div>
            )}

            {/* Complete picker */}
            {completing === s.id && s.status === 'active' && (
              <div className="mx-3 sm:mx-4 mb-3 p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">Move unfinished items to</span>
                <select
                  value={moveTarget}
                  onChange={(e) => setMoveTarget(e.target.value)}
                  className="bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1.5 text-[11px] font-semibold focus:outline-none focus:border-[#0C66E4]"
                >
                  <option value="backlog">Backlog</option>
                  {plannedSprints.filter((p) => p.id !== s.id).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button type="button" onClick={() => complete(s.id)} disabled={busy} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition">
                  Confirm complete
                </button>
              </div>
            )}

            {isOpen && (
              <div className="px-2 sm:px-3 pb-2">
                {burndownOpen[s.id] && s.status === 'active' && (
                  <div className="mb-1 rounded-xl border border-slate-100 dark:border-zinc-800 p-3 mx-1">
                    {burndownLoading === s.id ? (
                      <p className="text-[11px] text-slate-400">Loading burndown…</p>
                    ) : (
                      renderBurndown(burndown[s.id] || [])
                    )}
                  </div>
                )}
                {visibleItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400 px-2 py-2">
                    {items.length === 0 ? 'No work items yet — create one below or move backlog items here.' : 'No items match the current filter.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
                    {visibleItems.map((t: any) => renderRow(t, { container: s.id, removable: s.status === 'planned' }))}
                  </ul>
                )}
                {/* Per-panel + Create */}
                {creatingIn === s.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      createInSprint(s.id);
                    }}
                    className="flex items-center gap-2 px-2 py-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      value={createTitle}
                      onChange={(e) => setCreateTitle(e.target.value)}
                      placeholder={`New item in ${s.name}…`}
                      maxLength={500}
                      autoFocus
                      className="flex-1 bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#0C66E4]"
                    />
                    <button type="submit" disabled={busy || !createTitle.trim()} className="px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition">
                      Add
                    </button>
                    <button type="button" onClick={() => { setCreatingIn(null); setCreateTitle(''); }} className="text-[11px] font-semibold text-slate-400">
                      Cancel
                    </button>
                  </form>
                ) : (
                  (s.status === 'planned' || s.status === 'active') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingIn(s.id);
                        setCreateTitle('');
                      }}
                      className="flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-slate-500 hover:text-[#0C66E4] transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* New sprint composer (opened from the backlog panel) */}
      {showCreate && (
        <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sprint name (e.g. Sprint 1)"
              maxLength={80}
              autoFocus
              className="bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
            />
            <label className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="font-semibold">Weeks</span>
              <input
                type="number"
                min={1}
                max={8}
                value={weeks}
                onChange={(e) => setWeeks(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                className="w-14 bg-[#F1F5F9] dark:bg-zinc-900 rounded-xl px-2 py-2 text-xs font-semibold focus:outline-none"
              />
            </label>
          </div>
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Sprint goal (optional)"
            maxLength={300}
            className="w-full bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-zinc-200 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={create}
              disabled={busy || !name.trim()}
              className="px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              {busy ? 'Creating…' : 'Create sprint'}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs font-semibold text-slate-500">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Backlog panel */}
      <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
        {panelHead(
          '__backlog__',
          'Backlog',
          backlogItems.length,
          backlogItems,
          {
            actions: (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="px-3 py-1.5 border border-slate-200 dark:border-zinc-700 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:border-[#0C66E4] hover:text-[#0C66E4] transition"
              >
                Create sprint
              </button>
            ),
            checked: backlogItems.filter(rowVisible).length > 0 && backlogItems.filter(rowVisible).every((t) => selected.includes(String(t.id || t._id))),
            onToggleAll: () => toggleSelectAll(backlogItems.filter(rowVisible).map((t: any) => String(t.id || t._id))),
          }
        )}
        {backlogOpen && (
          <div className="px-2 sm:px-3 pb-2">
            {backlogItems.filter(rowVisible).length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2 py-2">
                {backlogItems.length === 0 ? 'Backlog is empty — everything is planned.' : 'No items match the current filter.'}
              </p>
            ) : (
              <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
                {backlogItems.filter(rowVisible).map((t: any) => renderRow(t, { container: null, removable: false, showAdd: true }))}
              </ul>
            )}
            {creatingIn === '__backlog__' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createInSprint(null);
                }}
                className="flex items-center gap-2 px-2 py-2"
              >
                <input
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="New backlog item…"
                  maxLength={500}
                  autoFocus
                  className="flex-1 bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#0C66E4]"
                />
                <button type="submit" disabled={busy || !createTitle.trim()} className="px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition">
                  Add
                </button>
                <button type="button" onClick={() => { setCreatingIn(null); setCreateTitle(''); }} className="text-[11px] font-semibold text-slate-400">
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCreatingIn('__backlog__');
                  setCreateTitle('');
                }}
                className="flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-slate-500 hover:text-[#0C66E4] transition"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer: visible vs total + estimates */}
      <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400 px-1">
        <span>{visibleRows.length} of {allRows.length} work items visible</span>
        <span aria-hidden>|</span>
        <span>Estimate: {estSum(visibleRows)} of {estSum(allRows)}</span>
      </div>
    </div>
  );

  function openEdit(s: Sprint) {
    setEditing(s.id);
    setMenuSprint(null);
    setConfirmDelete(null);
    setEditName(s.name || '');
    setEditGoal(s.goal || '');
    setEditStart(s.startDate ? new Date(s.startDate).toISOString().slice(0, 10) : '');
    setEditEnd(s.endDate ? new Date(s.endDate).toISOString().slice(0, 10) : '');
  }
}
