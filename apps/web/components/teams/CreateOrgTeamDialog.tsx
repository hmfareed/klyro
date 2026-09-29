'use client';

import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { TEAM_ICON_KEYS, TeamIcon, TEAM_COLORS } from './TeamIcon';

/**
 * §60 / §46 — create a team inside an organization. Posts to the canonical
 * organization-scoped route.
 */
export function CreateOrgTeamDialog({
  organizationId,
  onClose,
  onCreated,
}: {
  organizationId: string;
  onClose: () => void;
  onCreated?: (team: any) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(TEAM_COLORS[0]);
  const [icon, setIcon] = useState('code');
  const [visibility, setVisibility] = useState<'workspace' | 'private'>('workspace');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Create Team</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">You become the team owner.</p>
          </div>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Team name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Frontend"
              maxLength={80}
              autoFocus
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
            <span className="block text-[10px] font-normal text-slate-400">
              2–80 characters. Must be unique within this organization.
            </span>
          </label>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Frontend engineering and UI development"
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
              {TEAM_COLORS.map((c) => (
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
                {
                  v: 'workspace',
                  label: 'Organization',
                  hint: 'All organization members can discover this team.',
                },
                {
                  v: 'private',
                  label: 'Private',
                  hint: 'Only members and organization admins can see it.',
                },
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
                  name="org-team-visibility"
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
            disabled={saving || name.trim().length < 2}
            className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating…
              </>
            ) : (
              'Create Team'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
