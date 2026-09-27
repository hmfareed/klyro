'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';

async function patchProfile(body: Record<string, any>) {
  const res = await fetch('/api/v1/users/me/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || json.error || 'Save failed');
  return json.data;
}

/** Profile visibility (§44): who can open the profile at all. */
export function ProfileVisibilityCard({
  initial,
  onChanged,
}: {
  initial?: string;
  onChanged?: (v: string) => void;
}) {
  const [value, setValue] = useState(initial || 'workspace');
  const [saving, setSaving] = useState(false);

  const options = [
    { id: 'public', label: 'Public', hint: 'Anyone signed in can view your profile.' },
    { id: 'workspace', label: 'Workspace members', hint: 'Only people in your workspaces.' },
    { id: 'private', label: 'Private', hint: 'Only you. Follows become requests.' },
  ];

  async function select(v: string) {
    if (v === value) return;
    const prev = value;
    setValue(v);
    setSaving(true);
    try {
      await patchProfile({ profileVisibility: v });
      onChanged?.(v);
    } catch {
      setValue(prev);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h4 className="text-xs font-bold">Profile Visibility</h4>
      <p className="text-[11px] text-slate-400 mt-0.5 mb-2">Who can open your profile.</p>
      <div className="space-y-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => select(o.id)}
            disabled={saving}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${value === o.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}
          >
            <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${value === o.id ? 'border-[#2563EB]' : 'border-slate-200'}`}>
              {value === o.id && <span className="w-2 h-2 rounded-full bg-[#2563EB]" />}
            </span>
            <span>
              <span className="block text-xs font-semibold">{o.label}</span>
              <span className="block text-[11px] text-slate-400">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const SECTION_META = [
  { id: 'projects', label: 'Projects', hint: 'Recent projects, roadmaps, tasks and stats.' },
  { id: 'teams', label: 'Teams', hint: 'Teams you belong to.' },
  { id: 'achievements', label: 'Achievements', hint: 'Earned badges.' },
  { id: 'activity', label: 'Activity', hint: 'Your activity feed.' },
  { id: 'skills', label: 'Skills', hint: 'Skills and proficiency.' },
  { id: 'socialLinks', label: 'Social links', hint: 'Profile link URLs.' },
  { id: 'followers', label: 'Followers', hint: 'Who follows you.' },
  { id: 'following', label: 'Following', hint: 'Who you follow.' },
] as const;

/** Granular section toggles (§44). */
export function ProfileSectionsCard({
  initial,
  onChanged,
}: {
  initial?: Record<string, boolean>;
  onChanged?: (sections: Record<string, boolean>) => void;
}) {
  const defaults: Record<string, boolean> = {};
  for (const m of SECTION_META) defaults[m.id] = initial?.[m.id] !== false;
  const [values, setValues] = useState<Record<string, boolean>>(defaults);

  async function toggle(id: string) {
    const next = { ...values, [id]: !values[id] };
    setValues(next);
    try {
      await patchProfile({ privacySections: { [id]: next[id] } });
      onChanged?.(next);
    } catch {
      setValues(values);
    }
  }

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h4 className="text-xs font-bold">Show on Profile</h4>
      <p className="text-[11px] text-slate-400 mt-0.5 mb-2">Each section can be hidden from everyone but you.</p>
      <div className="space-y-1">
        {SECTION_META.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => toggle(m.id)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-slate-50 transition"
          >
            <span className={`relative w-8 h-[18px] rounded-full transition flex-shrink-0 ${values[m.id] ? 'bg-[#2563EB]' : 'bg-slate-200'}`}>
              <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${values[m.id] ? 'left-[16px]' : 'left-[2px]'}`} />
            </span>
            <span>
              <span className="block text-xs font-semibold">{m.label}</span>
              <span className="block text-[11px] text-slate-400">{m.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Username change with live availability (§43). Old links keep working. */
export function UsernameEditor({
  current,
  onChanged,
}: {
  current: string;
  onChanged?: (username: string) => void;
}) {
  const [value, setValue] = useState(current);
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<any>(null);

  useEffect(() => {
    setValue(current);
  }, [current]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const v = value.trim().toLowerCase();
    if (!v || v === current.toLowerCase()) {
      setState('idle');
      setReason('');
      return;
    }
    setState('checking');
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/check-username?username=${encodeURIComponent(v)}`);
        const json = await res.json();
        if (json.available) {
          setState('ok');
          setReason('');
        } else {
          setState('bad');
          setReason(json.reason || 'Not available.');
        }
      } catch {
        setState('idle');
      }
    }, 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value, current]);

  async function save() {
    if (state !== 'ok') return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/username', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Change failed');
      onChanged?.(json.data.username);
      setState('idle');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <label className="text-xs font-semibold text-slate-600 space-y-1 block">
        <span>Username</span>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">@</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={30}
              className="w-full border border-slate-200 rounded-xl pl-7 pr-9 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
            {state === 'ok' && <Check className="w-4 h-4 text-emerald-500 absolute right-2.5 top-1/2 -translate-y-1/2" />}
            {state === 'checking' && <span className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border-2 border-slate-300 border-t-[#2563EB] rounded-full animate-spin" />}
          </div>
          <button
            type="button"
            onClick={save}
            disabled={saving || state !== 'ok'}
            className="px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
          >
            {saving ? 'Saving…' : 'Change'}
          </button>
        </div>
      </label>
      {state === 'bad' && <p className="text-[11px] text-rose-600 mt-1">{reason}</p>}
      {state === 'ok' && <p className="text-[11px] text-emerald-600 mt-1">Available — your old profile link will keep working.</p>}
      {error && <p className="text-[11px] text-rose-600 mt-1">{error}</p>}
    </div>
  );
}
