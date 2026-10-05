'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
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

const STATUS_STYLE: Record<string, string> = {
  planned: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  active: 'bg-blue-50 text-[#0C66E4] border-blue-200 dark:bg-[#0C66E4]/15 dark:text-[#579DFF] dark:border-[#0C66E4]/30',
  completed: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/60',
  cancelled: 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-zinc-800 dark:text-zinc-500 dark:border-zinc-700',
};

/**
 * Jira-style sprint panels for the Backlog tab: active + planned + past
 * sprints stacked above the uncommitted backlog. Create / Start / Complete
 * (with leftover rollover) inline, per-issue add/remove, burndown per
 * active sprint. Backlog-status items already in a sprint never appear in
 * the backlog table below — only here.
 */
export function SprintPanels({
  projectId,
  tasks,
  onChanged,
  onSelectTask,
}: {
  projectId: string;
  tasks: any[];
  onChanged: () => Promise<void> | void;
  onSelectTask: (task: any) => void;
}) {
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [weeks, setWeeks] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<string>('backlog');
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

  const unsprintedBacklog = useMemo(
    () => (tasks || []).filter((t) => (t.status || 'todo') === 'backlog' && !sprintIdOf(t)).slice(0, 30),
    [tasks]
  );

  const ordered = useMemo(() => {
    const rank = (s: Sprint) =>
      s.status === 'active' ? 0 : s.status === 'planned' ? 1 : s.status === 'completed' ? 2 : 3;
    return [...sprints].sort((a, b) => rank(a) - rank(b));
  }, [sprints]);

  const activeSprint = sprints.find((s) => s.status === 'active') || null;
  const plannedSprints = sprints.filter((s) => s.status === 'planned');

  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const now = new Date();
      const res = await fetch(`/api/v1/projects/${projectId}/sprints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim().slice(0, 80),
          goal: goal.trim().slice(0, 300),
          startDate: now.toISOString(),
          endDate: new Date(now.getTime() + Math.max(1, weeks) * 7 * 86400000).toISOString(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not create sprint');
      setName('');
      setGoal('');
      setWeeks(2);
      setShowCreate(false);
      await refresh();
      if (json.data?.id) setExpanded((prev) => ({ ...prev, [json.data.id]: true }));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const start = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${id}/start`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not start sprint');
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const complete = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moveRemainingTo: moveTarget }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not complete sprint');
      setCompleting(null);
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const addTask = async (sprintId: string, taskId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: [taskId] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not add item');
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeTask = async (sprintId: string, taskId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/sprints/${sprintId}/tasks`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: [taskId] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not remove item');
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

  const pointsOf = (list: any[]) => list.reduce((s, t) => s + (typeof t.storyPoints === 'number' ? t.storyPoints : 0), 0);

  if (loading) {
    return (
      <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 text-[11px] text-slate-400">
        Loading sprints…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 rounded-xl px-3 py-2">{error}</p>
      )}

      {ordered.map((s) => {
        const items = tasksBySprint.get(s.id) || [];
        const open = items.filter((t) => t.status !== 'done' && t.status !== 'canceled');
        const pts = pointsOf(items);
        const isOpen = expanded[s.id] ?? (s.status === 'active' || s.status === 'planned');
        const canEdit = s.status === 'planned';
        return (
          <div key={s.id} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
            {/* Panel header */}
            <div className="flex items-center gap-2 px-4 py-3">
              <button
                type="button"
                onClick={() => setExpanded((prev) => ({ ...prev, [s.id]: !isOpen }))}
                aria-label={isOpen ? `Collapse ${s.name}` : `Expand ${s.name}`}
                className="p-0.5 text-slate-400 hover:text-slate-700 transition shrink-0"
              >
                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">{s.name}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide shrink-0 ${STATUS_STYLE[s.status] || STATUS_STYLE.planned}`}>
                {s.status}
              </span>
              <span className="text-[11px] text-slate-400 truncate hidden sm:block">
                {s.goal || (s.startDate ? `${fmtDate(s.startDate)} → ${fmtDate(s.endDate)}` : '')}
              </span>
              <span className="ml-auto text-[11px] font-semibold text-slate-500 shrink-0 tabular-nums">
                {open.length} open · {items.length} total{pts > 0 ? ` · ${pts} pts` : ''}
              </span>
              {s.status === 'planned' && (
                <button
                  type="button"
                  onClick={() => start(s.id)}
                  disabled={busy || Boolean(activeSprint)}
                  title={activeSprint ? 'Finish the active sprint first' : 'Start sprint'}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-40 text-white rounded-xl text-[11px] font-bold transition shrink-0"
                >
                  <Play className="w-3 h-3" /> Start
                </button>
              )}
              {s.status === 'active' && (
                <button
                  type="button"
                  onClick={() => {
                    setCompleting(completing === s.id ? null : s.id);
                    setMoveTarget('backlog');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold transition shrink-0"
                >
                  <Check className="w-3 h-3" /> Complete
                </button>
              )}
              {s.status === 'active' && (
                <button
                  type="button"
                  onClick={() => toggleBurndown(s.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-zinc-700 rounded-xl text-[11px] font-semibold text-slate-500 hover:border-[#0C66E4] hover:text-[#0C66E4] transition shrink-0"
                >
                  <BarChart3 className="w-3.5 h-3.5" /> Burndown
                </button>
              )}
            </div>

            {/* Complete picker */}
            {completing === s.id && s.status === 'active' && (
              <div className="mx-4 mb-3 p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex flex-wrap items-center gap-2">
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
                <button
                  type="button"
                  onClick={() => complete(s.id)}
                  disabled={busy}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition"
                >
                  Confirm complete
                </button>
              </div>
            )}

            {isOpen && (
              <div className="px-4 pb-3">
                {burndownOpen[s.id] && s.status === 'active' && (
                  <div className="mb-2 rounded-xl border border-slate-100 dark:border-zinc-800 p-3">
                    {burndownLoading === s.id ? (
                      <p className="text-[11px] text-slate-400">Loading burndown…</p>
                    ) : (
                      renderBurndown(burndown[s.id] || [])
                    )}
                  </div>
                )}
                {items.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-2">
                    {canEdit ? 'Empty — add backlog items below.' : 'No items in this sprint.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
                    {items.map((t: any) => (
                      <li key={t.id || t._id} className="flex items-center gap-2 py-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${t.status === 'done' ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                        <button
                          type="button"
                          onClick={() => onSelectTask(t)}
                          className="flex-1 min-w-0 text-left text-xs font-medium text-slate-700 dark:text-zinc-200 truncate hover:text-[#0C66E4] transition"
                        >
                          {t.title}
                        </button>
                        {typeof t.storyPoints === 'number' && (
                          <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">{t.storyPoints} pts</span>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => removeTask(s.id, t.id || t._id)}
                            disabled={busy}
                            title="Move back to backlog"
                            aria-label={`Remove ${t.title} from sprint`}
                            className="p-1 text-slate-300 hover:text-rose-500 transition shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Add-from-backlog picker (planned sprints only) */}
                {canEdit && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setAddingTo(addingTo === s.id ? null : s.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C66E4] hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> {addingTo === s.id ? 'Close picker' : 'Add backlog items'}
                    </button>
                    {addingTo === s.id && (
                      <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-100 dark:border-zinc-800 divide-y divide-[#F4F7FB] dark:divide-zinc-800">
                        {unsprintedBacklog.length === 0 ? (
                          <p className="text-[11px] text-slate-400 p-3">Backlog is empty — create items below first.</p>
                        ) : (
                          unsprintedBacklog.map((t: any) => (
                            <div key={t.id || t._id} className="flex items-center gap-2 px-3 py-2">
                              <span className="flex-1 min-w-0 text-xs text-slate-700 dark:text-zinc-200 truncate">{t.title}</span>
                              <button
                                type="button"
                                onClick={() => addTask(s.id, t.id || t._id)}
                                disabled={busy}
                                aria-label={`Add ${t.title} to ${s.name}`}
                                className="p-1 rounded-lg text-[#0C66E4] hover:bg-[#E9F2FF] transition shrink-0"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* New sprint composer */}
      {!showCreate ? (
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="w-full flex items-center justify-center gap-1.5 py-3 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-xs font-semibold text-slate-500 hover:text-[#0C66E4] hover:border-[#0C66E4]/40 transition"
        >
          <Flag className="w-4 h-4" /> New sprint
        </button>
      ) : (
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

      {ordered.length === 0 && !showCreate && (
        <p className="text-[11px] text-slate-400 text-center py-1">No sprints yet — create one to start planning like Jira.</p>
      )}
    </div>
  );
}
