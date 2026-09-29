'use client';

import React, { useState } from 'react';
import { X, Loader2, Code2, Cpu, Palette, TestTube, Rocket, ClipboardList, Check } from 'lucide-react';
import { TEAM_ICON_KEYS, TeamIcon, TEAM_COLORS } from './TeamIcon';

const TEAM_TEMPLATES = [
  { name: 'Frontend', icon: 'code', color: '#2563EB', desc: 'UI components, client-side web and mobile apps' },
  { name: 'Backend', icon: 'layers', color: '#6366F1', desc: 'Server architecture, APIs, data pipeline & storage' },
  { name: 'Design', icon: 'palette', color: '#A855F7', desc: 'Product design, design system, UI/UX research' },
  { name: 'QA', icon: 'target', color: '#10B981', desc: 'Quality assurance, test automation and release auditing' },
  { name: 'DevOps', icon: 'rocket', color: '#F97316', desc: 'Infrastructure, deployment pipelines and reliability' },
  { name: 'Product', icon: 'compass', color: '#F59E0B', desc: 'Roadmaps, feature specs and product discovery' },
];

/**
 * Doc 23 §6 & §7: Create a team inside an organization.
 * Templates prefill name, icon, color, description.
 * Supports 'open' and 'invite_only' visibility and autoAddMembersToProjects.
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
  const [visibility, setVisibility] = useState<'open' | 'invite_only'>('open');
  const [autoAddMembersToProjects, setAutoAddMembersToProjects] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const applyTemplate = (t: typeof TEAM_TEMPLATES[0]) => {
    setName(t.name);
    setDescription(t.desc);
    setColor(t.color);
    setIcon(t.icon);
  };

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
          autoAddMembersToProjects,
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
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Create Team</h3>
              <p className="text-xs text-slate-400 mt-0.5">Organize members and projects under this team.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick-start templates */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Start from a template
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TEAM_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.name}
                  type="button"
                  onClick={() => applyTemplate(tmpl)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ${
                    name.toLowerCase() === tmpl.name.toLowerCase()
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tmpl.color }}
                  />
                  <span>{tmpl.name}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs font-semibold text-slate-700 space-y-1">
            <span>Team name *</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Frontend"
              maxLength={80}
              autoFocus
              required
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700 space-y-1">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="What does this team own or focus on?"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Icon</span>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_ICON_KEYS.slice(0, 8).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setIcon(k)}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition ${
                      icon === k
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                        : 'border-slate-200 text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <TeamIcon icon={k} className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700">Color</span>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full transition ${
                      color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-semibold text-slate-700">Visibility</legend>
            {[
              {
                v: 'open',
                label: 'Open',
                hint: 'Any member of this organization can discover and join.',
              },
              {
                v: 'invite_only',
                label: 'Invite-only',
                hint: 'Members must be invited or approved by a team lead.',
              },
            ].map((opt) => (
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
                  onChange={() => setVisibility(opt.v as any)}
                  className="mt-0.5 accent-[#2563EB]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-800">{opt.label}</span>
                  <span className="block text-[10px] text-slate-400">{opt.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {/* Doc 23 §7: autoAddMembersToProjects toggle */}
          <label className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition">
            <input
              type="checkbox"
              checked={autoAddMembersToProjects}
              onChange={(e) => setAutoAddMembersToProjects(e.target.checked)}
              className="mt-0.5 rounded accent-[#2563EB]"
            />
            <div className="min-w-0">
              <span className="block text-xs font-semibold text-slate-800">
                Auto-add members to projects
              </span>
              <span className="block text-[10px] text-slate-400 mt-0.5">
                When enabled, adding a person to this team automatically adds them as a contributor to all projects owned by this team.
              </span>
            </div>
          </label>

          {error && (
            <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex gap-2 px-6 pb-6 border-t border-slate-100 pt-4">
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
