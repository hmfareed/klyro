'use client';

import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Video,
  CheckSquare,
  Clock,
  Plus,
  Filter,
  X,
  ArrowRight,
} from 'lucide-react';

interface CalendarViewProps {
  tasks: any[];
  meetings: any[];
  onSelectTask?: (task: any) => void;
  onSelectMeeting?: (meeting: any) => void;
  onScheduleMeeting?: () => void;
  onAddTask?: () => void;
}

export function CalendarView({
  tasks = [],
  meetings = [],
  onSelectTask,
  onSelectMeeting,
  onScheduleMeeting,
  onAddTask,
}: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showTasks, setShowTasks] = useState(true);
  const [showMeetings, setShowMeetings] = useState(true);
  const [selectedDayEvents, setSelectedDayEvents] = useState<{ day: Date; tasks: any[]; meetings: any[] } | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  const daysInMonth = lastDayOfMonth.getDate();
  const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday

  const prevMonthLastDay = new Date(year, month, 0).getDate();

  // Generate calendar days (42 cells: 6 weeks x 7 days)
  const calendarCells: { date: Date; isCurrentMonth: boolean }[] = [];

  // Previous month trailing days
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    calendarCells.push({
      date: new Date(year, month - 1, prevMonthLastDay - i),
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({
      date: new Date(year, month, d),
      isCurrentMonth: true,
    });
  }

  // Next month leading days
  const remaining = 42 - calendarCells.length;
  for (let d = 1; d <= remaining; d++) {
    calendarCells.push({
      date: new Date(year, month + 1, d),
      isCurrentMonth: false,
    });
  }

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToToday = () => setCurrentDate(new Date());

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const today = new Date();

  const isToday = (d: Date) =>
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();

  // Helper to match dates
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  const getEventsForDay = (day: Date) => {
    const dayTasks = showTasks
      ? tasks.filter((t) => t.dueDate && isSameDay(new Date(t.dueDate), day))
      : [];
    const dayMeetings = showMeetings
      ? meetings.filter((m) => m.scheduledStart && isSameDay(new Date(m.scheduledStart), day))
      : [];
    return { dayTasks, dayMeetings };
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Workspace Calendar</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Deliverable deadlines, sprint milestones, and team syncs in a unified calendar.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Month Navigator */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl shadow-xs text-xs">
            <button
              onClick={prevMonth}
              className="p-2 hover:bg-slate-50 text-slate-600 rounded-l-xl transition"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 font-bold text-slate-800 min-w-[140px] text-center">
              {monthName}
            </span>
            <button
              onClick={nextMonth}
              className="p-2 hover:bg-slate-50 text-slate-600 rounded-r-xl transition"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={goToToday}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-semibold text-slate-700 shadow-xs transition"
          >
            Today
          </button>
        </div>
      </div>

      {/* 2. Filters & Quick Add */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showTasks}
              onChange={(e) => setShowTasks(e.target.checked)}
              className="rounded text-[#2563EB] focus:ring-0"
            />
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
              <span>Task Deadlines ({tasks.filter((t) => t.dueDate).length})</span>
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showMeetings}
              onChange={(e) => setShowMeetings(e.target.checked)}
              className="rounded text-purple-600 focus:ring-0"
            />
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
              <span>Team Meetings ({meetings.length})</span>
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          {onAddTask && (
            <button
              type="button"
              onClick={onAddTask}
              className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          )}

          {onScheduleMeeting && (
            <button
              type="button"
              onClick={onScheduleMeeting}
              className="flex items-center gap-1 px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Schedule Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Calendar Grid */}
      <div className="bg-white border border-[#EDF1F7] rounded-2xl shadow-sm overflow-hidden">
        {/* Days of week header */}
        <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-bold text-slate-500 py-3 bg-slate-50">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        {/* 6 weeks grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 min-h-[640px]">
          {calendarCells.map((cell, idx) => {
            const { dayTasks, dayMeetings } = getEventsForDay(cell.date);
            const todayClass = isToday(cell.date);
            const totalEvents = dayTasks.length + dayMeetings.length;

            return (
              <div
                key={idx}
                onClick={() => {
                  if (totalEvents > 0) {
                    setSelectedDayEvents({
                      day: cell.date,
                      tasks: dayTasks,
                      meetings: dayMeetings,
                    });
                  }
                }}
                className={`p-2 min-h-[105px] flex flex-col justify-between transition group ${
                  !cell.isCurrentMonth
                    ? 'bg-slate-50/50 text-slate-300'
                    : 'bg-white hover:bg-slate-50/80 cursor-pointer'
                }`}
              >
                {/* Date Number */}
                <div className="flex items-center justify-between">
                  <span
                    className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold ${
                      todayClass
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : cell.isCurrentMonth
                        ? 'text-slate-800'
                        : 'text-slate-300'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>

                  {totalEvents > 0 && (
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded-full px-1.5 py-0.2">
                      {totalEvents}
                    </span>
                  )}
                </div>

                {/* Event Chips */}
                <div className="space-y-1 my-1 overflow-hidden">
                  {dayMeetings.slice(0, 2).map((m) => (
                    <div
                      key={m.id || m._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMeeting?.(m);
                      }}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 truncate flex items-center gap-1 transition"
                      title={m.title}
                    >
                      <Video className="w-2.5 h-2.5 flex-shrink-0" />
                      <span className="truncate">{m.title}</span>
                    </div>
                  ))}

                  {dayTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id || t._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTask?.(t);
                      }}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#2563EB] truncate flex items-center gap-1 transition"
                      title={t.title}
                    >
                      <CheckSquare className="w-2.5 h-2.5 flex-shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </div>
                  ))}

                  {totalEvents > 4 && (
                    <div className="text-[10px] text-slate-400 font-semibold pl-1">
                      +{totalEvents - 4} more
                    </div>
                  )}
                </div>

                <div className="h-1" />
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. DAY DETAIL DRAWER */}
      {selectedDayEvents && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 space-y-6 shadow-2xl flex flex-col justify-between overflow-y-auto text-xs">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Day Schedule
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    {selectedDayEvents.day.toLocaleDateString(undefined, {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDayEvents(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Meetings on this day */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                  <Video className="w-3.5 h-3.5 text-purple-600" />
                  <span>Meetings ({selectedDayEvents.meetings.length})</span>
                </h4>

                {selectedDayEvents.meetings.map((m) => (
                  <div
                    key={m.id || m._id}
                    onClick={() => {
                      setSelectedDayEvents(null);
                      onSelectMeeting?.(m);
                    }}
                    className="p-3 bg-purple-50/50 border border-purple-100 rounded-xl hover:border-purple-300 transition cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{m.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-purple-200 text-purple-700 capitalize">
                        {m.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-purple-500" />
                        <span>
                          {new Date(m.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      <span>Room: {m.roomName}</span>
                    </div>
                  </div>
                ))}

                {selectedDayEvents.meetings.length === 0 && (
                  <p className="text-xs text-slate-400 italic">No meetings scheduled for this day.</p>
                )}
              </div>

              {/* Tasks due on this day */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                  <CheckSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Tasks Due ({selectedDayEvents.tasks.length})</span>
                </h4>

                {selectedDayEvents.tasks.map((t) => (
                  <div
                    key={t.id || t._id}
                    onClick={() => {
                      setSelectedDayEvents(null);
                      onSelectTask?.(t);
                    }}
                    className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl hover:border-blue-300 transition cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900">{t.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-blue-200 text-[#2563EB] uppercase">
                        {t.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500 text-[11px]">
                      <span className="capitalize">Priority: {t.priority || 'medium'}</span>
                    </div>
                  </div>
                ))}

                {selectedDayEvents.tasks.length === 0 && (
                  <p className="text-xs text-slate-400 italic">No tasks due on this day.</p>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedDayEvents(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
