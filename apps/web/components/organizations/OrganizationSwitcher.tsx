'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Check, ChevronDown, Loader2, Users } from 'lucide-react';

/**
 * §62 — the organization switcher. A Workspace stays the personal space;
 * an Organization is the company, and is the top-level access boundary.
 */
export function OrganizationSwitcher({
  selectedId,
  onSelect,
  onCreateRequested,
}: {
  selectedId: string | null;
  onSelect: (organizationId: string | null) => void;
  onCreateRequested: () => void;
}) {
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/organizations');
      const json = await res.json();
      if (res.ok) setOrganizations(json.data || []);
    } catch {
      // switcher is progressive enhancement
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the selection valid as the membership list changes.
  useEffect(() => {
    if (loading) return;
    if (selectedId && !organizations.some((o) => o.id === selectedId)) {
      onSelect(organizations[0]?.id ?? null);
    }
  }, [loading, organizations, selectedId, onSelect]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (!t.closest?.('[data-org-switcher]')) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const selected = organizations.find((o) => o.id === selectedId) || null;

  return (
    <div className="relative" data-org-switcher>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition text-left"
      >
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden"
          style={{ backgroundColor: selected ? '#2563EB' : '#E2E8F0' }}
        >
          {selected?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selected.logoUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Building2 className={`w-4 h-4 ${selected ? 'text-white' : 'text-slate-400'}`} />
          )}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Organization
          </span>
          <span className="block text-[13px] font-bold text-slate-800 truncate">
            {loading ? 'Loading…' : selected ? selected.name : 'None selected'}
          </span>
        </span>
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin flex-shrink-0" />
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {open && !loading && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-[#E5EAF2] rounded-xl shadow-xl py-1 max-h-72 overflow-y-auto">
          {organizations.length === 0 ? (
            <p className="px-3 py-3 text-[11px] text-slate-400">
              You are not part of an organization yet.
            </p>
          ) : (
            organizations.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  onSelect(o.id);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 transition text-left"
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-[10px] font-bold"
                  style={{ backgroundColor: o.logoUrl ? '#2563EB' : '#2563EB' }}
                >
                  {(o.name || 'O').slice(0, 1).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-slate-800 truncate">{o.name}</span>
                  <span className="block text-[10px] text-slate-400">
                    {o.counters?.members ?? 0} members · {o.counters?.teams ?? 0} teams
                    {o.myRole ? ` · ${o.myRole}` : ''}
                  </span>
                </span>
                {o.id === selectedId && <Check className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />}
              </button>
            ))
          )}
          <div className="my-1 border-t border-[#EDF1F7]" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onCreateRequested();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] transition text-left"
          >
            <Plus className="w-3.5 h-3.5" /> Create organization
          </button>
        </div>
      )}
    </div>
  );
}

/** §2/§60 — create an organization. */
export function CreateOrganizationDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (organization: any) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not create organization');
      onCreated?.(json.data);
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
        onSubmit={submit}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Create organization</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              An organization is your company. Teams, projects and people live inside it.
            </p>
          </div>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Klyro Inc."
              maxLength={80}
              autoFocus
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
            <span className="block text-[10px] font-normal text-slate-400">
              You become the organization owner.
            </span>
          </label>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="What does this organization do?"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
            />
          </label>

          {error && (
            <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex gap-2 px-6 pb-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || name.trim().length < 2}
            className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
          >
            {saving ? 'Creating…' : 'Create organization'}
          </button>
        </div>
      </form>
    </div>
  );
}
