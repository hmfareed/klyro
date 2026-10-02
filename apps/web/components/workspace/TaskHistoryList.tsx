'use client';

import React, { useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';

export interface HistoryEntry {
  id: string;
  action: string;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
  metadata?: Record<string, any>;
  actor?: { id: string; name: string; username: string; avatarUrl: string } | null;
  createdAt: string;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((+today - +day) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return '';
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function describeHistory(h: HistoryEntry): React.ReactNode {
  const actor = h.actor?.name || 'Someone';
  const arrow = (a?: string | null, b?: string | null) =>
    a && b && a !== b ? (
      <>
        <span className="font-semibold text-slate-700">{a}</span>
        {' → '}
        <span className="font-semibold text-slate-700">{b}</span>
      </>
    ) : b ? (
      <span className="font-semibold text-slate-700">{b}</span>
    ) : null;
  switch (h.action) {
    case 'STATUS_CHANGED':
      return (
        <>
          {actor} changed status {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'PRIORITY_CHANGED':
      return (
        <>
          {actor} changed priority {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'ASSIGNEE_CHANGED':
      return (
        <>
          {actor} assigned {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'TITLE_CHANGED':
      return (
        <>
          {actor} renamed this work item {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'DESCRIPTION_CHANGED':
      return <>{actor} updated the description</>;
    case 'DUE_DATE_CHANGED':
      return (
        <>
          {actor} changed the due date {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'START_DATE_CHANGED':
      return (
        <>
          {actor} changed the start date {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'LABELS_CHANGED':
      return (
        <>
          {actor} changed labels {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'PARENT_CHANGED':
      return (
        <>
          {actor} changed the parent {arrow(h.oldValue, h.newValue)}
        </>
      );
    case 'COMMENT_CREATED':
      return <>{actor} added a comment</>;
    case 'COMMENT_DELETED':
      return <>{actor} deleted a comment</>;
    case 'SUBTASK_CREATED':
      return (
        <>
          {actor} created subtask {arrow(undefined, h.newValue)}
        </>
      );
    case 'FILE_ATTACHED':
      return (
        <>
          {actor} attached {arrow(undefined, h.newValue)}
        </>
      );
    case 'FILE_REMOVED':
      return <>{actor} removed an attachment</>;
    default:
      return (
        <>
          {actor} updated this work item
        </>
      );
  }
}

/** Immutable per-task history stream, grouped by day. Newest first. */
export function TaskHistoryList({
  taskId,
  onLoaded,
}: {
  taskId: string;
  onLoaded?: (entries: HistoryEntry[]) => void;
}) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/v1/tasks/${taskId}/activity?limit=100`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => {
        if (!cancelled) {
          setEntries(j.data || []);
          onLoaded?.(j.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-[12px] text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading history…
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-6 bg-slate-50 border border-slate-100 rounded-xl">
        <History className="w-6 h-6 text-slate-300 mx-auto mb-2" />
        <p className="text-[12px] text-slate-400 font-medium">No history yet.</p>
        <p className="text-[12px] text-slate-400 mt-0.5">
          Changes to this work item will appear here.
        </p>
      </div>
    );
  }

  let lastDay = '';
  return (
    <div className="space-y-1">
      {entries.map((h) => {
        const day = dayLabel(h.createdAt);
        const showDay = day !== lastDay;
        lastDay = day;
        return (
          <React.Fragment key={h.id}>
            {showDay && (
              <p className="pt-3 pb-1 text-[12px] font-bold uppercase tracking-wider text-slate-400 first:pt-0">
                {day}
              </p>
            )}
            <div className="flex items-start gap-2.5 py-1.5">
              <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                {h.actor?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.actor.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  (h.actor?.name || '?').slice(0, 1).toUpperCase()
                )}
              </span>
              <div className="flex-1 min-w-0 text-[12px] text-slate-600 leading-relaxed">
                {describeHistory(h)}
                <span className="block text-[10px] text-slate-400">{timeLabel(h.createdAt)}</span>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
