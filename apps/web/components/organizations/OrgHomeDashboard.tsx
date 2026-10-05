'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Check, CheckSquare, FolderKanban, Inbox as InboxIcon, Plus, UserPlus, Users, Video, X } from 'lucide-react';
import { computeProjectHealth } from '@/lib/organization-context';
import type { ChecklistStep, HomeScope, OrgCounters } from '@/lib/organization-context';

/**
 * Org Home dashboard — implements `02-sections/home-dashboard.md` + audit fixes:
 * - timezone-aware greeting (audit #9)
 * - stat subtitles fixed (audit #1,2,3): overdue/due-week, "X of Y", "N pending"
 * - checklist "X of Y complete" + progress bar, auto-hide 7d (audit #4)
 * - counters derived from one source so cards agree with list pages
 * - every card/row keyboard-focusable and linkable
 */
export function OrgHomeDashboard({
  user,
  userInitials,
  greeting,
  orgName,
  scope,
  onScopeChange,
  counters,
  checklist,
  checklistProgress,
  checklistDismissed,
  onDismissChecklist,
  canManageOrg,
  showChecklist,
  projects,
  tasks,
  meetings,
  onNavigate,
  onCreateProject,
  onCreateTask,
  onInvite,
  onScheduleMeeting,
  onToggleTask,
  quickCapture,
  nudge,
  hideMeetingsPanel,
}: {
  user: any;
  userInitials: string;
  greeting: string;
  orgName: string | null;
  scope: HomeScope;
  onScopeChange: (s: HomeScope) => void;
  counters: OrgCounters;
  checklist: ChecklistStep[];
  checklistProgress: { done: number; total: number };
  checklistDismissed: boolean;
  onDismissChecklist: () => void;
  canManageOrg: boolean;
  showChecklist: boolean;
  projects: any[];
  tasks: any[];
  meetings: any[];
  onNavigate: (nav: string) => void;
  onCreateProject: () => void;
  onCreateTask: () => void;
  onInvite: () => void;
  onScheduleMeeting: () => void;
  onToggleTask: (taskId: string) => void;
  /** Personal-only: quick-capture strip between Overview and Health. Null = hidden (org). */
  quickCapture?: {
    count: number;
    onSubmit: (title: string) => Promise<void>;
    onOpenInbox: () => void;
  } | null;
  /** Personal-only: day-nudge banner under the greeting. Null = hidden (org). */
  nudge?: { text: string; onOpen: () => void } | null;
  /** Personal Home hides the Upcoming Meetings panel. */
  hideMeetingsPanel?: boolean;
}) {
  const [quickAdd, setQuickAdd] = useState('');
  const [capture, setCapture] = useState('');
  const [capturing, setCapturing] = useState(false);
  const firstName = user?.name ? String(user.name).split(' ')[0] : 'there';
  const allDone = checklistProgress.done === checklistProgress.total;
  const hideChecklist = !showChecklist || checklistDismissed || (allDone && checklistDismissed);

  const topProjects = useMemo(() => {
    const pinned = projects.filter((p) => p.pinned);
    const rest = projects.filter((p) => !p.pinned).slice(0, Math.max(0, 5 - pinned.length));
    return [...pinned, ...rest].slice(0, 5);
  }, [projects]);

  const { overdueTasks, todayTasks } = useMemo(() => {
    const myTasks = scope === 'org' || !user
      ? tasks
      : tasks.filter((t) => {
          const aid = t.assignee?.id || t.assigneeId || t.assignee;
          return !aid || aid === user.id || aid === user._id;
        });
    const open = myTasks.filter((t) => t.status !== 'done');
    const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
    const today = open.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    });
    return { overdueTasks: overdue.slice(0, 3), todayTasks: today.slice(0, 5) };
  }, [tasks, scope, user]);

  const nextMeeting = useMemo(() => {
    const upcoming = meetings
      .filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date())
      .sort((a, b) => +new Date(a.scheduledStart) - +new Date(b.scheduledStart));
    return upcoming[0] || null;
  }, [meetings]);

  const donePct = tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === 'done').length / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 1. Greeting + scope toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {greeting}, {firstName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {orgName ? `Here's what's happening across ${orgName} today.` : "Here's what's happening across your personal workspace today."}
          </p>
        </div>
        {orgName && (
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs font-semibold" role="tablist" aria-label="Dashboard scope">
            {(['me', 'org'] as HomeScope[]).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={scope === s}
                onClick={() => onScopeChange(s)}
                className={`px-3 py-1.5 rounded-lg transition ${scope === s ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {s === 'me' ? 'Me' : 'Organization'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Personal-only day nudge (overdue / due-today) */}
      {nudge && (
        <button
          type="button"
          onClick={nudge.onOpen}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#FFF7ED] to-[#FEF3C7] dark:from-amber-950/40 dark:to-yellow-900/20 border border-amber-100 dark:border-amber-900/40 text-left hover:shadow-sm transition"
        >
          <Calendar className="w-5 h-5 text-amber-500 shrink-0" />
          <span className="flex-1 text-xs text-slate-700 dark:text-zinc-200">
            <strong>{nudge.text}</strong>
            <span className="text-slate-500"> — open your agenda to triage.</span>
          </span>
          <ArrowRight className="w-4 h-4 text-amber-500 shrink-0" />
        </button>
      )}

      {/* 2. Stat cards — subtitles per home-dashboard.md */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('Projects')}
          className="text-left bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><FolderKanban className="w-3.5 h-3.5 text-[#0C66E4]" /> Active Projects</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{counters.activeProjects}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {counters.totalProjects === 0 ? 'No projects yet — create one below' : `${counters.activeProjects} of ${counters.totalProjects} active${counters.archivedProjects > 0 ? `, ${counters.archivedProjects} archived` : ''}`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('Tasks')}
          className="text-left bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><CheckSquare className="w-3.5 h-3.5 text-[#0C66E4]" /> Open Tasks</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{counters.openTasks}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {counters.overdueTasks > 0 ? `${counters.overdueTasks} overdue` : counters.dueThisWeekTasks > 0 ? `${counters.dueThisWeekTasks} due this week` : counters.openTasks === 0 ? 'All clear' : 'None overdue'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('Meetings')}
          className="text-left bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><Calendar className="w-3.5 h-3.5 text-[#0C66E4]" /> Upcoming Meetings</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{counters.upcomingMeetings}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {nextMeeting ? `Next: ${nextMeeting.title?.slice(0, 24) || 'Meeting'}` : 'None scheduled'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('People')}
          className="text-left bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><Users className="w-3.5 h-3.5 text-[#0C66E4]" /> Team Members</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{counters.activeMembers}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {counters.pendingInvites > 0
              ? `${counters.pendingInvites} pending invite${counters.pendingInvites === 1 ? '' : 's'}`
              : !orgName
                ? 'Personal (Solo)'
                : counters.activeMembers <= 1
                  ? 'Only you so far — invite your team'
                  : 'All members active'}
          </div>
        </button>
      </div>

      {/* 3. Setup checklist — Admins only, progress summary, auto-dismiss */}
      {!hideChecklist && canManageOrg && (
        <section aria-label="Setup checklist" className="bg-primary-soft border border-primary-border rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1">
              <h3 className="text-sm font-bold text-slate-900">Setup checklist for {orgName}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{checklistProgress.done} of {checklistProgress.total} complete</p>
              <div className="mt-2 h-1.5 w-full max-w-xs bg-white rounded-full overflow-hidden" role="progressbar" aria-valuenow={checklistProgress.done} aria-valuemin={0} aria-valuemax={checklistProgress.total}>
                <div className="h-full bg-[#0C66E4] transition-all" style={{ width: `${(checklistProgress.done / checklistProgress.total) * 100}%` }} />
              </div>
            </div>
            <button type="button" onClick={onDismissChecklist} aria-label="Dismiss checklist" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/60">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-2.5">
            {checklist.map((step, i) => (
              <div key={step.id} className="flex items-center gap-2.5 p-2.5 bg-white/80 border border-slate-200/70 rounded-xl">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${step.complete ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                  {step.complete ? <Check className="w-3 h-3 stroke-[3]" /> : i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-slate-800 truncate">{step.label}</span>
                  <span className="block text-[10px] text-slate-400">{step.subtitle}</span>
                </div>
                {!step.complete && (
                  <button
                    type="button"
                    onClick={() => { if (step.id === 'project') onCreateProject(); else onInvite(); }}
                    className="text-[11px] font-bold text-primary hover:underline"
                  >
                    {step.cta}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Project Overview — top 5, health computed */}
          <section aria-label="Project overview" className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl px-5 py-4">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-[16px] font-bold tracking-tight">Project Overview</h2>
              <button type="button" onClick={() => onNavigate('Projects')} className="text-[13px] font-semibold text-[#0C66E4] flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {topProjects.length > 0 ? (
              <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                {topProjects.map((project) => {
                  const pid = project.id || project._id;
                  const pTasks = tasks.filter((t) => {
                    const tp = t.projectId?.id || t.projectId?._id || t.projectId;
                    return tp === pid;
                  });
                  const total = pTasks.length;
                  const done = pTasks.filter((t) => t.status === 'done').length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : project.progress?.percent ?? 0;
                  const health = project.health || computeProjectHealth(project, pTasks);
                  const healthCls = health === 'On track'
                    ? 'border-emerald-100 bg-emerald-50 text-emerald-600'
                    : health === 'At risk' ? 'border-amber-100 bg-amber-50 text-amber-600' : 'border-rose-100 bg-rose-50 text-rose-600';
                  return (
                    <li key={pid}>
                      <button type="button" onClick={() => onNavigate('Projects')} className="w-full flex items-center gap-3 py-3 px-2 hover:bg-slate-50/60 rounded-xl transition text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]">
                        <span className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0" style={{ backgroundColor: project.color || '#2563EB' }}>
                          {project.name?.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-semibold truncate">{project.name}</span>
                          <span className="mt-1 flex items-center gap-2">
                            <span className="w-full max-w-[160px] bg-[#E9EEF5] rounded-full h-[6px] overflow-hidden inline-block">
                              <span className="block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: project.color || '#2563EB' }} />
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">{pct}%</span>
                          </span>
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${healthCls}`}>{health}</span>
                        <span className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-[9px] font-bold shrink-0">{userInitials}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="py-12 text-center space-y-3">
                <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-bold">No projects yet</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">Create your first project to start tracking tasks, roadmaps, and team deliverables.</p>
                <button type="button" onClick={onCreateProject} className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold">
                  <Plus className="w-4 h-4" /> Create Project
                </button>
              </div>
            )}
          </section>

          {/* Personal-only quick capture — sits between Overview and Health */}
          {quickCapture && (
            <section aria-label="Quick capture" className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                  <InboxIcon className="w-4 h-4 text-[#0C66E4]" /> Quick capture
                </h3>
                <button
                  type="button"
                  onClick={quickCapture.onOpenInbox}
                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0C66E4] hover:underline"
                >
                  Inbox{quickCapture.count > 0 ? ` (${quickCapture.count})` : ''} <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const title = capture.trim();
                  if (!title || capturing) return;
                  setCapturing(true);
                  try {
                    await quickCapture.onSubmit(title.slice(0, 200));
                    setCapture('');
                  } finally {
                    setCapturing(false);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={capture}
                  onChange={(e) => setCapture(e.target.value)}
                  placeholder="Capture an idea, then press Enter…"
                  maxLength={200}
                  aria-label="Capture an idea"
                  className="flex-1 bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4] transition"
                />
                <button
                  type="submit"
                  disabled={capturing || !capture.trim()}
                  className="px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shrink-0"
                >
                  Capture
                </button>
              </form>
              <p className="mt-2 text-[11px] text-slate-400">Ideas stay private. Convert the good ones into tasks from the inbox.</p>
            </section>
          )}

          {/* Health */}
          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
            <div className="space-y-2 text-xs">
              <h3 className="text-[13px] font-bold">Project Health</h3>
              <p className="text-[11px] text-slate-500">Overall workspace health · {donePct}% complete</p>
            </div>
            <div className="relative w-24 h-24 flex items-center justify-center" role="img" aria-label={`Overall progress ${donePct} percent`}>
              <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                <path stroke="currentColor" className="text-slate-100" strokeWidth="3.5" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path stroke="currentColor" className="text-emerald-500" strokeDasharray={`${donePct}, 100`} strokeWidth="3.5" strokeLinecap="round" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              </svg>
              <div className="absolute text-center">
                <span className="text-base font-extrabold block">{donePct}%</span>
                <span className="text-[8px] text-slate-400 uppercase">Progress</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          {/* Today's Tasks — grouped Overdue / Today, quick add */}
          <section aria-label="Today's tasks" className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold">Today&apos;s Tasks</h3>
              <button type="button" onClick={() => onNavigate('Tasks')} className="text-xs font-semibold text-[#0C66E4] flex items-center gap-1">View all <ArrowRight className="w-3.5 h-3.5" /></button>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); if (quickAdd.trim()) { onCreateTask(); setQuickAdd(''); } }}
              className="flex gap-2"
            >
              <input
                value={quickAdd}
                onChange={(e) => setQuickAdd(e.target.value)}
                placeholder="Quick add a task…"
                aria-label="Quick add a task"
                className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary"
              />
              <button type="submit" disabled={!quickAdd.trim()} aria-label="Add task" className="px-3 py-2 bg-primary text-white rounded-xl text-xs font-bold disabled:opacity-40">
                <Plus className="w-4 h-4" />
              </button>
            </form>
            {overdueTasks.length + todayTasks.length > 0 ? (
              <div className="space-y-4">
                {overdueTasks.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-500 mb-1.5">Overdue · {overdueTasks.length}</p>
                    <ul className="space-y-2">
                      {overdueTasks.map((t) => (
                        <TaskRow key={t.id || t._id} task={t} onToggle={onToggleTask} />
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Today · {todayTasks.length}</p>
                  {todayTasks.length > 0 ? (
                    <ul className="space-y-2">
                      {todayTasks.map((t) => (
                        <TaskRow key={t.id || t._id} task={t} onToggle={onToggleTask} />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">No tasks due today.</p>
                  )}
                </div>
              </div>
            ) : tasks.length > 0 ? (
              <ul className="space-y-2">
                {tasks.filter((t) => t.status !== 'done').slice(0, 4).map((t) => (
                  <TaskRow key={t.id || t._id} task={t} onToggle={onToggleTask} />
                ))}
              </ul>
            ) : (
              <div className="py-6 text-center space-y-2">
                <CheckSquare className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-500">No tasks assigned for today</p>
                <button type="button" onClick={onCreateTask} className="text-xs font-semibold text-[#0C66E4] hover:underline">+ Create a task</button>
              </div>
            )}
          </section>

          {/* Upcoming meetings — hidden on the Personal Home */}
          {!hideMeetingsPanel && (
          <section aria-label="Upcoming meetings" className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold">Upcoming Meetings</h3>
              <button type="button" onClick={onScheduleMeeting} className="text-xs font-semibold text-[#0C66E4]">+ Schedule</button>
            </div>
            {meetings.length > 0 ? (
              <ul className="space-y-2">
                {meetings.slice(0, 3).map((m) => (
                  <li key={m.id || m._id}>
                    <button type="button" onClick={() => onNavigate('Meetings')} className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-left hover:border-purple-300 transition">
                      <span className="block text-xs font-bold truncate">{m.title}</span>
                      <span className="block text-[11px] text-slate-400 mt-0.5">
                        {m.scheduledStart ? new Date(m.scheduledStart).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Unscheduled'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="py-6 text-center space-y-2">
                <Video className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-500">No upcoming meetings scheduled</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={onCreateProject} className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#0C66E4]/40 text-left">
                <FolderKanban className="w-4 h-4 text-[#0C66E4]" />
                <span className="block text-xs font-semibold mt-1">Create Project</span>
              </button>
              <button type="button" onClick={onInvite} className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#0C66E4]/40 text-left">
                <UserPlus className="w-4 h-4 text-[#0C66E4]" />
                <span className="block text-xs font-semibold mt-1">Invite Members</span>
              </button>
            </div>
          </section>
          )}
        </div>
      </div>
    </div>
  );
}

function TaskRow({ task, onToggle }: { task: any; onToggle: (id: string) => void }) {
  const isDone = task.status === 'done';
  return (
    <li>
      <button
        type="button"
        onClick={() => onToggle(task.id || task._id)}
        className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${isDone ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-slate-100 hover:border-[#0C66E4]/40'}`}
      >
        <span className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>
          {isDone && <Check className="w-3 h-3 stroke-[3]" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className={`block text-[13px] font-medium leading-snug ${isDone ? 'line-through text-slate-400' : 'text-slate-900'}`}>{task.title}</span>
          <span className="block text-[11px] text-slate-400 mt-1 uppercase">{task.priority || 'medium'} · {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No date'}</span>
        </span>
      </button>
    </li>
  );
}
