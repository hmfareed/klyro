'use client';

import React, { useEffect, useState } from 'react';
import { Github, Linkedin, Twitter, Dribbble, Palette, Globe, Link2, Plus, Trash2, Eye, EyeOff, Pencil, X, Check } from 'lucide-react';

export const PLATFORMS = [
  { id: 'github', label: 'GitHub' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'x', label: 'X' },
  { id: 'dribbble', label: 'Dribbble' },
  { id: 'behance', label: 'Behance' },
  { id: 'website', label: 'Website' },
  { id: 'other', label: 'Other' },
] as const;

export function PlatformIcon({ platform, className = 'w-4 h-4' }: { platform: string; className?: string }) {
  switch (platform) {
    case 'github':
      return <Github className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'x':
      return <Twitter className={className} />;
    case 'dribbble':
      return <Dribbble className={className} />;
    case 'behance':
      return <Palette className={className} />;
    case 'website':
      return <Globe className={className} />;
    default:
      return <Link2 className={className} />;
  }
}

/** Header icon row — renders only real links, never placeholders. */
export function SocialIconRow({ links }: { links: any[] }) {
  if (!links || links.length === 0) return null;
  return (
    <div className="flex items-center gap-2 mt-3">
      {links.map((l: any) => (
        <a
          key={l.id}
          href={l.url}
          target="_blank"
          rel="noreferrer"
          title={`${l.platform}${l.label ? ` — ${l.label}` : ''}`}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-500 hover:text-[#2563EB] flex items-center justify-center transition"
        >
          <PlatformIcon platform={l.platform} />
        </a>
      ))}
    </div>
  );
}

/** Self management: add / edit / hide / delete social links (§8). */
export function SocialLinksManager({ onChanged }: { onChanged?: () => void }) {
  const [links, setLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState('github');
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editLabel, setEditLabel] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/social-links');
      const json = await res.json();
      if (res.ok) setLinks(json.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/users/me/social-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, url: url.trim(), label: label.trim(), isVisible: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Add failed');
      setLinks((prev) => [...prev, json.data]);
      setUrl('');
      setLabel('');
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisibility(link: any) {
    const prev = links;
    setLinks((ls) => ls.map((l) => (l.id === link.id ? { ...l, isVisible: !l.isVisible } : l)));
    try {
      const res = await fetch(`/api/v1/users/me/social-links/${link.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVisible: !link.isVisible }),
      });
      if (!res.ok) throw new Error('Update failed');
      onChanged?.();
    } catch {
      setLinks(prev);
    }
  }

  async function remove(link: any) {
    const prev = links;
    setLinks((ls) => ls.filter((l) => l.id !== link.id));
    try {
      const res = await fetch(`/api/v1/users/me/social-links/${link.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      onChanged?.();
    } catch {
      setLinks(prev);
    }
  }

  async function setVisibility(link: any, visibility: string) {
    const prev = links;
    setLinks((ls) => ls.map((l) => (l.id === link.id ? { ...l, visibility, isVisible: visibility !== 'only-me' } : l)));
    try {
      const res = await fetch(`/api/v1/users/me/social-links/${link.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed');
      setLinks((ls) => ls.map((l) => (l.id === link.id ? json.data : l)));
      onChanged?.();
    } catch {
      setLinks(prev);
    }
  }

  async function saveEdit(link: any) {
    try {
      const res = await fetch(`/api/v1/users/me/social-links/${link.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: editUrl.trim(), label: editLabel.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Save failed');
      setLinks((ls) => ls.map((l) => (l.id === link.id ? json.data : l)));
      setEditingId(null);
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div>
      {loading ? (
        <p className="text-[11px] text-slate-400">Loading links…</p>
      ) : links.length === 0 ? (
        <p className="text-[11px] text-slate-400">No social links yet. Add your GitHub, LinkedIn, X, Dribbble, Behance or website below.</p>
      ) : (
        <ul className="space-y-2">
          {links.map((l: any) => (
            <li key={l.id} className="flex items-center gap-2 text-xs border border-slate-100 rounded-xl px-2.5 py-2">
              <span className="text-slate-400"><PlatformIcon platform={l.platform} /></span>
              <div className="flex-1 min-w-0">
                {editingId === l.id ? (
                  <div className="space-y-1.5">
                    <input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} className="w-full border border-slate-200 rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:border-[#2563EB]" />
                    <input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} placeholder="Label (optional)" className="w-full border border-slate-200 rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:border-[#2563EB]" />
                  </div>
                ) : (
                  <>
                    <div className="font-semibold capitalize truncate">{l.platform}{l.label ? <span className="font-normal text-slate-400"> · {l.label}</span> : null}</div>
                    <div className="text-[11px] text-slate-400 truncate">{l.url}</div>
                  </>
                )}
              </div>
              {editingId === l.id ? (
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => saveEdit(l)} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600" title="Save"><Check className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setEditingId(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" title="Cancel"><X className="w-3.5 h-3.5" /></button>
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <select
                    value={l.visibility || (l.isVisible === false ? 'only-me' : 'everyone')}
                    onChange={(e) => setVisibility(l, e.target.value)}
                    title="Who can see this link"
                    className="border border-slate-200 rounded-lg px-1 py-1 text-[10px] font-semibold text-slate-500 focus:outline-none focus:border-[#2563EB] bg-white"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="workspace">Workspace</option>
                    <option value="team">Team</option>
                    <option value="only-me">Only me</option>
                  </select>
                  <button type="button" onClick={() => toggleVisibility(l)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" title={l.isVisible ? 'Hide from profile' : 'Show on profile'}>
                    {l.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button type="button" onClick={() => { setEditingId(l.id); setEditUrl(l.url); setEditLabel(l.label || ''); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => remove(l)} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        <div className="flex gap-2">
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="border border-slate-200 rounded-xl px-2 py-2 text-[11px] font-semibold focus:outline-none focus:border-[#2563EB]">
            {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-[#2563EB]" />
        </div>
        <div className="flex gap-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional)" maxLength={80} className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-[11px] focus:outline-none focus:border-[#2563EB]" />
          <button type="submit" disabled={saving || !url.trim()} className="inline-flex items-center gap-1 px-3 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-[11px] font-bold transition">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
        {error && <p className="text-[11px] text-rose-600">{error}</p>}
      </form>
    </div>
  );
}
