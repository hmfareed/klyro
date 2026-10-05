'use client';

import React, { useMemo, useState } from 'react';
import { Check, Flag, Flame, Link2, Plus, Target, Trash2 } from 'lucide-react';

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Personal goals + weekly review. Goals link to spaces for automatic
 * progress; the review is computed from the scoped personal tasks:
 * shipped, overdue, upcoming, and a completion streak.
 */
export function GoalsView({
  goals,
  projects,
  tasks,
  workspaceId,
  initialTab,
  onRefreshGoals,
  onSelectTask,
  onNavigateSpaces,
}: {
  goals: any[];
  projects: any[];
  tasks: any[];
  workspaceId: string | null;
  initialTab?: 'goals' | 'review';
  onRefreshGoals: () => Promise<void> | void;
  onSelectTask: (task: any) => void;
  onNavigateSpaces: () => void;
}) {
  const [tab, setTab] = useState<'goals' | 'review'>(initialTab || 'goals');
  React.useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [linkIds, setLinkIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const projectById = useMemo(() => {
    const m = new Map<string, any>();
    for (const p of projects || []) m.set(String(p.id || p._id), p);
    return m;
  }, [projects]);

  const progressOf = (g: any): { done: number; total: number; pct: number } => {
    const ids = (g.linkedProjectIds || []).map(String);
    if (ids.length === 0) {
      return g.status === 'done' ? { done: 1, total: 1, pct: 100 } : { done: 0, total: 1, pct: 0 };
    }
    const linked = (tasks || []).filter((t) => {
      const pid = t?.projectId?.id || t?.projectId?._id || t?.projectId;
      return pid && ids.includes(String(pid));
    });
    const done = linked.filter((t) => t.status === 'done').length;
    return { done, total: linked.length, pct: linked.length === 0 ? 0 : Math.round((done / linked.length) * 100) };
  };

  const review = useMemo(() => {
    const now = Date.now();
    const DAY = 86400000;
    const doneTasks = (tasks || []).filter((t) => t.status === 'done' && t.completedAt);
    const shipped = doneTasks.filter((t) => now - new Date(t.completedAt).getTime() <= 7 * DAY);
    const created = (tasks || []).filter((t) => t.createdAt && now - new Date(t.createdAt).getTime() <= 7 * DAY);
    const open = (tasks || []).filter((t) => t.status !== 'done');
    const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
    const dueWeek = open.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate).getTime() - now;
      return d >= 0 && d < 7 * DAY;
    });
    // Completion streak: consecutive days (ending today or yesterday) with ≥1 finish.
    const days = new Set(doneTasks.map((t) => dayKey(new Date(t.completedAt))));
    let streak = 0;
    const cursor = new Date();
    if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(dayKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    const prioRank = (p?: string) =>
      p === 'urgent' ? 0 : p === 'high' ? 1 : p === 'medium' ? 2 : p === 'low' ? 3 : 4;
    const focus =
      [...overdue].sort((a, b) => prioRank(a.priority) - prioRank(b.priority))[0] ||
      [...dueWeek].sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate))[0] ||
      null;
    return { shipped, created, overdue, dueWeek, streak, focus };
  }, [tasks]);

  const activeGoals = (goals || []).filter((g) => g.status === 'active');
  const doneGoals = (goals || []).filter((g) => g.status !== 'active');

  const create = async () => {
    if (!title.trim() || !workspaceId || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), detail: detail.trim(), targetDate, linkedProjectIds: linkIds }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not create goal');
      setTitle('');
      setDetail('');
      setTargetDate('');
      setLinkIds([]);
      setShowCreate(false);
      await onRefreshGoals();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const mutate = async (id: string, body: any, method = 'PATCH') => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/goals/${id}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'DELETE' ? undefined : JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Action failed');
      await onRefreshGoals();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const toggleLink = (pid: string) =>
    setLinkIds((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid].slice(0, 20)));

  const goalCard = (g: any) => {
    const id = g.id || g._id;
    const busy = busyId === id;
    const prog = progressOf(g);
    const linked = (g.linkedProjectIds || []).map(String);
    return (
      <div key={id} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-sm font-bold ${g.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
              {g.title}
            </p>
            {g.detail && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{g.detail}</p>}
          </div>
          <button
            type="button"
            onClick={() => mutate(id, { status: g.status === 'done' ? 'active' : 'done' })}
            disabled={busy}
            title={g.status === 'done' ? 'Reopen goal' : 'Mark goal done'}
            aria-label={g.status === 'done' ? 'Reopen goal' : 'Mark goal done'}
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
              g.status === 'done' ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 hover:border-emerald-500 text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </button>
        </div>
        {/* Progress */}
        <div>
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 mb-1">
            <span>{prog.total <= 1 && linked.length === 0 ? 'Manual goal' : `${prog.done}/${prog.total} tasks`}</span>
            <span>{prog.pct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#0C66E4] to-[#7C3AED] transition-all" style={{ width: `${prog.pct}%` }} />
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400">
            {g.targetDate ? `Target ${new Date(g.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'No target date'}
            {linked.length > 0 ? ` · ${linked.length} space${linked.length === 1 ? '' : 's'}` : ''}
          </span>
          <button
            type="button"
            onClick={() => mutate(id, {}, 'DELETE')}
            disabled={busy}
            className="p-1 text-slate-300 hover:text-rose-500 transition"
            title="Delete goal"
            aria-label="Delete goal"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {linked.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {linked.map((pid: string) => (
              <span key={pid} className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-[10px] font-semibold text-slate-500">
                {projectById.get(pid)?.name || 'Space'}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Goals</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            What matters across all your spaces — progress tracks itself.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs font-semibold shrink-0">
          {(['goals', 'review'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg capitalize transition ${tab === t ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white' : 'text-slate-500'}`}
            >
              {t === 'goals' ? 'Goals' : 'Weekly review'}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}

      {tab === 'goals' ? (
        <>
          {!showCreate ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="w-full flex items-center justify-center gap-1.5 py-3 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-xs font-semibold text-slate-500 hover:text-[#0C66E4] hover:border-[#0C66E4]/40 transition"
            >
              <Plus className="w-4 h-4" /> New goal
            </button>
          ) : (
            <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm space-y-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Ship my portfolio"
                maxLength={200}
                autoFocus
                className="w-full bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
              />
              <textarea
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Why does this matter? (optional)"
                rows={2}
                className="w-full bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-zinc-200 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4] resize-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-500">Target</label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="bg-[#F1F5F9] dark:bg-zinc-900 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-200 focus:outline-none"
                />
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <Link2 className="w-3.5 h-3.5" /> Spaces
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(projects || []).slice(0, 12).map((p: any) => {
                    const pid = String(p.id || p._id);
                    const on = linkIds.includes(pid);
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => toggleLink(pid)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${on ? 'bg-[#E9F2FF] border-[#0C66E4] text-[#0C66E4]' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={create}
                  disabled={saving || !title.trim()}
                  className="px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
                >
                  {saving ? 'Saving…' : 'Create goal'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {activeGoals.length === 0 && !showCreate ? (
            <div className="py-12 text-center bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl space-y-2">
              <Target className="w-8 h-8 text-slate-300 dark:text-zinc-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">No active goals</p>
              <p className="text-[11px] text-slate-400">Name one outcome for the next 90 days. Link spaces to track it automatically.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{activeGoals.map(goalCard)}</div>
          )}
          {doneGoals.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Completed & archived</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{doneGoals.map(goalCard)}</div>
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Streak */}
          <div className="bg-gradient-to-br from-[#0A1735] to-[#1B2A6B] rounded-2xl p-5 text-white shadow-sm">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Completion streak
            </p>
            <p className="mt-1 text-3xl font-extrabold">{review.streak} day{review.streak === 1 ? '' : 's'}</p>
            <p className="text-[11px] text-slate-300 mt-1">Finish at least one task a day to keep it burning.</p>
          </div>
          {/* Shipped */}
          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Shipped this week</p>
            <p className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">{review.shipped.length}</p>
            <p className="text-[11px] text-slate-400 mt-1">{review.created.length} created · {review.dueWeek.length} due next 7 days · {review.overdue.length} overdue</p>
          </div>
          {/* Focus */}
          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm md:col-span-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Flag className="w-3.5 h-3.5" /> Suggested focus
            </p>
            {review.focus ? (
              <button type="button" onClick={() => onSelectTask(review.focus)} className="mt-2 w-full text-left group">
                <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0C66E4] transition">{review.focus.title}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {review.focus.dueDate ? `Due ${new Date(review.focus.dueDate).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}` : 'No due date'}
                  {review.focus.priority && review.focus.priority !== 'no_priority' ? ` · ${review.focus.priority} priority` : ''}
                </p>
              </button>
            ) : (
              <div className="mt-2">
                <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">All clear — pick your next goal.</p>
                <button type="button" onClick={onNavigateSpaces} className="mt-1 text-[11px] font-bold text-[#0C66E4] hover:underline">
                  Browse spaces
                </button>
              </div>
            )}
          </div>
          {/* Shipped list */}
          {review.shipped.length > 0 && (
            <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm md:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Finished in the last 7 days</p>
              <ul className="space-y-1.5">
                {review.shipped.slice(0, 8).map((t: any) => (
                  <li key={t.id || t._id}>
                    <button type="button" onClick={() => onSelectTask(t)} className="w-full flex items-center gap-2 text-left group">
                      <span className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                      </span>
                      <span className="flex-1 min-w-0 text-xs font-medium text-slate-600 dark:text-zinc-300 truncate group-hover:text-slate-900 transition">{t.title}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {t.completedAt ? new Date(t.completedAt).toLocaleDateString(undefined, { weekday: 'short' }) : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
