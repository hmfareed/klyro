'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCheck, Inbox as InboxIcon, Pin, Plus, Trash2 } from 'lucide-react';

const NOTE_COLORS = ['#FEF3C7', '#DBEAFE', '#DCFCE7', '#FCE7F3', '#F3E8FF', '#FFEDD5'];

/**
 * Personal quick-capture inbox ("Notes & ideas"). Owner-private notes scoped
 * to the personal workspace. Anything here can be triaged into a standalone
 * task with one click — nothing ever leaves the personal context.
 */
export function InboxView({
  notes,
  workspaceId,
  onRefresh,
  onOpenTask,
}: {
  notes: any[];
  workspaceId: string | null;
  onRefresh: () => Promise<void> | void;
  onOpenTask?: (task: any) => void;
}) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');

  const sorted = useMemo(() => {
    const arr = [...(notes || [])];
    arr.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return +new Date(b.updatedAt || b.createdAt) - +new Date(a.updatedAt || a.createdAt);
    });
    return arr;
  }, [notes]);

  const postNote = async () => {
    const title = draft.trim();
    if (!title || !workspaceId || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.slice(0, 200) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not save note');
      setDraft('');
      await onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const mutate = async (id: string, fn: () => Promise<Response>) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fn();
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Action failed');
      await onRefresh();
      return json;
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const togglePin = (n: any) =>
    mutate(n.id || n._id, () =>
      fetch(`/api/v1/notes/${n.id || n._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: !n.pinned }),
      })
    );

  const remove = (n: any) =>
    mutate(n.id || n._id, () =>
      fetch(`/api/v1/notes/${n.id || n._id}`, { method: 'DELETE' })
    );

  const convert = async (n: any) => {
    if (!workspaceId) return;
    const json = await mutate(n.id || n._id, () =>
      fetch(`/api/v1/notes/${n.id || n._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'convert', workspaceId }),
      })
    );
    if (json?.data?.task && onOpenTask) onOpenTask(json.data.task);
  };

  const saveBody = async (n: any) => {
    const id = n.id || n._id;
    await mutate(id, () =>
      fetch(`/api/v1/notes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: editBody.slice(0, 5000) }),
      })
    );
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Inbox</h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          Capture anything in seconds — triage it into tasks later. Private to you.
        </p>
      </div>

      {/* Quick capture */}
      <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') postNote();
            }}
            placeholder="Capture an idea, then press Enter…"
            maxLength={200}
            className="flex-1 bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4] transition"
          />
          <button
            type="button"
            onClick={postNote}
            disabled={saving || !draft.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Capture
          </button>
        </div>
        {error && <p className="mt-2 text-[11px] text-rose-600">{error}</p>}
      </div>

      {/* Notes grid */}
      {sorted.length === 0 ? (
        <div className="py-14 text-center bg-white dark:bg-black border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl space-y-2">
          <InboxIcon className="w-8 h-8 text-slate-300 dark:text-zinc-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">Inbox zero — beautifully empty</p>
          <p className="text-[11px] text-slate-400">Dump ideas, links, and reminders above. Convert the good ones into tasks.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {sorted.map((n: any) => {
            const id = n.id || n._id;
            const busy = busyId === id;
            const editing = editingId === id;
            return (
              <div
                key={id}
                className="rounded-2xl border border-[#EDF1F7] dark:border-zinc-800 p-4 shadow-sm flex flex-col gap-2 min-h-[132px]"
                style={{ backgroundColor: NOTE_COLORS.includes(n.color) ? n.color : undefined }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-bold text-slate-900 leading-snug flex-1">{n.title}</p>
                  <button
                    type="button"
                    onClick={() => togglePin(n)}
                    disabled={busy}
                    title={n.pinned ? 'Unpin' : 'Pin'}
                    aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                    className={`p-1 rounded-lg transition shrink-0 ${n.pinned ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'}`}
                  >
                    <Pin className={`w-3.5 h-3.5 ${n.pinned ? 'fill-current' : ''}`} />
                  </button>
                </div>
                {editing ? (
                  <textarea
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    rows={3}
                    autoFocus
                    placeholder="Add details…"
                    className="w-full bg-white/70 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-[#0C66E4] resize-none"
                  />
                ) : n.body ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(id);
                      setEditBody(n.body || '');
                    }}
                    className="text-left text-[11px] text-slate-600 leading-relaxed line-clamp-3 hover:text-slate-900 transition"
                  >
                    {n.body}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(id);
                      setEditBody('');
                    }}
                    className="text-left text-[11px] text-slate-400 hover:text-slate-600 transition"
                  >
                    + Add details
                  </button>
                )}
                {editing && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => saveBody(n)}
                      disabled={busy}
                      className="px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>
                )}
                <div className="mt-auto flex items-center justify-between pt-1">
                  {n.convertedTaskId ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                      <CheckCheck className="w-3.5 h-3.5" /> Task created
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => convert(n)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C66E4] hover:underline disabled:opacity-50"
                    >
                      Convert to task <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(n)}
                    disabled={busy}
                    title="Delete note"
                    aria-label="Delete note"
                    className="p-1 rounded-lg text-slate-300 hover:text-rose-500 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
