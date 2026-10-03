'use client';

import React, { useState } from 'react';
import { X, Loader2, Plus, Mail, User, Check, Users2 } from 'lucide-react';
import { TEAM_ICON_KEYS, TeamIcon, TEAM_COLORS } from '@/components/teams/TeamIcon';

const SUBTEAM_TEMPLATES = [
  { name: 'Frontend', icon: 'code', color: '#2563EB', desc: 'UI components, client apps and user experience' },
  { name: 'Backend', icon: 'layers', color: '#6366F1', desc: 'Server architecture, APIs, data pipelines & services' },
  { name: 'Design', icon: 'palette', color: '#A855F7', desc: 'Design system, visual UX and interface designs' },
  { name: 'QA & Testing', icon: 'target', color: '#10B981', desc: 'Test automation, quality assurance and verification' },
  { name: 'DevOps', icon: 'rocket', color: '#F97316', desc: 'CI/CD pipelines, cloud infrastructure and deployment' },
  { name: 'Mobile', icon: 'compass', color: '#EC4899', desc: 'iOS and Android client applications' },
];

export function CreateSubTeamDialog({
  spaceId,
  spaceName,
  onClose,
  onCreated,
}: {
  spaceId: string;
  spaceName?: string;
  onClose: () => void;
  onCreated?: (team: any) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(TEAM_COLORS[0]);
  const [icon, setIcon] = useState('code');
  const [inviteInput, setInviteInput] = useState('');
  const [inviteChips, setInviteChips] = useState<string[]>([]);
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const applyTemplate = (tmpl: (typeof SUBTEAM_TEMPLATES)[0]) => {
    setName(tmpl.name);
    setDescription(tmpl.desc);
    setColor(tmpl.color);
    setIcon(tmpl.icon);
  };

  const addChip = (value: string) => {
    const trimmed = value.trim().replace(/^,/, '').replace(/,$/, '').trim();
    if (!trimmed) return;
    if (!inviteChips.includes(trimmed)) {
      setInviteChips((prev) => [...prev, trimmed]);
    }
    setInviteInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addChip(inviteInput);
    } else if (e.key === 'Backspace' && !inviteInput && inviteChips.length > 0) {
      setInviteChips((prev) => prev.slice(0, -1));
    }
  };

  const removeChip = (index: number) => {
    setInviteChips((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError('Please provide a team name');
      return;
    }

    // Add any remaining text in inviteInput
    let finalInvites = [...inviteChips];
    if (inviteInput.trim()) {
      const remaining = inviteInput.trim();
      if (!finalInvites.includes(remaining)) {
        finalInvites.push(remaining);
      }
    }

    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/v1/projects/${spaceId}/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          color,
          icon,
          invites: finalInvites,
          inviteRole,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Failed to create sub-team');
      }

      onCreated?.(json.data);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users2 className="w-5 h-5 text-[#0C66E4]" />
              Create Sub-Team
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Organize members under {spaceName || 'this space'} (e.g. Frontend, Backend).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Quick Templates */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              Suggested Sub-Teams
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUBTEAM_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.name}
                  type="button"
                  onClick={() => applyTemplate(tmpl)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ${
                    name.toLowerCase() === tmpl.name.toLowerCase()
                      ? 'border-[#0C66E4] bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4]'
                      : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900'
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

          {/* Team Name */}
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
            <span>Sub-team Name *</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Frontend Team"
              maxLength={80}
              required
              className="w-full border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0C66E4] dark:bg-zinc-800 dark:text-white"
            />
          </label>

          {/* Description */}
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 space-y-1">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="What does this sub-team work on?"
              className="w-full border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0C66E4] dark:bg-zinc-800 dark:text-white resize-none"
            />
          </label>

          {/* Color & Icon Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Icon</span>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_ICON_KEYS.slice(0, 8).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setIcon(k)}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition ${
                      icon === k
                        ? 'border-[#0C66E4] bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4]'
                        : 'border-slate-200 dark:border-zinc-800 text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <TeamIcon icon={k} className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Color</span>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="w-7 h-7 rounded-lg border border-slate-200 dark:border-zinc-800 flex items-center justify-center relative transition hover:scale-105"
                    style={{ backgroundColor: c }}
                  >
                    {color === c && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Invite Members: Email or Username */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Invite Members
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">Role:</span>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
                  className="text-xs border border-slate-200 dark:border-zinc-800 rounded-lg px-2 py-0.5 dark:bg-zinc-800 dark:text-white focus:outline-none focus:border-[#0C66E4]"
                >
                  <option value="member">Member</option>
                  <option value="admin">Team Lead (Admin)</option>
                </select>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-zinc-800 rounded-xl p-2 min-h-[70px] flex flex-wrap items-center gap-1.5 focus-within:border-[#0C66E4] dark:bg-zinc-800">
              {inviteChips.map((chip, idx) => {
                const isMail = chip.includes('@') && chip.includes('.');
                return (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200"
                  >
                    {isMail ? <Mail className="w-3 h-3 text-slate-400" /> : <User className="w-3 h-3 text-slate-400" />}
                    <span>{chip}</span>
                    <button
                      type="button"
                      onClick={() => removeChip(idx)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
              <input
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => addChip(inviteInput)}
                placeholder={
                  inviteChips.length === 0
                    ? 'Enter email addresses or @usernames, separated by comma'
                    : 'Add more...'
                }
                className="flex-1 min-w-[180px] text-xs font-medium outline-none bg-transparent dark:text-white placeholder:text-slate-400"
              />
            </div>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500">
              Invitees will receive an invitation to accept before joining this team.
            </p>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Create Sub-Team
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
