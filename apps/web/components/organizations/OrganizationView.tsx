'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Loader2, Users, FolderKanban, MoreHorizontal, Check } from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { ConfirmDialog, Modal } from '@/components/teams/ConfirmDialog';

const ORG_ROLE_BADGE: Record<string, string> = {
  owner: 'bg-amber-50 text-amber-700 border-amber-100',
  admin: 'bg-blue-50 text-[#2563EB] border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
  guest: 'bg-slate-50 text-slate-400 border-slate-200',
};

type Tab = 'Overview' | 'Members' | 'Settings';

/** §2/§3 — organization profile, members and inherited policies (§59). */
export function OrganizationView({
  organizationId,
  onOpenTeam,
}: {
  organizationId: string;
  onOpenTeam?: (teamId: string) => void;
}) {
  const [org, setOrg] = useState<any | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('Overview');
  const [showTransfer, setShowTransfer] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [orgRes, memRes, teamRes] = await Promise.all([
        fetch(`/api/v1/organizations/${organizationId}`),
        fetch(`/api/v1/organizations/${organizationId}/members`),
        fetch(`/api/v1/organizations/${organizationId}/teams`),
      ]);
      if (!orgRes.ok) {
        const j = await orgRes.json().catch(() => ({}));
        setError(j.error || 'Could not load organization');
        setOrg(null);
        return;
      }
      setOrg((await orgRes.json()).data);
      if (memRes.ok) setMembers((await memRes.json()).data || []);
      if (teamRes.ok) setTeams(((await teamRes.json()).data || {}).data || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    setTab('Overview');
    refresh();
  }, [refresh]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (!org) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md text-center">
          <p className="text-sm font-bold text-slate-900">Organization not available</p>
          <p className="text-xs text-slate-500 mt-1">{error || 'You may not be a member of it.'}</p>
        </div>
      </div>
    );
  }

  const isOwner = org.myRole === 'owner';
  const canManage = isOwner || org.myRole === 'admin';

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <div className="px-8 pt-6 pb-0 border-b border-[#EDF1F7] bg-white">
        <div className="flex items-start gap-3">
          <span
            className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 overflow-hidden"
            style={{ backgroundColor: '#2563EB' }}
          >
            {org.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logoUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-5 h-5 text-white" />
            )}
          </span>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-slate-900 truncate">{org.name}</h1>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
              {org.description || 'No description yet.'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {members.length} {members.length === 1 ? 'member' : 'members'} · {teams.length}{' '}
              {teams.length === 1 ? 'team' : 'teams'}
              {org.myRole ? ` · you are ${org.myRole}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-1 overflow-x-auto">
          {(['Overview', 'Members', 'Settings'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              disabled={t === 'Settings' && !canManage}
              className={`px-3 py-2.5 rounded-lg text-xs font-bold border-b-2 transition disabled:opacity-40 ${
                tab === t
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        {tab === 'Overview' && (
          <div className="space-y-4 max-w-4xl">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="bg-white border border-[#E5EAF2] rounded-2xl p-4">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Users className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Members</span>
                </div>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">{members.length}</p>
              </div>
              <div className="bg-white border border-[#E5EAF2] rounded-2xl p-4">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <FolderKanban className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Teams</span>
                </div>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">{teams.length}</p>
              </div>
            </div>

            <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5">
              <h3 className="text-xs font-bold text-slate-900 mb-3">Teams</h3>
              {teams.length === 0 ? (
                <p className="text-[11px] text-slate-400">No teams in this organization yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {teams.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => onOpenTeam?.(t.id)}
                        className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-50 transition text-left"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                          style={{ backgroundColor: t.color || '#2563EB' }}
                        >
                          {(t.name || 'T').slice(0, 1).toUpperCase()}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-semibold text-slate-800 truncate">
                            {t.name}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {t.counters?.members ?? 0} members · {t.counters?.projects ?? 0} projects
                          </span>
                        </span>
                        {t.visibility === 'private' && (
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
                            Private
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {tab === 'Members' && (
          <div className="max-w-3xl">
            <ul className="bg-white border border-[#E5EAF2] rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
              {members.map((m) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  viewerRole={org.myRole}
                  organizationId={organizationId}
                  onChanged={refresh}
                />
              ))}
            </ul>
          </div>
        )}

        {tab === 'Settings' && (
          <OrganizationSettings
            org={org}
            onSaved={(next) => setOrg(next)}
            onTransfer={() => setShowTransfer(true)}
            onDelete={() => setShowDelete(true)}
          />
        )}
      </div>

      {showTransfer && (
        <TransferOwnershipDialog org={org} members={members} onClose={() => setShowTransfer(false)} onDone={refresh} />
      )}
      {showDelete && (
        <ConfirmDialog
          title={`Delete ${org.name}?`}
          body="This removes the organization and its teams. People are not deleted, and their personal workspaces are untouched."
          confirmLabel="Delete organization"
          confirmPhrase={`DELETE ${org.name}`.toUpperCase()}
          passwordRequired
          destructive
          onCancel={() => setShowDelete(false)}
          onConfirm={async ({ confirmation, password }) => {
            const res = await fetch(`/api/v1/organizations/${organizationId}`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ confirmation, password }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Could not delete organization');
          }}
        />
      )}
    </div>
  );
}

function MemberRow({
  member,
  viewerRole,
  organizationId,
  onChanged,
}: {
  member: any;
  viewerRole: string | null;
  organizationId: string;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const canManage = viewerRole === 'owner' || viewerRole === 'admin';
  const isOwner = member.role === 'owner';
  // §3 — an admin cannot change or remove another admin.
  const locked = !canManage || isOwner || (viewerRole === 'admin' && member.role === 'admin');

  async function changeRole(role: 'admin' | 'member' | 'guest') {
    setBusy(true);
    setOpen(false);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${member.user?.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not change role');
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="px-4 py-3 flex items-center gap-3 hover:bg-slate-50/60 transition">
      <KlyroAvatar user={member.user} size="sm" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-slate-800 truncate">{member.user?.name || 'Unknown'}</p>
        <p className="text-[10px] text-slate-400 truncate">@{member.user?.username}</p>
      </div>
      <span
        className={`inline-block text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${ORG_ROLE_BADGE[member.role] || ORG_ROLE_BADGE.member}`}
      >
        {member.role}
      </span>
      {canManage && !isOwner && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            disabled={locked || busy}
            aria-label="Member actions"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 disabled:opacity-30"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {open && (
            <div className="absolute right-0 z-20 mt-1 w-52 bg-white border border-[#E5EAF2] rounded-xl shadow-lg py-1">
              {(['admin', 'member', 'guest'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={locked || member.role === r}
                  onClick={() => changeRole(r)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition text-left capitalize"
                >
                  <span className="flex-1">{r}</span>
                  {member.role === r && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                </button>
              ))}
              <div className="my-1 border-t border-[#EDF1F7]" />
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  setOpen(false);
                  setConfirmRemove(true);
                }}
                className="w-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition text-left"
              >
                Remove from organization
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p className="text-[10px] text-rose-600">{error}</p>}

      {confirmRemove && (
        <ConfirmDialog
          title={`Remove ${member.user?.name} from ${''}this organization?`}
          body="Their account, personal workspace, projects, tasks and comments are not deleted. Their team memberships in this organization are removed."
          confirmLabel="Remove"
          destructive
          onCancel={() => setConfirmRemove(false)}
          onConfirm={async () => {
            const res = await fetch(`/api/v1/organizations/${organizationId}/members/${member.user?.id}`, {
              method: 'DELETE',
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Could not remove member');
            setConfirmRemove(false);
            onChanged();
          }}
        />
      )}
    </li>
  );
}

/** §59 — organization profile and the policies teams inherit. */
function OrganizationSettings({
  org,
  onSaved,
  onTransfer,
  onDelete,
}: {
  org: any;
  onSaved: (org: any) => void;
  onTransfer: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(org.name || '');
  const [description, setDescription] = useState(org.description || '');
  const [settings, setSettings] = useState<any>({
    onlyAdminsCreateTeams: false,
    allowMemberJoinRequests: true,
    guestsCanJoinTeams: false,
    allowExternalInvitations: true,
    defaultTeamVisibility: 'workspace',
    ...(org.settings || {}),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const isOwner = org.myRole === 'owner';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const res = await fetch(`/api/v1/organizations/${org.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim(), settings }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not save');
      onSaved(json.data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const toggles = [
    { key: 'onlyAdminsCreateTeams', label: 'Only admins can create teams', hint: 'Members cannot create arbitrary teams.' },
    { key: 'allowMemberJoinRequests', label: 'Allow team join requests', hint: 'People can request to join via a team link.' },
    { key: 'guestsCanJoinTeams', label: 'Guests can join teams', hint: 'Otherwise guests are organization-only.' },
    { key: 'allowExternalInvitations', label: 'Allow external invitations', hint: 'Invite people who are not members yet.' },
  ];

  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">General</h3>
        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Default team visibility</span>
          <select
            value={settings.defaultTeamVisibility}
            onChange={(e) => setSettings({ ...settings, defaultTeamVisibility: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
          >
            <option value="workspace">Organization — all members can discover</option>
            <option value="private">Private — members and admins only</option>
          </select>
        </label>
      </section>

      <section className="bg-white border border-[#E5EAF2] rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Policies</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Teams inherit these settings.</p>
        </div>
        {toggles.map((t) => (
          <label key={t.key} className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings[t.key])}
              onChange={(e) => setSettings({ ...settings, [t.key]: e.target.checked })}
              className="mt-0.5 accent-[#2563EB]"
            />
            <span>
              <span className="block text-xs font-semibold text-slate-700">{t.label}</span>
              <span className="block text-[10px] text-slate-400">{t.hint}</span>
            </span>
          </label>
        ))}
      </section>

      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || name.trim().length < 2}
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {saved && <span className="text-[11px] font-semibold text-emerald-600">Saved</span>}
      </div>

      {isOwner && (
        <section className="bg-white border border-rose-100 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Danger zone</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onTransfer}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Transfer ownership
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="px-3 py-2 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
            >
              Delete organization
            </button>
          </div>
        </section>
      )}
    </form>
  );
}

function TransferOwnershipDialog({
  org,
  members,
  onClose,
  onDone,
}: {
  org: any;
  members: any[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [newOwnerId, setNewOwnerId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const candidates = members.filter((m) => m.role !== 'owner' && m.user?.id);

  return (
    <>
      <Modal
        title="Transfer organization ownership"
        subtitle="You become an admin."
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
              disabled={!newOwnerId}
              className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              Continue
            </button>
          </>
        }
      >
        {candidates.length === 0 ? (
          <p className="text-xs text-slate-500">Add another member first.</p>
        ) : (
          <div className="space-y-1">
            {candidates.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setNewOwnerId(m.user.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition text-left ${
                  newOwnerId === m.user.id ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-transparent hover:bg-slate-50'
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

      {confirming && (
        <ConfirmDialog
          title={`Make ${candidates.find((c) => c.user?.id === newOwnerId)?.user?.name} the owner?`}
          body={`They will become the owner of ${org.name}. You will become an admin.`}
          confirmLabel="Transfer ownership"
          passwordRequired
          onCancel={() => setConfirming(false)}
          onConfirm={async ({ password }) => {
            const res = await fetch(`/api/v1/organizations/${org.id}/transfer-ownership`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ newOwnerId, password }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Could not transfer ownership');
            setConfirming(false);
            onDone();
            onClose();
          }}
        />
      )}
    </>
  );
}
