'use client';

import React, { useMemo } from 'react';
import { AlarmClock, CalendarDays, CheckSquare, ChevronRight, Video } from 'lucide-react';

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}
function dayLabel(dateStr: string): string {
  const d = startOfDay(new Date(dateStr));
  const today = startOfDay(new Date());
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

/**
 * Personal agenda — everything with a date, in date order: overdue first,
 * then today, tomorrow, this week, later, plus meetings. Read-only planning
 * surface over the already-scoped personal tasks and meetings.
 */
export function AgendaView({
  tasks,
  meetings,
  onSelectTask,
  onScheduleMeeting,
  onNavigateTasks,
}: {
  tasks: any[];
  meetings: any[];
  onSelectTask: (task: any) => void;
  onScheduleMeeting: () => void;
  onNavigateTasks: () => void;
}) {
  const groups = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);
    const open = (tasks || []).filter((t) => t.status !== 'done');
    const withDue = open.filter((t) => t.dueDate && !Number.isNaN(new Date(t.dueDate).getTime()));
    const overdue = withDue.filter((t) => new Date(t.dueDate) < today);
    const todayTasks = withDue.filter((t) => {
      const d = startOfDay(new Date(t.dueDate));
      return d.getTime() === today.getTime();
    });
    const tomorrowTasks = withDue.filter((t) => {
      const d = startOfDay(new Date(t.dueDate));
      return d.getTime() === today.getTime() + 86400000;
    });
    const weekTasks = withDue.filter((t) => {
      const d = startOfDay(new Date(t.dueDate)).getTime();
      return d > today.getTime() + 86400000 && d <= today.getTime() + 7 * 86400000;
    });
    const laterTasks = withDue.filter(
      (t) => startOfDay(new Date(t.dueDate)).getTime() > today.getTime() + 7 * 86400000
    );
    const unscheduled = open.filter(
      (t) => !t.dueDate || Number.isNaN(new Date(t.dueDate).getTime())
    );
    const upcomingMeetings = (meetings || [])
      .filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date(Date.now() - 3600000))
      .sort((a, b) => +new Date(a.scheduledStart) - +new Date(b.scheduledStart))
      .slice(0, 8);
    return { overdue, todayTasks, tomorrowTasks, weekTasks, laterTasks, unscheduled, upcomingMeetings };
  }, [tasks, meetings]);

  const sections: Array<{ title: string; items: any[]; accent: string }> = [
    { title: `Overdue · ${groups.overdue.length}`, items: groups.overdue, accent: 'text-rose-600' },
    { title: `Today · ${groups.todayTasks.length}`, items: groups.todayTasks, accent: 'text-[#0C66E4]' },
    { title: `Tomorrow · ${groups.tomorrowTasks.length}`, items: groups.tomorrowTasks, accent: 'text-violet-600' },
    { title: `This week · ${groups.weekTasks.length}`, items: groups.weekTasks, accent: 'text-slate-600 dark:text-zinc-300' },
    { title: `Later · ${groups.laterTasks.length}`, items: groups.laterTasks, accent: 'text-slate-400' },
  ];

  const total = groups.overdue.length + groups.todayTasks.length + groups.tomorrowTasks.length;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Agenda</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {total === 0
              ? 'Nothing pressing — enjoy the clear runway.'
              : `${total} item${total === 1 ? '' : 's'} need${total === 1 ? 's' : ''} you in the next 48 hours.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onScheduleMeeting}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-black border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-[#0C66E4] transition shrink-0"
        >
          <Video className="w-3.5 h-3.5" /> Schedule
        </button>
      </div>

      {/* Meetings strip */}
      {groups.upcomingMeetings.length > 0 && (
        <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Upcoming meetings</p>
          <div className="space-y-1.5">
            {groups.upcomingMeetings.map((m: any) => (
              <div key={m.id || m._id} className="flex items-center gap-2.5 text-xs">
                <Video className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-zinc-100 truncate flex-1">{m.title || 'Untitled meeting'}</span>
                <span className="text-slate-400 shrink-0">
                  {new Date(m.scheduledStart).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                  {' · '}
                  {new Date(m.scheduledStart).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sections.map((s) => (
        <div key={s.title} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
          <p className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${s.accent}`}>{s.title}</p>
          {s.items.length === 0 ? (
            <p className="text-[11px] text-slate-400 py-1">Nothing here.</p>
          ) : (
            <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
              {s.items.map((t: any) => (
                <li key={t.id || t._id}>
                  <button
                    type="button"
                    onClick={() => onSelectTask(t)}
                    className="w-full flex items-center gap-2.5 py-2 text-left group"
                  >
                    <CheckSquare className="w-4 h-4 text-slate-300 group-hover:text-[#0C66E4] shrink-0 transition" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">{t.title}</span>
                      <span className="block text-[10px] text-slate-400">
                        {t.projectId ? dayLabel(t.dueDate) : 'Personal task'}
                        {t.priority && t.priority !== 'no_priority' ? ` · ${t.priority}` : ''}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      {/* Unscheduled */}
      <div className="bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
        <button
          type="button"
          onClick={onNavigateTasks}
          className="w-full flex items-center justify-between text-left"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300">
            <AlarmClock className="w-4 h-4 text-slate-400" />
            {groups.unscheduled.length} unscheduled — give them dates from Tasks
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C66E4]">
            <CalendarDays className="w-3.5 h-3.5" /> Open Tasks
          </span>
        </button>
      </div>
    </div>
  );
}
