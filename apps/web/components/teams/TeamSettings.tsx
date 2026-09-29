'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal, ConfirmDialog } from './ConfirmDialog';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { TeamJoinLinkPanel } from './TeamJoinLinks';

/** §22 — transfer ownership. Requires password re-authentication. */
export function TransferOwnershipDialog({
  team,
  onClose,
  onTransferred,
}: {
  team: any;
  onClose: () => void;
  onTransferred?: () => void;
}) {
  const [members, setMembers] = useState<any[]>([]);
  const [newOwnerId, setNewOwnerId] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    fetch(`/api/v1/teams/${team.id}/members`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => setMembers((json.data || []).filter((m: any) => m.role !== 'owner')))
      .catch(() => setMembers([]));
  }, [team.id]);

  const target = members.find((m) => m.user?.id === newOwnerId);

  return (
    <>
      <Modal
        title="Transfer ownership"
        subtitle="The previous owner becomes an admin."
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={!newOwnerId || members.length === 0}
              className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              Continue
            </button>
          </>
        }
      >
        {members.length === 0 ? (
          <p className="text-xs text-slate-500">
            Invite another member first — ownership can only be transferred to an existing member.
          </p>
        ) : (
          <div className="space-y-1">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setNewOwnerId(m.user?.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition text-left ${
                  newOwnerId === m.user?.id
                    ? 'border-[#2563EB] bg-[#EFF6FF]'
                    : 'border-transparent hover:bg-slate-50'
                }`}
              >
                <KlyroAvatar user={m.user} size="sm" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold text-slate-800 truncate">{m.user?.name}</span>
                  <span className="block text-[10px] text-slate-400 capitalize">{m.role}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      {confirming && target && (
        <ConfirmDialog
          title={`Make ${target.user?.name} the owner?`}
          body={`They will become the owner of ${team.name}. You will become an admin. This requires your password.`}
          confirmLabel="Transfer ownership"
          passwordRequired
          onCancel={() => setConfirming(false)}
          onConfirm={async ({ password }) => {
            const res = await fetch(`/api/v1/teams/${team.id}/transfer-ownership`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ newOwnerId, password }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Could not transfer ownership');
            setConfirming(false);
            onTransferred?.();
            onClose();
          }}
        />
      )}
    </>
  );
}

/** §41/§42 — General settings for a team. */
export function TeamSettings({
  team,
  myRole,
  onChanged,
  onDeleted,
  onBack,
}: {
  team: any;
  myRole: string | null;
  onChanged?: () => void;
  onDeleted?: () => void;
  onBack?: () => void;
}) {
  const [name, setName] = useState(team.name || '');
  const [description, setDescription] = useState(team.description || '');
  const [color, setColor] = useState(team.color || '#2563EB');
  const [icon, setIcon] = useState(team.icon || 'code');
  const [visibility, setVisibility] = useState<'workspace' | 'private' | 'open' | 'invite_only'>(team.visibility || 'open');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [showTransfer, setShowTransfer] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const [autoAddMembersToProjects, setAutoAddMembersToProjects] = useState(false);

  useEffect(() => {
    setName(team.name || '');
    setDescription(team.description || '');
    setColor(team.color || '#2563EB');
    setIcon(team.icon || 'code');
    setVisibility(team.visibility || 'open');
    setAutoAddMembersToProjects(Boolean(team.autoAddMembersToProjects));
  }, [team]);

  const canEdit = myRole === 'owner' || myRole === 'admin';
  const isOwner = myRole === 'owner';
  const deletePhrase = `DELETE ${team.name || ''}`.trim().toUpperCase();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const res = await fetch(`/api/v1/teams/${team.id}`, {
        method: 'PATCH',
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
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not save');
      setSaved(true);
      onChanged?.();
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={save} className="bg-white border border-[#E5EAF2] rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">General</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Team settings, visibility and member project policies.</p>
        </div>

        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Team name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit}
            maxLength={80}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] disabled:bg-slate-50 disabled:text-slate-400"
          />
        </label>

        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!canEdit}
            rows={3}
            maxLength={500}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none disabled:bg-slate-50 disabled:text-slate-400"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Icon</span>
            <div className="flex flex-wrap gap-1">
              {['code', 'palette', 'layers', 'megaphone', 'shield', 'rocket', 'target', 'compass'].map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setIcon(k)}
                  className={`w-7 h-7 rounded-lg border text-[10px] font-bold uppercase transition disabled:opacity-40 ${
                    icon === k ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]' : 'border-slate-200 text-slate-400'
                  }`}
                >
                  {k[0]}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Color</span>
            <div className="flex flex-wrap gap-1.5">
              {['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#0891B2'].map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={`w-6 h-6 rounded-full transition disabled:opacity-40 ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-slate-600">Visibility</legend>
          {(
            [
              { v: 'open', label: 'Open', hint: 'Any organization member can discover and self-join this team.' },
              { v: 'invite_only', label: 'Invite-only', hint: 'Only team members and organization admins can see or add members.' },
            ] as const
          ).map((opt) => (
            <label
              key={opt.v}
              className={`flex items-start gap-2.5 border rounded-xl px-3 py-2.5 transition ${
                canEdit ? 'cursor-pointer' : 'opacity-60'
              } ${visibility === opt.v || (visibility === 'workspace' && opt.v === 'open') || (visibility === 'private' && opt.v === 'invite_only') ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-slate-200'}`}
            >
              <input
                type="radio"
                name="settings-visibility"
                checked={visibility === opt.v || (visibility === 'workspace' && opt.v === 'open') || (visibility === 'private' && opt.v === 'invite_only')}
                disabled={!canEdit}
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

        {/* Doc 23 §7: autoAddMembersToProjects toggle */}
        <label className={`flex items-start gap-3 p-3 border rounded-xl transition ${canEdit ? 'cursor-pointer hover:bg-slate-50' : 'opacity-60'} border-slate-200`}>
          <input
            type="checkbox"
            checked={autoAddMembersToProjects}
            disabled={!canEdit}
            onChange={(e) => setAutoAddMembersToProjects(e.target.checked)}
            className="mt-0.5 rounded accent-[#2563EB]"
          />
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-slate-800">
              Auto-add members to projects
            </span>
            <span className="block text-[10px] text-slate-400 mt-0.5">
              When enabled, adding someone to this team automatically adds them as a contributor to all projects owned by this team.
            </span>
          </div>
        </label>

        {error && (
          <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={!canEdit || saving}
            className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
          >
            {saving ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…
              </span>
            ) : (
              'Save changes'
            )}
          </button>
          {saved && <span className="text-[11px] font-semibold text-emerald-600">Saved</span>}
        </div>
      </form>

      {canEdit && (
        <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5 space-y-3">
          <TeamJoinLinkPanel teamId={team.id} teamName={team.name} />
        </section>
      )}

      {isOwner && (
        <section className="bg-white border border-rose-100 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Danger zone</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTransfer(true)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Transfer ownership
            </button>
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              className="px-3 py-2 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
            >
              Delete team
            </button>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Deleting a team removes its membership and team-specific configuration. Projects, tasks,
            meetings, files and roadmaps are independent entities and are not deleted.
          </p>
        </section>
      )}

      {showTransfer && (
        <TransferOwnershipDialog team={team} onClose={() => setShowTransfer(false)} onTransferred={onChanged} />
      )}

      {showDelete && (
        <ConfirmDialog
          title={`Delete ${team.name}?`}
          body="This removes the team, its memberships and its configuration. Projects, tasks, meetings, files and roadmaps are not deleted."
          confirmLabel="Delete team"
          confirmPhrase={deletePhrase}
          passwordRequired
          destructive
          onCancel={() => setShowDelete(false)}
          onConfirm={async ({ confirmation, password }) => {
            const res = await fetch(`/api/v1/teams/${team.id}`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ confirmation, password }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Could not delete team');
            setShowDelete(false);
            onDeleted?.();
            onBack?.();
          }}
        />
      )}
    </div>
  );
}
