'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Users, FolderKanban, CheckSquare } from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

/** §18 — summarize the team rather than duplicate every page. §68 hierarchy. */
export function TeamOverview({
  team,
  onNavigate,
}: {
  team: any;
  onNavigate?: (tab: string) => void;
}) {
  const [members, setMembers] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [mRes, tRes, pRes, aRes] = await Promise.all([
        fetch(`/api/v1/teams/${team.id}/members`),
        fetch(`/api/v1/teams/${team.id}/tasks?limit=6`),
        fetch(`/api/v1/teams/${team.id}/projects`),
        fetch(`/api/v1/teams/${team.id}/activity?limit=6`),
      ]);
      if (cancelled) return;
      if (mRes.ok) setMembers((await mRes.json()).data || []);
      if (tRes.ok) setTasks((await tRes.json()).data || []);
      if (pRes.ok) setProjects((await pRes.json()).data || []);
      if (aRes.ok) setActivity((await aRes.json()).data || []);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [team.id]);

  const doneThisWeek = tasks.filter((t) => t.status === 'done').length;
  const currentWork = tasks.filter((t) => t.status !== 'done').slice(0, 5);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Members"
          value={team.counters?.members ?? members.length}
          icon={<Users className="w-3.5 h-3.5" />}
          onClick={() => onNavigate?.('Members')}
        />
        <Stat
          label="Projects"
          value={projects.length}
          icon={<FolderKanban className="w-3.5 h-3.5" />}
          onClick={() => onNavigate?.('Projects')}
        />
        <Stat
          label="Active tasks"
          value={tasks.filter((t) => t.status !== 'done').length}
          icon={<CheckSquare className="w-3.5 h-3.5" />}
          onClick={() => onNavigate?.('Tasks')}
        />
        {/* §60 — factual counts only, never a performance score. */}
        <Stat label="Completed in view" value={doneThisWeek} icon={<CheckSquare className="w-3.5 h-3.5" />} />
      </div>

      <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-900">Members</h3>
          <button
            type="button"
            onClick={() => onNavigate?.('Members')}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            View all <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {members.length === 0 ? (
          <p className="text-[11px] text-slate-400">No members yet.</p>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {members.slice(0, 8).map((m) => (
              <Link key={m.id} href={`/u/${m.user?.username}`} title={m.user?.name}>
                <KlyroAvatar user={m.user} size="md" />
              </Link>
            ))}
            {members.length > 8 && (
              <span className="text-[11px] font-semibold text-slate-400">+{members.length - 8} more</span>
            )}
          </div>
        )}
      </section>

      <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-900">Current work</h3>
          <button
            type="button"
            onClick={() => onNavigate?.('Tasks')}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            View all <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {currentWork.length === 0 ? (
          <p className="text-[11px] text-slate-400">Nothing in progress.</p>
        ) : (
          <ul className="space-y-1.5">
            {currentWork.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-50">
                <span className="flex-1 min-w-0 text-xs font-medium text-slate-700 truncate">{t.title}</span>
                <span className="text-[10px] font-semibold capitalize text-slate-400 flex-shrink-0">
                  {(t.status || '').replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {projects.length > 0 && (
        <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900">Active projects</h3>
            <button
              type="button"
              onClick={() => onNavigate?.('Projects')}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <ul className="space-y-1.5">
            {projects.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-50">
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0"
                  style={{ backgroundColor: p.color || '#6366f1' }}
                >
                  {(p.key || 'P').slice(0, 2).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0 text-xs font-medium text-slate-700 truncate">{p.name}</span>
                <span className="text-[10px] font-semibold text-slate-400 flex-shrink-0">
                  {p.progress?.counts?.total ?? 0} tasks
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activity.length > 0 && (
        <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900">Recent activity</h3>
            <button
              type="button"
              onClick={() => onNavigate?.('Activity')}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <ul className="space-y-2">
            {activity.map((e) => (
              <li key={e.id} className="flex items-center gap-3">
                <KlyroAvatar user={e.actor} size="xs" />
                <span className="flex-1 min-w-0 text-[11px] text-slate-600 truncate">
                  {e.actor?.name} — {e.verb?.replace(/\./g, ' ')}
                </span>
                <time className="text-[10px] text-slate-400 flex-shrink-0">
                  {new Date(e.createdAt).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
  onClick,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`bg-white border border-[#E5EAF2] rounded-2xl p-4 ${onClick ? 'cursor-pointer hover:border-[#CBD5E1] hover:shadow-sm transition-all duration-150' : ''}`}
    >
      <div className="flex items-center gap-1.5 text-slate-400">
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
