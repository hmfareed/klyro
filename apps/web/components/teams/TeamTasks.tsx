'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, CheckSquare } from 'lucide-react';

/** §34 — filters only; teams never introduce a separate task engine. */
const FILTERS = [
  { key: '', label: 'All' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'blocked', label: 'Blocked' },
  { key: 'todo', label: 'To Do' },
  { key: 'done', label: 'Done' },
];

const STATUS_STYLE: Record<string, string> = {
  done: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  in_progress: 'bg-blue-50 text-[#2563EB] border-blue-100',
  review: 'bg-amber-50 text-amber-700 border-amber-100',
  blocked: 'bg-rose-50 text-rose-600 border-rose-100',
  todo: 'bg-slate-100 text-slate-500 border-slate-200',
  backlog: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function TeamTasks({ teamId }: { teamId: string }) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (filter) params.set('status', filter);
        const res = await fetch(`/api/v1/teams/${teamId}/tasks?${params.toString()}`);
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) throw new Error(json.error || 'Could not load tasks');
        setTasks(json.data || []);
      } catch (err: any) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [teamId, filter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-0.5 w-fit">
        {FILTERS.map((f) => (
          <button
            key={f.key || 'all'}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
              filter === f.key ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : error ? (
        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>
      ) : tasks.length === 0 ? (
        <div className="max-w-md mx-auto mt-10 text-center">
          <span className="inline-flex w-12 h-12 rounded-2xl bg-[#EFF6FF] items-center justify-center mb-3">
            <CheckSquare className="w-5 h-5 text-[#2563EB]" />
          </span>
          <p className="text-sm font-bold text-slate-900">No tasks here</p>
          <p className="text-xs text-slate-500 mt-1">
            Tasks appear once this team owns projects or its members are assigned work.
          </p>
        </div>
      ) : (
        <ul className="bg-white border border-[#E5EAF2] rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
          {tasks.map((t) => (
            <li key={t.id} className="px-4 py-3 flex items-center gap-3 hover:bg-slate-50/60 transition">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">{t.title}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {t.projectId ? 'Project task' : 'Personal task'}
                  {t.teamMember ? ' · team member' : ''}
                </p>
              </div>
              <span
                className={`inline-block text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize flex-shrink-0 ${STATUS_STYLE[t.status] || STATUS_STYLE.todo}`}
              >
                {(t.status || '').replace(/_/g, ' ')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
