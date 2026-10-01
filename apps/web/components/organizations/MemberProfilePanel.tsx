'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  FolderKanban,
  Users,
  Clock,
} from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { SkeletonList } from '@/components/ui/Skeleton';
import { OffboardingDialog, RemovalSummary } from './OrganizationView';

const ORG_ROLE_BADGE: Record<string, string> = {
  owner: 'bg-amber-50 text-amber-700 border-amber-100',
  admin: 'bg-blue-50 text-primary border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
  guest: 'bg-slate-50 text-slate-400 border-slate-200',
};

function formatVerb(verb: string): string {
  return verb.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * people.md screen 4 — org-contextual member profile: identity, org role,
 * teams, timezone, open tasks, projects, recent activity. Admins can change
 * the role or start offboarding without leaving the profile.
 */
export function MemberProfilePanel({
  organizationId,
  userId,
  members,
  viewerRole,
  canChangeRole,
  canRemoveMember,
  onBack,
  onChanged,
}: {
  organizationId: string;
  userId: string;
  members: any[];
  viewerRole: string | null;
  canChangeRole: boolean;
  canRemoveMember: boolean;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [profile, setProfile] = useState<any | null>(null);
  const [summary, setSummary] = useState<RemovalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);
  const [showOffboarding, setShowOffboarding] = useState(false);

  const targetIsOwner = profile?.membership?.role === 'owner';
  const targetIsAdmin = profile?.membership?.role === 'admin';
  const roleLocked = !canChangeRole || targetIsOwner || (viewerRole === 'admin' && targetIsAdmin);
  const showAdminActions = (canChangeRole || canRemoveMember) && !targetIsOwner;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(`/api/v1/organizations/${organizationId}/members/${userId}/profile`),
        fetch(`/api/v1/organizations/${organizationId}/members/${userId}/summary`),
      ]);
      if (!pRes.ok) {
        const j = await pRes.json().catch(() => ({}));
        throw new Error(j.error || 'Could not load member profile');
      }
      setProfile((await pRes.json()).data);
      if (sRes.ok) setSummary(await sRes.json().then((j) => j.data));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId, userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function changeRole(role: 'admin' | 'member' | 'guest') {
    setRoleBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not change role');
      refresh();
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRoleBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="flex items-center gap-4 bg-white border border-line rounded-2xl p-5">
          <div className="w-20 h-20 rounded-full bg-slate-100 animate-pulse shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-40 rounded bg-slate-100 animate-pulse" />
            <div className="h-2.5 w-24 rounded bg-slate-100 animate-pulse" />
          </div>
        </div>
        <SkeletonList rows={4} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl space-y-3">
        <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to members
        </button>
        <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-xl">{error || 'Member not available.'}</p>
      </div>
    );
  }

  const u = profile.user || {};
  const role = profile.membership?.role || 'member';

  return (
    <div className="max-w-4xl space-y-4">
      <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to members
      </button>

      {/* Identity header */}
      <div className="bg-white border border-line rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <KlyroAvatar user={u} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900 truncate">{u.name || 'Unknown'}</h3>
            <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${ORG_ROLE_BADGE[role] || ORG_ROLE_BADGE.member}`}>
              {role}
            </span>
            {profile.membership?.status && profile.membership.status !== 'active' && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 capitalize">
                {profile.membership.status}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">@{u.username || 'user'}</p>
          {(u.jobTitle || u.headline) && <p className="text-xs text-slate-500 mt-1">{u.jobTitle || u.headline}</p>}
        </div>
        {showAdminActions && (
          <div className="flex items-center gap-1.5">
            {canChangeRole && (
              <div className="flex items-center gap-1 p-1 bg-slate-50 border border-slate-200 rounded-xl" role="group" aria-label="Change role">
                {(['admin', 'member', 'guest'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={roleLocked || roleBusy || role === r}
                    onClick={() => changeRole(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition disabled:opacity-40 ${
                      role === r ? 'bg-white shadow-sm text-primary border border-slate-200' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {role === r && roleBusy ? '…' : r}
                  </button>
                ))}
              </div>
            )}
            {canRemoveMember && (
              <button
                type="button"
                onClick={() => setShowOffboarding(true)}
                className="px-3 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl transition"
              >
                Remove
              </button>
            )}
          </div>
        )}
      </div>

      {error && <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl">{error}</p>}

      {/* Facts */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Email', value: u.email || 'Hidden' },
          { label: 'Timezone', value: u.timezone || '—' },
          {
            label: 'Joined',
            value: profile.membership?.joinedAt ? new Date(profile.membership.joinedAt).toLocaleDateString() : '—',
          },
          {
            label: 'Last active',
            value: u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString() : '—',
          },
        ].map((f) => (
          <div key={f.label} className="bg-white border border-line rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{f.label}</p>
            <p className="text-xs font-semibold text-slate-800 mt-1 truncate" title={f.value}>{f.value}</p>
          </div>
        ))}
      </div>

      {/* Teams */}
      <section className="bg-white border border-line rounded-2xl p-5">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-slate-400" /> Teams · {profile.teams?.length || 0}
        </h4>
        {(profile.teams?.length || 0) > 0 ? (
          <div className="flex flex-wrap gap-2 mt-3">
            {profile.teams.map((t: any) => (
              <span key={t.id} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700">
                <span className="w-4 h-4 rounded-md flex items-center justify-center text-white text-[8px] font-bold" style={{ backgroundColor: t.color || '#2563EB' }}>
                  {(t.name || 'T').slice(0, 1).toUpperCase()}
                </span>
                {t.name}
                <span className="text-[10px] text-slate-400 capitalize">· {t.role}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 mt-2">Not in any team yet.</p>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* Open tasks */}
        <section className="bg-white border border-line rounded-2xl p-5">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-slate-400" /> Open tasks · {profile.openTasks?.count || 0}
          </h4>
          {(profile.openTasks?.items?.length || 0) > 0 ? (
            <ul className="mt-3 space-y-2">
              {profile.openTasks.items.map((t: any) => (
                <li key={t.id} className="p-2.5 border border-slate-100 rounded-xl">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    <span className="font-mono text-slate-400">{t.key}</span> · {t.title}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5 capitalize">
                    {t.status?.replace(/_/g, ' ')} · {t.priority}
                    {t.projectName && ` · ${t.projectName}`}
                    {t.dueDate && ` · due ${new Date(t.dueDate).toLocaleDateString()}`}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400 mt-2">No open tasks assigned.</p>
          )}
        </section>

        {/* Projects */}
        <section className="bg-white border border-line rounded-2xl p-5">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <FolderKanban className="w-3.5 h-3.5 text-slate-400" /> Projects · {profile.projects?.length || 0}
          </h4>
          {(profile.projects?.length || 0) > 0 ? (
            <ul className="mt-3 space-y-2">
              {profile.projects.map((p: any) => (
                <li key={p.id} className="p-2.5 border border-slate-100 rounded-xl flex items-center gap-2">
                  <span className="flex-1 min-w-0 text-xs font-semibold text-slate-800 truncate">
                    {p.key && <span className="font-mono text-slate-400">{p.key} · </span>}{p.name}
                  </span>
                  {p.owned && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">Owner</span>
                  )}
                  <span className="text-[10px] text-slate-400 capitalize">{p.role}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400 mt-2">No project memberships.</p>
          )}
        </section>
      </div>

      {/* Recent activity */}
      <section className="bg-white border border-line rounded-2xl p-5">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400" /> Recent activity
        </h4>
        {(profile.activity?.length || 0) > 0 ? (
          <ul className="mt-3 space-y-2">
            {profile.activity.map((a: any) => (
              <li key={a.id} className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold">{formatVerb(a.verb)}</span>
                <span className="truncate text-slate-400">{a.entityTitle}</span>
                <span className="ml-auto text-[10px] text-slate-400 shrink-0">
                  {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400 mt-2">No recent activity in this organization.</p>
        )}
      </section>

      {showOffboarding && (
        <OffboardingDialog
          member={{ user: { id: userId, name: u.name, username: u.username } }}
          members={members}
          summary={summary}
          organizationId={organizationId}
          onClose={() => setShowOffboarding(false)}
          onDone={() => {
            setShowOffboarding(false);
            onChanged();
            onBack();
          }}
        />
      )}
    </div>
  );
}
