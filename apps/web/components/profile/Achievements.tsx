'use client';

import React, { useEffect, useState } from 'react';
import { Trophy, Map as MapIcon, CircleCheck, Users, Rocket, MessageSquare, Eye, EyeOff, PartyPopper, X } from 'lucide-react';

const ICONS: Record<string, any> = {
  trophy: Trophy,
  map: MapIcon,
  check: CircleCheck,
  users: Users,
  rocket: Rocket,
  message: MessageSquare,
};

const COLORS: Record<string, string> = {
  'project-builder': 'bg-amber-50 text-amber-500',
  'roadmap-creator': 'bg-violet-50 text-violet-500',
  'task-finisher': 'bg-emerald-50 text-emerald-500',
  'team-player': 'bg-blue-50 text-[#2563EB]',
  'launch-contributor': 'bg-orange-50 text-orange-500',
  'collaborator': 'bg-pink-50 text-pink-500',
};

function formatEarned(d?: string | Date | null) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Own achievements: progress, unlocks, per-item + master visibility (§§32-33). */
export function AchievementsCard({ username }: { username: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [showOnProfile, setShowOnProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<any | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/achievements`);
      const json = await res.json();
      if (res.ok) {
        setItems(json.data || []);
        if (json.newlyUnlocked?.length > 0) setToast(json.newlyUnlocked[0]);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  useEffect(() => {
    async function loadPref() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}`);
        const json = await res.json();
        if (res.ok && typeof json.data?.showAchievements === 'boolean') {
          setShowOnProfile(json.data.showAchievements);
        }
      } catch {
        // leave default
      }
    }
    loadPref();
  }, [username]);

  async function toggleHidden(item: any) {
    const prev = items;
    setItems((ls) => ls.map((x) => (x.key === item.key ? { ...x, hidden: !x.hidden } : x)));
    try {
      const res = await fetch(`/api/v1/users/me/achievements/${item.key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hidden: !item.hidden }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      setItems(prev);
    }
  }

  async function toggleMaster() {
    const next = !showOnProfile;
    setShowOnProfile(next);
    try {
      await fetch('/api/v1/users/me/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showAchievements: next }),
      });
    } catch {
      setShowOnProfile(!next);
    }
  }

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-xs font-bold">Achievements</h3>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 cursor-pointer">
          <input type="checkbox" checked={showOnProfile} onChange={toggleMaster} className="accent-[#2563EB]" />
          Show on profile
        </label>
      </div>

      {toast && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 mb-3">
          <PartyPopper className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="flex-1 text-[11px] text-amber-800">
            <span className="font-bold">You&apos;ve unlocked {toast.name}.</span> {toast.description}.
          </p>
          <button type="button" onClick={() => setToast(null)} className="text-amber-400 hover:text-amber-600">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-[11px] text-slate-400 py-3">Loading achievements…</p>
      ) : (
        <ul className="space-y-2.5 mt-2">
          {items.map((a: any) => {
            const Icon = ICONS[a.icon] || Trophy;
            const pct = Math.min(100, Math.round((a.progress / Math.max(1, a.target)) * 100));
            return (
              <li key={a.key} className={`flex items-start gap-2.5 ${a.hidden ? 'opacity-55' : ''}`}>
                <span className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${a.completed ? COLORS[a.key] || 'bg-amber-50 text-amber-500' : 'bg-slate-100 text-slate-300'}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">
                    {a.name}
                    {a.hidden && <span className="ml-1.5 text-[10px] font-bold text-slate-400 bg-slate-100 rounded-full px-1.5 py-0.5">Hidden</span>}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {a.completed ? `Earned${a.earnedAt ? ` · ${formatEarned(a.earnedAt)}` : ''}` : `${a.progress}/${a.target} ${a.unit}`}
                  </div>
                  {!a.completed && (
                    <div className="mt-1 h-[5px] rounded-full bg-slate-100 overflow-hidden max-w-[180px]">
                      <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleHidden(a)}
                  title={a.hidden ? 'Show on profile' : 'Hide from profile'}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-slate-500 hover:bg-slate-100 transition"
                >
                  {a.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!showOnProfile && !loading && (
        <p className="text-[11px] text-slate-400 mt-2">Hidden from others — only you can see this section.</p>
      )}
    </div>
  );
}

/** Others' achievements: completed, visible ones only (§33). */
export function OtherAchievements({ username }: { username: string }) {
  const [items, setItems] = useState<any[] | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/achievements`);
        const json = await res.json();
        if (res.ok) setItems(json.data || []);
      } catch {
        setItems([]);
      }
    }
    load();
  }, [username]);

  if (!items || items.length === 0) return null;

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-3">Achievements</h3>
      <ul className="space-y-2.5">
        {items.map((a: any) => {
          const Icon = ICONS[a.icon] || Trophy;
          return (
            <li key={a.key} className="flex items-start gap-2.5">
              <span className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${COLORS[a.key] || 'bg-amber-50 text-amber-500'}`}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{a.name}</div>
                <div className="text-[11px] text-slate-400">{a.description}{a.earnedAt ? ` · ${formatEarned(a.earnedAt)}` : ''}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
