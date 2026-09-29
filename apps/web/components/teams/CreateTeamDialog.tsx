'use client';

import React from 'react';
import { TEAM_ICON_KEYS, TeamIcon } from './TeamIcon';

/** §66 — the Klyro palette. No purple-heavy styling, no gradients. */
const COLORS = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#0891B2'];

export const TEAM_COLORS = COLORS;

export function CreateTeamDialog({
  workspaceId,
  onClose,
  onCreated,
}: {
  workspaceId: string;
  onClose: () => void;
  onCreated?: (team: any) => void;
}) {
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [color, setColor] = React.useState(COLORS[0]);
  const [icon, setIcon] = React.useState('code');
  const [visibility, setVisibility] = React.useState<'workspace' | 'private'>('workspace');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/v1/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: name.trim(),
          description: description.trim(),
          color,
          icon,
          visibility,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not create team');
      onCreated?.(json.data);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const canSubmit = name.trim().length >= 2 && !!workspaceId && !saving;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold">Create Team</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Organize people around the work they do.
            </p>
          </div>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Team name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Engineering"
              maxLength={80}
              autoFocus
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
            <span className="block text-[10px] font-normal text-slate-400">
              2–80 characters. Must be unique within this workspace.
            </span>
          </label>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Build and maintain Klyro's platform"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
            />
          </label>

          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Icon</span>
            <div className="flex flex-wrap gap-1.5">
              {TEAM_ICON_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setIcon(k)}
                  aria-label={k}
                  aria-pressed={icon === k}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition ${
                    icon === k
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-slate-200 text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <TeamIcon icon={k} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Color</span>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  aria-pressed={color === c}
                  className={`w-7 h-7 rounded-full transition ${color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-semibold text-slate-600">Visibility</legend>
            {(
              [
                { v: 'workspace', label: 'Workspace', hint: 'All workspace members can discover this team.' },
                { v: 'private', label: 'Private', hint: 'Only members and workspace admins can see it.' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.v}
                className={`flex items-start gap-2.5 border rounded-xl px-3 py-2.5 cursor-pointer transition ${
                  visibility === opt.v ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="team-visibility"
                  value={opt.v}
                  checked={visibility === opt.v}
                  onChange={() => setVisibility(opt.v)}
                  className="mt-0.5 accent-[#2563EB]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-700">{opt.label}</span>
                  <span className="block text-[10px] text-slate-400">{opt.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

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
            disabled={!canSubmit}
            className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition"
          >
            {saving ? 'Creating…' : 'Create Team'}
          </button>
        </div>
      </form>
    </div>
  );
}
