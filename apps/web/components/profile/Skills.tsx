'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import { cachedGet, invalidateCached } from '@/lib/cached-fetch';

const BAR_COLORS = ['#2563EB', '#7C3AED', '#0D9488', '#D97706', '#EC4899', '#0891B2'];

function barColor(i: number) {
  return BAR_COLORS[i % BAR_COLORS.length];
}

/** Display section (§34): pills for self, proficiency bars for others. */
export function SkillsSection({
  username,
  isSelf,
}: {
  username: string;
  displayName?: string;
  isSelf: boolean;
}) {
  const [skills, setSkills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showManager, setShowManager] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const json = await cachedGet(`/api/v1/users/${encodeURIComponent(username)}/skills`);
      setSkills(json.data || []);
    } catch {
      // skills are progressive enhancement
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [username]);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold">{isSelf ? 'Skills & Expertise' : 'Skills'}</h3>
        {isSelf && (
          <button type="button" onClick={() => setShowManager(true)} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]">
            <Pencil className="w-3 h-3" /> Manage
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-[11px] text-slate-400">Loading skills…</p>
      ) : skills.length === 0 ? (
        <div className="text-center py-4 px-4">
          <p className="text-xs font-bold">{isSelf ? 'No skills added' : 'No skills listed'}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 max-w-[240px] mx-auto">
            {isSelf ? 'Add skills with your proficiency — endorsements from teammates arrive later.' : 'Skills will appear here once added.'}
          </p>
          {isSelf && (
            <button type="button" onClick={() => setShowManager(true)} className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 bg-[#2563EB] text-white rounded-xl text-[11px] font-bold">
              <Plus className="w-3.5 h-3.5" /> Add Skill
            </button>
          )}
        </div>
      ) : isSelf ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((s: any) => (
            <span key={s.id} className="text-[11px] font-semibold bg-blue-50 text-[#2563EB] rounded-full px-2.5 py-1" title={s.proficiency !== null && s.proficiency !== undefined ? `${s.proficiency}% proficiency` : s.name}>
              {s.name}{s.proficiency !== null && s.proficiency !== undefined ? ` · ${s.proficiency}%` : ''}
            </span>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {skills.map((s: any, i: number) => (
            <div key={s.id}>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-slate-700">{s.name}</span>
                {s.proficiency !== null && s.proficiency !== undefined && (
                  <span className="text-slate-400 tabular-nums">{s.proficiency}%</span>
                )}
              </div>
              {s.proficiency !== null && s.proficiency !== undefined ? (
                <div className="h-[6px] rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${s.proficiency}%`, backgroundColor: barColor(i) }} />
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">{s.experience || s.description || 'Listed skill'}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {showManager && (
        <SkillsManagerModal
          onClose={() => setShowManager(false)}
          onChanged={() => {
            invalidateCached(`/api/v1/users/${encodeURIComponent(username)}/skills`);
            load();
          }}
        />
      )}
    </div>
  );
}

/** Self CRUD: name + proficiency + experience + description (§34). */
export function SkillsManagerContent({ onChanged }: { onChanged?: () => void }) {
  const [skills, setSkills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [proficiency, setProficiency] = useState(80);
  const [useProficiency, setUseProficiency] = useState(true);
  const [experience, setExperience] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState({ name: '', proficiency: 80, experience: '', description: '' });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/skills');
      const json = await res.json();
      if (res.ok) setSkills(json.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          proficiency: useProficiency ? proficiency : null,
          experience: experience.trim(),
          description: description.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Add failed');
      setSkills((prev) => [...prev, json.data]);
      setName('');
      setExperience('');
      setDescription('');
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(s: any) {
    setEditingId(s.id);
    setEdit({
      name: s.name,
      proficiency: typeof s.proficiency === 'number' ? s.proficiency : 80,
      experience: s.experience || '',
      description: s.description || '',
    });
  }

  async function saveEdit(s: any) {
    try {
      const res = await fetch(`/api/v1/users/me/skills/${encodeURIComponent(s.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: edit.name.trim(), proficiency: edit.proficiency, experience: edit.experience.trim(), description: edit.description.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setSkills((ls) => ls.map((x) => (x.id === s.id ? json.data : x)));
      setEditingId(null);
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function remove(s: any) {
    const prev = skills;
    setSkills((ls) => ls.filter((x) => x.id !== s.id));
    try {
      const res = await fetch(`/api/v1/users/me/skills/${encodeURIComponent(s.id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      onChanged?.();
    } catch {
      setSkills(prev);
    }
  }

  return (
    <div>
      {loading ? (
        <p className="text-[11px] text-slate-400">Loading skills…</p>
      ) : (
        <ul className="space-y-2">
          {skills.map((s: any) => (
            <li key={s.id} className="border border-slate-100 rounded-xl px-2.5 py-2 text-xs">
              {editingId === s.id ? (
                <div className="space-y-2">
                  <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={40} className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#2563EB]" />
                  <label className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="w-20">Proficiency</span>
                    <input type="range" min={0} max={100} value={edit.proficiency} onChange={(e) => setEdit({ ...edit, proficiency: Number(e.target.value) })} className="flex-1 accent-[#2563EB]" />
                    <span className="w-10 text-right tabular-nums font-bold">{edit.proficiency}%</span>
                  </label>
                  <div className="flex gap-2">
                    <input value={edit.experience} onChange={(e) => setEdit({ ...edit, experience: e.target.value })} placeholder="Experience" maxLength={60} className="flex-1 min-w-0 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] focus:outline-none focus:border-[#2563EB]" />
                    <button type="button" onClick={() => saveEdit(s)} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600" title="Save"><Check className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setEditingId(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" title="Cancel"><X className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{s.name}{s.legacy ? <span className="ml-1 font-normal text-slate-400">(basic)</span> : ''}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {typeof s.proficiency === 'number' ? `${s.proficiency}%` : 'No level set'}{s.experience ? ` · ${s.experience}` : ''}
                    </div>
                  </div>
                  <button type="button" onClick={() => startEdit(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => remove(s)} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Skill name" maxLength={40} className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          <button type="submit" disabled={saving || !name.trim()} className="inline-flex items-center gap-1 px-3 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-[11px] font-bold transition">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-slate-500">
          <input type="checkbox" checked={useProficiency} onChange={(e) => setUseProficiency(e.target.checked)} className="accent-[#2563EB]" />
          <span className="w-20">Proficiency</span>
          <input type="range" min={0} max={100} value={proficiency} disabled={!useProficiency} onChange={(e) => setProficiency(Number(e.target.value))} className="flex-1 accent-[#2563EB] disabled:opacity-40" />
          <span className="w-10 text-right tabular-nums font-bold">{useProficiency ? `${proficiency}%` : '—'}</span>
        </label>
        <div className="flex gap-2">
          <input value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Experience (e.g. 4 years)" maxLength={60} className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-[#2563EB]" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Note (optional)" maxLength={300} className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-[#2563EB]" />
        </div>
        {error && <p className="text-[11px] text-rose-600">{error}</p>}
      </form>
    </div>
  );
}

export function SkillsManagerModal({ onClose, onChanged }: { onClose: () => void; onChanged?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold">Manage Skills</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <SkillsManagerContent onChanged={onChanged} />
      </div>
    </div>
  );
}
