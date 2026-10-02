'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Loader2, Plus, Trash2 } from 'lucide-react';

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

interface WorkLogEntry {
  id: string;
  durationSeconds: number;
  startedAt: string;
  description: string;
  user?: { id: string; name: string; avatarUrl: string } | null;
  userId?: string;
  createdAt: string;
}

function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Time tracking against a work item (§29). Totals sync to spent time. */
export function TaskWorkLog({
  taskId,
  currentUserId,
}: {
  taskId: string;
  currentUserId: string;
}) {
  const [logs, setLogs] = useState<WorkLogEntry[]>([]);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [duration, setDuration] = useState('');
  const [started, setStarted] = useState(todayInput());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/work-logs`);
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data?.logs || []);
        setTotalSeconds(json.data?.totalSeconds || 0);
      }
    } catch {
      // best-effort
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    refresh().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duration.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/work-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duration: duration.trim(),
          startedAt: started ? new Date(`${started}T12:00:00`).toISOString() : undefined,
          description: note.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Could not log time.');
        return;
      }
      setDuration('');
      setNote('');
      setStarted(todayInput());
      await refresh();
    } catch (err: any) {
      setError(err.message || 'Could not log time.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    try {
      await fetch(`/api/v1/tasks/${taskId}/work-logs?logId=${encodeURIComponent(logId)}`, {
        method: 'DELETE',
      });
      await refresh();
    } catch {
      await refresh();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-[12px] text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading work log…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 border border-slate-100 rounded-xl">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-700">
          <Clock className="w-3.5 h-3.5 text-primary" /> Total logged
        </span>
        <span className="text-[13px] font-extrabold text-slate-900 tabular-nums">
          {formatDuration(totalSeconds)}
        </span>
      </div>

      <form onSubmit={handleLog} className="border border-slate-200 rounded-xl p-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Time spent (2h 30m)"
            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary"
          />
          <input
            type="date"
            value={started}
            onChange={(e) => setStarted(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
          />
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What did you work on? (optional)"
          maxLength={500}
          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[12px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary"
        />
        {error && <p className="text-[12px] font-medium text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={!duration.trim() || saving}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-[12px] font-bold transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{saving ? 'Logging…' : 'Log time'}</span>
        </button>
      </form>

      <div className="space-y-1.5">
        {logs.length === 0 ? (
          <p className="text-[12px] text-slate-400 italic py-1">No time logged yet.</p>
        ) : (
          logs.map((l) => {
            const mine = String(l.user?.id || l.userId || '') === String(currentUserId);
            return (
              <div
                key={l.id}
                className="group flex items-center gap-2.5 px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[12px]"
              >
                <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                  {l.user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (l.user?.name || '?').slice(0, 1).toUpperCase()
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 tabular-nums">
                    {formatDuration(l.durationSeconds)}
                    <span className="ml-2 font-medium text-slate-400">
                      {new Date(l.startedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </p>
                  {l.description && (
                    <p className="text-slate-500 truncate">{l.description}</p>
                  )}
                </div>
                <span className="text-[12px] text-slate-400 shrink-0 hidden sm:block">
                  {l.user?.name || ''}
                </span>
                {mine && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(l.id)}
                    title="Delete entry"
                    className="p-1 rounded-lg text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
