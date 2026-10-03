'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Plus,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ChevronsUp,
  ChevronUp,
  Equal,
  Minus,
  Bug,
  Bookmark,
  Zap,
  Trash2,
  MessageSquare,
  Link2,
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
  /** Space labels for the Labels column ({ id, name, color }). */
  labels?: any[];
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
 * Shared Jira-style work-item table. Column order follows Jira:
 * checkbox, Type, Key, Summary, Status, Assignee, Due date, Priority,
 * Comments, Labels (+ opt-in Reporter/Resolution/Created/Updated).
 * Parent rows reveal an arrow that expands their subtasks inline, and the
 * Comments column supports posting directly from the row.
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

  const spaceLabels = props.labels || [];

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

  // ── Subtask tree: top-level items stay rows, children nest beneath ──
  const idOf = (t: any): string => String(t.id || t._id || '');
  const parentIdOf = (t: any): string => {
    const p = t.parentId;
    if (!p) return '';
    if (typeof p === 'object') return String((p as any).id || (p as any)._id || '');
    return String(p);
  };
  const [openSubs, setOpenSubs] = useState<Set<string>>(new Set());
  const toggleSubs = (id: string) =>
    setOpenSubs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allIds = new Set(visible.map(idOf));
  const roots = visible.filter((t) => {
    const p = parentIdOf(t);
    return !p || !allIds.has(p);
  });
  const kidsOf = new Map<string, any[]>();
  for (const t of visible) {
    const p = parentIdOf(t);
    if (p && allIds.has(p)) {
      if (!kidsOf.has(p)) kidsOf.set(p, []);
      kidsOf.get(p)!.push(t);
    }
  }

  // ── Inline comments ──
  const [commentingId, setCommentingId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});

  const openCommentEditor = (tid: string) => {
    setCommentingId(tid);
    setCommentDraft('');
    setCommentError(null);
  };

  const saveInlineComment = async (tid: string) => {
    const body = commentDraft.trim();
    if (!body || commentSending) return;
    setCommentSending(true);
    setCommentError(null);
    try {
      const res = await fetch(`/api/v1/tasks/${tid}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not post comment');
      setCommentCounts((prev) => ({ ...prev, [tid]: (prev[tid] || 0) + 1 }));
      setCommentingId(null);
      setCommentDraft('');
    } catch (err: any) {
      setCommentError(err?.message || 'Could not post comment');
    } finally {
      setCommentSending(false);
    }
  };

  // ── Labels ──
  const labelOf = (id: any): { name: string; color: string } => {
    const s = String(id ?? '');
    const found = spaceLabels.find((l: any) => String(l.id || l._id) === s);
    if (found) return { name: found.name || s, color: found.color || '#2563EB' };
    return { name: s, color: '#64748B' };
  };
  const taskLabelsOf = (t: any): Array<{ name: string; color: string }> => {
    const raw: any[] = Array.isArray(t.labelIds)
      ? t.labelIds
      : Array.isArray(t.labels)
        ? t.labels
            .map((l: any) => (typeof l === 'string' ? l : l.id || l._id || l.name))
            .filter(Boolean)
        : [];
    return raw.map(labelOf).filter((l) => l.name);
  };

  const colCount =
    7 +
    (showStatusCol ? 1 : 0) +
    (showAssigneeCols ? 1 : 0) +
    (showDueCol ? 1 : 0) +
    (showPriorityCol ? 1 : 0) +
    (showReporterCol ? 1 : 0) +
    (showResolutionCol ? 1 : 0) +
    (showCreatedCol ? 1 : 0) +
    (showUpdatedCol ? 1 : 0);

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
  // Groups are computed over roots; children always follow their parent.
  const gm = new Map<string, any[]>();
  for (const t of roots) {
    const k = gk(t);
    if (!gm.has(k)) gm.set(k, []);
    gm.get(k)!.push(t);
  }
  const entries: [string, any[]][] =
    groupBy === 'none' ? [['', roots]] : [...gm.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  const renderTaskRow = (task: any, depth: number) => {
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
    const kids = kidsOf.get(idOf(task)) || [];
    const subsOpen = openSubs.has(idOf(task));
    const labels = taskLabelsOf(task);
    const nComments = commentCounts[tid] || 0;
    return (
      <React.Fragment>
        <tr
          onClick={() => onSelectTask(task)}
          className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/60 cursor-pointer transition divide-x divide-[#EDF1F7] dark:divide-zinc-800"
        >
          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
            <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" aria-label={`Select ${key || task.title}`} />
          </td>
          <td className="py-3 pl-4 pr-2">
            <div className="relative flex min-h-[24px] items-center">
              {depth === 0 ? (
                kids.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSubs(idOf(task));
                    }}
                    title={subsOpen ? 'Collapse subtasks' : 'Expand subtasks'}
                    aria-label={subsOpen ? 'Collapse subtasks' : 'Expand subtasks'}
                    aria-expanded={subsOpen}
                    className="absolute -left-[22px] top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-[#0C66E4] hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    {subsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                )
              ) : (
                <span className="absolute -left-[22px] top-1/2 -translate-y-1/2 w-[18px] flex justify-center" title="Subtask">
                  <Link2 className="w-3.5 h-3.5 text-[#0C66E4] dark:text-[#579DFF]" />
                </span>
              )}
              {depth === 0 && (
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${typeCls}`}>
                  <TypeIcon className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          </td>
          <td className="py-3 px-4 whitespace-nowrap">
            {key ? (
              <span className="font-mono text-[11px] font-semibold text-[#0C66E4] dark:text-[#579DFF] whitespace-nowrap">
                {key}
              </span>
            ) : (
              <span className="text-slate-300">–</span>
            )}
          </td>
          <td className="py-3 px-4 min-w-[180px]">
            <span className="font-semibold text-slate-900 dark:text-white truncate block">
              {task.title}
            </span>
          </td>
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
          {showDueCol && (
            <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-500 dark:text-zinc-400">
              {task.dueDate ? fmtDateTime(task.dueDate) : 'None'}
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
          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
            {commentingId === tid ? (
              <div className="space-y-1.5 min-w-[200px]">
                <textarea
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  rows={2}
                  autoFocus
                  placeholder="Write a comment…"
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4] resize-y"
                />
                {commentError && <p className="text-[10px] font-medium text-rose-600">{commentError}</p>}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => saveInlineComment(tid)}
                    disabled={!commentDraft.trim() || commentSending}
                    className="px-2.5 py-1 rounded-lg bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 text-white text-[11px] font-bold transition"
                  >
                    {commentSending ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCommentingId(null);
                      setCommentDraft('');
                      setCommentError(null);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openCommentEditor(tid)}
                title={nComments > 0 ? `${nComments} comment${nComments === 1 ? '' : 's'} — add another` : 'Add comment'}
                className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-[#0C66E4] dark:hover:text-white transition"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{nComments > 0 ? nComments : 'Add comment'}</span>
              </button>
            )}
          </td>
          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
            {labels.length > 0 ? (
              <div className="flex items-center gap-1 flex-wrap">
                {labels.slice(0, 2).map((l) => (
                  <span
                    key={l.name}
                    title={l.name}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold border truncate max-w-[90px]"
                    style={{ backgroundColor: `${l.color}14`, borderColor: `${l.color}40`, color: l.color }}
                  >
                    {l.name}
                  </span>
                ))}
                {labels.length > 2 && (
                  <span className="text-[10px] font-semibold text-slate-400">+{labels.length - 2}</span>
                )}
              </div>
            ) : null}
          </td>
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
  };

  return (
    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#EDF1F7] dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 text-slate-400 dark:text-zinc-500 font-semibold divide-x divide-[#EDF1F7] dark:divide-zinc-800">
              <th className="py-3 px-4 w-10">
                <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" aria-label="Select all" />
              </th>
              <th className="py-3 px-4 font-medium w-14">Type</th>
              <th className="py-3 px-4 font-medium">Key</th>
              <th className="py-3 px-4 font-medium">Summary</th>
              {showStatusCol && <th className="py-3 px-4 font-medium w-36">Status</th>}
              {showAssigneeCols && <th className="py-3 px-4 font-medium w-48">Assignee</th>}
              {showDueCol && <th className="py-3 px-4 font-medium w-28">Due date</th>}
              {showPriorityCol && <th className="py-3 px-4 font-medium w-32">Priority</th>}
              <th className="py-3 px-4 font-medium w-36">Comments</th>
              <th className="py-3 px-4 font-medium">Labels</th>
              {showReporterCol && <th className="py-3 px-4 font-medium w-48">Reporter</th>}
              {showResolutionCol && <th className="py-3 px-4 font-medium w-32">Resolution</th>}
              {showCreatedCol && <th className="py-3 px-4 font-medium whitespace-nowrap">Created</th>}
              {showUpdatedCol && <th className="py-3 px-4 font-medium whitespace-nowrap">Updated</th>}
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
                  const tid = idOf(task);
                  const kids = kidsOf.get(tid) || [];
                  return (
                    <React.Fragment key={tid}>
                      {renderTaskRow(task, 0)}
                      {openSubs.has(tid) &&
                        kids.map((sub) => (
                          <React.Fragment key={idOf(sub)}>
                            {renderTaskRow(sub, 1)}
                          </React.Fragment>
                        ))}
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
