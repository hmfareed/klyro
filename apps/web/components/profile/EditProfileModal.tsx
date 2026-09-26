'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';

export function EditProfileModal({
  profile,
  onClose,
  onSaved,
}: {
  profile: any;
  onClose: () => void;
  onSaved: (p: any) => void;
}) {
  const [form, setForm] = useState({
    name: profile.name || '',
    headline: profile.headline || '',
    jobTitle: profile.jobTitle || '',
    company: profile.company || '',
    bio: profile.bio || '',
    location: profile.location || '',
    timezone: profile.timezone || '',
    website: profile.website || '',
    avatarUrl: profile.avatarUrl || '',
    coverImageUrl: profile.coverImageUrl || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Save failed');
      onSaved(json.data);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <form
        onSubmit={save}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Edit Profile</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        {error && <div className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Display Name</span>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Headline</span>
            <input value={form.headline} onChange={(e) => set('headline', e.target.value)} placeholder="e.g. Product Designer" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Job Title</span>
            <input value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Company</span>
            <input value={form.company} onChange={(e) => set('company', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1 sm:col-span-2">
            <span>Bio</span>
            <textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} rows={3} maxLength={500} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Location</span>
            <input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Lagos, Nigeria" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Timezone</span>
            <input value={form.timezone} onChange={(e) => set('timezone', e.target.value)} placeholder="GMT +1" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Website</span>
            <input value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://…" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1">
            <span>Avatar URL</span>
            <input value={form.avatarUrl} onChange={(e) => set('avatarUrl', e.target.value)} placeholder="https://…" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
          <label className="text-xs font-semibold text-slate-600 space-y-1 sm:col-span-2">
            <span>Cover Image URL</span>
            <input value={form.coverImageUrl} onChange={(e) => set('coverImageUrl', e.target.value)} placeholder="https://…" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
