'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Clock, Search, Timer, UserX } from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { SkeletonList } from '@/components/ui/Skeleton';

const LOAD_BADGE: Record<string, string> = {
  overloaded: 'bg-rose-50 text-rose-700 border-rose-200',
  busy: 'bg-amber-50 text-amber-700 border-amber-200',
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const WINDOW_DAYS = 28;

function TimelineStrip({ items }: { items: any[] }) {
  const now = Date.now();
  const day = 86400000;
  const dots = (items || [])
    .filter((t) => t.dueDate)
    .map((t) => ({ t, off: (+new Date(t.dueDate) - now) / (WINDOW_DAYS * day) }))
    .filter((d) => d.off >= 0 && d.off <= 1);
  const overdueCount = (items || []).filter((t) => t.dueDate && +new Date(t.dueDate) < now).length;
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 h-1.5 bg-slate-100 rounded-full overflow-visible min-w-[120px]">
        <span className="absolute left-0 -top-0.5 w-0.5 h-2.5 bg-slate-400 rounded" title="Today" />
        {dots.map((d) => (
          <span
            key={d.t.id}
            title={`${d.t.key} · ${d.t.title} — due ${new Date(d.t.dueDate).toLocaleDateString()}`}
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full border border-white shadow-sm ${
              d.off < 7 / WINDOW_DAYS ? 'bg-amber-500' : 'bg-[#0C66E4]'
            }`}
            style={{ left: `${Math.min(100, Math.max(0, d.off * 100))}%` }}
          />
        ))}
      </div>
      {overdueCount > 0 && (
        <span className="text-[10px] font-bold text-rose-600 whitespace-nowrap">+{overdueCount} overdue</span>
      )}
    </div>
  );
}

/**
 * people.md workload (P1): per-person open tasks, estimates and due dates on
 * a timeline to spot overload. Visible to leads and admins (enforced by API).
 */
export function WorkloadPanel({ organizationId }: { organizationId: string }) {
  const [data, setData] = useState<{ members: any[]; unassignedOpen: number; totalOpen: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'load' | 'open' | 'est'>('load');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/v1/organizations/${organizationId}/workload`)
      .then(async (res) => {
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || 'Could not load workload');
        }
        return res.json();
      })
      .then((json) => {
        if (!cancelled) setData(json.data);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const rows = useMemo(() => {
    const list = (data?.members || []).filter((m: any) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return m.name?.toLowerCase().includes(q) || m.username?.toLowerCase().includes(q);
    });
    const rank = { overloaded: 0, busy: 1, ok: 2 } as Record<string, number>;
    return [...list].sort((a, b) => {
      if (sort === 'open') return b.openCount - a.openCount;
      if (sort === 'est') return b.estHours - a.estHours;
      return rank[a.load] - rank[b.load] || b.openCount - a.openCount;
    });
  }, [data, search, sort]);

  if (loading) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="h-4 w-56 rounded bg-slate-100 animate-pulse" />
        <SkeletonList rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl py-14 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-2">
        <UserX className="w-8 h-8 text-slate-300 mx-auto" />
        <p className="text-xs font-semibold text-slate-600">Workload isn&apos;t available</p>
        <p className="text-[11px] text-slate-400">{/not found/i.test(error) ? 'Only leads and admins can view workload.' : error}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Team workload</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {data?.totalOpen || 0} open tasks org-wide
            {(data?.unassignedOpen || 0) > 0 && ` · ${data?.unassignedOpen} unassigned`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people…"
              aria-label="Search people"
              className="border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-primary w-44"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            aria-label="Sort workload"
            className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-primary bg-white"
          >
            <option value="load">By load</option>
            <option value="open">By open tasks</option>
            <option value="est">By est. hours</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-14 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
          <p className="text-xs text-slate-500 font-medium">
            {search ? `No people match “${search}”.` : 'Nobody has open tasks right now.'}
          </p>
        </div>
      ) : (
        <ul className="bg-white border border-line rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
          {rows.map((m: any) => {
            const isOpen = expanded.has(m.userId);
            return (
              <li key={m.userId} className="px-4 py-3 space-y-2.5">
                <div className="flex items-center gap-3">
                  <KlyroAvatar user={{ name: m.name, avatarUrl: m.avatarUrl }} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {m.name} <span className="text-slate-400 font-normal">@{m.username}</span>
                    </p>
                    <p className="text-[10px] text-slate-400 truncate capitalize">
                      {m.role}
                      {(m.teams?.length || 0) > 0 && ` · ${m.teams.map((t: any) => t.name).join(', ')}`}
                    </p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${LOAD_BADGE[m.load] || LOAD_BADGE.ok}`}>
                    {m.load === 'ok' ? 'On track' : m.load}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded((prev) => {
                        const next = new Set(prev);
                        if (next.has(m.userId)) next.delete(m.userId);
                        else next.add(m.userId);
                        return next;
                      })
                    }
                    className="text-[11px] font-bold text-primary hover:underline"
                    aria-expanded={isOpen}
                  >
                    {m.openCount} open
                  </button>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-400" /> {m.openCount}
                  </span>
                  <span className="flex items-center gap-1" title="Sum of estimated hours on open tasks">
                    <Timer className="w-3.5 h-3.5 text-slate-400" /> {m.estHours}h est
                  </span>
                  {m.overdue > 0 && (
                    <span className="flex items-center gap-1 font-semibold text-rose-600">
                      <AlertTriangle className="w-3.5 h-3.5" /> {m.overdue} overdue
                    </span>
                  )}
                  {m.dueThisWeek > 0 && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {m.dueThisWeek} due this week
                    </span>
                  )}
                </div>

                <TimelineStrip items={m.items} />

                {isOpen && (
                  <ul className="pt-1 space-y-1.5">
                    {(m.items || []).map((t: any) => (
                      <li key={t.id} className="px-2.5 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-[11px] text-slate-600 truncate">
                        <span className="font-mono text-slate-400">{t.key}</span> · {t.title}
                        {t.projectName && <span className="text-slate-400"> ({t.projectName})</span>}
                        {t.dueDate && <span className="text-slate-400"> · due {new Date(t.dueDate).toLocaleDateString()}</span>}
                        {t.estimateHours > 0 && <span className="text-slate-400"> · {t.estimateHours}h</span>}
                      </li>
                    ))}
                    {m.openCount > (m.items || []).length && (
                      <li className="text-[11px] text-slate-400 px-1">…and {m.openCount - m.items.length} more</li>
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
