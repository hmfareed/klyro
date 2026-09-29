'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  UserPlus,
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckSquare,
  History,
  Settings as SettingsIcon,
  Loader2,
  LogOut,
  Lock,
} from 'lucide-react';
import { TeamBadge } from './TeamIcon';
import { TeamOverview } from './TeamOverview';
import { TeamMembers } from './TeamMembers';
import { TeamProjects } from './TeamProjects';
import { TeamTasks } from './TeamTasks';
import { TeamActivity } from './TeamActivity';
import { TeamSettings } from './TeamSettings';
import { InviteMembersDialog } from './InviteMembersDialog';
import { TeamJoinRequests } from './TeamJoinLinks';

/** §17 — MVP tabs. Roadmap/Meetings/Chat/Files arrive with §76 V2. */
const TABS = [
  { key: 'Overview', icon: LayoutDashboard },
  { key: 'Members', icon: Users },
  { key: 'Projects', icon: FolderKanban },
  { key: 'Tasks', icon: CheckSquare },
  { key: 'Activity', icon: History },
  { key: 'Settings', icon: SettingsIcon },
];

export function TeamDetail({
  teamId,
  onBack,
  onOpenProject,
}: {
  teamId: string;
  onBack: () => void;
  onOpenProject?: (project: any) => void;
}) {
  const [team, setTeam] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState('Overview');
  const [showInvite, setShowInvite] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [bump, setBump] = useState(0);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}`);
      const json = await res.json();
      if (!res.ok) {
        setNotFound(true);
        setTeam(null);
        return;
      }
      setTeam(json.data);
      setNotFound(false);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    setTab('Overview');
    refresh();
  }, [refresh]);

  async function leave() {
    setLeaving(true);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/leave`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not leave team');
      onBack();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLeaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (notFound || !team) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md text-center">
          <p className="text-sm font-bold text-slate-900">Team not available</p>
          <p className="text-xs text-slate-500 mt-1">
            This team may be private, deleted, or belong to another workspace.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Back to Teams
          </button>
        </div>
      </div>
    );
  }

  const myRole = team.myRole || null;
  const canManage = myRole === 'owner' || myRole === 'admin';

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* §16 — team page header */}
      <div className="px-8 pt-6 pb-4 border-b border-[#EDF1F7] bg-white">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 transition mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Teams
        </button>

        <div className="flex items-start gap-3">
          <TeamBadge team={team} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 truncate">{team.name}</h1>
              {team.visibility === 'private' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
                  <Lock className="w-2.5 h-2.5" /> Private
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
              {team.description || 'No description yet.'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {team.counters?.members ?? 0} {team.counters?.members === 1 ? 'member' : 'members'} ·{' '}
              {team.counters?.projects ?? 0} {team.counters?.projects === 1 ? 'project' : 'projects'}
              {team.workspaceName ? ` · ${team.workspaceName}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {myRole && (
              <button
                type="button"
                onClick={leave}
                disabled={leaving}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:border-rose-200 disabled:opacity-60 transition"
              >
                <LogOut className="w-3.5 h-3.5" /> {leaving ? 'Leaving…' : 'Leave'}
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold transition"
              >
                <UserPlus className="w-3.5 h-3.5" /> Invite Members
              </button>
            )}
          </div>
        </div>

        {/* §17 + §65 — tabs scroll horizontally on small screens */}
        <div className="mt-4 -mb-4 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold border-b-2 transition ${
                  tab === t.key
                    ? 'border-[#2563EB] text-[#2563EB]'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                {t.key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        {tab === 'Overview' && <TeamOverview team={team} onNavigate={setTab} />}
        {tab === 'Members' && (
          <div className="space-y-6">
            {canManage && <TeamJoinRequests teamId={team.id} />}
            <TeamMembers teamId={team.id} myRole={myRole} onChanged={() => setBump((b) => b + 1)} />
          </div>
        )}
        {tab === 'Projects' && (
          <TeamProjects teamId={team.id} onOpenProject={onOpenProject} />
        )}
        {tab === 'Tasks' && <TeamTasks teamId={team.id} />}
        {tab === 'Activity' && <TeamActivity teamId={team.id} />}
        {tab === 'Settings' && (
          <TeamSettings
            team={team}
            myRole={myRole}
            onChanged={refresh}
            onDeleted={onBack}
            onBack={onBack}
          />
        )}
        {bump > 0 && <span className="hidden" aria-hidden />}
      </div>

      {showInvite && (
        <InviteMembersDialog
          team={team}
          onClose={() => setShowInvite(false)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}
