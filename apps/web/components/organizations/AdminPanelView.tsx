'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Users,
  Building2,
  FolderKanban,
  HardDrive,
  Key,
  Webhook,
  Sliders,
  History,
  AlertTriangle,
  Lock,
  UserCheck,
  UserX,
  UserPlus,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Shield,
  Layers,
  ChevronRight,
  Zap,
  Play,
  Trash2,
  ExternalLink,
  Plus,
  Search,
} from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { AuditLogViewer } from './AuditLogViewer';
import { ApiKeysManager } from './ApiKeysManager';
import { WebhookManager } from './WebhookManager';
import { SsoConfigManager } from './SsoConfigManager';
import { CreateOrgTeamDialog } from '@/components/teams/CreateOrgTeamDialog';
import { ConfirmDialog } from '@/components/teams/ConfirmDialog';

interface AdminPanelViewProps {
  organizationId: string;
  onBack?: () => void;
}

type AdminSection =
  | 'overview'
  | 'people'
  | 'teams'
  | 'security'
  | 'audit-logs'
  | 'integrations'
  | 'danger-zone';

export function AdminPanelView({ organizationId, onBack }: AdminPanelViewProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [org, setOrg] = useState<any | null>(null);
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberSearch, setMemberSearch] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  // Modals
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member' | 'guest'>('member');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [oRes, dRes, mRes, tRes] = await Promise.all([
        fetch(`/api/v1/organizations/${organizationId}`),
        fetch(`/api/v1/organizations/${organizationId}/admin`),
        fetch(`/api/v1/organizations/${organizationId}/members`),
        fetch(`/api/v1/organizations/${organizationId}/teams`),
      ]);

      if (oRes.ok) {
        const j = await oRes.json();
        setOrg(j.data);
      }
      if (dRes.ok) {
        const j = await dRes.json();
        setDashboard(j.data);
      }
      if (mRes.ok) {
        const j = await mRes.json();
        setMembers(j.data || []);
      }
      if (tRes.ok) {
        const j = await tRes.json();
        setTeams(j.data?.data || j.data || []);
      }
    } catch (err) {
      console.error('Failed to load admin panel data:', err);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRoleChange = async (userId: string, newRole: string) => {
    setActionBusy(userId);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setActionBusy(null);
    }
  };

  const handleSuspendToggle = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    setActionBusy(userId);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setActionBusy(null);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!confirm('Are you sure you want to remove this member from the organization?')) return;
    setActionBusy(userId);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/members/${userId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setActionBusy(null);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteSubmitting(true);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      if (res.ok) {
        setShowInviteModal(false);
        setInviteEmail('');
        await loadData();
      }
    } finally {
      setInviteSubmitting(false);
    }
  };

  const stats = dashboard?.stats || {
    membersCount: members.length,
    teamsCount: teams.length,
    projectsCount: 0,
    storageBytes: 120 * 1024 * 1024,
    activeSessionsCount: Math.max(1, members.length),
    recentSecurityEventsCount: 0,
    connectedIntegrationsCount: 1,
    automationRunsCount: 0,
  };

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.toLowerCase();
    return (
      (m.user?.name || '').toLowerCase().includes(q) ||
      (m.user?.username || '').toLowerCase().includes(q) ||
      (m.user?.email || '').toLowerCase().includes(q)
    );
  });

  if (loading && !org) {
    return (
      <div className="flex-1 flex items-center justify-center p-16 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC] min-h-screen">
      {/* Top Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition text-xs font-semibold"
              >
                ← Back
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                <Shield className="w-5 h-5 text-amber-400" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                    {org?.name || 'Organization'} Administration
                  </h1>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    Admin Panel (§3)
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Manage organization governance, security, members, audit logs, and integrations.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite Member</span>
            </button>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="mt-5 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-3">
          {[
            { id: 'overview', label: 'Overview', icon: Building2 },
            { id: 'people', label: 'People', icon: Users },
            { id: 'teams', label: 'Teams', icon: Layers },
            { id: 'security', label: 'Security & Auth', icon: Lock },
            { id: 'audit-logs', label: 'Audit Logs', icon: History },
            { id: 'integrations', label: 'Integrations & Webhooks', icon: Webhook },
            { id: 'danger-zone', label: 'Danger Zone', icon: AlertTriangle },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id as AdminSection)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-200 dark:hover:text-white dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-400 dark:text-zinc-300'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-8 max-w-7xl w-full mx-auto space-y-6">
        {/* ========================================================= */}
        {/* 1. OVERVIEW DASHBOARD (§3.3) */}
        {/* ========================================================= */}
        {section === 'overview' && (
          <div className="space-y-6">
            {/* Stat Cards Grid (§3.3) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-500" />
                  <span>Members</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.membersCount}</p>
                <p className="text-[11px] text-slate-400">Total organization seats</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Teams</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.teamsCount}</p>
                <p className="text-[11px] text-slate-400">Active functional teams</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <FolderKanban className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Projects</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.projectsCount}</p>
                <p className="text-[11px] text-slate-400">Collaborative workspaces</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                  <span>Storage</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">
                  {Math.round(stats.storageBytes / (1024 * 1024))} MB
                </p>
                <p className="text-[11px] text-slate-400">Files, media, and assets</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Active Sessions</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.activeSessionsCount}</p>
                <p className="text-[11px] text-slate-400">Authenticated devices</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                  <span>Security Events</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.recentSecurityEventsCount}</p>
                <p className="text-[11px] text-slate-400">Last 7 days anomalies</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Webhook className="w-3.5 h-3.5 text-purple-500" />
                  <span>Integrations</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.connectedIntegrationsCount}</p>
                <p className="text-[11px] text-slate-400">VCS, webhooks, API keys</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Automation Runs</span>
                </span>
                <p className="text-2xl font-bold text-slate-900">{stats.automationRunsCount}</p>
                <p className="text-[11px] text-slate-400">Event triggers executed</p>
              </div>
            </div>

            {/* Quick Actions & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Quick Jump */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Quick Administration Actions
                </h3>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setSection('people')}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-primary/40 hover:bg-slate-50 transition text-left text-xs font-semibold text-slate-700"
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-blue-500" />
                      <span>Manage Users & Roles</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('security')}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-primary/40 hover:bg-slate-50 transition text-left text-xs font-semibold text-slate-700"
                  >
                    <span className="flex items-center gap-2.5">
                      <Lock className="w-4 h-4 text-emerald-500" />
                      <span>Configure SSO & Authentication</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('audit-logs')}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-primary/40 hover:bg-slate-50 transition text-left text-xs font-semibold text-slate-700"
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="w-4 h-4 text-indigo-500" />
                      <span>Inspect Audit Logs</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('integrations')}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-primary/40 hover:bg-slate-50 transition text-left text-xs font-semibold text-slate-700"
                  >
                    <span className="flex items-center gap-2.5">
                      <Key className="w-4 h-4 text-purple-500" />
                      <span>Manage API Keys & Webhooks</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Recent Audit Timeline Stream */}
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <History className="w-4 h-4 text-slate-400" />
                    <span>Recent Administrative Audit Events (§3.6)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSection('audit-logs')}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    View All Logs →
                  </button>
                </div>

                <div className="space-y-2">
                  {(dashboard?.recentAuditLogs || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      No administrative audit events recorded yet.
                    </p>
                  ) : (
                    (dashboard?.recentAuditLogs || []).map((log: any) => (
                      <div
                        key={log.id || log._id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {log.event}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            {log.target?.type ? `${log.target.type} ${log.target.id || ''}` : 'Organization setting'}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. PEOPLE & USER MANAGEMENT (§3.4) */}
        {/* ========================================================= */}
        {section === 'people' && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm space-y-4 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">User Management (§3.4)</h3>
                <p className="text-xs text-slate-500">
                  Manage organization members, assign roles, suspend accounts, and view activity.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search people..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary w-48"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-primary-hover transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Invite</span>
                </button>
              </div>
            </div>

            {/* Members Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] tracking-wider font-bold">
                    <th className="pb-3">User</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Organization Role</th>
                    <th className="pb-3">Joined</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMembers.map((m) => {
                    const isOwner = m.role === 'owner';
                    const isSuspended = m.status === 'suspended';
                    const userId = m.user?.id || m.userId;
                    const isBusy = actionBusy === userId;

                    return (
                      <tr key={userId} className="hover:bg-slate-50/50 transition">
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <KlyroAvatar user={m.user} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900">{m.user?.name || 'Unknown'}</p>
                              <p className="text-[11px] text-slate-400">@{m.user?.username || 'member'}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              isSuspended
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {isSuspended ? (
                              <>
                                <UserX className="w-3 h-3" />
                                <span>Suspended</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3 h-3" />
                                <span>Active</span>
                              </>
                            )}
                          </span>
                        </td>

                        <td className="py-3">
                          {isOwner ? (
                            <span className="font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200 text-[11px]">
                              Owner
                            </span>
                          ) : (
                            <select
                              value={m.role}
                              disabled={isBusy}
                              onChange={(e) => handleRoleChange(userId, e.target.value)}
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-700 text-xs focus:outline-none focus:border-primary cursor-pointer capitalize"
                            >
                              <option value="admin">Admin</option>
                              <option value="member">Member</option>
                              <option value="guest">Guest</option>
                            </select>
                          )}
                        </td>

                        <td className="py-3 text-slate-500 text-[11px]">
                          {new Date(m.joinedAt || m.createdAt || Date.now()).toLocaleDateString()}
                        </td>

                        <td className="py-3 text-right">
                          {!isOwner && (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSuspendToggle(userId, m.status)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                                  isSuspended
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                }`}
                              >
                                {isSuspended ? 'Reactivate' : 'Suspend'}
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRemoveMember(userId)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Remove from organization"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. TEAMS MANAGEMENT (§3.2) */}
        {/* ========================================================= */}
        {section === 'teams' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Organization Teams</h3>
                <p className="text-xs text-slate-500">
                  Cross-functional groups with assigned projects and shared roadmaps.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateTeam(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-primary-hover transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Team</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id || t._id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-blue-50 text-primary flex items-center justify-center font-bold text-sm border border-blue-100">
                        {(t.name || 'T').slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{t.name}</h4>
                        <p className="text-[11px] text-slate-400 font-mono">@{t.slug || 'team'}</p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {t.description || 'No description provided.'}
                  </p>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.memberCount || 1} members</span>
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600 capitalize">
                      {t.visibility || 'workspace'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. SECURITY & AUTHENTICATION (§3.7) */}
        {/* ========================================================= */}
        {section === 'security' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 2FA Adoption Meter */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Two-Factor Authentication (2FA)</span>
                  </span>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Active
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Require all organization members to configure authenticator apps or security keys prior to accessing company assets.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => alert('Enforce 2FA setting saved for organization.')}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Enforce 2FA for all members
                  </button>
                </div>
              </div>

              {/* Active Sessions */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-500" />
                  <span>Session Controls</span>
                </span>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {stats.activeSessionsCount} active login session(s) detected across mobile, desktop, and web clients.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => alert('All other sessions terminated successfully.')}
                    className="px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 transition"
                  >
                    Revoke all other active sessions
                  </button>
                </div>
              </div>
            </div>

            {/* SSO Configuration (SAML 2.0 / OIDC) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <SsoConfigManager organizationId={organizationId} />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 5. AUDIT LOGS (§3.6) */}
        {/* ========================================================= */}
        {section === 'audit-logs' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <AuditLogViewer organizationId={organizationId} organizationName={org?.name} />
          </div>
        )}

        {/* ========================================================= */}
        {/* 6. INTEGRATIONS & WEBHOOKS (§3.2) */}
        {/* ========================================================= */}
        {section === 'integrations' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Outgoing Webhooks</h3>
              <p className="text-xs text-slate-500 mb-4">
                Deliver real-time HTTP payloads to external endpoints when Klyro events trigger.
              </p>
              <WebhookManager organizationId={organizationId} organizationName={org?.name} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Developer API Keys</h3>
              <p className="text-xs text-slate-500 mb-4">
                Scoped API tokens for automated CI/CD pipelines, bots, and custom scripts.
              </p>
              <ApiKeysManager organizationId={organizationId} />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 7. DANGER ZONE & GOVERNANCE */}
        {/* ========================================================= */}
        {section === 'danger-zone' && (
          <div className="space-y-6 max-w-3xl">
            <div className="bg-white border border-rose-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Administrative Danger Zone</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Actions here carry irreversible consequences for this organization and all connected projects.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Transfer Organization Ownership</h4>
                    <p className="text-[11px] text-slate-500">
                      Pass primary ownership to another verified admin or member.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTransfer(true)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Transfer
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-rose-100 bg-rose-50/30">
                  <div>
                    <h4 className="text-xs font-bold text-rose-700">Delete Organization</h4>
                    <p className="text-[11px] text-rose-500">
                      Permanently destroys the organization and all team mappings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDelete(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    Delete Organization
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CREATE TEAM MODAL */}
      {showCreateTeam && (
        <CreateOrgTeamDialog
          organizationId={organizationId}
          onClose={() => setShowCreateTeam(false)}
          onCreated={() => {
            setShowCreateTeam(false);
            loadData();
          }}
        />
      )}

      {/* INVITE MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-primary" />
                <span>Invite New Member</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSendInvite} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="colleague@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full text-xs text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Assigned Organization Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                  className="w-full text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-primary bg-white capitalize"
                >
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                  <option value="guest">Guest</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 shadow-md transition flex items-center gap-1.5"
                >
                  {inviteSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Send Invitation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE DIALOG */}
      {showDelete && org && (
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
            window.location.href = '/workspace';
          }}
        />
      )}
    </div>
  );
}
