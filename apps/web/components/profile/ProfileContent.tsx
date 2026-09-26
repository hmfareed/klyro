'use client';

import React, { useEffect, useState } from 'react';
import { Folder, Rocket, Map as MapIcon, CircleCheck, BadgeCheck, ArrowRight } from 'lucide-react';

export function timeAgo(d?: string | Date | null) {
  if (!d) return '';
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRange(start?: string | null, end?: string | null) {
  const f = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (start && end) return `${f(start)} – ${f(end)}`;
  if (start) return `From ${f(start)}`;
  if (end) return `Until ${f(end)}`;
  return '';
}

const PROJECT_STATUS_STYLE: Record<string, string> = {
  active: 'border-blue-100 bg-blue-50 text-blue-600',
  planning: 'border-violet-100 bg-violet-50 text-violet-600',
  paused: 'border-amber-100 bg-amber-50 text-amber-600',
  completed: 'border-emerald-100 bg-emerald-50 text-emerald-600',
  archived: 'border-slate-200 bg-slate-100 text-slate-500',
};

const TASK_STATUS_STYLE: Record<string, string> = {
  done: 'bg-emerald-500',
  in_progress: 'bg-blue-500',
  in_review: 'bg-violet-500',
  blocked: 'bg-rose-500',
  todo: 'bg-slate-300',
  backlog: 'bg-slate-300',
  planned: 'bg-slate-300',
  ready: 'bg-sky-400',
};

/** Clickable viewer-filtered stats (§54). */
export function ProfileStats({
  username,
  isSelf,
  onNavigate,
}: {
  username: string;
  isSelf: boolean;
  onNavigate: (tab: string) => void;
}) {
  const [stats, setStats] = useState<any | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/stats`);
        const json = await res.json();
        if (res.ok) setStats(json.data);
      } catch {
        // stats are progressive enhancement
      }
    }
    load();
  }, [username]);

  if (isSelf) {
    const cards = [
      { icon: Folder, label: 'Total Projects', value: stats?.projects ?? 0, tab: 'Projects' },
      { icon: Rocket, label: 'Active Projects', value: stats?.activeProjects ?? 0, tab: 'Projects' },
      { icon: MapIcon, label: 'Roadmaps Created', value: stats?.roadmaps ?? 0, tab: 'Roadmaps' },
      { icon: CircleCheck, label: 'Tasks Completed', value: stats ? `${stats.tasksDone}/${stats.tasks}` : '0/0', tab: 'Tasks' },
    ];
    return (
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {cards.map((s) => (
          <button key={s.label} type="button" onClick={() => onNavigate(s.tab)} className="bg-white border border-[#EDF1F7] hover:border-[#2563EB]/40 rounded-2xl p-4 text-left transition">
            <s.icon className="w-4 h-4 text-[#2563EB]" />
            <div className="text-xl font-bold mt-2">{s.value}</div>
            <div className="text-[11px] text-slate-500">{s.label}</div>
          </button>
        ))}
      </div>
    );
  }

  const items = [
    { icon: Folder, label: 'Projects', value: stats?.projects ?? 0, tab: 'Projects' },
    { icon: CircleCheck, label: 'Tasks', value: stats?.tasks ?? 0, tab: 'Tasks' },
    { icon: MapIcon, label: 'Roadmaps', value: stats?.roadmaps ?? 0, tab: 'Roadmaps' },
    { icon: BadgeCheck, label: 'Milestones', value: stats?.milestones ?? 0, tab: 'Projects' },
  ];
  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((s) => (
        <button key={s.label} type="button" onClick={() => onNavigate(s.tab)} className="flex items-center gap-2.5 text-left rounded-xl px-1 py-0.5 hover:opacity-80 transition">
          <span className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0"><s.icon className="w-4 h-4 text-[#2563EB]" /></span>
          <span><span className="block text-sm font-bold leading-tight">{s.value}</span><span className="block text-[11px] text-slate-500">{s.label}</span></span>
        </button>
      ))}
    </div>
  );
}

function ProjectIcon({ project, size = 'md' }: { project: any; size?: 'md' | 'sm' }) {
  const cls = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm';
  return (
    <span className={`${cls} rounded-xl flex items-center justify-center font-bold text-white flex-shrink-0`} style={{ backgroundColor: project.color || '#2563EB' }}>
      {(project.name || 'P').slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Recent projects (§22): live data, top 4. */
export function RecentProjects({
  username,
  isSelf,
  onViewAll,
}: {
  username: string;
  isSelf: boolean;
  onViewAll: () => void;
}) {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/projects?limit=4`);
        const json = await res.json();
        if (res.ok) setProjects(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username]);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold">Recent Projects</h3>
        <button type="button" onClick={onViewAll} className="text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]">View all →</button>
      </div>
      {loading ? (
        <p className="text-[11px] text-slate-400 py-6 text-center">Loading projects…</p>
      ) : projects.length === 0 ? (
        <div className="text-center py-8 px-4">
          <p className="text-xs font-bold">{isSelf ? 'No projects yet' : 'No visible projects'}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 max-w-[240px] mx-auto">
            {isSelf ? 'Projects you create or join will appear here.' : 'Shared or public projects will appear here.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {projects.map((p: any) => (
            <li key={p.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center gap-3">
                <ProjectIcon project={p} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{p.category}</div>
                </div>
                {isSelf ? (
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">{p.progress}%</span>
                ) : (
                  <span className="hidden sm:flex flex-col items-end gap-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${PROJECT_STATUS_STYLE[p.status] || PROJECT_STATUS_STYLE.active}`}>
                      {p.status?.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatRange(p.startDate, p.targetDate)}</span>
                  </span>
                )}
              </div>
              {isSelf && (
                <>
                  <div className="mt-2 h-[6px] rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${p.progress}%`, backgroundColor: p.color || '#2563EB' }} />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">Updated {timeAgo(p.updatedAt)}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Full project list with cursor pagination (§69). */
export function ProjectsPanel({ username }: { username: string }) {
  const [projects, setProjects] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  async function load(cur?: string, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '10' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/projects?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setProjects((prev) => (append ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (loading) return <PanelLoading label="Loading projects…" />;
  if (projects.length === 0) {
    return (
      <div className="bg-white border border-[#EDF1F7] rounded-2xl p-10 text-center">
        <h3 className="text-sm font-bold">Projects</h3>
        <p className="text-xs text-slate-500 mt-1">No projects visible here yet — they appear once activity exists.</p>
      </div>
    );
  }
  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-3">Projects</h3>
      <ul className="divide-y divide-slate-100">
        {projects.map((p: any) => (
          <li key={p.id} className="py-3 first:pt-0 flex items-center gap-3">
            <ProjectIcon project={p} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{p.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{p.category} · Updated {timeAgo(p.updatedAt)}</div>
              <div className="mt-1.5 h-[6px] rounded-full bg-slate-100 overflow-hidden max-w-[280px]">
                <div className="h-full rounded-full" style={{ width: `${p.progress}%`, backgroundColor: p.color || '#2563EB' }} />
              </div>
            </div>
            <span className="flex flex-col items-end gap-1">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${PROJECT_STATUS_STYLE[p.status] || PROJECT_STATUS_STYLE.active}`}>
                {p.status?.replace('_', ' ')}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">{p.progress}%</span>
            </span>
          </li>
        ))}
      </ul>
      {cursor && (
        <button type="button" onClick={() => load(cursor, true)} disabled={loadingMore} className="w-full mt-3 py-2 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 rounded-xl transition disabled:opacity-60">
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}

export function RoadmapsPanel({ username }: { username: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  async function load(cur?: string, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '10' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/roadmaps?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setItems((prev) => (append ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (loading) return <PanelLoading label="Loading roadmaps…" />;
  if (items.length === 0) {
    return (
      <div className="bg-white border border-[#EDF1F7] rounded-2xl p-10 text-center">
        <h3 className="text-sm font-bold">Roadmaps</h3>
        <p className="text-xs text-slate-500 mt-1">No roadmaps visible here yet — created or contributed roadmaps will appear.</p>
      </div>
    );
  }
  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-3">Roadmaps</h3>
      <ul className="divide-y divide-slate-100">
        {items.map((r: any) => (
          <li key={r.id} className="py-3 first:pt-0 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center flex-shrink-0">
              <MapIcon className="w-4 h-4 text-violet-600" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{r.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{r.projectName} · Updated {timeAgo(r.updatedAt)}</div>
            </div>
            <span className="text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200 rounded-full px-2 py-0.5">{r.relation}</span>
          </li>
        ))}
      </ul>
      {cursor && (
        <button type="button" onClick={() => load(cursor, true)} disabled={loadingMore} className="w-full mt-3 py-2 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 rounded-xl transition disabled:opacity-60">
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}

export function TasksPanel({ username }: { username: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  async function load(cur?: string, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '15' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/tasks?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setItems((prev) => (append ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (loading) return <PanelLoading label="Loading tasks…" />;
  if (items.length === 0) {
    return (
      <div className="bg-white border border-[#EDF1F7] rounded-2xl p-10 text-center">
        <h3 className="text-sm font-bold">Tasks</h3>
        <p className="text-xs text-slate-500 mt-1">No tasks visible here yet — permitted tasks will appear.</p>
      </div>
    );
  }
  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-3">Tasks</h3>
      <ul className="divide-y divide-slate-100">
        {items.map((t: any) => (
          <li key={t.id} className="py-2.5 first:pt-0 flex items-center gap-3">
            <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${TASK_STATUS_STYLE[t.status] || TASK_STATUS_STYLE.todo}`} title={t.status} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{t.title}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {t.key}{t.projectName ? ` · ${t.projectName}` : ''}{t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
              </div>
            </div>
            <span className="text-[10px] font-semibold text-slate-400 capitalize whitespace-nowrap">{t.status?.replace('_', ' ')}</span>
          </li>
        ))}
      </ul>
      {cursor && (
        <button type="button" onClick={() => load(cursor, true)} disabled={loadingMore} className="w-full mt-3 py-2 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 rounded-xl transition disabled:opacity-60">
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}

/** Shared projects (§25) — right-rail card on others' profiles. */
export function SharedProjectsCard({ username, onViewAll }: { username: string; onViewAll: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/projects/shared?limit=3`);
        const json = await res.json();
        if (res.ok) setItems(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username]);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold">Shared Projects</h3>
        {items.length > 0 && <button type="button" onClick={onViewAll} className="text-[11px] font-semibold text-[#2563EB]">View all →</button>}
      </div>
      {loading ? (
        <p className="text-[11px] text-slate-400">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-[11px] text-slate-400">No shared projects yet — projects you both belong to will appear here.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((p: any) => (
            <li key={p.id} className="flex items-center gap-2.5">
              <ProjectIcon project={p} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{p.name}</div>
                <div className="text-[11px] text-slate-400 truncate">You + {p.viewerRole === 'owner' ? 'owner' : 'member'} · {p.category}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Shared roadmaps (§26) — right-rail card on others' profiles. */
export function SharedRoadmapsCard({ username, onViewAll }: { username: string; onViewAll: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/roadmaps/shared?limit=3`);
        const json = await res.json();
        if (res.ok) setItems(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username]);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold">Shared Roadmaps</h3>
        {items.length > 0 && <button type="button" onClick={onViewAll} className="text-[11px] font-semibold text-[#2563EB]">View all →</button>}
      </div>
      {loading ? (
        <p className="text-[11px] text-slate-400">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-[11px] text-slate-400">No shared roadmaps yet — roadmaps in projects you both belong to will appear here.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((r: any) => (
            <li key={r.id} className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center flex-shrink-0">
                <MapIcon className="w-3.5 h-3.5 text-violet-600" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{r.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{r.projectName} · {r.relation}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PanelLoading({ label }: { label: string }) {
  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-10 text-center">
      <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto" />
      <p className="text-[11px] text-slate-400 mt-2">{label}</p>
    </div>
  );
}
