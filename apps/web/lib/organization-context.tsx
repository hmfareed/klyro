'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Organization architecture — per Oragnization Revamp specs:
 * - `01-architecture/system-architecture.md`: RequestContext { orgId, userId, roles }
 * - `01-architecture/multi-tenancy-and-rbac.md`: org roles Owner/Admin/Member/Guest,
 *   space/project roles, allow() = org_role AND resource grant AND NOT denied_by_policy
 * - `02-sections/global-shell.md`: org switcher remembers last org, deep-link switch
 * - `02-sections/home-dashboard.md`: scope toggle Me/Organization, single GET /v1/me/home
 * - `02-sections/people.md`: Active vs Invited vs Suspended semantics
 */

export type OrgRole = 'owner' | 'admin' | 'member' | 'guest';
export type HomeScope = 'me' | 'org';

const STORAGE_ORG_KEY = 'klyro:selectedOrgId';
const STORAGE_SCOPE_KEY = 'klyro:homeScope';
const STORAGE_CHECKLIST_KEY = 'klyro:checklistDismissed';

export interface OrgCounters {
  activeProjects: number;
  totalProjects: number;
  archivedProjects: number;
  openTasks: number;
  overdueTasks: number;
  dueThisWeekTasks: number;
  completedTasks: number;
  activeMembers: number;
  pendingInvites: number;
  upcomingMeetings: number;
}

export interface ChecklistStep {
  id: 'team' | 'invite' | 'project';
  label: string;
  complete: boolean;
  subtitle: string;
  cta: string;
}

interface OrganizationContextValue {
  organizations: any[];
  selectedOrgId: string | null;
  selectedOrg: any | null;
  orgTeams: any[];
  members: any[];
  pendingInvites: any[];
  projects: any[];
  tasks: any[];
  meetings: any[];
  loading: boolean;
  scope: HomeScope;
  setScope: (s: HomeScope) => void;
  myRole: OrgRole | null;
  canManage: boolean;
  isOwner: boolean;
  counters: OrgCounters;
  checklist: ChecklistStep[];
  checklistProgress: { done: number; total: number };
  checklistDismissed: boolean;
  dismissChecklist: () => void;
  selectOrg: (id: string | null) => void;
  refresh: () => Promise<void>;
  greeting: string;
}

const OrganizationContext = createContext<OrganizationContextValue | undefined>(undefined);

function getGreeting(timezone?: string): string {
  try {
    const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const hour = Number(
      new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz }).format(new Date())
    );
    if (hour < 5) return 'Good night';
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  } catch {
    const h = new Date().getHours();
    if (h < 5) return 'Good night';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }
}

/** Health per home-dashboard.md: at risk if overdue tasks exist or due-soon pile-up. */
export function computeProjectHealth(project: any, projectTasks: any[]): 'On track' | 'At risk' | 'Off track' {
  const open = projectTasks.filter((t) => t.status !== 'done');
  const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
  if (overdue >= 3 || (open.length > 0 && overdue / open.length > 0.5)) return 'Off track';
  if (overdue > 0) return 'At risk';
  const dueSoon = open.filter((t) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate).getTime() - Date.now();
    return d > 0 && d < 7 * 86400000;
  }).length;
  if (open.length >= 5 && dueSoon / open.length > 0.3) return 'At risk';
  return 'On track';
}

export function OrgProvider({
  children,
  initialOrganizations = [],
  initialSelectedOrgId = null,
  user,
  workspaceData,
}: {
  children: React.ReactNode;
  initialOrganizations?: any[];
  initialSelectedOrgId?: string | null;
  user?: any;
  workspaceData?: {
    projects: any[];
    tasks: any[];
    meetings: any[];
    members: any[];
  };
}) {
  const [organizations, setOrganizations] = useState<any[]>(initialOrganizations);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(initialSelectedOrgId);
  const [selectedOrg, setSelectedOrg] = useState<any | null>(null);
  const [orgTeams, setOrgTeams] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>(workspaceData?.members || []);
  const [pendingInvites, setPendingInvites] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>(workspaceData?.projects || []);
  const [tasks, setTasks] = useState<any[]>(workspaceData?.tasks || []);
  const [meetings, setMeetings] = useState<any[]>(workspaceData?.meetings || []);
  const [loading, setLoading] = useState(false);
  const [scope, setScopeState] = useState<HomeScope>(() => {
    if (typeof window === 'undefined') return 'me';
    return (window.localStorage.getItem(STORAGE_SCOPE_KEY) as HomeScope) || 'me';
  });
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  // Restore last org per global-shell.md ("Remember last org per user")
  useEffect(() => {
    if (initialSelectedOrgId) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_ORG_KEY);
      if (saved) setSelectedOrgId(saved);
    } catch { /* noop */ }
    try {
      if (window.localStorage.getItem(STORAGE_CHECKLIST_KEY) === '1') setChecklistDismissed(true);
    } catch { /* noop */ }
  }, [initialSelectedOrgId]);

  // Keep scope default per home-dashboard.md: Member -> Me, Admin -> Organization
  const myRole = useMemo<OrgRole | null>(() => {
    if (!selectedOrg) return null;
    return (selectedOrg.myRole as OrgRole) || null;
  }, [selectedOrg]);

  useEffect(() => {
    if (!selectedOrgId) return;
    if (typeof window !== 'undefined' && !window.localStorage.getItem(STORAGE_SCOPE_KEY)) {
      setScopeState(myRole === 'owner' || myRole === 'admin' ? 'org' : 'me');
    }
  }, [myRole, selectedOrgId]);

  const setScope = useCallback((s: HomeScope) => {
    setScopeState(s);
    try { window.localStorage.setItem(STORAGE_SCOPE_KEY, s); } catch { /* noop */ }
  }, []);

  const dismissChecklist = useCallback(() => {
    setChecklistDismissed(true);
    try { window.localStorage.setItem(STORAGE_CHECKLIST_KEY, '1'); } catch { /* noop */ }
  }, []);

  const selectOrg = useCallback((id: string | null) => {
    setSelectedOrgId(id);
    try {
      if (id) window.localStorage.setItem(STORAGE_ORG_KEY, id);
      else window.localStorage.removeItem(STORAGE_ORG_KEY);
    } catch { /* noop */ }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [orgsRes] = await Promise.all([fetch('/api/v1/organizations').then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] }))]);
      setOrganizations(orgsRes.data || []);
      if (!selectedOrgId) return;
      const [oRes, tRes, mRes, iRes, pRes] = await Promise.all([
        fetch(`/api/v1/organizations/${selectedOrgId}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/v1/organizations/${selectedOrgId}/teams`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/v1/organizations/${selectedOrgId}/members`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/v1/organizations/${selectedOrgId}/invitations`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/v1/organizations/${selectedOrgId}/projects`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (oRes?.data) setSelectedOrg(oRes.data);
      if (tRes) setOrgTeams(tRes.data?.data || tRes.data || []);
      if (mRes) setMembers(mRes.data || []);
      if (iRes) setPendingInvites((iRes.data || []).filter((x: any) => x.status === 'pending' || !x.status));
      if (pRes) setProjects((prev) => {
        const orgProjects = pRes.data || [];
        const seen = new Set(orgProjects.map((p: any) => p.id || p._id));
        return [...orgProjects, ...prev.filter((p: any) => !seen.has(p.id || p._id))];
      });
    } finally {
      setLoading(false);
    }
  }, [selectedOrgId]);

  // Initial org list + org detail load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (organizations.length === 0) {
        try {
          const res = await fetch('/api/v1/organizations');
          if (res.ok && !cancelled) {
            const json = await res.json();
            setOrganizations(json.data || []);
          }
        } catch { /* offline */ }
      }
      if (!selectedOrgId) { setSelectedOrg(null); setOrgTeams([]); return; }
      setLoading(true);
      try {
        const [oRes, tRes, mRes, iRes] = await Promise.all([
          fetch(`/api/v1/organizations/${selectedOrgId}`),
          fetch(`/api/v1/organizations/${selectedOrgId}/teams`),
          fetch(`/api/v1/organizations/${selectedOrgId}/members`),
          fetch(`/api/v1/organizations/${selectedOrgId}/invitations`),
        ]);
        if (cancelled) return;
        if (oRes.ok) setSelectedOrg((await oRes.json()).data);
        if (tRes.ok) { const j = await tRes.json(); setOrgTeams(j.data?.data || j.data || []); }
        if (mRes.ok) setMembers((await mRes.json()).data || []);
        if (iRes.ok) {
          const j = await iRes.json();
          setPendingInvites((j.data || []).filter((x: any) => x.status === 'pending' || !x.status));
        }
      } catch { /* noop */ } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrgId]);

  // Sync from workspace page state (single source lives in page until fully migrated)
  useEffect(() => {
    if (workspaceData?.projects) setProjects(workspaceData.projects);
    if (workspaceData?.tasks) setTasks(workspaceData.tasks);
    if (workspaceData?.meetings) setMeetings(workspaceData.meetings);
    if (workspaceData?.members) setMembers((prev) => (selectedOrgId ? prev : workspaceData.members || []));
  }, [workspaceData?.projects, workspaceData?.tasks, workspaceData?.meetings, workspaceData?.members, selectedOrgId]);

  const counters = useMemo<OrgCounters>(() => {
    // Strict Personal-vs-Organization split: org scope shows ONLY that org's
    // spaces; Personal shows ONLY spaces with zero org linkage — never mixed.
    const orgIdOf = (p: any): string | null => {
      const raw = p?.organizationId;
      if (!raw) return null;
      if (typeof raw === 'string') return raw.trim() || null;
      const id = (raw as any).id || (raw as any)._id;
      return id ? String(id) : null;
    };
    const displayProjects = selectedOrgId
      ? projects.filter((p) => orgIdOf(p) === selectedOrgId)
      : projects.filter((p) => !orgIdOf(p) || (p as any).myRole);
    const scopedTasks = scope === 'org' || !user
      ? tasks
      : tasks.filter((t) => {
          const aid = t.assignee?.id || t.assigneeId || t.assignee;
          return aid === user.id || aid === user._id;
        });
    const open = scopedTasks.filter((t) => t.status !== 'done');
    const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
    const dueThisWeek = open.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate).getTime() - Date.now();
      return d >= 0 && d < 7 * 86400000;
    }).length;
    const upcoming = meetings.filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date()).length;
    return {
      activeProjects: displayProjects.filter((p) => p.status !== 'archived').length,
      totalProjects: displayProjects.length,
      archivedProjects: displayProjects.filter((p) => p.status === 'archived').length,
      openTasks: open.length,
      overdueTasks: overdue,
      dueThisWeekTasks: dueThisWeek,
      completedTasks: scopedTasks.filter((t) => t.status === 'done').length,
      activeMembers: members.length,
      pendingInvites: pendingInvites.length,
      upcomingMeetings: upcoming,
    };
  }, [projects, tasks, meetings, members, pendingInvites, selectedOrgId, scope, user]);

  const checklist = useMemo<ChecklistStep[]>(() => [
    {
      id: 'team', label: 'Create first team', complete: orgTeams.length > 0,
      subtitle: orgTeams.length > 0 ? `${orgTeams.length} created` : 'None yet', cta: 'Create',
    },
    {
      id: 'invite', label: 'Invite teammates', complete: members.length > 1 || pendingInvites.length > 0,
      // Fix audit #1: never conflate pending with active.
      subtitle: `${members.length} active${pendingInvites.length > 0 ? `, ${pendingInvites.length} pending` : ''}`,
      cta: 'Invite',
    },
    {
      id: 'project', label: 'Create project', complete: counters.totalProjects > 0,
      subtitle: counters.totalProjects > 0 ? `${counters.totalProjects} created` : 'None yet', cta: 'Create',
    },
  ], [orgTeams, members, pendingInvites, counters.totalProjects]);

  const checklistProgress = useMemo(() => ({
    done: checklist.filter((s) => s.complete).length,
    total: checklist.length,
  }), [checklist]);

  const greeting = useMemo(() => getGreeting(user?.timezone), [user?.timezone]);

  const value: OrganizationContextValue = {
    organizations, selectedOrgId, selectedOrg, orgTeams, members, pendingInvites,
    projects, tasks, meetings, loading, scope, setScope,
    myRole, canManage: myRole === 'owner' || myRole === 'admin', isOwner: myRole === 'owner',
    counters, checklist, checklistProgress, checklistDismissed, dismissChecklist,
    selectOrg, refresh, greeting,
  };

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization() {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error('useOrganization must be used within OrgProvider');
  return ctx;
}

export { STORAGE_ORG_KEY };
