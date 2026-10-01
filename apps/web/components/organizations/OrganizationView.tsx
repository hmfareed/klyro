'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Loader2,
  Users,
  FolderKanban,
  MoreHorizontal,
  Check,
  Plus,
  Mail,
  Link as LinkIcon,
  Search,
  UserPlus,
  Copy,
  AlertTriangle,
  Layers,
  ArrowRight,
  Shield,
} from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { ConfirmDialog, Modal } from '@/components/teams/ConfirmDialog';
import { CreateOrgTeamDialog } from '@/components/teams/CreateOrgTeamDialog';
import { AdminPanelView } from './AdminPanelView';
import { MemberProfilePanel } from './MemberProfilePanel';
import { WorkloadPanel } from './WorkloadPanel';
import { SkeletonList } from '@/components/ui/Skeleton';
import { canOrg } from '@/lib/org-permissions';

const ORG_ROLE_BADGE: Record<string, string> = {
  owner: 'bg-amber-50 text-amber-700 border-amber-100',
  admin: 'bg-blue-50 text-primary border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
  guest: 'bg-slate-50 text-slate-400 border-slate-200',
};

type Tab = 'Overview' | 'Members' | 'Teams' | 'Invitations' | 'Workload' | 'Settings';

/**
 * Doc 23 §8, §9, §11: Organization profile, members management, team placement, and settings.
 */
const ORG_TABS: Tab[] = ['Overview', 'Members', 'Teams', 'Invitations', 'Workload', 'Settings'];

export function OrganizationView({
  organizationId,
  onOpenTeam,
  initialTab,
  onTabChange,
  currentUserId,
}: {
  organizationId: string;
  onOpenTeam?: (teamId: string) => void;
  /** Deep link (?otab=). Applied on mount and when organizationId changes. */
  initialTab?: string;
  onTabChange?: (tab: Tab) => void;
  currentUserId?: string | null;
}) {
  const [org, setOrg] = useState<any | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTabState] = useState<Tab>(() =>
    initialTab && (ORG_TABS as string[]).includes(initialTab) ? (initialTab as Tab) : 'Overview'
  );
  const setTab = useCallback(
    (t: Tab) => {
      setTabState(t);
      onTabChange?.(t);
    },
    [onTabChange]
  );

  // Re-apply the deep-linked tab when the viewed organization changes.
  useEffect(() => {
    if (initialTab && (ORG_TABS as string[]).includes(initialTab)) {
      setTabState(initialTab as Tab);
    }
  }, [organizationId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Modals state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [showBulkAssign, setShowBulkAssign] = useState(false);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [orgRes, memRes, teamRes, invRes] = await Promise.all([
        fetch(`/api/v1/organizations/${organizationId}`),
        fetch(`/api/v1/organizations/${organizationId}/members`),
        fetch(`/api/v1/organizations/${organizationId}/teams`),
        fetch(`/api/v1/organizations/${organizationId}/invitations`),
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
      if (invRes && invRes.ok) setInvitations((await invRes.json()).data || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggleSelectMember = (userId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const toggleSelectAllMembers = () => {
    if (selectedMemberIds.length === members.length) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(members.map((m) => m.user?.id || m.userId).filter(Boolean));
    }
  };

  if (loading) {
    // Global shell: skeleton rows, not a blocking spinner.
    return (
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="px-8 pt-6 pb-0 border-b border-line-soft bg-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 animate-pulse shrink-0" />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
              <div className="h-2.5 w-64 rounded bg-slate-100 animate-pulse" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1">
            {['Overview', 'Members', 'Teams', 'Invitations'].map((t) => (
              <div key={t} className="px-3 py-2.5">
                <div className="h-3 w-16 rounded bg-slate-100 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-4xl" role="status" aria-label="Loading organization">
            <SkeletonList rows={6} />
          </div>
        </div>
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

  // Central registry (RBAC matrix): every control below hides/disables from
  // org.permissions. Mutations re-check server-side; 404 masks unknown resources.
  const canInvite = canOrg(org, 'member.invite');
  const canChangeRole = canOrg(org, 'member.changeRole');
  const canRemoveMember = canOrg(org, 'member.remove');
  const canCreateTeam = canOrg(org, 'team.create');
  const canManageTeams = canOrg(org, 'team.manage');
  const canAdminister = canOrg(org, 'org.update');
  const showHeaderActions = canAdminister || canInvite;
  // people.md: workload visible to leads and admins. Lead identity is read
  // defensively from the team payload (leadIds / lead / ownerId variants).
  const isTeamLead = (teams || []).some((t: any) => {
    if (!currentUserId) return false;
    const ids: string[] = [
      ...((t.leadIds || []) as any[]).map((v: any) => v?.toString?.() ?? String(v ?? '')),
      t.lead?.id || t.lead?._id,
      t.leadId,
      t.ownerId,
    ]
      .filter(Boolean)
      .map((v: any) => v?.toString?.() ?? String(v));
    return ids.includes(currentUserId);
  });
  const canViewWorkload = canAdminister || isTeamLead;
  // people.md status semantics: pending invites are NOT members.
  const pendingInvites = invitations.filter((i: any) => i.status === 'pending' || !i.status);

  if (showAdminPanel) {
    return (
      <AdminPanelView
        organizationId={organizationId}
        onBack={() => setShowAdminPanel(false)}
      />
    );
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Organization Header */}
      <div className="px-8 pt-6 pb-0 border-b border-line-soft bg-white">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 overflow-hidden text-white font-bold text-base"
              style={{ backgroundColor: '#2563EB' }}
            >
              {org.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                (org.name || 'O').slice(0, 1).toUpperCase()
              )}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 truncate">{org.name}</h1>
                {org.slug && (
                  <span className="text-[11px] font-mono text-slate-400 bg-slate-100 rounded-md px-2 py-0.5">
                    /o/{org.slug}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                {org.description || 'Company organization workspace.'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {members.length} {members.length === 1 ? 'member' : 'members'} · {teams.length}{' '}
                {teams.length === 1 ? 'team' : 'teams'}
                {org.myRole ? ` · you are ${org.myRole}` : ''}
              </p>
            </div>
          </div>

          {showHeaderActions && (
            <div className="flex items-center gap-2">
              {canAdminister && (
                <button
                  type="button"
                  onClick={() => setShowAdminPanel(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>Admin Panel</span>
                </button>
              )}
              {canInvite && (
                <button
                  type="button"
                  onClick={() => setShowInviteModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Invite people</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tab Navigation — people.md: Members, Teams, Invitations */}
        <div className="mt-4 flex items-center gap-1 overflow-x-auto">
          {(['Overview', 'Members', 'Teams', 'Invitations', 'Workload', 'Settings'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setProfileUserId(null);
                setTab(t);
              }}
              disabled={
                (t === 'Settings' && !canAdminister) ||
                (t === 'Invitations' && !canInvite) ||
                (t === 'Workload' && !canViewWorkload)
              }
              className={`px-3 py-2.5 rounded-lg text-xs font-bold border-b-2 transition disabled:opacity-40 ${
                tab === t
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t}
              {t === 'Invitations' && pendingInvites.length > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-amber-100 text-amber-700 text-[10px]">
                  {pendingInvites.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-8">
        {/* OVERVIEW TAB */}
        {tab === 'Overview' && (
          <div className="space-y-6 max-w-4xl">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="bg-white border border-line rounded-2xl p-4">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Users className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Members</span>
                </div>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">{members.length}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Active organization members</p>
              </div>
              <div className="bg-white border border-line rounded-2xl p-4">
                <div className="flex items-center gap-1.5 text-slate-400">
                  <FolderKanban className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Teams</span>
                </div>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">{teams.length}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Functional sub-teams</p>
              </div>
            </div>

            {/* Teams Quick Section */}
            <section className="bg-white border border-line rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Teams</h3>
                {canCreateTeam && (
                  <button
                    type="button"
                    onClick={() => setShowCreateTeam(true)}
                    className="text-xs font-semibold text-primary hover:text-primary-hover flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> New team
                  </button>
                )}
              </div>
              {teams.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs text-slate-500 font-medium">No teams created yet.</p>
                  <p className="text-[11px] text-slate-400">
                    Create Frontend, Backend, or custom teams to organize members and projects.
                  </p>
                  {canCreateTeam && (
                    <button
                      type="button"
                      onClick={() => setShowCreateTeam(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary-soft text-primary rounded-lg text-xs font-semibold hover:bg-blue-100 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create a team
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {teams.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => onOpenTeam?.(t.id)}
                      className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                    >
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: t.color || '#2563EB' }}
                      >
                        {(t.name || 'T').slice(0, 1).toUpperCase()}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block text-xs font-bold text-slate-800 truncate">{t.name}</span>
                        <span className="block text-[10px] text-slate-400">
                          {t.counters?.members ?? 0} members · {t.counters?.projects ?? 0} projects
                        </span>
                      </div>
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${
                          t.visibility === 'open' || t.visibility === 'workspace'
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {t.visibility === 'open' || t.visibility === 'workspace' ? 'Open' : 'Invite-only'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* MEMBERS TAB — people.md screen 4: row opens the member profile */}
        {tab === 'Members' && profileUserId && (
          <MemberProfilePanel
            organizationId={organizationId}
            userId={profileUserId}
            members={members}
            viewerRole={org.myRole}
            canChangeRole={canChangeRole}
            canRemoveMember={canRemoveMember}
            onBack={() => setProfileUserId(null)}
            onChanged={refresh}
          />
        )}
        {tab === 'Members' && !profileUserId && (
          <div className="max-w-4xl space-y-4">
            {/* Fetch failure keeps view state: explain + retry (global-shell.md). */}
            {error && members.length === 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-rose-50/60 border border-rose-100 rounded-2xl px-4 py-3">
                <p className="text-xs text-rose-700 font-medium">Couldn&apos;t load members: {error}</p>
                <button
                  type="button"
                  onClick={refresh}
                  className="px-3 py-1.5 bg-white border border-rose-200 hover:border-rose-300 text-rose-700 rounded-xl text-xs font-bold transition shrink-0"
                >
                  Retry
                </button>
              </div>
            )}
            {/* Header & Bulk Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-line rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={members.length > 0 && selectedMemberIds.length === members.length}
                  onChange={toggleSelectAllMembers}
                  className="rounded accent-[#2563EB]"
                  title="Select all members"
                />
                <span className="text-xs font-semibold text-slate-700">
                  {selectedMemberIds.length > 0
                    ? `${selectedMemberIds.length} member${selectedMemberIds.length === 1 ? '' : 's'} selected`
                    : `All members (${members.length})`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedMemberIds.length > 0 && canManageTeams && (
                  <button
                    type="button"
                    onClick={() => setShowBulkAssign(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-soft border border-[#BFDBFE] text-primary hover:bg-blue-100 rounded-xl text-xs font-semibold transition"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Assign to team(s)</span>
                  </button>
                )}
                {canInvite && (
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold transition shadow-sm"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Invite</span>
                  </button>
                )}
              </div>
            </div>

            {/* Members List */}
            <ul className="bg-white border border-line rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
              {members.map((m) => {
                const uid = m.user?.id || m.userId;
                return (
                  <MemberRow
                    key={m.id}
                    member={m}
                    members={members}
                    selected={selectedMemberIds.includes(uid)}
                    onToggleSelect={() => toggleSelectMember(uid)}
                    onOpenProfile={() => setProfileUserId(uid)}
                    viewerRole={org.myRole}
                    canChangeRole={canChangeRole}
                    canRemoveMember={canRemoveMember}
                    organizationId={organizationId}
                    onChanged={refresh}
                  />
                );
              })}
            </ul>
          </div>
        )}

        {/* TEAMS TAB */}
        {tab === 'Teams' && (
          <div className="max-w-4xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Organization Teams</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Teams group members and own projects inside {org.name}.
                </p>
              </div>
              {canCreateTeam && (
                <button
                  type="button"
                  onClick={() => setShowCreateTeam(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Team</span>
                </button>
              )}
            </div>

            {teams.length === 0 ? (
              <div className="py-16 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-3">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-bold text-slate-800">No teams yet</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Create teams like Frontend, Backend, or Product to structure work and project ownership.
                </p>
                {canCreateTeam && (
                  <button
                    type="button"
                    onClick={() => setShowCreateTeam(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Create team
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => onOpenTeam?.(t.id)}
                    className="bg-white border border-line hover:border-primary/40 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] cursor-pointer transition flex flex-col justify-between space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                        style={{ backgroundColor: t.color || '#2563EB' }}
                      >
                        {(t.name || 'T').slice(0, 1).toUpperCase()}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{t.name}</h4>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${
                              t.visibility === 'open' || t.visibility === 'workspace'
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {t.visibility === 'open' || t.visibility === 'workspace' ? 'Open' : 'Invite-only'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                          {t.description || 'No description.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
                      <span>{t.counters?.members ?? 0} members · {t.counters?.projects ?? 0} projects</span>
                      {t.autoAddMembersToProjects && (
                        <span className="text-[10px] font-semibold text-primary bg-blue-50 px-2 py-0.5 rounded-full">
                          Auto-adds to projects
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVITATIONS TAB — people.md: pending invites with email, role, invited by, expiry; resend, revoke, copy link */}
        {tab === 'Invitations' && (
          <InvitationsPanel
            organizationId={organizationId}
            invitations={pendingInvites}
            canManage={canInvite}
            onInvite={() => setShowInviteModal(true)}
            onChanged={refresh}
          />
        )}

        {/* WORKLOAD TAB — people.md P1: spot overload (leads and admins) */}
        {tab === 'Workload' && <WorkloadPanel organizationId={organizationId} />}

        {/* SETTINGS TAB */}
        {tab === 'Settings' && (
          <OrganizationSettings
            org={org}
            onSaved={(next) => setOrg(next)}
            onTransfer={() => setShowTransfer(true)}
            onDelete={() => setShowDelete(true)}
          />
        )}
      </div>

      {/* CREATE TEAM MODAL */}
      {showCreateTeam && (
        <CreateOrgTeamDialog
          organizationId={organizationId}
          onClose={() => setShowCreateTeam(false)}
          onCreated={() => {
            setShowCreateTeam(false);
            refresh();
          }}
        />
      )}

      {/* INVITE MODAL (3 Tabs: Email, Link, @Username) */}
      {showInviteModal && (
        <OrgInviteModal
          organizationId={organizationId}
          orgName={org.name}
          teams={teams}
          onClose={() => setShowInviteModal(false)}
          onInvited={refresh}
        />
      )}

      {/* BULK ASSIGN TEAMS MODAL */}
      {showBulkAssign && (
        <BulkAssignTeamsDialog
          organizationId={organizationId}
          memberIds={selectedMemberIds}
          teams={teams}
          onClose={() => setShowBulkAssign(false)}
          onDone={() => {
            setShowBulkAssign(false);
            setSelectedMemberIds([]);
            refresh();
          }}
        />
      )}

      {/* TRANSFER OWNERSHIP MODAL */}
      {showTransfer && (
        <TransferOwnershipDialog
          org={org}
          members={members}
          onClose={() => setShowTransfer(false)}
          onDone={refresh}
        />
      )}

      {/* DELETE ORGANIZATION MODAL */}
      {showDelete && (
        <ConfirmDialog
          title={`Delete ${org.name}?`}
          body="This permanently removes the organization and all its teams. People's personal accounts and solo projects are untouched."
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
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

/**
 * people.md: Invitations tab — pending invites with email, role, invited by,
 * expiry; resend, revoke, copy link.
 */
function InvitationsPanel({
  organizationId,
  invitations,
  canManage,
  onInvite,
  onChanged,
}: {
  organizationId: string;
  invitations: any[];
  canManage: boolean;
  onInvite: () => void;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function revoke(id: string) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations/${id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not revoke invitation');
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function resend(inv: any) {
    setBusyId(inv.id);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: [inv.email], role: inv.role || 'member', kind: 'email' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not resend invitation');
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  function copyLink(inv: any) {
    const token = inv.rawToken || inv.token || inv.id;
    const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${token}`;
    try {
      navigator.clipboard.writeText(inv.email ? url : url);
    } catch { /* clipboard unavailable */ }
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Pending invitations</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {invitations.length === 0
              ? 'No pending invites. Invited people appear here until they accept.'
              : `${invitations.length} invite${invitations.length === 1 ? '' : 's'} waiting for acceptance. They are not counted as members.`}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={onInvite}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite people</span>
          </button>
        )}
      </div>

      {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}

      {invitations.length === 0 ? (
        <div className="py-14 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-2">
          <Mail className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-600">No pending invitations</p>
          <p className="text-[11px] text-slate-400">Invite teammates by email, link, or @username.</p>
        </div>
      ) : (
        <ul className="bg-white border border-line rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
          {invitations.map((inv: any) => (
            <li key={inv.id} className="px-4 py-3 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-bold shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">{inv.email || `@${inv.username}` || 'Invite link'}</p>
                <p className="text-[10px] text-slate-400 truncate">
                  {inv.role || 'member'}
                  {inv.invitedBy?.name ? ` · by ${inv.invitedBy.name}` : ''}
                  {inv.expiresAt ? ` · expires ${new Date(inv.expiresAt).toLocaleDateString()}` : ''}
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                Pending
              </span>
              {canManage && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => resend(inv)}
                    disabled={busyId === inv.id}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-blue-50 rounded-lg transition disabled:opacity-40"
                  >
                    Resend
                  </button>
                  <button
                    type="button"
                    onClick={() => copyLink(inv)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition"
                    title="Copy invite link"
                  >
                    {copiedId === inv.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => revoke(inv.id)}
                    disabled={busyId === inv.id}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition disabled:opacity-40"
                  >
                    Revoke
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface RemovalSummary {
  affectedTeamsCount: number;
  affectedProjectsCount: number;
  teamsCount?: number;
  projectsCount?: number;
  teamNames?: string[];
  openTasksCount: number;
  openTasksPreview: { id: string; key: string; title: string; status: string; projectName: string }[];
  ownedProjects: { id: string; name: string; key: string; status: string }[];
}

/**
 * people.md offboarding + cross-section Flow 4: removing a member prompts to
 * reassign open tasks and transfer owned projects. Seat frees on removal,
 * counters refresh via onDone, audit entry is written server-side.
 */
export function OffboardingDialog({
  member,
  members,
  summary,
  organizationId,
  onClose,
  onDone,
}: {
  member: any;
  members: any[];
  summary: RemovalSummary | null;
  organizationId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const targetId = member.user?.id || member.userId;
  const candidates = (members || []).filter((m) => {
    const uid = m.user?.id || m.userId;
    return uid && uid !== targetId;
  });
  const openTasks = summary?.openTasksCount ?? 0;
  const owned = summary?.ownedProjects ?? [];
  const [reassignTo, setReassignTo] = useState('');
  const [reassignTasks, setReassignTasks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ reassignedTasks: number; transferredProjects: { id: string; name: string; key: string }[] } | null>(null);

  // Owned projects must keep an owner — reassignee required.
  const canConfirm = owned.length === 0 || reassignTo !== '';

  async function handleConfirm() {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${targetId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reassignToUserId: reassignTo || undefined,
          reassignTasks: openTasks > 0 ? reassignTasks && reassignTo !== '' : false,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not remove member');
      setResult({
        reassignedTasks: json.data?.reassignedTasks ?? 0,
        transferredProjects: json.data?.transferredProjects ?? [],
      });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={result ? onDone : onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 space-y-4">
        {result ? (
          <div className="space-y-3 text-center py-2">
            <span className="mx-auto w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Check className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">{member.user?.name} removed</h3>
            <p className="text-xs text-slate-500">
              {result.reassignedTasks > 0 && `${result.reassignedTasks} open task${result.reassignedTasks === 1 ? '' : 's'} reassigned. `}
              {result.transferredProjects.length > 0 &&
                `${result.transferredProjects.length} project${result.transferredProjects.length === 1 ? '' : 's'} transferred (${result.transferredProjects.map((p) => p.name).join(', ')}). `}
              Seat freed. Counters update automatically.
            </p>
            <button
              type="button"
              onClick={onDone}
              className="w-full py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div>
              <h3 className="text-base font-bold text-slate-900">Remove {member.user?.name} from organization?</h3>
              <p className="text-xs text-slate-500 mt-1">
                {summary
                  ? `Removes them from ${summary.affectedTeamsCount} team${summary.affectedTeamsCount === 1 ? '' : 's'} and ${summary.affectedProjectsCount} project${summary.affectedProjectsCount === 1 ? '' : 's'}. Their personal account, solo workspace, and past comments stay untouched.`
                  : 'Their personal account and solo workspace are not deleted.'}
              </p>
            </div>

            {/* Open tasks */}
            {openTasks > 0 && (
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reassignTasks}
                    onChange={(e) => setReassignTasks(e.target.checked)}
                    className="mt-0.5 rounded accent-[#2563EB]"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-800">
                      Reassign {openTasks} open task{openTasks === 1 ? '' : 's'}
                    </span>
                    <span className="block text-[11px] text-slate-400">Otherwise they are left unassigned.</span>
                  </span>
                </label>
                {summary && summary.openTasksPreview.length > 0 && (
                  <ul className="max-h-28 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
                    {summary.openTasksPreview.map((t) => (
                      <li key={t.id} className="px-2.5 py-1.5 text-[11px] text-slate-600 truncate">
                        <span className="font-mono text-slate-400">{t.key}</span> · {t.title}
                        {t.projectName && <span className="text-slate-400"> ({t.projectName})</span>}
                      </li>
                    ))}
                    {openTasks > summary.openTasksPreview.length && (
                      <li className="px-2.5 py-1.5 text-[11px] text-slate-400">…and {openTasks - summary.openTasksPreview.length} more</li>
                    )}
                  </ul>
                )}
              </div>
            )}

            {/* Owned projects — reassignee required */}
            {owned.length > 0 && (
              <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-3.5 space-y-2">
                <p className="text-xs font-bold text-amber-800">
                  {member.user?.name} owns {owned.length} project{owned.length === 1 ? '' : 's'} — choose who takes ownership (required).
                </p>
                <ul className="space-y-1">
                  {owned.map((p) => (
                    <li key={p.id} className="text-[11px] text-slate-600">
                      <span className="font-mono text-slate-400">{p.key}</span> · {p.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Reassignee picker */}
            {(openTasks > 0 || owned.length > 0) && (
              <label className="block text-xs font-semibold text-slate-700 space-y-1">
                <span>Reassign to</span>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary bg-white"
                >
                  <option value="">Select a member…</option>
                  {candidates.map((m) => {
                    const uid = m.user?.id || m.userId;
                    return (
                      <option key={uid} value={uid}>
                        {m.user?.name || 'Unknown'} (@{m.user?.username || 'user'}) · {m.role}
                      </option>
                    );
                  })}
                </select>
                {owned.length > 0 && !reassignTo && (
                  <span className="block text-[10px] text-amber-600 font-medium">Required: owned projects need a new owner.</span>
                )}
              </label>
            )}

            {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={saving || !canConfirm}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
              >
                {saving ? 'Removing…' : owned.length > 0 || (openTasks > 0 && reassignTasks && reassignTo) ? 'Remove & reassign' : 'Remove member'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MemberRow({
  member,
  members,
  selected,
  onToggleSelect,
  onOpenProfile,
  viewerRole,
  canChangeRole,
  canRemoveMember,
  organizationId,
  onChanged,
}: {
  member: any;
  members: any[];
  selected: boolean;
  onToggleSelect: () => void;
  onOpenProfile: () => void;
  viewerRole: string | null;
  canChangeRole: boolean;
  canRemoveMember: boolean;
  organizationId: string;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removalSummary, setRemovalSummary] = useState<RemovalSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Granular registry gates; owner rows stay locked (transfer first).
  const isOwnerTarget = member.role === 'owner';
  const roleLocked = !canChangeRole || isOwnerTarget || (viewerRole === 'admin' && member.role === 'admin');
  const removeLocked = !canRemoveMember || isOwnerTarget;
  const showMenu = (canChangeRole || canRemoveMember) && !isOwnerTarget;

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

  // Doc 23 §9.5: Pre-fetch removal cascade summary
  const prepareRemoval = async () => {
    setOpen(false);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${member.user?.id}/summary`);
      if (res.ok) {
        const json = await res.json();
        setRemovalSummary(json.data);
      }
    } catch {
      // fallback
    }
    setConfirmRemove(true);
  };

  return (
    <li className="px-4 py-3 flex items-center gap-3 hover:bg-slate-50/60 transition">
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggleSelect}
        className="rounded accent-[#2563EB]"
      />
      <button type="button" onClick={onOpenProfile} className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" title="Open member profile">
        <KlyroAvatar user={member.user} size="sm" />
        <span className="flex-1 min-w-0">
          <span className="block text-xs font-semibold text-slate-800 truncate hover:text-primary hover:underline">{member.user?.name || 'Unknown'}</span>
          <span className="block text-[10px] text-slate-400 truncate">@{member.user?.username}</span>
        </span>
      </button>
      <span
        className={`inline-block text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${
          ORG_ROLE_BADGE[member.role] || ORG_ROLE_BADGE.member
        }`}
      >
        {member.role}
      </span>
      {showMenu && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            disabled={busy}
            aria-label="Member actions"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 disabled:opacity-30"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {open && (
            <div className="absolute right-0 z-20 mt-1 w-52 bg-white border border-line rounded-xl shadow-lg py-1">
              {canChangeRole && (
                <>
                  {(['admin', 'member', 'guest'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={roleLocked || member.role === r}
                      onClick={() => changeRole(r)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition text-left capitalize"
                    >
                      <span className="flex-1">{r}</span>
                      {member.role === r && <Check className="w-3.5 h-3.5 text-primary" />}
                    </button>
                  ))}
                  <div className="my-1 border-t border-line-soft" />
                </>
              )}
              {canRemoveMember && (
                <button
                  type="button"
                  disabled={removeLocked}
                  onClick={prepareRemoval}
                  className="w-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition text-left"
                >
                  Remove from organization
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {error && <p className="text-[10px] text-rose-600">{error}</p>}

      {confirmRemove && (
        <OffboardingDialog
          member={member}
          members={members}
          summary={removalSummary}
          organizationId={organizationId}
          onClose={() => setConfirmRemove(false)}
          onDone={() => {
            setConfirmRemove(false);
            onChanged();
          }}
        />
      )}
    </li>
  );
}

/**
 * Doc 23 §8: Organization invite modal with 3 tabs:
 * 1. Email invite (with team preselection)
 * 2. Invite link
 * 3. Search @username
 */
function OrgInviteModal({
  organizationId,
  orgName,
  teams,
  onClose,
  onInvited,
}: {
  organizationId: string;
  orgName: string;
  teams: any[];
  onClose: () => void;
  onInvited: () => void;
}) {
  const [inviteTab, setInviteTab] = useState<'email' | 'link' | 'user'>('email');

  // Email tab state
  const [emailsText, setEmailsText] = useState('');
  const [role, setRole] = useState<'admin' | 'member' | 'guest'>('member');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);

  // Link tab state
  const [generatedLink, setGeneratedLink] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);

  // User search tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const toggleTeam = (tId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(tId) ? prev.filter((id) => id !== tId) : [...prev, tId]
    );
  };

  // Search users by query
  useEffect(() => {
    if (inviteTab !== 'user' || searchQuery.trim().length < 1) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/v1/users/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const json = await res.json();
          setSearchResults(json.data || []);
        }
      } catch {
        // search failure
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, inviteTab]);

  const handleSendEmailInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    const emails = emailsText
      .split(/[\n,]+/)
      .map((e) => e.trim())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

    if (emails.length === 0) {
      setError('Please enter at least one valid email address.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails,
          role,
          teamIds: selectedTeamIds,
          kind: 'email',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to send invite');
      setSuccessMsg(`Sent invitation link to ${emails.length} email inbox${emails.length === 1 ? '' : 'es'}!`);
      setEmailsText('');
      onInvited();
      setTimeout(() => onClose(), 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateLink = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          teamIds: selectedTeamIds,
          type: 'LINK',
          expiresInDays: 7,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to generate link');
      const token = json.data?.rawToken || json.data?.id;
      const fullUrl = `${window.location.origin}/invite/${token}`;
      setGeneratedLink(fullUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSendUserInvite = async () => {
    let target = selectedUser;
    // Auto-resolve user if typed into search without clicking dropdown
    if (!target && searchQuery.trim()) {
      const rawQuery = searchQuery.trim().replace(/^@/, '');
      target = searchResults.find(
        (u) =>
          u.username?.toLowerCase() === rawQuery.toLowerCase() ||
          u.email?.toLowerCase() === rawQuery.toLowerCase()
      ) || searchResults[0];

      if (!target) {
        try {
          const res = await fetch(`/api/v1/users/search?q=${encodeURIComponent(rawQuery)}`);
          if (res.ok) {
            const json = await res.json();
            target = (json.data || []).find(
              (u: any) =>
                u.username?.toLowerCase() === rawQuery.toLowerCase() ||
                u.email?.toLowerCase() === rawQuery.toLowerCase()
            ) || (json.data || [])[0];
          }
        } catch {
          // fallback
        }
      }
    }

    if (!target && !searchQuery.trim()) {
      setError('Please search and select a Klyro user to invite.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUserId: target?.id || target?._id,
          username: target?.username || searchQuery.trim().replace(/^@/, ''),
          role,
          teamIds: selectedTeamIds,
          kind: 'user',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to invite user');
      const targetLabel = target?.username ? `@${target.username}` : searchQuery.trim();
      setSuccessMsg(`In-app invitation sent to ${targetLabel}! They will receive a notification to accept.`);
      setSelectedUser(null);
      setSearchQuery('');
      onInvited();
      setTimeout(() => onClose(), 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Invite to {orgName}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Add people to this organization and optionally place them into teams on acceptance.
            </p>
          </div>

          {/* 3 Tabs */}
          <div className="flex border-b border-slate-100 text-xs font-semibold">
            {[
              { id: 'email', label: 'Email Invite', icon: Mail },
              { id: 'link', label: 'Invite Link', icon: LinkIcon },
              { id: 'user', label: 'Search @username', icon: Search },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setInviteTab(t.id as any);
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition ${
                    inviteTab === t.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Role selector shared across tabs */}
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-700">Organization Role</span>
            <div className="grid grid-cols-3 gap-2">
              {(['member', 'admin', 'guest'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold capitalize transition ${
                    role === r
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Team Placement Multi-select (Doc 23 §8.1) */}
          {teams.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Pre-assign to Team(s) on acceptance
              </span>
              <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1 border border-slate-100 rounded-xl">
                {teams.map((t) => {
                  const isChecked = selectedTeamIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      onClick={() => toggleTeam(t.id)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
                        isChecked
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="rounded accent-[#2563EB]"
                      />
                      <span className="truncate">{t.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1: EMAIL INVITE */}
          {inviteTab === 'email' && (
            <form onSubmit={handleSendEmailInvites} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 space-y-1">
                <span>Email addresses</span>
                <textarea
                  value={emailsText}
                  onChange={(e) => setEmailsText(e.target.value)}
                  rows={3}
                  placeholder="alice@company.com, bob@company.com"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary resize-none"
                />
                <span className="block text-[10px] text-slate-400 font-normal">
                  Separate multiple emails with commas or newlines.
                </span>
              </label>

              {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}
              {successMsg && <p className="text-[11px] text-emerald-600 bg-emerald-50 p-2 rounded-xl">{successMsg}</p>}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !emailsText.trim()}
                  className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Send Invitations'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: INVITE LINK */}
          {inviteTab === 'link' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Anyone with this link will be added to <strong>{orgName}</strong> with the <strong>{role}</strong> role{selectedTeamIds.length > 0 ? ` and placed into ${selectedTeamIds.length} team(s)` : ''}.
              </p>

              {generatedLink ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50">
                    <input
                      readOnly
                      value={generatedLink}
                      className="flex-1 bg-transparent text-xs font-mono text-slate-800 focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedLink);
                        setLinkCopied(true);
                        setTimeout(() => setLinkCopied(false), 2000);
                      }}
                      className="px-2.5 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1 shadow-sm"
                    >
                      {linkCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{linkCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">Link expires in 7 days.</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGenerateLink}
                  disabled={saving}
                  className="w-full py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Generate Invite Link'}
                </button>
              )}

              {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}
            </div>
          )}

          {/* TAB 3: SEARCH @USERNAME */}
          {inviteTab === 'user' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 space-y-1">
                <span>Search Klyro user by username or email</span>
                <div className="relative">
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search @username or name..."
                    className="w-full border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                </div>
              </label>

              {searching && (
                <div className="py-4 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching...
                </div>
              )}

              {searchResults.length > 0 && !selectedUser && (
                <div className="border border-slate-100 rounded-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {searchResults.map((u) => (
                    <div
                      key={u.id || u._id}
                      onClick={() => setSelectedUser(u)}
                      className="p-2.5 hover:bg-slate-50 transition cursor-pointer flex items-center gap-2.5"
                    >
                      <KlyroAvatar user={u} size="sm" />
                      <div className="flex-1 min-w-0">
                        <span className="block text-xs font-bold text-slate-800 truncate">{u.name}</span>
                        <span className="block text-[10px] text-slate-400 truncate">@{u.username}</span>
                      </div>
                      <button
                        type="button"
                        className="px-2.5 py-1 bg-blue-50 text-primary rounded-lg text-xs font-semibold"
                      >
                        Select
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {selectedUser && (
                <div className="p-3 border border-primary bg-primary-soft rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <KlyroAvatar user={selectedUser} size="sm" />
                    <div>
                      <span className="block text-xs font-bold text-slate-900">{selectedUser.name}</span>
                      <span className="block text-[10px] text-slate-500">@{selectedUser.username}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    Change
                  </button>
                </div>
              )}

              {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}
              {successMsg && <p className="text-[11px] text-emerald-600 bg-emerald-50 p-2 rounded-xl">{successMsg}</p>}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendUserInvite}
                  disabled={saving || (!selectedUser && !searchQuery.trim())}
                  className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Send In-App Invite'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Doc 23 §9.2: Bulk assign members to teams from the Members page.
 */
function BulkAssignTeamsDialog({
  organizationId,
  memberIds,
  teams,
  onClose,
  onDone,
}: {
  organizationId: string;
  memberIds: string[];
  teams: any[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleTeam = (id: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleAssign = async () => {
    if (selectedTeamIds.length === 0) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/assign-teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberIds,
          teamIds: selectedTeamIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to bulk assign teams');
      onDone();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Assign to Team(s)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Add <strong>{memberIds.length}</strong> selected member{memberIds.length === 1 ? '' : 's'} to one or more teams.
          </p>
        </div>

        {teams.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No teams available in this organization.</p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {teams.map((t) => {
              const isChecked = selectedTeamIds.includes(t.id);
              return (
                <label
                  key={t.id}
                  onClick={() => toggleTeam(t.id)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                    isChecked
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="rounded accent-[#2563EB]"
                  />
                  <span
                    className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                    style={{ backgroundColor: t.color || '#2563EB' }}
                  >
                    {(t.name || 'T').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex-1 text-xs font-semibold truncate">{t.name}</span>
                </label>
              );
            })}
          </div>
        )}

        {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAssign}
            disabled={saving || selectedTeamIds.length === 0}
            className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : `Assign to ${selectedTeamIds.length} Team(s)`}
          </button>
        </div>
      </div>
    </div>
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
    whoCanCreateTeams: 'owner_admin',
    whoCanCreateProjects: 'all_members',
    allowMemberJoinRequests: true,
    guestsCanJoinTeams: false,
    defaultTeamVisibility: 'open',
    ...(org.settings || {}),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Danger zone follows the registry: transfer and delete are owner-only.
  const canTransfer = canOrg(org, 'ownership.transfer');
  const canDeleteOrg = canOrg(org, 'org.delete');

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

  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <section className="bg-white border border-line rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">General</h3>
        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Organization Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-600 space-y-1">
          <span>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary resize-none"
          />
        </label>
      </section>

      <section className="bg-white border border-line rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Creation & Team Policies</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Control who can create teams and projects in this org.</p>
        </div>

        <div className="space-y-3 pt-1">
          <label className="block text-xs font-semibold text-slate-700 space-y-1">
            <span>Who can create teams</span>
            <select
              value={settings.whoCanCreateTeams || 'owner_admin'}
              onChange={(e) => setSettings({ ...settings, whoCanCreateTeams: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
            >
              <option value="owner_admin">Owners & Admins only (structured)</option>
              <option value="any_member">Any member (self-serve, Slack-style)</option>
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-700 space-y-1">
            <span>Who can create projects</span>
            <select
              value={settings.whoCanCreateProjects || 'all_members'}
              onChange={(e) => setSettings({ ...settings, whoCanCreateProjects: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
            >
              <option value="all_members">All organization members</option>
              <option value="owner_admin">Owners & Admins only</option>
            </select>
          </label>
        </div>
      </section>

      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || name.trim().length < 2}
          className="px-4 py-2 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {saved && <span className="text-[11px] font-semibold text-emerald-600">Saved</span>}
      </div>

      {(canTransfer || canDeleteOrg) && (
        <section className="bg-white border border-rose-100 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Danger zone</h3>
          <div className="flex flex-wrap gap-2">
            {canTransfer && (
              <button
                type="button"
                onClick={onTransfer}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
              >
                Transfer ownership
              </button>
            )}
            {canDeleteOrg && (
              <button
                type="button"
                onClick={onDelete}
                className="px-3 py-2 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
              >
                Delete organization
              </button>
            )}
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
              className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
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
                  newOwnerId === m.user.id ? 'border-primary bg-primary-soft' : 'border-transparent hover:bg-slate-50'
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
