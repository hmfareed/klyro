'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Plus,
  RefreshCw,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Equal,
  Minus,
  Bug,
  Bookmark,
  Zap,
  Trash2,
} from 'lucide-react';

export interface SpaceTaskTableProps {
  /** Already-filtered tasks to render. */
  tasks: any[];
  /** Unfiltered space total (for the "N of M" footer). */
  totalCount: number;
  groupBy: 'none' | 'status' | 'assignee' | 'priority';
  showAssigneeCols: boolean;
  showReporterCol: boolean;
  showPriorityCol: boolean;
  showStatusCol: boolean;
  showResolutionCol: boolean;
  showCreatedCol: boolean;
  showUpdatedCol: boolean;
  showDueCol: boolean;
  expandedRows: Set<string>;
  onToggleRow: (id: string) => void;
  onSelectTask: (task: any) => void;
  onMoveTask: (taskId: string, status: string) => void;
  onDeleteTask: (taskId: string) => void;
  onRefresh: () => void;
  onCreate: () => void;
  onClearFilters: () => void;
  assigneeOf: (t: any) => any;
  reporterOf: (t: any) => any;
  fmtDateTime: (v: any) => string;
}

/**
 * Shared Jira-style work-item table: checkbox, Work (type + key + title),
 * Assignee, Reporter, Priority, inline Status changer, Resolution, Created,
 * Updated, Due, expandable rows, group headers, footer with count/refresh.
 * Used by the List tab and the Queues tab.
 */
export function SpaceTaskTable(props: SpaceTaskTableProps) {
  const {
    tasks: visible,
    totalCount,
    groupBy,
    showAssigneeCols,
    showReporterCol,
    showPriorityCol,
    showStatusCol,
    showResolutionCol,
    showCreatedCol,
    showUpdatedCol,
    showDueCol,
    expandedRows,
    onToggleRow,
    onSelectTask,
    onMoveTask,
    onDeleteTask,
    onRefresh,
    onCreate,
    onClearFilters,
    assigneeOf,
    reporterOf,
    fmtDateTime,
  } = props;

  // Two-click delete confirm per row: first click arms, second click deletes.
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (armTimer.current) clearTimeout(armTimer.current);
    };
  }, []);

  const handleDeleteClick = (tid: string) => {
    if (armedDeleteId === tid) {
      if (armTimer.current) clearTimeout(armTimer.current);
      setArmedDeleteId(null);
      onDeleteTask(tid);
      return;
    }
    if (armTimer.current) clearTimeout(armTimer.current);
    setArmedDeleteId(tid);
    armTimer.current = setTimeout(() => setArmedDeleteId(null), 3000);
  };

  const colCount =
    3 +
    (showAssigneeCols ? 1 : 0) +
    (showReporterCol ? 1 : 0) +
    (showPriorityCol ? 1 : 0) +
    (showStatusCol ? 1 : 0) +
    (showResolutionCol ? 1 : 0) +
    (showCreatedCol ? 1 : 0) +
    (showUpdatedCol ? 1 : 0) +
    (showDueCol ? 1 : 0);

  const statusMap: Record<string, { label: string; bg: string; text: string }> = {
    backlog: { label: 'Backlog', bg: 'bg-slate-100 dark:bg-zinc-800', text: 'text-slate-600 dark:text-zinc-400' },
    todo: { label: 'To Do', bg: 'bg-slate-100 dark:bg-zinc-800', text: 'text-slate-700 dark:text-zinc-300' },
    in_progress: { label: 'In Progress', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-600 dark:text-blue-400' },
    in_review: { label: 'Review', bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-600 dark:text-purple-400' },
    done: { label: 'Done', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-600 dark:text-emerald-400' },
  };

  const gk = (t: any): string =>
    groupBy === 'status'
      ? t.status || 'todo'
      : groupBy === 'assignee'
        ? assigneeOf(t)?.name || 'Unassigned'
        : groupBy === 'priority'
          ? t.priority || 'medium'
          : '';
  const gm = new Map<string, any[]>();
  for (const t of visible) {
    const k = gk(t);
    if (!gm.has(k)) gm.set(k, []);
    gm.get(k)!.push(t);
  }
  const entries: [string, any[]][] =
    groupBy === 'none' ? [['', visible]] : [...gm.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#EDF1F7] dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 text-slate-400 dark:text-zinc-500 font-semibold">
              <th className="py-3 px-4 w-10">
                <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" aria-label="Select all" />
              </th>
              <th className="py-3 px-4 font-medium">Work</th>
              {showAssigneeCols && <th className="py-3 px-4 font-medium w-48">Assignee</th>}
              {showReporterCol && <th className="py-3 px-4 font-medium w-48">Reporter</th>}
              {showPriorityCol && <th className="py-3 px-4 font-medium w-32">Priority</th>}
              {showStatusCol && <th className="py-3 px-4 font-medium w-36">Status</th>}
              {showResolutionCol && <th className="py-3 px-4 font-medium w-32">Resolution</th>}
              {showCreatedCol && <th className="py-3 px-4 font-medium whitespace-nowrap">Created</th>}
              {showUpdatedCol && <th className="py-3 px-4 font-medium whitespace-nowrap">Updated</th>}
              {showDueCol && <th className="py-3 px-4 font-medium w-28">Due</th>}
              <th className="py-3 px-2 w-20" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF1F7] dark:divide-zinc-800">
            {entries.map(([g, gTasks]) => (
              <React.Fragment key={g || 'all'}>
                {g !== '' && (
                  <tr className="bg-slate-50/80 dark:bg-zinc-900/60">
                    <td colSpan={colCount} className="py-2 px-4 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      {g} · {gTasks.length}
                    </td>
                  </tr>
                )}
                {gTasks.map((task) => {
                  const tid = task.id || task._id;
                  const a = assigneeOf(task);
                  const r = reporterOf(task);
                  const st = statusMap[task.status] || { label: task.status || 'To Do', bg: 'bg-slate-100', text: 'text-slate-700' };
                  const key = task.taskKey || task.key;
                  const type = String(task.type || 'task').toLowerCase();
                  const TypeIcon =
                    type === 'bug' ? Bug : type === 'story' ? Bookmark : type === 'epic' || type === 'feature' ? Zap : CheckSquare;
                  const typeCls =
                    type === 'bug'
                      ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                      : type === 'story'
                        ? 'bg-green-50 dark:bg-green-950/40 text-green-600 dark:text-green-400'
                        : type === 'epic' || type === 'feature'
                          ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400'
                          : 'bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4]';
                  const pr = String(task.priority || 'medium').toLowerCase();
                  const PrIcon =
                    pr === 'urgent' ? ChevronsUp : pr === 'high' ? ChevronUp : pr === 'low' ? ChevronDown : pr === 'none' ? Minus : Equal;
                  const prCls =
                    pr === 'urgent'
                      ? 'text-red-600'
                      : pr === 'high'
                        ? 'text-red-500'
                        : pr === 'low'
                          ? 'text-blue-500'
                          : pr === 'none'
                            ? 'text-slate-300'
                            : 'text-amber-500';
                  const prLabel = pr.charAt(0).toUpperCase() + pr.slice(1);
                  const isX = expandedRows.has(tid);
                  return (
                    <React.Fragment key={tid}>
                      <tr
                        onClick={() => onSelectTask(task)}
                        className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/60 cursor-pointer transition"
                      >
                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" aria-label={`Select ${key || task.title}`} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${typeCls}`}>
                              <TypeIcon className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0 flex items-baseline gap-2">
                              {key && (
                                <span className="font-mono text-[11px] font-semibold text-[#0C66E4] dark:text-[#579DFF] whitespace-nowrap">
                                  {key}
                                </span>
                              )}
                              <span className="font-semibold text-slate-900 dark:text-white truncate">
                                {task.title}
                              </span>
                            </div>
                          </div>
                        </td>
                        {showAssigneeCols && (
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                                {a?.avatarUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={a.avatarUrl} alt={a.name || ''} className="w-full h-full object-cover" />
                                ) : (
                                  (a?.name || 'U').slice(0, 1).toUpperCase()
                                )}
                              </div>
                              <span className="text-slate-700 dark:text-zinc-300 font-medium truncate">
                                {a?.name || 'Unassigned'}
                              </span>
                            </div>
                          </td>
                        )}
                        {showReporterCol && (
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                                {r?.avatarUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={r.avatarUrl} alt={r.name || ''} className="w-full h-full object-cover" />
                                ) : (
                                  (r?.name || '–').slice(0, 1).toUpperCase()
                                )}
                              </div>
                              <span className="text-slate-700 dark:text-zinc-300 font-medium truncate">
                                {r?.name || '–'}
                              </span>
                            </div>
                          </td>
                        )}
                        {showPriorityCol && (
                          <td className="py-3 px-4 whitespace-nowrap" title={`Priority: ${prLabel}`}>
                            <span className="inline-flex items-center gap-1.5">
                              <PrIcon className={`w-4 h-4 ${prCls}`} />
                              <span className="text-slate-700 dark:text-zinc-300 font-medium">{prLabel}</span>
                            </span>
                          </td>
                        )}
                        {showStatusCol && (
                          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                            <span className={`relative inline-flex items-center rounded-md border ${st.bg} ${st.text} border-transparent`}>
                              <select
                                value={task.status || 'todo'}
                                onChange={(e) => onMoveTask(tid, e.target.value)}
                                aria-label={`Change status of ${key || task.title}`}
                                className={`appearance-none bg-transparent pl-2 pr-6 py-1 text-[11px] font-semibold focus:outline-none cursor-pointer ${st.text}`}
                              >
                                {[
                                  { id: 'backlog', label: 'Backlog' },
                                  { id: 'todo', label: 'To Do' },
                                  { id: 'in_progress', label: 'In Progress' },
                                  { id: 'in_review', label: 'Review' },
                                  { id: 'done', label: 'Done' },
                                ].map((o) => (
                                  <option key={o.id} value={o.id} className="text-slate-800">
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-3 h-3 absolute right-1.5 pointer-events-none" />
                            </span>
                          </td>
                        )}
                        {showResolutionCol && (
                          <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-zinc-300">
                            {task.status === 'done' ? 'Done' : 'Unresolved'}
                          </td>
                        )}
                        {showCreatedCol && (
                          <td className="py-3 px-4 whitespace-nowrap text-slate-500 dark:text-zinc-400 text-[11px]">
                            {task.createdAt ? fmtDateTime(task.createdAt) : '—'}
                          </td>
                        )}
                        {showUpdatedCol && (
                          <td className="py-3 px-4 whitespace-nowrap text-slate-500 dark:text-zinc-400 text-[11px]">
                            {task.updatedAt ? fmtDateTime(task.updatedAt) : 'Recently'}
                          </td>
                        )}
                        {showDueCol && (
                          <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-500 dark:text-zinc-400">
                            {task.dueDate ? fmtDateTime(task.dueDate) : 'None'}
                          </td>
                        )}
                        <td className="py-3 px-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {armedDeleteId === tid ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="text-[11px] font-semibold text-rose-600">Delete?</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteClick(tid)}
                                aria-label={`Confirm delete ${key || task.title}`}
                                title="Click again to confirm delete"
                                className="p-1 text-white bg-rose-500 hover:bg-rose-600 rounded transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (armTimer.current) clearTimeout(armTimer.current);
                                  setArmedDeleteId(null);
                                }}
                                aria-label="Cancel delete"
                                className="px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition"
                              >
                                Keep
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteClick(tid)}
                                aria-label={`Delete ${key || task.title}`}
                                title="Delete task"
                                className="p-1 text-slate-300 hover:text-rose-500 rounded transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleRow(tid)}
                                aria-label={isX ? 'Collapse row' : 'Expand row'}
                                aria-expanded={isX}
                                className="p-1 text-slate-400 hover:text-[#0C66E4] rounded transition"
                              >
                                <ChevronDown className={`w-4 h-4 transition-transform ${isX ? 'rotate-180' : ''}`} />
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                      {isX && (
                        <tr className="bg-slate-50/60 dark:bg-zinc-900/40">
                          <td colSpan={colCount} className="px-4 py-3">
                            <div className="pl-9 space-y-1.5">
                              {task.description && (
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                                  {task.description}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold ${st.bg} ${st.text}`}>
                                  {st.label}
                                </span>
                                {task.dueDate && (
                                  <span className="text-slate-400">
                                    Due {new Date(task.dueDate).toLocaleDateString()}
                                  </span>
                                )}
                                <span className="text-slate-400">
                                  Updated {task.updatedAt ? new Date(task.updatedAt).toLocaleDateString() : 'recently'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onSelectTask(task)}
                                  className="font-semibold text-[#0C66E4] hover:underline"
                                >
                                  Open details
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer: + Create row + count + refresh */}
      <div className="flex items-center justify-between border-t border-[#EDF1F7] dark:border-zinc-800 px-4 py-2">
        <button
          type="button"
          onClick={onCreate}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-[#0C66E4] dark:hover:text-white transition"
        >
          <Plus className="w-3.5 h-3.5" /> Create
        </button>
        <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
          <span>
            {visible.length} of {totalCount}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh list"
            aria-label="Refresh list"
            className="p-1 rounded hover:text-[#0C66E4] transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {totalCount === 0 && (
        <div className="py-12 text-center">
          <CheckSquare className="w-8 h-8 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">No items in this space yet</p>
          <button
            type="button"
            onClick={onCreate}
            className="mt-2 text-xs font-semibold text-[#0C66E4] hover:underline"
          >
            + Create work item
          </button>
        </div>
      )}
      {totalCount > 0 && visible.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">No results for the current filters</p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-2 text-xs font-semibold text-[#0C66E4] hover:underline"
          >
            Clear search and filters
          </button>
        </div>
      )}
    </div>
  );
}
