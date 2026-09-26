'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const COLORS = ['#2563EB', '#7C3AED', '#059669', '#EA580C', '#DB2777', '#0891B2'];

export function CreateTeamModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (team: any) => void;
}) {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/workspaces');
        const json = await res.json();
        if (res.ok && json.data?.length > 0) {
          setWorkspaces(json.data);
          setWorkspaceId(json.data[0].id || json.data[0]._id);
        }
      } catch {
        // stays empty
      }
    }
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, name: name.trim(), description: description.trim(), color }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Create failed');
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
      <form onSubmit={create} className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Create Team</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        {workspaces.length === 0 ? (
          <p className="text-xs text-slate-500">You need a workspace first — create one from the workspace dashboard.</p>
        ) : (
          <>
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Workspace</span>
              <select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]">
                {workspaces.map((w: any) => (
                  <option key={w.id || w._id} value={w.id || w._id}>{w.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Team name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Engineering" maxLength={80} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
            </label>
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Description (optional)</span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={500} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
            </label>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-600">Color</span>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={c}
                    className={`w-7 h-7 rounded-full transition ${color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </>
        )}
        {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
        <button type="submit" disabled={saving || !workspaceId || name.trim().length < 2} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition">
          {saving ? 'Creating…' : 'Create Team'}
        </button>
      </form>
    </div>
  );
}
