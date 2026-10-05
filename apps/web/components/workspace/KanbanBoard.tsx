'use client';

import React from 'react';
import {
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Check,
  Paperclip,
} from 'lucide-react';
import type { Task, TaskPriority, TaskStatus } from '@klyro/types';

interface KanbanBoardProps {
  tasks: any[];
  onAddTask: (status?: string) => void;
  onSelectTask: (task: any) => void;
  onMoveTask: (taskId: string, newStatus: string) => Promise<void>;
  /** Statuses to hide as columns (e.g. personal spaces move Backlog to its own tab). */
  excludeStatuses?: string[];
}

const COLUMNS: { id: string; label: string; color: string; dotColor: string }[] = [
  { id: 'backlog', label: 'Backlog', color: 'bg-slate-50 border-slate-200', dotColor: 'bg-slate-400' },
  { id: 'planned', label: 'Planned', color: 'bg-slate-50 border-slate-200', dotColor: 'bg-slate-500' },
  { id: 'ready', label: 'Ready', color: 'bg-sky-50/50 border-sky-100', dotColor: 'bg-sky-500' },
  { id: 'todo', label: 'To Do', color: 'bg-blue-50/50 border-blue-100', dotColor: 'bg-blue-500' },
  { id: 'in_progress', label: 'In Progress', color: 'bg-amber-50/50 border-amber-100', dotColor: 'bg-amber-500' },
  { id: 'in_review', label: 'In Review', color: 'bg-purple-50/50 border-purple-100', dotColor: 'bg-purple-500' },
  { id: 'blocked', label: 'Blocked', color: 'bg-rose-50/50 border-rose-100', dotColor: 'bg-rose-500' },
  { id: 'done', label: 'Done', color: 'bg-emerald-50/50 border-emerald-100', dotColor: 'bg-emerald-500' },
];

const PRIORITY_BADGES: Record<string, { label: string; class: string }> = {
  urgent: { label: 'Urgent', class: 'bg-red-50 text-red-700 border-red-200' },
  high: { label: 'High', class: 'bg-rose-50 text-rose-600 border-rose-100' },
  medium: { label: 'Medium', class: 'bg-amber-50 text-amber-600 border-amber-100' },
  low: { label: 'Low', class: 'bg-blue-50 text-blue-600 border-blue-100' },
  none: { label: 'None', class: 'bg-slate-50 text-slate-500 border-slate-200' },
};

export function KanbanBoard({ tasks, onAddTask, onSelectTask, onMoveTask, excludeStatuses }: KanbanBoardProps) {
  const columns = COLUMNS.filter((c) => !excludeStatuses?.includes(c.id));
  const getTasksForColumn = (columnId: string) => {
    return tasks.filter((t) => (t.status || 'todo') === columnId);
  };

  const getNextStatus = (current: string): string | null => {
    const idx = columns.findIndex((c) => c.id === current);
    if (idx < 0) {
      const fallback = COLUMNS.findIndex((c) => c.id === current);
      if (fallback < 0 || fallback >= COLUMNS.length - 1) return null;
      return COLUMNS[fallback + 1].id;
    }
    if (idx >= columns.length - 1) return null;
    return columns[idx + 1].id;
  };

  const getPrevStatus = (current: string): string | null => {
    const idx = columns.findIndex((c) => c.id === current);
    if (idx <= 0) return null;
    return columns[idx - 1].id;
  };

  return (
    <div className="flex-1 overflow-x-auto pb-4">
      <div className="flex gap-4 min-w-[1100px] h-full items-start">
        {columns.map((col) => {
          const colTasks = getTasksForColumn(col.id);
          return (
            <div
              key={col.id}
              className={`flex-1 min-w-[220px] max-w-[280px] rounded-2xl border ${col.color} p-3 flex flex-col max-h-[calc(100vh-210px)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] bg-white`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 px-1 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    {col.label}
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
                    {colTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAddTask(col.id)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition"
                  title={`Add task to ${col.label}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Tasks List */}
              <div className="space-y-2.5 pt-3 overflow-y-auto pr-1 flex-1">
                {colTasks.map((t) => {
                  const priority = PRIORITY_BADGES[t.priority] || PRIORITY_BADGES.medium;
                  const prev = getPrevStatus(t.status || 'todo');
                  const next = getNextStatus(t.status || 'todo');

                  return (
                    <div
                      key={t.id || t._id}
                      onClick={() => onSelectTask(t)}
                      className="p-3 bg-white border border-slate-200/80 hover:border-primary/50 rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:shadow-md transition-all cursor-pointer space-y-2 group"
                    >
                      {/* Top key & priority */}
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-primary tracking-tight">
                          {t.key || `KLY-${t.number || '0'}`}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${priority.class}`}
                        >
                          {priority.label}
                        </span>
                      </div>

                      {/* Title */}
                      <p className="text-[13px] font-medium text-slate-900 leading-snug line-clamp-2">
                        {t.title}
                      </p>

                      {/* Blocked banner (§33) */}
                      {(t.status === 'blocked' || (t.blockedBy?.length ?? 0) > 0) && t.status !== 'done' && (
                        <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-2 py-1">
                          {t.status === 'blocked'
                            ? '⚠ Blocked'
                            : `⚠ Blocked by ${t.blockedBy.length} task${t.blockedBy.length > 1 ? 's' : ''}`}
                        </p>
                      )}

                      {/* Footer: Due date + quick shift actions */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-50 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>
                            {t.dueDate
                              ? new Date(t.dueDate).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                })
                              : 'No date'}
                          </span>
                          {!t.projectId && (
                            <span className="ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                              Personal
                            </span>
                          )}
                          {(t.attachments?.length ?? 0) > 0 && (
                            <span
                              className="ml-1 flex items-center gap-0.5 text-slate-400 hover:text-slate-600 transition"
                              title={`${t.attachments.length} attachment${t.attachments.length > 1 ? 's' : ''}`}
                            >
                              <Paperclip className="w-3 h-3 text-slate-400" />
                              <span className="text-[10px]">{t.attachments.length}</span>
                            </span>
                          )}
                        </span>

                        {/* Quick Move Buttons */}
                        <div
                          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {prev && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(t.id || t._id, prev)}
                              className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-primary transition"
                              title="Move back"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                          )}
                          {next && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(t.id || t._id, next)}
                              className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-primary transition"
                              title="Advance"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {colTasks.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    No tasks
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
