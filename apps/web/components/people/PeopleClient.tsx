'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, Users, BadgeCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Logo } from '@/components/Logo';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

const ROLE_BADGE: Record<string, string> = {
  owner: 'bg-violet-50 text-violet-600 border-violet-100',
  admin: 'bg-blue-50 text-[#2563EB] border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
  guest: 'bg-slate-100 text-slate-400 border-slate-200',
};

export function PeopleClient() {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [teams, setTeams] = useState<any[]>([]);
  const [people, setPeople] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [teamId, setTeamId] = useState('');
  const [skill, setSkill] = useState('');
  const [location, setLocation] = useState('');
  const timer = useRef<any>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/workspaces');
        const json = await res.json();
        if (res.ok && json.data?.length > 0) {
          setWorkspaces(json.data);
          setWorkspaceId(json.data[0].id || json.data[0]._id);
        } else {
          setLoading(false);
        }
      } catch {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function loadTeams(wsId: string) {
    try {
      const res = await fetch(`/api/v1/workspaces/${wsId}/teams`);
      const json = await res.json();
      if (res.ok) setTeams(json.data || []);
    } catch {
      setTeams([]);
    }
  }

  async function loadPeople(wsId: string, cur?: string, append = false) {
    if (!wsId) return;
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '30' });
      if (q.trim()) qs.set('q', q.trim());
      if (role) qs.set('role', role);
      if (teamId) qs.set('teamId', teamId);
      if (skill.trim()) qs.set('skill', skill.trim());
      if (location.trim()) qs.set('location', location.trim());
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/workspaces/${wsId}/people?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setPeople((prev) => (append ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  // Reload on workspace / filter change (debounced for text inputs).
  useEffect(() => {
    if (!workspaceId) return;
    loadTeams(workspaceId);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCursor(null);
      loadPeople(workspaceId);
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, q, role, teamId, skill, location]);

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased overflow-hidden">
      <aside className="w-60 flex-shrink-0 bg-[#0B1526] text-slate-300 hidden md:flex flex-col select-none">
        <div className="px-5 py-4">
          <Link href="/workspace" className="flex items-center gap-2">
            <Logo size="sm" theme="dark" showTagline={false} />
          </Link>
        </div>
        <nav className="p-3 space-y-1 text-[13px]">
          <Link href="/workspace" className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Home</Link>
          <Link href="/u/me" className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">My Profile</Link>
          <span className="flex items-center gap-3 px-3.5 py-2 rounded-lg bg-white/10 text-white font-semibold">
            <Users className="w-4 h-4" /> People
          </span>
          <Link href="/messages" className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Chat</Link>
        </nav>
        <div className="mt-auto p-4 border-t border-white/10">
          <div className="flex items-center gap-2">
            <KlyroAvatar user={{ name: user?.name, avatarUrl: user?.avatarUrl }} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.name || 'User'}</div>
              <div className="text-[11px] text-slate-400 truncate">{user?.email || ''}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#EDF1F7] px-6 py-4 flex-shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-3 flex-shrink-0">
              <h1 className="text-sm font-bold">People</h1>
              {workspaces.length > 0 && (
                <select value={workspaceId} onChange={(e) => { setWorkspaceId(e.target.value); setTeamId(''); }} className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#2563EB]">
                  {workspaces.map((w: any) => (
                    <option key={w.id || w._id} value={w.id || w._id}>{w.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 flex-1">
              <div className="relative col-span-2 lg:col-span-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or username" className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#2563EB]" />
              </div>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-600 focus:outline-none focus:border-[#2563EB]">
                <option value="">All roles</option>
                <option value="owner">Owner</option>
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="guest">Guest</option>
              </select>
              <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-600 focus:outline-none focus:border-[#2563EB]">
                <option value="">All teams</option>
                {teams.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.members})</option>
                ))}
              </select>
              <input value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="Skill" className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-[#2563EB]" />
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-[#2563EB]" />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="w-8 h-8 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : people.length === 0 ? (
            <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <h2 className="text-sm font-bold mt-3">No people found</h2>
              <p className="text-xs text-slate-500 mt-1">Try a different search or clear the filters.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 max-w-[1200px]">
                {people.map((p: any) => (
                  <Link key={p.id} href={`/u/${p.username}`} className="bg-white border border-[#EDF1F7] hover:border-[#2563EB]/40 rounded-2xl p-5 transition group">
                    <div className="flex items-start gap-3">
                      <KlyroAvatar user={p} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold truncate group-hover:text-[#2563EB]">{p.name}</span>
                          {p.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">@{p.username}</div>
                        {(p.jobTitle || p.headline) && <div className="text-[11px] text-slate-500 truncate mt-0.5">{p.jobTitle || p.headline}</div>}
                      </div>
                      <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize flex-shrink-0 ${ROLE_BADGE[p.workspaceRole] || ROLE_BADGE.member}`}>
                        {p.workspaceRole}
                      </span>
                    </div>
                    {p.teams?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {p.teams.slice(0, 3).map((t: string) => (
                          <span key={t} className="text-[10px] font-semibold bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">{t}</span>
                        ))}
                      </div>
                    )}
                    {p.skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {p.skills.slice(0, 4).map((s: string) => (
                          <span key={s} className="text-[10px] font-semibold bg-blue-50 text-[#2563EB] rounded-full px-2 py-0.5">{s}</span>
                        ))}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
              {cursor && (
                <button
                  type="button"
                  onClick={() => loadPeople(workspaceId, cursor, true)}
                  disabled={loadingMore}
                  className="mx-auto mt-6 block px-5 py-2 text-[11px] font-bold text-[#2563EB] bg-white border border-[#EDF1F7] hover:border-[#2563EB]/40 rounded-xl transition disabled:opacity-60"
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
