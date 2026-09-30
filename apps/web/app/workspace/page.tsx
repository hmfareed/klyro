'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Home,
  FolderKanban,
  CheckSquare,
  Flag,
  GitBranch,
  Calendar,
  Users,
  Building2,
  MessageSquare,
  Video,
  HardDrive,
  Sparkles,
  HelpCircle,
  Settings,
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  ArrowRight,
  Check,
  User,
  UserPlus,
  X,
  LogOut,
  Sun,
  Moon,
  Code2,
  Zap,
  LayoutGrid,
  MoreHorizontal,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
import { useTheme } from '@/lib/theme-context';
import { KanbanBoard } from '@/components/workspace/KanbanBoard';
import { TaskDetailModal } from '@/components/workspace/TaskDetailModal';
import { CreateTaskModal } from '@/components/workspace/CreateTaskModal';
import { JoinModal } from '@/components/workspace/JoinModal';
import { ShareTaskModal } from '@/components/workspace/ShareTaskModal';
import { ShareProjectModal } from '@/components/workspace/ShareProjectModal';
import { ProjectsView } from '@/components/workspace/ProjectsView';
import { SpacesDirectory } from '@/components/workspace/SpacesDirectory';
import { MilestonesView } from '@/components/workspace/MilestonesView';
import { RoadmapView } from '@/components/workspace/RoadmapView';
import { DevelopmentView } from '@/components/workspace/DevelopmentView';
import { AutomationsView } from '@/components/workspace/AutomationsView';
import { MeetingsView } from '@/components/workspace/MeetingsView';
import { ChannelChat } from '@/components/chat/ChannelChat';
import { CalendarView } from '@/components/workspace/CalendarView';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { TeamsPage } from '@/components/teams/TeamsPage';
import { TeamDetail } from '@/components/teams/TeamDetail';
import { NoOrganization } from '@/components/teams/NoOrganization';
import { OrganizationSwitcher, CreateOrganizationDialog } from '@/components/organizations/OrganizationSwitcher';
import { OrganizationView } from '@/components/organizations/OrganizationView';
import { OrgHomeDashboard } from '@/components/organizations/OrgHomeDashboard';
import { AccountSwitcher } from '@/components/accounts/AccountSwitcher';
import { AiAssistantPanel } from '@/components/ai/AiAssistantPanel';

/** Audit #9: timezone-aware greeting (also in lib/organization-context.tsx). */
function getTimeAwareGreeting(timezone?: string): string {
  try {
    const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz }).format(new Date()));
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

const SPACE_PALETTE = ['#0C66E4', '#F97316', '#0284C7', '#E11D48', '#059669', '#7C3AED', '#D97706'];
function getSpaceColor(name: string): string {
  if (!name) return SPACE_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SPACE_PALETTE[Math.abs(hash) % SPACE_PALETTE.length];
}

export default function WorkspaceDashboard() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close top-right profile menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
        setThemeMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Redirect if unauthenticated once auth check settles
  useEffect(() => {
    if (!authLoading && !user) {
      window.location.href = '/auth/login';
    }
  }, [authLoading, user]);

  // Navigation State
  const [activeNav, setActiveNav] = useState('Home');
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  // Spec §46-47: My Tasks sections + Join Task + Share
  const [myTasksFilter, setMyTasksFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [shareTask, setShareTask] = useState<any | null>(null);
  const [shareProject, setShareProject] = useState<any | null>(null);
  const [createdProjectKey, setCreatedProjectKey] = useState<string | null>(null);
  const [createDefaultStatus, setCreateDefaultStatus] = useState('backlog');
  // Teams directory / detail drill-down
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  // §2/§62 — organization is the top-level scope; workspace stays personal.
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrg, setSelectedOrg] = useState<any | null>(null);
  const [orgTeams, setOrgTeams] = useState<any[]>([]);
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [orgReloadTrigger, setOrgReloadTrigger] = useState(0);
  // Org home architecture (home-dashboard.md): scope toggle + pending invites + checklist state.
  const [homeScope, setHomeScope] = useState<'me' | 'org'>('me');
  const [pendingInvites, setPendingInvites] = useState<any[]>([]);
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  // Space View State (Revamp Jira-inspired workspace + spaces.md: Overview, Projects, Roadmap, Members, Settings)
  const [spaceTab, setSpaceTab] = useState<'overview' | 'list' | 'board' | 'calendar' | 'files' | 'members' | 'settings'>('list');
  const [spaceMembers, setSpaceMembers] = useState<any[]>([]);
  const [spaceMembersLoading, setSpaceMembersLoading] = useState(false);
  const [spaceSearchQuery, setSpaceSearchQuery] = useState('');
  const [spaceStatusFilter, setSpaceStatusFilter] = useState('all');
  const [spaceSortBy, setSpaceSortBy] = useState('last_activity');
  // revamp.md §11: Group button groups items by status, assignee, priority, type, or none.
  const [spaceGroupBy, setSpaceGroupBy] = useState<'none' | 'status' | 'assignee' | 'priority'>('none');

  const handleOrgSelect = useCallback((id: string | null) => {
    setSelectedOrgId(id);
    setSelectedTeamId(null);
  }, []);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<any | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [currentProject, setCurrentProject] = useState<any | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State for Modals
  const [modalForm, setModalForm] = useState({
    name: '',
    key: '',
    description: '',
    color: '#2563EB',
    visibility: 'workspace',
    ownerTeamId: '',
    title: '',
    priority: 'medium',
    status: 'todo',
    dueDate: '',
    meetingDate: '',
    meetingTime: '10:00',
    meetingDurationMinutes: 30,
    email: '',
    role: 'member',
  });
  const [modalSubmitting, setModalSubmitting] = useState(false);

  // Fetch selected organization details & teams
  useEffect(() => {
    if (!selectedOrgId) {
      setSelectedOrg(null);
      setOrgTeams([]);
      return;
    }
    async function loadOrgData() {
      try {
        const [oRes, tRes, mRes, iRes, pRes] = await Promise.all([
          fetch(`/api/v1/organizations/${selectedOrgId}`),
          fetch(`/api/v1/organizations/${selectedOrgId}/teams`),
          fetch(`/api/v1/organizations/${selectedOrgId}/members`),
          fetch(`/api/v1/organizations/${selectedOrgId}/invitations`),
          fetch(`/api/v1/organizations/${selectedOrgId}/projects`),
        ]);
        if (oRes.ok) {
          const json = await oRes.json();
          setSelectedOrg(json.data);
          // home-dashboard.md: default scope Organization for Admin, Me for Member.
          const role = json.data?.myRole;
          setHomeScope(role === 'owner' || role === 'admin' ? 'org' : 'me');
        }
        if (tRes.ok) {
          const json = await tRes.json();
          setOrgTeams(json.data?.data || json.data || []);
        }
        if (mRes.ok) {
          const json = await mRes.json();
          setMembers(json.data || []);
        }
        if (iRes && iRes.ok) {
          const json = await iRes.json();
          setPendingInvites((json.data || []).filter((x: any) => x.status === 'pending' || !x.status));
        }
        if (pRes && pRes.ok) {
          const pJson = await pRes.json();
          const orgProjects = pJson.data || [];
          if (orgProjects.length > 0) {
            setProjects((prev) => {
              const seen = new Set(orgProjects.map((p: any) => p.id || p._id));
              const remaining = prev.filter((p: any) => !seen.has(p.id || p._id));
              return [...orgProjects, ...remaining];
            });
            setCurrentProject((prevCurr: any) => {
              if (prevCurr && orgProjects.some((p: any) => (p.id || p._id) === (prevCurr.id || prevCurr._id))) {
                return prevCurr;
              }
              return orgProjects[0];
            });
          }
        }
      } catch (err) {
        console.error('Failed to load organization data:', err);
      }
    }
    loadOrgData();
  }, [selectedOrgId]);

  // spaces.md Space home → Members tab: load project members on demand.
  useEffect(() => {
    const pid = currentProject?.id || currentProject?._id;
    if (spaceTab !== 'members' || !pid) return;
    let cancelled = false;
    setSpaceMembersLoading(true);
    fetch(`/api/v1/projects/${pid}/members`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => { if (!cancelled) setSpaceMembers(json.data || []); })
      .catch(() => { if (!cancelled) setSpaceMembers([]); })
      .finally(() => { if (!cancelled) setSpaceMembersLoading(false); });
    return () => { cancelled = true; };
  }, [spaceTab, currentProject]);

  // tasks-and-workflows.md: Quick add (`C` anywhere) — opens Create Task when not typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'c' && e.key !== 'C') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (activeNav !== 'Tasks' && activeNav !== 'Spaces') return;
      if (showCreateTask || selectedTask) return;
      e.preventDefault();
      setCreateDefaultStatus('backlog');
      setShowCreateTask(true);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activeNav, showCreateTask, selectedTask]);

  // 1. Fetch initial workspaces and organizations concurrently (§62)
  useEffect(() => {
    async function loadInitialData() {
      try {
        setLoading(true);
        const [wsRes, orgsRes] = await Promise.all([
          fetch('/api/v1/workspaces'),
          fetch('/api/v1/organizations'),
        ]);
        if (wsRes.ok) {
          const json = await wsRes.json();
          const wsList = json.data || [];
          setWorkspaces(wsList);
          if (wsList.length > 0) {
            setCurrentWorkspace(wsList[0]);
          }
        }
        if (orgsRes.ok) {
          const orgsJson = await orgsRes.json();
          setOrganizations(orgsJson.data || []);
        }
      } catch (err) {
        console.error('Failed to load initial workspace data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadInitialData();
  }, [orgReloadTrigger]);

  // 2. Fetch projects & members when current workspace changes
  useEffect(() => {
    if (!currentWorkspace?.id && !currentWorkspace?._id) {
      setProjects([]);
      setMembers([]);
      setMeetings([]);
      return;
    }
    const wsId = currentWorkspace.id || currentWorkspace._id;

    async function loadWorkspaceData() {
      try {
        // Projects (workspace) + joined projects (other workspaces, via key)
        const [pRes, jRes] = await Promise.all([
          fetch(`/api/v1/workspaces/${wsId}/projects`),
          fetch('/api/v1/projects/joined'),
        ]);
        if (pRes.ok) {
          const pJson = await pRes.json();
          const pList = pJson.data || [];
          let merged = [...pList];
          if (jRes.ok) {
            const jJson = await jRes.json();
            const seen = new Set(pList.map((p: any) => p.id || p._id));
            for (const jp of jJson.data || []) {
              if (!seen.has(jp.id || jp._id)) {
                seen.add(jp.id || jp._id);
                merged.push(jp);
              }
            }
          }
          setProjects(merged);
          if (merged.length > 0) {
            setCurrentProject(merged[0]);
          } else {
            setCurrentProject(null);
          }
        }

        // Members
        const mRes = await fetch(`/api/v1/workspaces/${wsId}/members`);
        if (mRes.ok) {
          const mJson = await mRes.json();
          setMembers(mJson.data || []);
        }

        // Meetings
        const mtRes = await fetch(`/api/v1/workspaces/${wsId}/meetings`);
        if (mtRes.ok) {
          const mtJson = await mtRes.json();
          setMeetings(mtJson.data || []);
        }
      } catch (err) {
        console.error('Failed to load workspace data:', err);
      }
    }
    loadWorkspaceData();
  }, [currentWorkspace]);

  // 3. Fetch tasks — workspace-level My Tasks (§46) with project scoping.
  // projectFilter 'all' → workspace tasks endpoint (personal + project +
  // shared, filtered by myTasksFilter). Specific project → project endpoint.
  useEffect(() => {
    const wsId = currentWorkspace?.id || currentWorkspace?._id;
    if (!wsId) {
      setTasks([]);
      return;
    }

    async function loadTasks() {
      try {
        if (projectFilter !== 'all') {
          const res = await fetch(`/api/v1/projects/${projectFilter}/tasks`);
          if (res.ok) {
            const json = await res.json();
            setTasks(json.data || []);
          }
          return;
        }
        const res = await fetch(
          `/api/v1/workspaces/${wsId}/tasks?filter=${encodeURIComponent(myTasksFilter)}&limit=100`
        );
        if (res.ok) {
          const json = await res.json();
          setTasks(json.data || []);
        }
      } catch (err) {
        console.error('Failed to load tasks:', err);
      }
    }
    loadTasks();
  }, [currentWorkspace, projectFilter, myTasksFilter]);

  // Refresh helper for My Tasks sections.
  const refreshTasks = async () => {
    const wsId = currentWorkspace?.id || currentWorkspace?._id;
    if (!wsId) return;
    try {
      if (projectFilter !== 'all') {
        const res = await fetch(`/api/v1/projects/${projectFilter}/tasks`);
        if (res.ok) {
          const json = await res.json();
          setTasks(json.data || []);
        }
        return;
      }
      const res = await fetch(
        `/api/v1/workspaces/${wsId}/tasks?filter=${encodeURIComponent(myTasksFilter)}&limit=100`
      );
      if (res.ok) {
        const json = await res.json();
        setTasks(json.data || []);
      }
    } catch (err) {
      console.error('Failed to refresh tasks:', err);
    }
  };

  // Toggle task completion
  const toggleTask = async (taskId: string) => {
    const task = tasks.find((t) => (t.id || t._id) === taskId);
    if (!task) return;

    const newStatus = task.status === 'done' ? 'todo' : 'done';

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => ((t.id || t._id) === taskId ? { ...t, status: newStatus } : t))
    );

    try {
      await fetch(`/api/v1/tasks/${taskId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch {
      // Revert if error
      setTasks((prev) =>
        prev.map((t) => ((t.id || t._id) === taskId ? { ...t, status: task.status } : t))
      );
    }
  };

  // Move task status from Kanban
  const handleMoveTask = async (taskId: string, newStatus: string) => {
    setTasks((prev) =>
      prev.map((t) => ((t.id || t._id) === taskId ? { ...t, status: newStatus } : t))
    );

    try {
      await fetch(`/api/v1/tasks/${taskId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch (err) {
      console.error('Failed to move task:', err);
    }
  };

  // Update task details from modal
  const handleUpdateTask = async (taskId: string, updates: Record<string, any>) => {
    setTasks((prev) =>
      prev.map((t) => ((t.id || t._id) === taskId ? { ...t, ...updates } : t))
    );

    try {
      await fetch(`/api/v1/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch (err) {
      console.error('Failed to update task:', err);
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => (t.id || t._id) !== taskId));

    try {
      await fetch(`/api/v1/tasks/${taskId}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  // Delete one, several, or all projects (cascade: tasks, roadmaps, …).
  const handleDeleteProjects = async (ids: string[]) => {
    const wsId = currentWorkspace?.id || currentWorkspace?._id;
    if (!wsId) return { deleted: [], failed: ids.map((id) => ({ id, error: 'No workspace selected.' })) };
    try {
      const res = await fetch(`/api/v1/workspaces/${wsId}/projects/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectIds: ids }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { deleted: [], failed: ids.map((id) => ({ id, error: json.error || 'Delete failed.' })) };
      }
      const deleted: string[] = json.data?.deleted || [];
      const failed: { id: string; error: string }[] = json.data?.failed || [];
      if (deleted.length > 0) {
        const deletedSet = new Set(deleted);
        setProjects((prev) => prev.filter((p) => !deletedSet.has(p.id || p._id)));
        const curId = currentProject?.id || currentProject?._id;
        if (curId && deletedSet.has(curId)) {
          setCurrentProject(null);
          setProjectFilter('all');
        }
        refreshTasks();
      }
      return { deleted, failed };
    } catch (err) {
      console.error('Failed to delete projects:', err);
      return { deleted: [], failed: ids.map((id) => ({ id, error: 'Delete failed.' })) };
    }
  };
  // Spec §62: duplicate — refresh list after copy lands with a new key.
  const handleDuplicateTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = await res.json();
        setTasks((prev) => [json.data, ...prev]);
      }
    } catch (err) {
      console.error('Failed to duplicate task:', err);
    }
  };

  // Spec §64: archive / unarchive.
  const handleArchiveTask = async (taskId: string, archived: boolean) => {
    setTasks((prev) =>
      prev.map((t) => ((t.id || t._id) === taskId ? { ...t, archivedAt: archived ? new Date().toISOString() : null } : t))
    );
    try {
      await fetch(`/api/v1/tasks/${taskId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      });
      refreshTasks();
    } catch (err) {
      console.error('Failed to archive task:', err);
    }
  };

  // Spec §48: leave shared task.
  const handleLeaveTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => (t.id || t._id) !== taskId));
    try {
      await fetch(`/api/v1/tasks/${taskId}/leave`, { method: 'POST' });
    } catch (err) {
      console.error('Failed to leave task:', err);
    }
  };

  // Handle Quick Modal Submissions
  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalSubmitting(true);

    try {
      let wsId = currentWorkspace?.id || currentWorkspace?._id;

      // If user has no workspace yet, create one automatically
      if (!wsId && activeModal === 'create-project') {
        const wsRes = await fetch('/api/v1/workspaces', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: user?.name ? `${user.name}'s Workspace` : 'My Workspace',
          }),
        });
        if (wsRes.ok) {
          const wsJson = await wsRes.json();
          wsId = wsJson.data?.id || wsJson.data?._id;
          setCurrentWorkspace(wsJson.data);
          setWorkspaces((prev) => [wsJson.data, ...prev]);
        }
      }

      const projId = currentProject?.id || currentProject?._id;

      if (activeModal === 'create-workspace') {
        const res = await fetch('/api/v1/workspaces', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: modalForm.name.trim(),
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setWorkspaces((prev) => [json.data, ...prev]);
          setCurrentWorkspace(json.data);
          setActiveModal(null);
        }
      } else if (activeModal === 'create-project' && wsId) {
        const key = modalForm.key.trim() || modalForm.name.slice(0, 3).toUpperCase();
        const res = await fetch(`/api/v1/workspaces/${wsId}/projects`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: modalForm.name.trim(),
            key: key.replace(/[^A-Z]/g, '') || 'PRJ',
            description: modalForm.description.trim(),
            color: modalForm.color,
            visibility: modalForm.visibility,
            organizationId: selectedOrgId || undefined,
            ownerTeamId: modalForm.ownerTeamId || undefined,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setProjects((prev) => [json.data, ...prev]);
          setCurrentProject(json.data);
          setActiveModal(null);
          // Surface the auto-generated project key immediately.
          if (json.data?.joinKey) {
            setCreatedProjectKey(json.data.joinKey);
            setShareProject(json.data);
          }
        }
      } else if (activeModal === 'invite-members' && wsId) {
        const res = await fetch(`/api/v1/workspaces/${wsId}/members`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: modalForm.email,
            role: modalForm.role,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setMembers((prev) => [...prev, json.data]);
          setActiveModal(null);
        }
      } else if (activeModal === 'schedule-meeting' && wsId) {
        const startStr = modalForm.meetingDate
          ? `${modalForm.meetingDate}T${modalForm.meetingTime || '10:00'}:00`
          : new Date(Date.now() + 3600000).toISOString();
        const startDate = new Date(startStr);
        const endDate = new Date(startDate.getTime() + (modalForm.meetingDurationMinutes || 30) * 60000);

        const res = await fetch(`/api/v1/workspaces/${wsId}/meetings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: modalForm.title.trim() || 'Team Sync',
            projectId: projId || undefined,
            scheduledStart: startDate.toISOString(),
            scheduledEnd: endDate.toISOString(),
            notes: modalForm.description.trim(),
            agenda: [],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setMeetings((prev) => [...prev, json.data]);
          setActiveModal(null);
        }
      } else {
        setActiveModal(null);
      }
    } catch (err) {
      console.error('Modal submit error:', err);
    } finally {
      setModalSubmitting(false);
      setModalForm({
        name: '',
        key: '',
        description: '',
        color: '#2563EB',
        visibility: 'workspace',
        ownerTeamId: '',
        title: '',
        priority: 'medium',
        status: 'todo',
        dueDate: '',
        meetingDate: '',
        meetingTime: '10:00',
        meetingDurationMinutes: 30,
        email: '',
        role: 'member',
      });
    }
  };

  // User Profile Helpers
  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  const userDisplayName = user?.name || 'User';
  const userHandle = user?.username ? `@${user.username}` : user?.email || '@user';
  const workspaceDisplayName =
    currentWorkspace?.name || (user?.name ? `${user.name}'s Workspace` : 'Workspace');

  // Derived KPI metrics scoped to Personal vs Org (Doc 23 §3.2)
  const displayProjects = selectedOrgId
    ? projects.filter((p) => p.organizationId === selectedOrgId)
    : projects.filter((p) => !p.organizationId);

  const activeProjectsCount = displayProjects.filter((p) => p.status !== 'archived').length;

  const displayTasks = selectedOrgId
    ? tasks.filter((t) => !t.projectId || displayProjects.some((p) => (p.id || p._id) === (t.projectId?.id || t.projectId)))
    : tasks;

  const openTasksCount = displayTasks.filter((t) => t.status !== 'done').length;

  const teamMembersCount = selectedOrgId
    ? (selectedOrg?.counters?.members || members.length)
    : 1;

  // Project Health Calculation
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const progressPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  if (authLoading && !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-sunken">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-medium text-slate-500">Loading your workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#F8FAFC] dark:bg-black text-slate-900 dark:text-white font-sans antialiased overflow-hidden">
      {/* ---------------- LEFT SIDEBAR ---------------- */}
      <aside className="w-64 flex-shrink-0 bg-white dark:bg-black border-r border-[#EDF1F7] dark:border-zinc-800 flex flex-col justify-between select-none">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Brand Logo Header */}
          <div className="px-5 py-4 border-b border-[#EDF1F7] dark:border-zinc-800 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <Logo size="sm" theme={resolvedTheme === 'dark' ? 'dark' : 'light'} showTagline={false} />
            </Link>
          </div>

          {/* Organization Switcher — the company scope teams live in (§62) */}
          <div className="px-3 pt-3">
            <OrganizationSwitcher
              selectedId={selectedOrgId}
              onSelect={handleOrgSelect}
              onCreateRequested={() => setShowCreateOrg(true)}
              organizations={organizations}
              reloadTrigger={orgReloadTrigger}
            />
          </div>

          {/* Navigation Items */}
          {selectedOrgId ? (
            /* Revamp Sidebar Navigation (When Organization is Selected) */
            <div className="flex flex-col flex-1 min-h-0 pt-2">
              {/* Primary Navigation matching @[Klyro revamp] + milestones, roadmap, and Ai */}
              <nav className="px-3 space-y-1 text-[13px]">
                {[
                  { name: 'Home', icon: Home },
                  { name: 'Spaces', icon: LayoutGrid },
                  { name: 'Projects', icon: FolderKanban },
                  { name: 'Milestones', icon: Flag },
                  { name: 'Roadmaps', icon: GitBranch },
                  { name: 'People', icon: Users },
                  { name: 'AI Assistant', label: 'AI Assistant', icon: Sparkles },
                  { name: 'Settings', icon: Settings },
                ].map((item) => {
                  const active = activeNav === item.name || (item.name === 'Spaces' && activeNav === 'Spaces');
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        if (item.name === 'People') {
                          setSelectedTeamId(null);
                        }
                        setActiveNav(item.name);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition ${
                        active
                          ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <item.icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#0C66E4] dark:text-white' : 'text-slate-400 dark:text-zinc-400'}`} />
                      <span className="truncate">{item.label || item.name}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Your Spaces Section (§4.2) */}
              <div className="mt-3 flex min-h-0 flex-1 flex-col px-3">
                <div className="flex shrink-0 items-center justify-between px-2 pb-2 pt-1">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Your Spaces
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setModalForm({
                        name: '',
                        key: '',
                        description: '',
                        visibility: 'workspace',
                        color: '#0C66E4',
                      });
                      setActiveModal('create-project');
                    }}
                    aria-label="Create space"
                    title="Create space"
                    className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>

                {/* Spaces List */}
                <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-3">
                  {displayProjects.length === 0 ? (
                    <div className="px-2 py-3 text-center">
                      <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                        No spaces yet in this organization.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setModalForm({
                            name: '',
                            key: '',
                            description: '',
                            visibility: 'workspace',
                            color: '#0C66E4',
                          });
                          setActiveModal('create-project');
                        }}
                        className="mt-2 text-xs font-semibold text-[#0C66E4] dark:text-[#579DFF] hover:underline"
                      >
                        + Create space
                      </button>
                    </div>
                  ) : (
                    displayProjects.map((proj) => {
                      const isSelected =
                        (currentProject?.id || currentProject?._id) === (proj.id || proj._id) &&
                        activeNav === 'Spaces';
                      return (
                        <button
                          key={proj.id || proj._id}
                          type="button"
                          onClick={() => {
                            setCurrentProject(proj);
                            setProjectFilter(proj.id || proj._id);
                            setActiveNav('Spaces');
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition text-left ${
                            isSelected
                              ? 'bg-[#E9F2FF] text-[#0C66E4] font-semibold dark:bg-[#0C66E4] dark:text-white'
                              : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm"
                            style={{ backgroundColor: proj.color || getSpaceColor(proj.name || proj.key || 'S') }}
                          >
                            {(proj.key ? proj.key.slice(0, 2) : proj.name ? proj.name.slice(0, 1) : 'S').toUpperCase()}
                          </div>
                          <span className="truncate flex-1">{proj.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Account Switcher Row (GitHub-style multi-account switcher) */}
              <div className="px-3 pt-2">
                <AccountSwitcher />
              </div>

              {/* Personal Workspace Navigation Items */}
              <nav className="p-3 space-y-5 text-[13px]">
                {/* Top Home Link */}
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveNav('Home')}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium transition ${
                      activeNav === 'Home'
                        ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                    <span>Home</span>
                  </button>
                </div>

                {/* Group: WORK */}
                <div className="space-y-1">
                  <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Work
                  </div>
                  {[
                    { name: 'Projects', icon: FolderKanban },
                    { name: 'Tasks', icon: CheckSquare },
                    { name: 'Milestones', icon: Flag },
                    { name: 'Roadmaps', icon: GitBranch },
                    { name: 'Development', icon: Code2 },
                    { name: 'Automations', icon: Zap },
                    { name: 'Calendar', icon: Calendar },
                  ].map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setActiveNav(item.name)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                        activeNav === item.name
                          ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <item.icon className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>

                {/* Group: COLLABORATE */}
                <div className="space-y-1">
                  <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Collaborate
                  </div>
                  {[
                    { name: 'Organization', icon: Building2 },
                    { name: 'Teams', icon: Users },
                    { name: 'Chat', icon: MessageSquare },
                    { name: 'Meetings', icon: Video },
                    { name: 'Drive', icon: HardDrive },
                  ].map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        setSelectedTeamId(null);
                        setActiveNav(item.name);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg font-medium transition ${
                        activeNav === item.name
                          ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <item.icon className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>

                {/* AI Assistant */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveNav('AI Assistant')}
                    className={`w-full flex items-center justify-between px-3.5 py-2 rounded-lg font-medium transition ${
                      activeNav === 'AI Assistant'
                        ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Sparkles className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                      <span>AI Assistant</span>
                    </span>
                  </button>
                </div>
              </nav>
            </>
          )}
        </div>

        {/* Bottom Sidebar User Profile Bar (as in Image 2) */}
        <div className="p-3 border-t border-[#EDF1F7] dark:border-zinc-800 mt-auto">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900 transition text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={userDisplayName}
                  className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-zinc-700 shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#0C66E4] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                  {userInitials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {userDisplayName}
                </div>
                <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                  {userHandle}
                </div>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </button>
        </div>
      </aside>

      {/* ---------------- MAIN CONTENT AREA ---------------- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F8FAFC] dark:bg-black">
        {/* Top Navbar */}
        <header className="h-16 border-b border-[#EDF1F7] dark:border-zinc-800 px-6 flex items-center justify-between flex-shrink-0 bg-white dark:bg-black">
          {/* Quick Search */}
          <div className="relative w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              placeholder="Search anything..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl pl-10 pr-16 py-2 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-[#0C66E4] dark:focus:border-[#0C66E4] transition"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 dark:text-zinc-400 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-md px-1.5 py-0.5">
              ⌘K
            </kbd>
          </div>

          {/* User & Notification Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
              aria-label="Help"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
            <NotificationCenter />
            <ThemeToggle />
            <button
              type="button"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>

            {/* User Profile Menu (functions as the former sidebar bottom menu) */}
            <div ref={profileMenuRef} className="relative pl-3 border-l border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center rounded-full hover:ring-2 hover:ring-slate-200 dark:hover:ring-slate-700 transition focus:outline-none"
                aria-label="User profile menu"
                aria-expanded={profileMenuOpen}
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={userDisplayName}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-[11px] font-bold">
                    {userInitials}
                  </div>
                )}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-[#0A0A0A] border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-xl dark:shadow-2xl dark:shadow-black/70 p-2 z-50 space-y-1">
                  {/* User Profile Header (matching Jira Image 3) */}
                  <div className="px-3 py-2.5 flex items-center gap-3 border-b border-slate-100 dark:border-zinc-800">
                    {user?.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={userDisplayName}
                        className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-zinc-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#0C66E4] text-white flex items-center justify-center text-sm font-bold shrink-0">
                        {userInitials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{userDisplayName}</div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">{user?.email || userHandle}</div>
                    </div>
                  </div>

                  <Link
                    href="/u/me"
                    onClick={() => setProfileMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition"
                  >
                    <User className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                    <span>Profile</span>
                  </Link>

                  <Link
                    href="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition"
                  >
                    <Settings className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                    <span>Account settings</span>
                  </Link>

                  {/* Theme Selector with Flyout Submenu to the LEFT (matching Jira Image 2) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setThemeMenuOpen((v) => !v);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-xl transition select-none ${
                        themeMenuOpen
                          ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {/* Half-moon / theme contrast icon in Jira blue */}
                        <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#0C66E4]">
                          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor">
                            <circle cx="12" cy="12" r="9" strokeWidth="2" />
                            <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
                          </svg>
                        </span>
                        <span>Theme</span>
                      </div>
                      <ChevronRight className={`w-3.5 h-3.5 ${themeMenuOpen ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400'}`} />
                    </button>

                    {/* Flyout Submenu to the LEFT (matching Jira Image 2) */}
                    {themeMenuOpen && (
                      <div
                        className="absolute right-full mr-2 top-0 w-64 bg-white dark:bg-[#0A0A0A] border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-2xl p-2 z-50 space-y-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Option 1: Light */}
                        <button
                          type="button"
                          onClick={() => setTheme('light')}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition text-left ${
                            theme === 'light'
                              ? 'bg-[#E9F2FF] dark:bg-[#0C66E4]/15 text-slate-900 dark:text-white font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              theme === 'light'
                                ? 'border-2 border-[#0C66E4] bg-white dark:bg-black'
                                : 'border-2 border-slate-300 dark:border-zinc-600 bg-transparent'
                            }`}
                          >
                            {theme === 'light' && <span className="w-2 h-2 rounded-full bg-[#0C66E4]" />}
                          </span>

                          {/* Mini Window Preview: Light */}
                          <div className="w-12 h-8 rounded-md border border-slate-200 dark:border-zinc-700 bg-white p-1 flex flex-col justify-between shrink-0 shadow-xs">
                            <div className="h-1.5 w-full bg-slate-200 rounded-xs" />
                            <div className="space-y-0.5">
                              <div className="h-1 w-3/4 bg-slate-200 rounded-xs" />
                              <div className="h-1 w-1/2 bg-slate-100 rounded-xs" />
                            </div>
                          </div>

                          <span className="flex-1 font-semibold">Light</span>
                        </button>

                        {/* Option 2: Dark */}
                        <button
                          type="button"
                          onClick={() => setTheme('dark')}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition text-left ${
                            theme === 'dark'
                              ? 'bg-[#E9F2FF] dark:bg-[#0C66E4]/15 text-slate-900 dark:text-white font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              theme === 'dark'
                                ? 'border-2 border-[#0C66E4] bg-white dark:bg-black'
                                : 'border-2 border-slate-300 dark:border-zinc-600 bg-transparent'
                            }`}
                          >
                            {theme === 'dark' && <span className="w-2 h-2 rounded-full bg-[#0C66E4]" />}
                          </span>

                          {/* Mini Window Preview: Dark */}
                          <div className="w-12 h-8 rounded-md border border-zinc-700 bg-black p-1 flex flex-col justify-between shrink-0 shadow-xs">
                            <div className="h-1.5 w-full bg-zinc-800 rounded-xs" />
                            <div className="space-y-0.5">
                              <div className="h-1 w-3/4 bg-zinc-800 rounded-xs" />
                              <div className="h-1 w-1/2 bg-zinc-900 rounded-xs" />
                            </div>
                          </div>

                          <span className="flex-1 font-semibold">Dark</span>
                        </button>

                        {/* Option 3: Match browser */}
                        <button
                          type="button"
                          onClick={() => setTheme('system')}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition text-left ${
                            theme === 'system'
                              ? 'bg-[#E9F2FF] dark:bg-[#0C66E4]/15 text-slate-900 dark:text-white font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              theme === 'system'
                                ? 'border-2 border-[#0C66E4] bg-white dark:bg-black'
                                : 'border-2 border-slate-300 dark:border-zinc-600 bg-transparent'
                            }`}
                          >
                            {theme === 'system' && <span className="w-2 h-2 rounded-full bg-[#0C66E4]" />}
                          </span>

                          {/* Mini Window Preview: Match browser (50/50 split) */}
                          <div className="w-12 h-8 rounded-md border border-slate-300 dark:border-zinc-700 overflow-hidden flex shrink-0 shadow-xs">
                            <div className="w-1/2 h-full bg-black p-1 flex flex-col justify-between border-r border-zinc-800">
                              <div className="h-1.5 w-full bg-zinc-800 rounded-xs" />
                              <div className="h-1 w-full bg-zinc-700 rounded-xs" />
                            </div>
                            <div className="w-1/2 h-full bg-white p-1 flex flex-col justify-between">
                              <div className="h-1.5 w-full bg-slate-200 rounded-xs" />
                              <div className="h-1 w-full bg-slate-100 rounded-xs" />
                            </div>
                          </div>

                          <span className="flex-1 font-semibold">Match browser</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 dark:border-zinc-800 my-1" />

                  <Link
                    href="/onboarding"
                    onClick={() => setProfileMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-xl transition"
                  >
                    <UserPlus className="w-4 h-4 text-slate-400 dark:text-slate-400" />
                    <span>Switch account</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dashboard Scrollable Body */}
        <main className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* TAB 1: MY TASKS (§46) — personal + project + shared */}
          {activeNav === 'Tasks' && (
            <div className="space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">Tasks</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Personal tasks, project tasks, and tasks shared with you — one canonical list.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary"
                    title="Filter by project"
                  >
                    <option value="all">All projects + personal</option>
                    {projects.map((p) => (
                      <option key={p.id || p._id} value={p.id || p._id}>
                        {(p.key || 'KLY') + ' · ' + p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateDefaultStatus('backlog');
                      setShowCreateTask(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-sm transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Task</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowJoin(true)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:border-primary/50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Join Project</span>
                  </button>
                </div>
              </div>

              {/* My Tasks filter tabs (§46) */}
              <div className="flex items-center gap-1.5 flex-wrap text-xs font-semibold">
                {[
                  { id: 'all', label: 'My Tasks' },
                  { id: 'shared_with_me', label: 'Shared With Me' },
                  { id: 'assigned_to_me', label: 'Assigned to Me' },
                  { id: 'created_by_me', label: 'Created by Me' },
                  { id: 'joined', label: 'Joined' },
                  { id: 'completed', label: 'Completed' },
                  { id: 'archived', label: 'Archived' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMyTasksFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl border transition ${
                      myTasksFilter === f.id
                        ? 'bg-primary-soft border-primary/40 text-primary'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {tasks.length > 0 ? (
                <KanbanBoard
                  tasks={tasks}
                  onAddTask={(status) => {
                    setCreateDefaultStatus(status || 'backlog');
                    setShowCreateTask(true);
                  }}
                  onSelectTask={(task) => setSelectedTask(task)}
                  onMoveTask={handleMoveTask}
                />
              ) : (
                <div className="py-20 text-center bg-white border border-dashed border-slate-200 rounded-2xl space-y-3">
                  <CheckSquare className="w-10 h-10 text-primary mx-auto" />
                  <h4 className="text-sm font-bold text-slate-700">
                    {myTasksFilter === 'shared_with_me'
                      ? 'No shared tasks yet'
                      : myTasksFilter === 'archived'
                        ? 'No archived tasks'
                        : 'No tasks here yet'}
                  </h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    {myTasksFilter === 'shared_with_me' || myTasksFilter === 'joined'
                      ? 'Ask a teammate for a project key, then use Join Project.'
                      : 'Create a task to get started — personal or attached to a project.'}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateTask(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create Task</span>
                    </button>
                    {(myTasksFilter === 'shared_with_me' || myTasksFilter === 'joined') && (
                      <button
                        type="button"
                        onClick={() => setShowJoin(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold shadow-sm"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Join Project</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROJECTS VIEW */}
          {activeNav === 'Projects' && (
            <ProjectsView
              projects={projects}
              onSelectProject={(p) => {
                setCurrentProject(p);
                setProjectFilter(p.id || p._id);
                setActiveNav('Tasks');
              }}
              onSelectDevelopment={(p) => {
                setCurrentProject(p);
                setActiveNav('Development');
              }}
              onCreateProject={() => setActiveModal('create-project')}
              onShareProject={(p) => setShareProject(p)}
              onJoinProject={() => setShowJoin(true)}
              onDeleteProjects={handleDeleteProjects}
              currentWorkspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
              tasks={tasks}
              currentUserId={user?.id || (user as any)?._id || null}
            />
          )}

          {/* TAB: MILESTONES VIEW */}
          {activeNav === 'Milestones' && currentWorkspace && (
            <MilestonesView
              workspaceId={currentWorkspace.id || currentWorkspace._id}
              projects={projects}
              onSelectTask={(t) => setSelectedTask(t)}
              onRefreshTasks={refreshTasks}
            />
          )}

          {/* TAB: DEVELOPMENT & VCS VIEW */}
          {activeNav === 'Development' && currentWorkspace && (
            <DevelopmentView
              projects={projects}
              initialProjectId={currentProject?.id || currentProject?._id}
              onCreateProject={() => setActiveModal('create-project')}
            />
          )}

          {/* TAB: AUTOMATION ENGINE VIEW */}
          {activeNav === 'Automations' && currentWorkspace && (
            <AutomationsView
              workspaceId={currentWorkspace.id || currentWorkspace._id}
              projects={projects}
            />
          )}

          {/* TAB 3: ROADMAP VIEW */}
          {activeNav === 'Roadmaps' && (
            <RoadmapView
              currentProject={currentProject}
              projects={projects}
              onSelectProject={(p) => setCurrentProject(p)}
              onCreateProject={() => setActiveModal('create-project')}
            />
          )}

          {/* TAB 4: CALENDAR VIEW */}
          {activeNav === 'Calendar' && (
            <CalendarView
              tasks={tasks}
              meetings={meetings}
              onSelectTask={(t) => setSelectedTask(t)}
              onSelectMeeting={() => setActiveNav('Meetings')}
              onScheduleMeeting={() => setActiveModal('schedule-meeting')}
              onAddTask={() => {
                setCreateDefaultStatus('backlog');
                setShowCreateTask(true);
              }}
            />
          )}

          {/* TAB: NATIVE CHAT */}
          {activeNav === 'Chat' && currentWorkspace && (
            <div className="h-[calc(100vh-8.5rem)] -m-4 sm:-m-8 rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white">
              <ChannelChat
                workspaceId={currentWorkspace.id || currentWorkspace._id}
                projectId={currentProject?.id || currentProject?._id}
                projects={projects}
                teams={orgTeams}
                members={members}
                onStartMeeting={(params) => {
                  setActiveNav('Meetings');
                  if (params?.title) {
                    const wsId = currentWorkspace.id || currentWorkspace._id;
                    fetch('/api/v1/meetings/instant', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        workspaceId: wsId,
                        projectId: params.projectId,
                        title: params.title,
                      }),
                    })
                      .then((r) => r.json())
                      .then((res) => {
                        if (res.data) {
                          setMeetings((prev) => [res.data, ...prev]);
                        }
                      })
                      .catch(() => {});
                  }
                }}
                onSelectTask={(taskKeyOrId) => {
                  const found = tasks.find(
                    (t) =>
                      (t.taskKey && t.taskKey.toLowerCase() === taskKeyOrId.toLowerCase()) ||
                      t.id === taskKeyOrId ||
                      t._id === taskKeyOrId
                  );
                  if (found) {
                    setSelectedTask(found);
                  } else {
                    setActiveNav('Tasks');
                  }
                }}
              />
            </div>
          )}

          {/* TAB 5: MEETINGS VIEW */}
          {activeNav === 'Meetings' && (
            <MeetingsView
              currentWorkspace={currentWorkspace}
              projects={projects}
              onScheduleMeeting={() => setActiveModal('schedule-meeting')}
              onRefreshMeetings={() => {
                const wsId = currentWorkspace?.id || currentWorkspace?._id;
                if (wsId) {
                  fetch(`/api/v1/workspaces/${wsId}/meetings`)
                    .then((res) => res.json())
                    .then((json) => setMeetings(json.data || []));
                }
              }}
            />
          )}

          {/* TAB: SPACES VIEW (matching @[Klyro revamp]) */}
          {activeNav === 'Spaces' && (
            currentProject ? (
              <div className="space-y-5">
                {/* 1. Space Header — spaces.md: identity + visibility badge + back to directory */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => setCurrentProject(null)}
                      className="text-[11px] font-bold text-slate-400 hover:text-[#0C66E4] px-2 py-1 rounded-lg hover:bg-slate-100 transition shrink-0"
                      title="Back to all spaces"
                    >
                      ← Spaces
                    </button>
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-xl text-white shadow-sm shrink-0"
                      style={{
                        backgroundColor: currentProject.color || getSpaceColor(currentProject.name || currentProject.key || 'S'),
                      }}
                    >
                      {(currentProject.key ? currentProject.key.slice(0, 2) : currentProject.name ? currentProject.name.slice(0, 1) : 'S').toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                          {currentProject.name}
                        </h1>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                            currentProject.visibility === 'private'
                              ? 'bg-slate-100 text-slate-500 border-slate-200'
                              : currentProject.visibility === 'public'
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                : 'bg-blue-50 text-blue-600 border-blue-100'
                          }`}
                        >
                          {currentProject.visibility === 'private' ? 'Private' : currentProject.visibility === 'public' ? 'Shared' : 'Organization'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {currentProject.description || 'Core platform development and infrastructure.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCreateDefaultStatus('backlog');
                        setShowCreateTask(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold shadow-sm transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Create</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareProject(currentProject)}
                      className="p-2 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-900 text-slate-500 dark:text-zinc-400 transition"
                      title="Space options"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 2. Space Horizontal Tabs */}
                <div className="flex items-center gap-6 border-b border-[#EDF1F7] dark:border-zinc-800 text-[13px] font-medium">
                  {[
                    { id: 'overview', label: 'Overview' },
                    { id: 'list', label: 'List' },
                    { id: 'board', label: 'Board' },
                    { id: 'calendar', label: 'Calendar' },
                    { id: 'files', label: 'Files' },
                    { id: 'members', label: 'Members' },
                    { id: 'settings', label: 'Settings' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSpaceTab(tab.id as any)}
                      className={`pb-2.5 transition relative ${
                        spaceTab === tab.id
                          ? 'text-[#0C66E4] dark:text-white font-semibold'
                          : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                      {spaceTab === tab.id && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0C66E4] dark:bg-white rounded-full" />
                      )}
                    </button>
                  ))}
                </div>

                {/* 3. Space Tab Content */}
                {spaceTab === 'list' && (
                  <div className="space-y-4">
                    {/* Toolbar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search in this space..."
                          value={spaceSearchQuery}
                          onChange={(e) => setSpaceSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={spaceStatusFilter}
                          onChange={(e) => setSpaceStatusFilter(e.target.value)}
                          className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#0C66E4]"
                        >
                          <option value="all">All items</option>
                          <option value="backlog">Backlog</option>
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="in_review">In Review</option>
                          <option value="done">Done</option>
                        </select>
                        <select
                          value={spaceSortBy}
                          onChange={(e) => setSpaceSortBy(e.target.value)}
                          aria-label="Sort space items"
                          className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#0C66E4]"
                        >
                          <option value="last_activity">Last activity</option>
                          <option value="due_date">Due date</option>
                          <option value="priority">Priority</option>
                          <option value="title">Title</option>
                        </select>
                        <select
                          value={spaceGroupBy}
                          onChange={(e) => setSpaceGroupBy(e.target.value as any)}
                          aria-label="Group space items"
                          title="Group items"
                          className="bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-[#0C66E4]"
                        >
                          <option value="none">Group: None</option>
                          <option value="status">Group: Status</option>
                          <option value="assignee">Group: Assignee</option>
                          <option value="priority">Group: Priority</option>
                        </select>
                      </div>
                    </div>

                    {/* Table View (matching revamp screenshot) */}
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#EDF1F7] dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 text-slate-400 dark:text-zinc-500 font-semibold">
                              <th className="py-3 px-4 w-10">
                                <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" />
                              </th>
                              <th className="py-3 px-4 font-medium">Title</th>
                              <th className="py-3 px-4 font-medium w-48">Assignee</th>
                              <th className="py-3 px-4 font-medium w-32">Status</th>
                              <th className="py-3 px-4 font-medium w-28">Updated</th>
                              <th className="py-3 px-4 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EDF1F7] dark:divide-zinc-800">
                            {(() => {
                              const visible = tasks.filter((t) => {
                                const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                                const cid = currentProject.id || currentProject._id;
                                if (pid && cid && pid !== cid) return false;
                                if (spaceStatusFilter !== 'all' && t.status !== spaceStatusFilter) return false;
                                if (spaceSearchQuery && !t.title?.toLowerCase().includes(spaceSearchQuery.toLowerCase())) return false;
                                return true;
                              });
                              const gk = (t: any): string =>
                                spaceGroupBy === 'status' ? (t.status || 'todo')
                                : spaceGroupBy === 'assignee' ? (t.assignee?.name || 'Unassigned')
                                : spaceGroupBy === 'priority' ? (t.priority || 'medium') : '';
                              const gm = new Map<string, any[]>();
                              for (const t of visible) {
                                const k = gk(t);
                                if (!gm.has(k)) gm.set(k, []);
                                gm.get(k)!.push(t);
                              }
                              const entries: [string, any[]][] =
                                spaceGroupBy === 'none' ? [['', visible]] : [...gm.entries()].sort((a, b) => a[0].localeCompare(b[0]));
                              return entries.map(([g, gTasks]) => (
                                <React.Fragment key={g || 'all'}>
                                  {g !== '' && (
                                    <tr className="bg-slate-50/80 dark:bg-zinc-900/60">
                                      <td colSpan={6} className="py-2 px-4 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                                        {g} · {gTasks.length}
                                      </td>
                                    </tr>
                                  )}
                                  {gTasks.map((task) => {
                                const statusMap: Record<string, { label: string; bg: string; text: string }> = {
                                  backlog: { label: 'Backlog', bg: 'bg-slate-100 dark:bg-zinc-800', text: 'text-slate-600 dark:text-zinc-400' },
                                  todo: { label: 'To Do', bg: 'bg-slate-100 dark:bg-zinc-800', text: 'text-slate-700 dark:text-zinc-300' },
                                  in_progress: { label: 'In Progress', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-600 dark:text-blue-400' },
                                  in_review: { label: 'Review', bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-600 dark:text-purple-400' },
                                  done: { label: 'Done', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-600 dark:text-emerald-400' },
                                };
                                const st = statusMap[task.status] || { label: task.status || 'To Do', bg: 'bg-slate-100', text: 'text-slate-700' };
                                return (
                                  <tr
                                    key={task.id || task._id}
                                    onClick={() => setSelectedTask(task)}
                                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/60 cursor-pointer transition"
                                  >
                                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                                      <input type="checkbox" className="rounded border-slate-300 accent-[#0C66E4]" />
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2.5">
                                        <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0C66E4] flex items-center justify-center shrink-0">
                                          <CheckSquare className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                                            {task.title}
                                          </div>
                                          {task.description && (
                                            <div className="text-[11px] text-slate-400 dark:text-zinc-500 truncate max-w-md">
                                              {task.description}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center font-bold text-[10px]">
                                          {task.assignee?.name ? task.assignee.name.slice(0, 1) : 'U'}
                                        </div>
                                        <span className="text-slate-700 dark:text-zinc-300 font-medium truncate">
                                          {task.assignee?.name || 'Unassigned'}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4">
                                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.bg} ${st.text}`}>
                                        {st.label}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 text-slate-400 dark:text-zinc-500 text-[11px]">
                                      {task.updatedAt ? new Date(task.updatedAt).toLocaleDateString() : 'Recently'}
                                    </td>
                                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                      <button type="button" className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded">
                                        <MoreHorizontal className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                                  })}
                                </React.Fragment>
                              ));
                            })()}
                          </tbody>
                        </table>
                      </div>

                      {tasks.filter((t) => {
                        const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                        const cid = currentProject.id || currentProject._id;
                        return !pid || !cid || pid === cid;
                      }).length === 0 && (
                        <div className="py-12 text-center">
                          <CheckSquare className="w-8 h-8 text-slate-300 dark:text-zinc-700 mx-auto mb-2" />
                          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">No items in this space yet</p>
                          <button
                            type="button"
                            onClick={() => {
                              setCreateDefaultStatus('backlog');
                              setShowCreateTask(true);
                            }}
                            className="mt-2 text-xs font-semibold text-[#0C66E4] hover:underline"
                          >
                            + Create work item
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {spaceTab === 'board' && (
                  <KanbanBoard
                    tasks={tasks.filter((t) => {
                      const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                      const cid = currentProject.id || currentProject._id;
                      return !pid || !cid || pid === cid;
                    })}
                    onAddTask={(status) => {
                      setCreateDefaultStatus(status || 'backlog');
                      setShowCreateTask(true);
                    }}
                    onSelectTask={(task) => setSelectedTask(task)}
                    onMoveTask={handleMoveTask}
                  />
                )}

                {spaceTab === 'calendar' && (
                  <CalendarView
                    tasks={tasks.filter((t) => {
                      const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                      const cid = currentProject.id || currentProject._id;
                      return !pid || !cid || pid === cid;
                    })}
                    meetings={meetings}
                    onSelectTask={(t) => setSelectedTask(t)}
                    onSelectMeeting={() => setActiveNav('Meetings')}
                    onScheduleMeeting={() => setActiveModal('schedule-meeting')}
                    onAddTask={() => {
                      setCreateDefaultStatus('backlog');
                      setShowCreateTask(true);
                    }}
                  />
                )}

                {spaceTab === 'overview' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
                      <div className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Total Tasks</div>
                      <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2">
                        {tasks.filter((t) => {
                          const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                          const cid = currentProject.id || currentProject._id;
                          return !pid || !cid || pid === cid;
                        }).length}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
                      <div className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Completed</div>
                      <div className="text-3xl font-bold text-emerald-600 mt-2">
                        {tasks.filter((t) => {
                          const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                          const cid = currentProject.id || currentProject._id;
                          return (!pid || !cid || pid === cid) && t.status === 'done';
                        }).length}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
                      <div className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Members</div>
                      <div className="text-3xl font-bold text-[#0C66E4] mt-2">
                        {members.length || 1}
                      </div>
                    </div>
                  </div>
                )}

                {spaceTab === 'files' && (
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-8 text-center shadow-sm">
                    <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">Files and Attachments</p>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">Upload and organize documents for {currentProject.name}.</p>
                  </div>
                )}

                {spaceTab === 'members' && (
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDF1F7] dark:border-zinc-800">
                      <div>
                        <h3 className="text-sm font-bold">Space members</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {spaceMembersLoading ? 'Loading…' : `${spaceMembers.length} member${spaceMembers.length === 1 ? '' : 's'} with access to ${currentProject.name}.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShareProject(currentProject)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold transition"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Invite
                      </button>
                    </div>
                    {spaceMembersLoading ? (
                      <div className="py-10 text-center text-xs text-slate-400">Loading members…</div>
                    ) : spaceMembers.length > 0 ? (
                      <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
                        {spaceMembers.map((m: any) => (
                          <li key={m.id || m.user?.id || m.userId} className="px-5 py-3 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-[#0C66E4] text-white flex items-center justify-center text-xs font-bold shrink-0">
                              {(m.user?.name || 'U').slice(0, 1).toUpperCase()}
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-xs font-semibold truncate">{m.user?.name || 'Unknown'}</span>
                              <span className="block text-[10px] text-slate-400 truncate">@{m.user?.username || 'user'}</span>
                            </span>
                            <span className="text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize bg-slate-100 text-slate-500 border-slate-200">
                              {m.role || 'contributor'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="py-10 text-center space-y-2">
                        <Users className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="text-xs font-medium text-slate-500">No members listed for this space yet</p>
                        <button type="button" onClick={() => setShareProject(currentProject)} className="text-xs font-semibold text-[#0C66E4] hover:underline">
                          + Invite people
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {spaceTab === 'settings' && (
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Space Settings</h3>
                    <div className="space-y-3 max-w-md text-xs">
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-zinc-300">Name</label>
                        <input
                          type="text"
                          value={currentProject.name}
                          readOnly
                          className="w-full mt-1 p-2 bg-slate-50 dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-zinc-300">Key</label>
                        <input
                          type="text"
                          value={currentProject.key || 'PRJ'}
                          readOnly
                          className="w-full mt-1 p-2 bg-slate-50 dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl font-mono uppercase"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <SpacesDirectory
                projects={displayProjects}
                members={members}
                tasks={tasks}
                currentUserId={user?.id || (user as any)?._id || null}
                onSelect={(p) => {
                  setCurrentProject(p);
                  setProjectFilter(p.id || p._id);
                }}
                onCreate={() => setActiveModal('create-project')}
              />
            )
          )}

          {/* TAB: TEAMS DIRECTORY + TEAM DETAIL (organization-scoped) */}
          {(activeNav === 'Teams' || activeNav === 'People') && (
            !selectedOrgId ? (
              <NoOrganization
                onCreate={() => setShowCreateOrg(true)}
                onUseWorkspace={() => setSelectedOrgId('__workspace__')}
              />
            ) : selectedTeamId ? (
              <TeamDetail
                key={selectedTeamId}
                teamId={selectedTeamId}
                onBack={() => setSelectedTeamId(null)}
                onOpenProject={(p) => {
                  setCurrentProject(p);
                  setProjectFilter(p.id || p._id);
                  setSelectedTeamId(null);
                  setActiveNav('Tasks');
                }}
              />
            ) : selectedOrgId === '__workspace__' ? (
              <TeamsPage
                workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
                organizationId={null}
                onOpenTeam={(t) => setSelectedTeamId(t?.id || t?._id || null)}
              />
            ) : (
              <TeamsPage
                organizationId={selectedOrgId}
                onOpenTeam={(t) => setSelectedTeamId(t?.id || t?._id || null)}
              />
            )
          )}

          {/* TAB: AI ASSISTANT */}
          {(activeNav === 'AI Assistant' || activeNav === 'Ai') && (
            <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 shadow-sm">
              <AiAssistantPanel
                workspaceId={currentWorkspace?.id || currentWorkspace?._id || ''}
                projectId={currentProject?.id || currentProject?._id}
                onClose={() => setActiveNav('Home')}
              />
            </div>
          )}

          {/* TAB: SETTINGS */}
          {activeNav === 'Settings' && (
            selectedOrgId && selectedOrgId !== '__workspace__' ? (
              <OrganizationView
                organizationId={selectedOrgId}
                onOpenTeam={(tid) => setSelectedTeamId(tid)}
              />
            ) : (
              <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 shadow-sm">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Settings</h2>
                <p className="text-xs text-slate-500 mt-1">Configure your workspace preferences and appearance.</p>
              </div>
            )
          )}

          {/* TAB: ORGANIZATION PROFILE */}
          {activeNav === 'Organization' && (
            selectedOrgId && selectedOrgId !== '__workspace__' ? (
              <OrganizationView
                organizationId={selectedOrgId}
                onOpenTeam={(tid) => setSelectedTeamId(tid)}
              />
            ) : (
              <NoOrganization onCreate={() => setShowCreateOrg(true)} />
            )
          )}

          {/* TAB 6: HOME OVERVIEW (Default) */}
          {activeNav === 'Home' && (
            <>
              {/* 1. Welcome Banner — timezone-aware greeting (audit #9, home-dashboard.md) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    {getTimeAwareGreeting((user as any)?.timezone)}, {user?.name ? user.name.split(' ')[0] : 'there'}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedOrgId
                      ? `Here's what's happening across ${selectedOrg?.name || 'your organization'} today.`
                      : "Here's what's happening across your personal workspace today."}
                  </p>
                </div>
                {selectedOrgId && (
                  <div className="flex items-center gap-1 p-1 bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs font-semibold" role="tablist" aria-label="Dashboard scope">
                    {(['me', 'org'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="tab"
                        aria-selected={homeScope === s}
                        onClick={() => setHomeScope(s)}
                        className={`px-3 py-1.5 rounded-lg transition ${homeScope === s ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white' : 'text-slate-500 hover:text-slate-800'}`}
                      >
                        {s === 'me' ? 'Me' : 'Organization'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Key Metrics Row (matching Image 2) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Active Projects */}
                <div
                  onClick={() => setActiveNav('Projects')}
                  className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 dark:hover:border-zinc-700 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none cursor-pointer transition"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <FolderKanban className="w-3.5 h-3.5 text-[#0C66E4]" />
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Active Projects</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
                  </div>
                  <div className="text-2xl leading-8 font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
                    {activeProjectsCount}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-zinc-500 mt-0.5">
                    <span>{activeProjectsCount} of {displayProjects.length} active{displayProjects.length - activeProjectsCount > 0 ? `, ${displayProjects.length - activeProjectsCount} archived` : ''}</span>
                  </div>
                </div>

                {/* Open Tasks */}
                <div
                  onClick={() => setActiveNav('Tasks')}
                  className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 hover:border-[#0C66E4]/40 dark:hover:border-zinc-700 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none cursor-pointer transition"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-[#0C66E4]" />
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Open Tasks</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
                  </div>
                  <div className="text-2xl leading-8 font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
                    {openTasksCount}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-zinc-500 mt-0.5">
                    <span>
                      {(() => {
                        const open = displayTasks.filter((t) => t.status !== 'done');
                        const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
                        if (overdue > 0) return `${overdue} overdue`;
                        const dueWeek = open.filter((t) => {
                          if (!t.dueDate) return false;
                          const d = new Date(t.dueDate).getTime() - Date.now();
                          return d >= 0 && d < 7 * 86400000;
                        }).length;
                        if (dueWeek > 0) return `${dueWeek} due this week`;
                        return openTasksCount === 0 ? 'All clear' : 'None overdue';
                      })()}
                    </span>
                  </div>
                </div>

                {/* Upcoming Meetings */}
                <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#0C66E4]" />
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Upcoming Meetings</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
                  </div>
                  <div className="text-2xl leading-8 font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">{meetings.filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date()).length}</div>
                  <div className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 mt-0.5">
                    {(() => {
                      const upcoming = meetings.filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date()).sort((a, b) => +new Date(a.scheduledStart) - +new Date(b.scheduledStart));
                      return upcoming[0] ? `Next: ${(upcoming[0].title || 'Meeting').slice(0, 24)}` : 'None scheduled';
                    })()}
                  </div>
                </div>

                {/* Team Members */}
                <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#0C66E4]" />
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Team Members</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0C66E4]" />
                  </div>
                  <div className="text-2xl leading-8 font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
                    {teamMembersCount}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-zinc-500 mt-0.5">
                    <span>{selectedOrgId ? (pendingInvites.length > 0 ? `${pendingInvites.length} pending invite${pendingInvites.length === 1 ? '' : 's'}` : 'All members active') : 'Personal (Solo)'}</span>
                  </div>
                </div>
              </div>

              {/* Org Setup Checklist — derived from data, "X of Y complete" + progress (audit #4, onboarding-flow.md) */}
              {selectedOrgId && !checklistDismissed && (
                <div className="bg-primary-soft border border-primary-border rounded-2xl p-5 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span>Setup checklist for {selectedOrg?.name || 'organization'}</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {(() => {
                          const done = (orgTeams.length > 0 ? 1 : 0) + (members.length > 1 || pendingInvites.length > 0 ? 1 : 0) + (displayProjects.length > 0 ? 1 : 0);
                          return `${done} of 3 complete`;
                        })()}
                      </p>
                      <div className="mt-2 h-1.5 w-full max-w-xs bg-white rounded-full overflow-hidden" role="progressbar" aria-label="Setup progress">
                        <div
                          className="h-full bg-[#0C66E4] transition-all"
                          style={{ width: `${(((orgTeams.length > 0 ? 1 : 0) + (members.length > 1 || pendingInvites.length > 0 ? 1 : 0) + (displayProjects.length > 0 ? 1 : 0)) / 3) * 100}%` }}
                        />
                      </div>
                    </div>
                    <button type="button" onClick={() => setChecklistDismissed(true)} aria-label="Dismiss checklist" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/60 self-start">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {/* Item 1: First Team */}
                    <div className="flex items-center gap-2.5 p-2.5 bg-surface/80 border border-slate-200/70 rounded-xl">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                        orgTeams.length > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {orgTeams.length > 0 ? <Check className="w-3 h-3 stroke-[3]" /> : '1'}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block text-xs font-semibold text-slate-800 truncate">Create first team</span>
                        <span className="block text-[10px] text-slate-400">{orgTeams.length > 0 ? `${orgTeams.length} created` : 'Pending'}</span>
                      </div>
                      {orgTeams.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNav('Organization');
                          }}
                          className="text-[11px] font-bold text-primary hover:underline"
                        >
                          Create
                        </button>
                      )}
                    </div>

                    {/* Item 2: Invite Teammates */}
                    <div className="flex items-center gap-2.5 p-2.5 bg-surface/80 border border-slate-200/70 rounded-xl">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                        members.length > 1 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {members.length > 1 ? <Check className="w-3 h-3 stroke-[3]" /> : '2'}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block text-xs font-semibold text-slate-800 truncate">Invite teammates</span>
                        <span className="block text-[10px] text-slate-400">{members.length} active{pendingInvites.length > 0 ? `, ${pendingInvites.length} pending` : ''}</span>
                      </div>
                      {members.length <= 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNav('Organization');
                          }}
                          className="text-[11px] font-bold text-primary hover:underline"
                        >
                          Invite
                        </button>
                      )}
                    </div>

                    {/* Item 3: Create Project */}
                    <div className="flex items-center gap-2.5 p-2.5 bg-surface/80 border border-slate-200/70 rounded-xl">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                        displayProjects.length > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {displayProjects.length > 0 ? <Check className="w-3 h-3 stroke-[3]" /> : '3'}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="block text-xs font-semibold text-slate-800 truncate">Create project</span>
                        <span className="block text-[10px] text-slate-400">{displayProjects.length > 0 ? `${displayProjects.length} projects` : 'None yet'}</span>
                      </div>
                      {displayProjects.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveModal('create-project')}
                          className="text-[11px] font-bold text-primary hover:underline"
                        >
                          Create
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Main Dashboard Content Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left (8 cols) */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Project Overview Card */}
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                    <div className="flex items-center justify-between pb-3">
                      <h2 className="text-[16px] font-bold text-slate-900 dark:text-white tracking-tight">Project Overview</h2>
                      <button
                        type="button"
                        onClick={() => setActiveNav('Projects')}
                        className="text-[13px] font-semibold text-[#0C66E4] hover:text-[#0052CC] dark:text-[#579DFF] flex items-center gap-1 transition"
                      >
                        <span>View all</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Projects Table */}
                    {displayProjects.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {displayProjects.slice(0, 6).map((project) => {
                          const progress = project.progress?.percent ?? 0;
                          const color = project.color || '#2563EB';

                          return (
                            <div
                              key={project.id || project._id}
                              onClick={() => {
                                setCurrentProject(project);
                                setActiveNav('Tasks');
                              }}
                              className="flex items-center gap-3 py-3 hover:bg-slate-50/60 dark:hover:bg-slate-900/50 px-2 rounded-xl transition cursor-pointer"
                            >
                              {/* Icon + Title */}
                              <div className="flex items-center gap-3 w-[228px] flex-shrink-0 min-w-0">
                                <div
                                  className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-[14px] text-white shadow-sm flex-shrink-0"
                                  style={{ backgroundColor: color }}
                                >
                                  {project.name?.slice(0, 1).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white truncate leading-tight">
                                    {project.name}
                                  </h4>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                                    {project.description || 'Project deliverables'}
                                  </p>
                                </div>
                              </div>

                              {/* Progress bar */}
                              <div className="flex items-center gap-2.5 flex-1 min-w-[120px]">
                                <div className="w-full max-w-[190px] bg-[#E9EEF5] dark:bg-slate-800 rounded-full h-[7px] overflow-hidden">
                                  <div
                                    className="h-[7px] rounded-full transition-all"
                                    style={{ width: `${progress}%`, backgroundColor: color }}
                                  />
                                </div>
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-9 text-right flex-shrink-0 tabular-nums">
                                  {progress}%
                                </span>
                              </div>

                              {/* Status pill */}
                              <div className="w-[88px] flex-shrink-0 flex justify-center">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 whitespace-nowrap capitalize">
                                  {project.status || 'Active'}
                                </span>
                              </div>

                              {/* User Avatar */}
                              <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-[9px] font-bold flex-shrink-0">
                                {userInitials}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 text-center space-y-3">
                        <FolderKanban className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                        <h4 className="text-sm font-bold text-slate-800 dark:text-white">No projects yet</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                          Create your first project to start tracking tasks, roadmaps, and team deliverables.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveModal('create-project')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold shadow-sm hover:bg-primary-hover transition"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Create Project</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Subgrid: Health & Quick Actions */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Health Card */}
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                      <div>
                        <h3 className="text-[13px] font-bold text-slate-900 dark:text-white">Project Health</h3>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">Overall workspace health</p>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                            <span className="text-slate-700 dark:text-zinc-300 font-medium">On Track</span>
                            <span className="text-slate-400 ml-2">{activeProjectsCount} projects</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                            <span className="text-slate-700 dark:text-zinc-300 font-medium">At Risk</span>
                            <span className="text-slate-400 ml-2">0 projects</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                            <span className="text-slate-700 dark:text-zinc-300 font-medium">Blocked</span>
                            <span className="text-slate-400 ml-2">0 projects</span>
                          </div>
                        </div>

                        {/* Circular Gauge */}
                        <div className="relative w-24 h-24 flex items-center justify-center">
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path
                              className="text-slate-100 dark:text-zinc-800"
                              strokeWidth="3.5"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                              className="text-emerald-500"
                              strokeDasharray={`${progressPercent}, 100`}
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                          </svg>
                          <div className="absolute flex flex-col items-center justify-center text-center">
                            <span className="text-base font-extrabold text-slate-900 dark:text-white">{progressPercent}%</span>
                            <span className="text-[8px] text-slate-400 uppercase">Progress</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions Shortcuts */}
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                      <div>
                        <h3 className="text-[13px] font-bold text-slate-900 dark:text-white">Quick Actions</h3>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">Common shortcuts</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveModal('create-project')}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-[#0C66E4]/40 hover:bg-[#EFF6FF] dark:hover:bg-zinc-800 transition text-left space-y-1"
                        >
                          <FolderKanban className="w-4 h-4 text-[#0C66E4]" />
                          <div className="font-semibold text-slate-900 dark:text-white">Create Project</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">Start a project &gt;</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCreateDefaultStatus('backlog');
                            setShowCreateTask(true);
                          }}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-zinc-800 transition text-left space-y-1"
                        >
                          <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <div className="font-semibold text-slate-900 dark:text-white">Add Task</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">Create task &gt;</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveModal('schedule-meeting')}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-zinc-800 transition text-left space-y-1"
                        >
                          <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <div className="font-semibold text-slate-900 dark:text-white">Schedule Meeting</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">Book meeting &gt;</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveModal('invite-members')}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-[#0C66E4]/40 hover:bg-blue-50 dark:hover:bg-zinc-800 transition text-left space-y-1"
                        >
                          <UserPlus className="w-4 h-4 text-[#0C66E4]" />
                          <div className="font-semibold text-slate-900 dark:text-white">Invite Members</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">Add team &gt;</div>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Roadmap Visualizer Preview Card */}
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Project Roadmap</h3>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">Delivery timeline across quarters</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNav('Roadmaps')}
                        className="text-xs font-semibold text-[#0C66E4] hover:text-[#0052CC] dark:text-[#579DFF] flex items-center gap-1 transition"
                      >
                        <span>View full roadmap</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <RoadmapView
                      currentProject={currentProject}
                      projects={projects}
                      onSelectProject={(p) => setCurrentProject(p)}
                      onCreateProject={() => setActiveModal('create-project')}
                    />
                  </div>
                </div>

                {/* Right Column (4 cols) */}
                <div className="lg:col-span-4 space-y-6">
                  {/* Today's Tasks Interactive Checklist */}
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Today&apos;s Tasks</h3>
                      <button
                        type="button"
                        onClick={() => setActiveNav('Tasks')}
                        className="text-xs font-semibold text-[#0C66E4] hover:text-[#0052CC] dark:text-[#579DFF] flex items-center gap-1 transition"
                      >
                        <span>View all</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {tasks.length > 0 ? (
                      <div className="space-y-2.5">
                        {tasks.slice(0, 5).map((t) => {
                          const isDone = t.status === 'done';
                          const priorityClass =
                            t.priority === 'urgent'
                              ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/50'
                              : t.priority === 'high'
                              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/50'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/50';

                          return (
                            <div
                              key={t.id || t._id}
                              onClick={() => toggleTask(t.id || t._id)}
                              className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                                isDone
                                  ? 'bg-slate-50 dark:bg-zinc-900/60 border-slate-100 dark:border-zinc-800 opacity-60'
                                  : 'bg-white dark:bg-zinc-900 border-slate-100 dark:border-zinc-800 hover:border-[#0C66E4]/40'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center transition flex-shrink-0 ${
                                  isDone
                                    ? 'bg-emerald-500 border-emerald-500 text-white'
                                    : 'border-slate-300 dark:border-zinc-700 hover:border-[#0C66E4]'
                                }`}
                              >
                                {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>

                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-[13px] font-medium leading-snug ${
                                    isDone ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {t.title}
                                </p>
                                <div className="flex items-center gap-2 mt-1.5">
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${priorityClass} uppercase`}
                                  >
                                    {t.priority || 'medium'}
                                  </span>
                                  <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                                    {t.dueDate ? 'Today' : 'No date'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-8 text-center space-y-2">
                        <CheckSquare className="w-8 h-8 text-slate-300 dark:text-[#0C66E4] mx-auto" />
                        <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">No tasks assigned for today</p>
                        <button
                          type="button"
                          onClick={() => {
                            setCreateDefaultStatus('backlog');
                            setShowCreateTask(true);
                          }}
                          className="text-xs font-semibold text-[#0C66E4] hover:underline"
                        >
                          + Create a task
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Upcoming Meetings Card */}
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:shadow-none">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Upcoming Meetings</h3>
                      <button
                        type="button"
                        onClick={() => setActiveModal('schedule-meeting')}
                        className="text-xs font-semibold text-[#0C66E4] hover:underline"
                      >
                        + Schedule
                      </button>
                    </div>

                    {meetings.length > 0 ? (
                      <div className="space-y-2.5">
                        {meetings.slice(0, 3).map((m) => (
                          <div
                            key={m.id || m._id}
                            onClick={() => setActiveNav('Meetings')}
                            className="p-3 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 hover:border-purple-300 dark:hover:border-purple-800 rounded-xl transition cursor-pointer flex items-center justify-between gap-3 group"
                          >
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-800 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 truncate">
                                {m.title}
                              </h4>
                              <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                                {new Date(m.scheduledStart).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                })}{' '}
                                ·{' '}
                                {new Date(m.scheduledStart).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                m.status === 'live'
                                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 animate-pulse'
                                  : 'bg-white dark:bg-slate-800 border-purple-200 dark:border-purple-900/50 text-purple-700 dark:text-purple-300'
                              }`}
                            >
                              {m.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center space-y-2">
                        <Video className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">No upcoming meetings scheduled</p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          Book video syncs or planning meetings with your team.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* ---------------- QUICK ACTION MODALS ---------------- */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-5 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold capitalize">
                {activeModal.replace('-', ' ')}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4 text-xs">
              {/* CREATE WORKSPACE MODAL */}
              {activeModal === 'create-workspace' && (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Workspace Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Studio"
                    value={modalForm.name}
                    onChange={(e) => setModalForm((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                  />
                </div>
              )}

              {/* CREATE PROJECT MODAL */}
              {activeModal === 'create-project' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Project Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Core App"
                      value={modalForm.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setModalForm((prev) => {
                          if (prev.key) return { ...prev, name };
                          const words = name.split(/\s+/).filter(Boolean);
                          let suggest = words.map((w) => w[0]).join('').slice(0, 3);
                          if (suggest.length < 2 && words[0]) suggest = (suggest + words[0].slice(1)).slice(0, 3);
                          return { ...prev, name, key: suggest.replace(/[^A-Za-z]/g, '').toUpperCase() };
                        });
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Key (2-5 chars)</label>
                      <input
                        type="text"
                        placeholder="e.g. APP"
                        maxLength={5}
                        value={modalForm.key}
                        onChange={(e) => setModalForm((prev) => ({ ...prev, key: e.target.value.toUpperCase() }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 uppercase focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Visibility</label>
                      <select
                        value={modalForm.visibility}
                        onChange={(e) => setModalForm((prev) => ({ ...prev, visibility: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                      >
                        <option value="workspace">Workspace</option>
                        <option value="public">Public</option>
                        <option value="private">Private</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Project goals, scope, and deliverables..."
                      value={modalForm.description}
                      onChange={(e) => setModalForm((prev) => ({ ...prev, description: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                    />
                  </div>

                  {/* Doc 23 §10: Owning Team selection */}
                  {selectedOrgId && orgTeams.length > 0 && (
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Owning Team</label>
                      <select
                        value={modalForm.ownerTeamId}
                        onChange={(e) => setModalForm((prev) => ({ ...prev, ownerTeamId: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                      >
                        <option value="">No team (org-wide)</option>
                        {orgTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      {modalForm.ownerTeamId && orgTeams.find((t) => t.id === modalForm.ownerTeamId)?.autoAddMembersToProjects && (
                        <p className="text-[10px] text-primary font-medium mt-1">
                          ℹ️ Members of this team will be automatically added as project contributors.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* INVITE MEMBERS MODAL */}
              {activeModal === 'invite-members' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Teammate Email</label>
                    <input
                      type="email"
                      required
                      placeholder="collaborator@company.com"
                      value={modalForm.email}
                      onChange={(e) => setModalForm((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Workspace Role</label>
                    <select
                      value={modalForm.role}
                      onChange={(e) => setModalForm((prev) => ({ ...prev, role: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                      <option value="guest">Guest</option>
                    </select>
                  </div>
                </>
              )}

              {/* SCHEDULE MEETING MODAL */}
              {activeModal === 'schedule-meeting' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Meeting Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Architecture Sync"
                      value={modalForm.title}
                      onChange={(e) => setModalForm((prev) => ({ ...prev, title: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Date</label>
                      <input
                        type="date"
                        required
                        value={modalForm.meetingDate}
                        onChange={(e) => setModalForm((prev) => ({ ...prev, meetingDate: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Time</label>
                      <input
                        type="time"
                        required
                        value={modalForm.meetingTime}
                        onChange={(e) => setModalForm((prev) => ({ ...prev, meetingTime: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Agenda / Details</label>
                    <textarea
                      rows={2}
                      placeholder="Topics to discuss..."
                      value={modalForm.description}
                      onChange={(e) => setModalForm((prev) => ({ ...prev, description: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 shadow-md transition"
                >
                  {modalSubmitting ? 'Saving...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- TASK DETAIL DRAWER ---------------- */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
          onShare={(t) => setShareTask(t)}
          onDuplicate={handleDuplicateTask}
          onArchive={handleArchiveTask}
          onLeave={handleLeaveTask}
        />
      )}

      {/* ---------------- CREATE TASK (§4) ---------------- */}
      <CreateTaskModal
        open={showCreateTask}
        projects={projects}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : (currentProject?.id || currentProject?._id || null)}
        defaultStatus={createDefaultStatus}
        workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
        onClose={() => setShowCreateTask(false)}
        onCreated={(task) => {
          setTasks((prev) => [task, ...prev]);
        }}
      />

      {/* ---------------- JOIN WITH KEY (project primary) ---------------- */}
      <JoinModal
        open={showJoin}
        onClose={() => setShowJoin(false)}
        onJoinedProject={(project) => {
          setProjects((prev) => {
            const exists = prev.some((p) => (p.id || p._id) === (project.id || project._id));
            return exists ? prev : [...prev, project];
          });
          setCurrentProject(project);
          setProjectFilter(project.id || project._id);
          setActiveNav('Tasks');
          refreshTasks();
        }}
        onJoinedTask={() => {
          refreshTasks();
        }}
      />

      {/* ---------------- SHARE TASK (§14-16) ---------------- */}
      {shareTask && <ShareTaskModal task={shareTask} onClose={() => setShareTask(null)} />}

      {/* ---------------- SHARE PROJECT ---------------- */}
      {shareProject && (
        <ShareProjectModal
          project={shareProject}
          initialKey={createdProjectKey}
          onClose={() => {
            setShareProject(null);
            setCreatedProjectKey(null);
          }}
          onLeft={(projectId) => {
            setProjects((prev) => prev.filter((p) => (p.id || p._id) !== projectId));
            if ((currentProject?.id || currentProject?._id) === projectId) {
              setCurrentProject(null);
              setProjectFilter('all');
            }
          }}
        />
      )}

      {/* ---------------- CREATE ORGANIZATION MODAL ---------------- */}
      {showCreateOrg && (
        <CreateOrganizationDialog
          onClose={() => setShowCreateOrg(false)}
          onCreated={(org) => {
            setOrgReloadTrigger((v) => v + 1);
            setSelectedOrgId(org?.id ?? null);
            setSelectedTeamId(null);
            setActiveNav('Organization');
          }}
        />
      )}
    </div>
  );
}
