'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Home,
  CheckSquare,
  Flag,
  Pencil,
  Package,
  GitBranch,
  Calendar,
  Users,
  HelpCircle,
  Settings,
  Search,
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
  MoreHorizontal,
  Star,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  ChevronsDown,
  Equal,
  Minus,
  Bug,
  Bookmark,
  RefreshCw,
  Columns3,
  Link2,
  Orbit,
  List,
  Target,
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
import { ManageSpacesView } from '@/components/workspace/ManageSpacesView';
import { SpacesDirectory } from '@/components/workspace/SpacesDirectory';
import { SpaceTaskTable } from '@/components/workspace/SpaceTaskTable';
import { AskAiToolbarButton, AskAiQueryBar, AskAiAnswerPanel, type AskAiAnswer, type AiListFilter, matchesAiFilter, describeAiFilter, aiFilterFacetCount } from '@/components/workspace/ListAskAi';
import { SprintPanels } from '@/components/workspace/SprintPanels';
import { SpaceTabBar, PERSONAL_SPACE_TABS } from '@/components/workspace/SpaceTabBar';
import { SpaceHeaderMenu } from '@/components/workspace/SpaceHeaderMenu';
import { CommandPalette } from '@/components/search/CommandPalette';
import { PortalView } from '@/components/workspace/PortalView';
import { MilestonesView } from '@/components/workspace/MilestonesView';
import { RoadmapView } from '@/components/workspace/RoadmapView';
import { DevelopmentView } from '@/components/workspace/DevelopmentView';
import { AutomationsView } from '@/components/workspace/AutomationsView';
import { MeetingsView } from '@/components/workspace/MeetingsView';
import { ChannelChat } from '@/components/chat/ChannelChat';
import { CalendarView } from '@/components/workspace/CalendarView';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { TeamsPage } from '@/components/teams/TeamsPage';
import { SpaceTeamsView } from '@/components/spaces/space/SpaceTeamsView';
import { TeamDetail } from '@/components/teams/TeamDetail';
import { NoOrganization } from '@/components/teams/NoOrganization';
import { CreateOrganizationDialog } from '@/components/organizations/OrganizationSwitcher';
import { OrganizationView } from '@/components/organizations/OrganizationView';
import { canOrg } from '@/lib/org-permissions';
import { OrgHomeDashboard } from '@/components/organizations/OrgHomeDashboard';
import { MakoFullscreenPage } from '@/components/ai/MakoFullscreenPage';
import { InboxView } from '@/components/personal/InboxView';
import { AgendaView } from '@/components/personal/AgendaView';
import { GoalsView } from '@/components/personal/GoalsView';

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

/**
 * Strict Personal-vs-Organization scoping (Jira-style separation).
 * A space is an organization space when it carries any org linkage
 * (organizationId as string, ObjectId or populated doc). Everything else
 * is personal. Organization spaces ONLY render under their organization;
 * personal spaces ONLY render under Personal — never mixed.
 */
function orgIdOf(p: any): string | null {
  const raw = p?.organizationId;
  if (!raw) return null;
  if (typeof raw === 'string') return raw.trim() || null;
  const id = (raw as any).id || (raw as any)._id;
  return id ? String(id) : null;
}
function projectIdOf(t: any): string | null {
  const raw = t?.projectId;
  if (!raw) return null;
  if (typeof raw === 'string') return raw || null;
  const id = (raw as any).id || (raw as any)._id;
  return id ? String(id) : null;
}

export default function WorkspaceDashboard() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Global shell: offline banner (reconnect clears it automatically).
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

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

  // Deep-linkable workspace state (cross-section rule: every view is linkable,
  // shareable and refresh-safe). Read once on mount; written on every nav change.
  const urlState = useRef<{
    org: string | null; view: string | null; project: string | null; team: string | null; stab: string | null;
    tf: string | null; ss: string | null; sc: string | null; otab: string | null;
    ps: string | null; ph: string | null; mine: string | null; task: string | null;
  } | null>(null);
  if (typeof window !== 'undefined' && urlState.current === null) {
    const sp = new URLSearchParams(window.location.search);
    urlState.current = {
      org: sp.get('org'),
      view: sp.get('view'),
      project: sp.get('project'),
      team: sp.get('team'),
      stab: sp.get('stab'),
      tf: sp.get('tf'),
      ss: sp.get('ss'),
      sc: sp.get('sc'),
      otab: sp.get('otab'),
      ps: sp.get('ps'),
      ph: sp.get('ph'),
      mine: sp.get('mine'),
      task: sp.get('task'),
    };
  }
  const VALID_VIEWS = [
    'Home', 'Spaces', 'Projects', 'ManageSpaces', 'Tasks', 'Milestones', 'Roadmaps', 'People', 'Teams',
    'Organization', 'Settings', 'AI Assistant', 'Ai', 'Chat', 'Meetings', 'Calendar',
    'Drive', 'Development', 'Automations', 'Inbox', 'Agenda', 'Goals',
  ];
  const VALID_STABS = ['overview', 'reports', 'list', 'queues', 'portal', 'board', 'roadmap', 'backlog', 'calendar', 'components', 'archived', 'files', 'development', 'members', 'teams', 'settings'];
  const VALID_TASK_FILTERS = ['all', 'shared_with_me', 'assigned_to_me', 'created_by_me', 'joined', 'completed', 'archived'];
  const VALID_SPACE_STATUS = ['all', 'backlog', 'todo', 'in_progress', 'in_review', 'done'];
  const VALID_OTABS = ['Overview', 'Members', 'Teams', 'Invitations', 'Workload', 'Settings'];

  // Navigation State
  const [activeNav, setActiveNav] = useState(() => {
    const v = urlState.current?.view;
    return v && VALID_VIEWS.includes(v) ? v : 'Home';
  });
  const prevNavRef = useRef('Home');
  useEffect(() => {
    if (activeNav !== 'AI Assistant' && activeNav !== 'Ai') {
      prevNavRef.current = activeNav;
    }
  }, [activeNav]);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  // Open a ?task= deep link once (after auth settles).
  const taskLinkOpened = useRef(false);
  useEffect(() => {
    if (taskLinkOpened.current || authLoading || !user) return;
    const tid = urlState.current?.task;
    if (!tid) return;
    taskLinkOpened.current = true;
    fetch(`/api/v1/tasks/${encodeURIComponent(tid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setSelectedTask(j.data);
      })
      .catch(() => {});
  }, [authLoading, user]);

  // Mirror the open work item into the URL (replaceState: no history spam).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const tid = (selectedTask as any)?.id || (selectedTask as any)?._id;
    if (tid) sp.set('task', String(tid));
    else sp.delete('task');
    const qs = sp.toString();
    window.history.replaceState(null, '', qs ? `/workspace?${qs}` : '/workspace');
  }, [selectedTask]);
  const [searchQuery, setSearchQuery] = useState('');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    const handleOpenCreateTask = () => setShowCreateTask(true);
    window.addEventListener('klyro:open-create-task', handleOpenCreateTask);
    return () => window.removeEventListener('klyro:open-create-task', handleOpenCreateTask);
  }, []);
  // Spec §46-47: My Tasks sections + Join Task + Share (?tf= deep link)
  const [myTasksFilter, setMyTasksFilter] = useState(() => {
    const v = urlState.current?.tf;
    return v && VALID_TASK_FILTERS.includes(v) ? v : 'all';
  });
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [shareTask, setShareTask] = useState<any | null>(null);
  const [shareProject, setShareProject] = useState<any | null>(null);
  const [createdProjectKey, setCreatedProjectKey] = useState<string | null>(null);
  const [createDefaultStatus, setCreateDefaultStatus] = useState('backlog');
  // Teams directory / detail drill-down
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  // OrganizationView inner tab (?otab= deep link; mirrored up for URL writes)
  const [orgTab, setOrgTab] = useState(() => {
    const v = urlState.current?.otab;
    return v && VALID_OTABS.includes(v) ? v : 'Overview';
  });
  // §2/§62 — organization is the top-level scope; workspace stays personal.
  // Deep links win over the remembered org: ?org= selects it on load.
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(() => urlState.current?.org || null);
  // Jira-style separation: solo personal accounts never see org scope.
  // They get the Personal sidebar only (Home + WORK) and can never create orgs or invite.
  const isSoloPersonal = (user as any)?.accountType === 'personal';
  const [selectedOrg, setSelectedOrg] = useState<any | null>(null);
  const [orgTeams, setOrgTeams] = useState<any[]>([]);
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [orgReloadTrigger, setOrgReloadTrigger] = useState(0);
  // Org home architecture (home-dashboard.md): scope toggle (?sc= deep link) + pending invites.
  const [homeScope, setHomeScope] = useState<'me' | 'org'>(() => {
    return urlState.current?.sc === 'org' ? 'org' : 'me';
  });
  const [pendingInvites, setPendingInvites] = useState<any[]>([]);

  // Space View State (Jira spaces + JSM portal + ours)
  const [spaceTab, setSpaceTab] = useState<
    'overview' | 'reports' | 'list' | 'queues' | 'portal' | 'board' | 'roadmap' | 'backlog' | 'calendar' | 'components' | 'archived' | 'files' | 'development' | 'members' | 'teams' | 'settings'
  >(() => {
    const s = urlState.current?.stab;
    return (s && (VALID_STABS as string[]).includes(s) ? s : 'list') as any;
  });
  const [archivedTasks, setArchivedTasks] = useState<any[]>([]);
  const [donutHover, setDonutHover] = useState<string | null>(null);
  const [archivedLoading, setArchivedLoading] = useState(false);
  // JSM-style queues: built-in presets + custom saved filter views per space.
  const [spaceQueue, setSpaceQueue] = useState<string>('all-open');
  const [customQueues, setCustomQueues] = useState<any[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem('klyro:spaceQueues') : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showSaveQueue, setShowSaveQueue] = useState(false);
  const [newQueueName, setNewQueueName] = useState('');
  const persistQueues = (next: any[]) => {
    setCustomQueues(next);
    try {
      window.localStorage.setItem('klyro:spaceQueues', JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };
  // JSM queues: presets evaluate over the space's tasks; customs snapshot List filters.
  const queueAssigneeId = (t: any): string | null => {
    if (t.assignee && typeof t.assignee === 'object') {
      const v = t.assignee.id || t.assignee._id;
      return v ? String(v) : null;
    }
    const raw = t.assigneeIds || (t.assigneeId ? [t.assigneeId] : typeof t.assignee === 'string' ? [t.assignee] : []);
    const first = Array.isArray(raw) ? raw[0] : raw;
    const s = first?.toString?.() ?? String(first ?? '');
    return s || null;
  };
  const queueMyUid = user ? String((user as any).id || (user as any)._id || '') : '';
  const queueIsOpen = (t: any) => t.status !== 'done';
  const BUILTIN_QUEUES: { id: string; name: string; match: (t: any) => boolean }[] = [
    { id: 'all-open', name: 'All open', match: queueIsOpen },
    { id: 'unassigned', name: 'Unassigned', match: (t) => queueIsOpen(t) && !queueAssigneeId(t) },
    {
      id: 'mine',
      name: 'Assigned to me',
      match: (t) => queueIsOpen(t) && !!queueMyUid && queueAssigneeId(t) === queueMyUid,
    },
    {
      id: 'overdue',
      name: 'Overdue',
      match: (t) => queueIsOpen(t) && !!t.dueDate && new Date(t.dueDate) < new Date(),
    },
    {
      id: 'due-week',
      name: 'Due this week',
      match: (t) => {
        if (!queueIsOpen(t) || !t.dueDate) return false;
        const d = +new Date(t.dueDate) - Date.now();
        return d >= 0 && d < 7 * 86400000;
      },
    },
    { id: 'completed', name: 'Completed', match: (t) => t.status === 'done' },
  ];
  const matchCustomQueue = (t: any, snap: any): boolean => {
    const s = snap || {};
    if (s.status && s.status !== 'all' && t.status !== s.status) return false;
    if (s.assignee && s.assignee !== 'all') {
      const aid = queueAssigneeId(t);
      if (s.assignee === 'unassigned') {
        if (aid) return false;
      } else if (aid !== s.assignee) return false;
    }
    if (s.search && !t.title?.toLowerCase().includes(String(s.search).toLowerCase())) return false;
    return true;
  };
  const queueProjectId = () => String(currentProject?.id || currentProject?._id || '');
  const allSpaceQueues: any[] = [
    ...BUILTIN_QUEUES,
    ...customQueues.filter((q) => q.projectId === queueProjectId()),
  ];
  const [spaceLabels, setSpaceLabels] = useState<any[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shortcutCopied, setShortcutCopied] = useState(false);
  // Inline List Ask AI (scoped query bar + under-list answer, never fullscreen).
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [askAiAnswer, setAskAiAnswer] = useState<AskAiAnswer | null>(null);
  // Rovo-style AI list filter: intent parsed from the Ask Mako query,
  // applied to the rows with a dismissible Filter pill.
  const [aiListFilter, setAiListFilter] = useState<AiListFilter | null>(null);
  const [spaceMembers, setSpaceMembers] = useState<any[]>([]);
  const [spaceMembersLoading, setSpaceMembersLoading] = useState(false);
  const [spaceSearchQuery, setSpaceSearchQuery] = useState('');
  const [spaceStatusFilter, setSpaceStatusFilter] = useState(() => {
    const v = urlState.current?.ss;
    return v && VALID_SPACE_STATUS.includes(v) ? v : 'all';
  });
  const [spaceSortBy, setSpaceSortBy] = useState('last_activity');
  // revamp.md §11: Group button groups items by status, assignee, priority, type, or none.
  const [spaceGroupBy, setSpaceGroupBy] = useState<'none' | 'status' | 'assignee' | 'priority'>('none');
  // Jira-style list: assignee avatar filter, expanded rows, column visibility.
  const [spaceAssigneeFilter, setSpaceAssigneeFilter] = useState<string>('all');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [showAssigneeCols, setShowAssigneeCols] = useState(true);
  const [showReporterCol, setShowReporterCol] = useState(true);
  const [showPriorityCol, setShowPriorityCol] = useState(true);
  const [showStatusCol, setShowStatusCol] = useState(true);
  const [showResolutionCol, setShowResolutionCol] = useState(true);
  const [showCreatedCol, setShowCreatedCol] = useState(true);
  const [showUpdatedCol, setShowUpdatedCol] = useState(true);
  const [showDueCol, setShowDueCol] = useState(true);
  const [colsOpen, setColsOpen] = useState(false);
  // Jira timestamps: "Feb 17, 2026, 3:05 AM".
  const fmtDateTime = (v: any): string => {
    if (!v) return 'None';
    const d = new Date(v);
    if (Number.isNaN(+d)) return 'None';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const handleOrgSelect = useCallback((id: string | null) => {
    // Solo personal accounts are locked to their personal scope — ignore org selection.
    if ((user as any)?.accountType === 'personal') return;
    // Switching orgs keeps the equivalent page (view) but drops the
    // project/team selection — those belong to the previous org.
    setSelectedOrgId(id);
    setSelectedTeamId(null);
    setCurrentProject(null);
    setProjectFilter('all');
  }, [user]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<any | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [currentProject, setCurrentProject] = useState<any | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  // Reset inline List Ask AI whenever the open space changes.
  useEffect(() => {
    setAskAiOpen(false);
    setAskAiAnswer(null);
    setAiListFilter(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [(currentProject as any)?.id || (currentProject as any)?._id]);
  // Personal productivity: quick-capture notes + goals (owner-private,
  // workspace-scoped; surfaced only in the Personal context).
  const [notes, setNotes] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [goalsInitialTab, setGoalsInitialTab] = useState<'goals' | 'review'>('goals');
  // Spaces the viewer joined (member of, any workspace/org) — these render in
  // Personal next to owned spaces so mates' spaces appear with no switching.
  const [joinedSpaceIds, setJoinedSpaceIds] = useState<string[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Work-item navigation (order follows the loaded task list).
  const selectedTaskIndex = selectedTask
    ? tasks.findIndex(
        (t: any) => (t.id || t._id) === (selectedTask.id || selectedTask._id)
      )
    : -1;
  const navigateTask = (dir: -1 | 1) => {
    const next = selectedTaskIndex + dir;
    if (next >= 0 && next < tasks.length) {
      setSelectedTask(tasks[next]);
    }
  };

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
          // An explicit ?sc= deep link wins over the role default.
          const urlSc = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('sc') : null;
          if (urlSc === 'org' || urlSc === 'me') {
            setHomeScope(urlSc);
          } else {
            const role = json.data?.myRole;
            setHomeScope(role === 'owner' || role === 'admin' ? 'org' : 'me');
          }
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
  const [spaceInvites, setSpaceInvites] = useState<any[]>([]);
  const refreshSpaceInvites = async (pid: string) => {
    try {
      const res = await fetch(`/api/v1/projects/${pid}/members/invites`);
      if (res.ok) {
        const json = await res.json();
        setSpaceInvites(json.data || []);
      } else {
        setSpaceInvites([]);
      }
    } catch {
      setSpaceInvites([]);
    }
  };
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
    refreshSpaceInvites(String(pid));
    return () => { cancelled = true; };
  }, [spaceTab, currentProject]);

  // Jira space tabs: archived items + components load on demand.
  useEffect(() => {
    const pid = currentProject?.id || currentProject?._id;
    if (spaceTab !== 'archived' || !pid) return;
    let cancelled = false;
    setArchivedLoading(true);
    fetch(`/api/v1/projects/${pid}/tasks?limit=100&includeArchived=true`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        if (cancelled) return;
        const list = json.data || [];
        setArchivedTasks(list.filter((t: any) => t.archivedAt));
      })
      .catch(() => {
        if (!cancelled) setArchivedTasks([]);
      })
      .finally(() => {
        if (!cancelled) setArchivedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [spaceTab, currentProject]);

  useEffect(() => {
    const pid = currentProject?.id || currentProject?._id;
    if (spaceTab !== 'components' || !pid) return;
    let cancelled = false;
    setLabelsLoading(true);
    fetch(`/api/v1/projects/${pid}/labels`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json) => {
        if (!cancelled) setSpaceLabels(json.data || []);
      })
      .catch(() => {
        if (!cancelled) setSpaceLabels([]);
      })
      .finally(() => {
        if (!cancelled) setLabelsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [spaceTab, currentProject]);

  const restoreArchivedTask = async (taskId: string) => {
    try {
      await fetch(`/api/v1/tasks/${taskId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: false }),
      });
      setArchivedTasks((prev) => prev.filter((t) => (t.id || t._id) !== taskId));
      refreshTasks();
    } catch (err) {
      console.error('Failed to restore task:', err);
    }
  };

  // Deep links: resolve ?project= / ?team= once the lists load.
  const deepLinkResolved = useRef({ project: false, team: false });
  useEffect(() => {
    if (deepLinkResolved.current.project) return;
    const pid = urlState.current?.project;
    if (!pid || projects.length === 0) return;
    const found = projects.find((p: any) => (p.id || p._id) === pid);
    if (found) {
      setCurrentProject(found);
      setProjectFilter(pid);
      deepLinkResolved.current.project = true;
    }
  }, [projects]);
  useEffect(() => {
    if (deepLinkResolved.current.team) return;
    const tid = urlState.current?.team;
    if (!tid || orgTeams.length === 0) return;
    if (orgTeams.some((t: any) => (t.id || t._id) === tid)) {
      setSelectedTeamId(tid);
      deepLinkResolved.current.team = true;
    }
  }, [orgTeams]);

  // Every view is linkable: mirror identity-level nav state into the URL.
  // Starts from the live query string so params owned elsewhere (e.g. project
  // filters reported by ProjectsView) survive.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (selectedOrgId) sp.set('org', selectedOrgId); else sp.delete('org');
    if (activeNav && activeNav !== 'Home') sp.set('view', activeNav); else sp.delete('view');
    const pid = (currentProject as any)?.id || (currentProject as any)?._id;
    if ((activeNav === 'Spaces' || activeNav === 'Tasks') && pid) sp.set('project', pid); else sp.delete('project');
    if ((activeNav === 'Teams' || activeNav === 'People') && selectedTeamId) sp.set('team', selectedTeamId); else sp.delete('team');
    if (activeNav === 'Spaces' && pid && spaceTab !== 'list') sp.set('stab', spaceTab); else sp.delete('stab');
    if (activeNav === 'Tasks' && myTasksFilter !== 'all') sp.set('tf', myTasksFilter); else sp.delete('tf');
    if (activeNav === 'Spaces' && pid && spaceStatusFilter !== 'all') sp.set('ss', spaceStatusFilter); else sp.delete('ss');
    if (activeNav === 'Home' && homeScope !== 'me') sp.set('sc', homeScope); else sp.delete('sc');
    if ((activeNav === 'Organization' || activeNav === 'Settings') && orgTab !== 'Overview') sp.set('otab', orgTab); else sp.delete('otab');
    // Project filters persist in the URL across tab visits so returning
    // to Projects restores them (they are only cleared by resetting filters).
    const qs = sp.toString();
    window.history.replaceState(null, '', qs ? `/workspace?${qs}` : '/workspace');
  }, [selectedOrgId, activeNav, currentProject, selectedTeamId, spaceTab, myTasksFilter, spaceStatusFilter, homeScope, orgTab]);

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

  // ai-assistant.md entry points: slide-over from any page (Cmd/Ctrl+J) with
  // the current page as context. Opens the AI Assistant tab directly.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'j') return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      setActiveNav('AI Assistant');
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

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
          // Track joined spaces (member of, any workspace/org): these render
          // in Personal alongside owned spaces — no org switching needed.
          const joinedIds: string[] = [];
          if (jRes.ok) {
            const jJson = await jRes.json();
            const seen = new Set(pList.map((p: any) => p.id || p._id));
            for (const jp of jJson.data || []) {
              if (!seen.has(jp.id || jp._id)) {
                seen.add(jp.id || jp._id);
                merged.push(jp);
              }
              joinedIds.push(String(jp.id || jp._id));
            }
          }
          setJoinedSpaceIds(joinedIds);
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

  // Personal productivity: notes + goals for the current workspace.
  // Owner-private and workspace-scoped; rendered only in Personal context.
  const refreshNotes = useCallback(async () => {
    const wsId = currentWorkspace?.id || currentWorkspace?._id;
    if (!wsId) {
      setNotes([]);
      return;
    }
    try {
      const res = await fetch(`/api/v1/workspaces/${wsId}/notes`);
      if (res.ok) {
        const json = await res.json();
        setNotes(json.data || []);
      }
    } catch {
      /* offline — keep cached */
    }
  }, [currentWorkspace]);
  const refreshGoals = useCallback(async () => {
    const wsId = currentWorkspace?.id || currentWorkspace?._id;
    if (!wsId) {
      setGoals([]);
      return;
    }
    try {
      const res = await fetch(`/api/v1/workspaces/${wsId}/goals`);
      if (res.ok) {
        const json = await res.json();
        setGoals(json.data || []);
      }
    } catch {
      /* offline — keep cached */
    }
  }, [currentWorkspace]);
  useEffect(() => {
    refreshNotes();
    refreshGoals();
  }, [refreshNotes, refreshGoals]);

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

  // Update task details from modal — optimistic with revert on failure.
  // Returns true when the server confirms, so callers can surface errors.
  const handleUpdateTask = async (taskId: string, updates: Record<string, any>) => {
    let previous: any = null;
    setTasks((prev) => {
      previous = prev.find((t) => (t.id || t._id) === taskId) || null;
      return prev.map((t) => ((t.id || t._id) === taskId ? { ...t, ...updates } : t));
    });
    // Keep the open detail view in sync with the list.
    setSelectedTask((prev: any) =>
      prev && (prev.id || prev._id) === taskId ? { ...prev, ...updates } : prev
    );

    try {
      await fetch(`/api/v1/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      }).then(async (res) => {
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error?.message || json.error || `Update failed (${res.status})`);
        }
      });
      return true;
    } catch (err) {
      console.error('Failed to update task:', err);
      // Revert both list and open detail to the last confirmed state.
      if (previous) {
        setTasks((prev) =>
          prev.map((t) => ((t.id || t._id) === taskId ? previous : t))
        );
        setSelectedTask((prev: any) =>
          prev && (prev.id || prev._id) === taskId ? previous : prev
        );
      } else {
        refreshTasks();
      }
      return false;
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

  // Open task detail by ID (used by Roadmap canvas, deep links, notifications)
  const handleOpenTaskById = useCallback(async (taskId: string) => {
    const existing = tasks.find((t) => (t.id || t._id) === taskId);
    if (existing) {
      setSelectedTask(existing);
      return;
    }
    try {
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}?include=subtasks,dependencies,comments`);
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          const task = json.data;
          if (json.included) {
            task.dependencies = json.included.dependencies;
            task.comments = json.included.comments;
            task.subtasks = json.included.subtasks;
          }
          setSelectedTask(task);
        }
      }
    } catch (err) {
      console.error('Failed to open task:', err);
    }
  }, [tasks]);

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
  const handleDuplicateTask = async (taskId: string, opts?: Record<string, boolean>) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts || {}),
      });
      if (res.ok) {
        const json = await res.json();
        setTasks((prev) => [json.data, ...prev]);
        return json.data;
      }
    } catch (err) {
      console.error('Failed to duplicate task:', err);
    }
    return null;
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
        // Quota errors (personal 2-mate cap) surface from the API layer.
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

  // Derived KPI metrics scoped to Personal vs Org (Doc 23 §3.2).
  // Strict two-way split with one bridge: Personal shows owned (zero org
  // linkage) spaces PLUS spaces the viewer joined (member of, even when
  // org-linked) — invited mates' spaces appear with no org switching.
  // Org context shows ONLY that org's spaces.
  const isOrgScope = Boolean(selectedOrgId) && selectedOrgId !== '__workspace__';
  const joinedSet = useMemo(() => new Set(joinedSpaceIds), [joinedSpaceIds]);
  const displayProjects = isOrgScope
    ? projects.filter((p) => orgIdOf(p) === selectedOrgId)
    : projects.filter((p) => !orgIdOf(p) || joinedSet.has(String(p.id || p._id)));

  const activeProjectsCount = displayProjects.filter((p) => p.status !== 'archived').length;

  const displayProjectIds = useMemo(
    () => new Set(displayProjects.map((p: any) => String(p.id || p._id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, selectedOrgId, joinedSpaceIds]
  );
  const displayTasks = tasks.filter((t) => {
    const pid = projectIdOf(t);
    if (!pid) return !isOrgScope; // standalone personal tasks live in Personal only
    return displayProjectIds.has(pid);
  });
  const displayMeetings = meetings.filter((m) => {
    const pid = projectIdOf(m);
    if (!pid) return !isOrgScope; // standalone meetings live in Personal only
    return displayProjectIds.has(pid);
  });

  // Keep the open space inside the active scope: an org space must never
  // render while browsing Personal (and vice versa).
  const displayIdsKey = useMemo(
    () => [...displayProjectIds].sort().join(','),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, selectedOrgId, joinedSpaceIds]
  );
  useEffect(() => {
    const cur = currentProject ? String((currentProject as any).id || (currentProject as any)._id) : null;
    if (cur && ![...displayProjectIds].includes(cur)) {
      const fallback: any = displayProjects[0] || null;
      setCurrentProject(fallback);
      setProjectFilter(fallback ? fallback.id || fallback._id : 'all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayIdsKey]);

  const openTasksCount = displayTasks.filter((t) => t.status !== 'done').length;

  const teamMembersCount = selectedOrgId
    ? (selectedOrg?.counters?.members || members.length)
    : 1;

  // Project Health Calculation
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const progressPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // OrgHomeDashboard data contract (home-dashboard.md): one counters object so
  // cards always agree with list pages. Scope-aware, mirroring the component's
  // internal task filtering.
  const homeCounters = (() => {
    const scopedTasks =
      homeScope === 'org' || !user
        ? displayTasks
        : displayTasks.filter((t) => {
            const aid = (t.assignee as any)?.id || t.assigneeId || t.assignee;
            return !aid || aid === user.id || aid === (user as any)?._id;
          });
    const open = scopedTasks.filter((t) => t.status !== 'done');
    const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
    const dueWeek = open.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate).getTime() - Date.now();
      return d >= 0 && d < 7 * 86400000;
    }).length;
    const upcoming = displayMeetings.filter((m) => m.scheduledStart && new Date(m.scheduledStart) >= new Date()).length;
    return {
      activeProjects: activeProjectsCount,
      totalProjects: displayProjects.length,
      archivedProjects: displayProjects.length - activeProjectsCount,
      openTasks: open.length,
      overdueTasks: overdue,
      dueThisWeekTasks: dueWeek,
      completedTasks: scopedTasks.filter((t) => t.status === 'done').length,
      activeMembers: teamMembersCount,
      pendingInvites: pendingInvites.length,
      upcomingMeetings: upcoming,
    };
  })();

  // Central registry gates for creation entry points. Personal workspace
  // (no org) is unrestricted; org scope follows space.create/project.create.
  const canCreateSpace = !selectedOrgId || canOrg(selectedOrg, 'space.create');
  const canCreateProject = !selectedOrgId || canOrg(selectedOrg, 'project.create');

  // Jira sidebar: starred spaces (persisted) + "More spaces" overflow.
  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem('klyro:starredSpaces') : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [spacesExpanded, setSpacesExpanded] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('klyro:spacesExpanded') !== 'collapsed';
    } catch {
      return true;
    }
  });
  const toggleSpacesExpanded = () => {
    setSpacesExpanded((v) => {
      try {
        window.localStorage.setItem('klyro:spacesExpanded', v ? 'collapsed' : 'expanded');
      } catch {
        /* storage unavailable */
      }
      return !v;
    });
  };
  const [spacesHover, setSpacesHover] = useState(false);
  // Spaces ··· menu (fixed popup) + sidebar view mode (all/starred/recent).
  const [spacesMenuPos, setSpacesMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [spacesMenuViewOpen, setSpacesMenuViewOpen] = useState(false);
  const [spacesView, setSpacesView] = useState<'all' | 'starred' | 'recent'>(() => {
    try {
      const v = window.localStorage.getItem('klyro:spacesView');
      return v === 'starred' || v === 'recent' ? v : 'all';
    } catch {
      return 'all';
    }
  });
  const openSpacesMenu = (anchor: HTMLElement) => {
    const r = anchor.getBoundingClientRect();
    setSpacesMenuPos({
      x: Math.max(8, Math.min(r.left, window.innerWidth - 248)),
      y: r.bottom + 6,
    });
    setSpacesMenuViewOpen(false);
  };
  const closeSpacesMenu = () => {
    setSpacesMenuPos(null);
    setSpacesMenuViewOpen(false);
  };
  const chooseSpacesView = (v: 'all' | 'starred' | 'recent') => {
    setSpacesView(v);
    try {
      window.localStorage.setItem('klyro:spacesView', v);
    } catch {
      /* storage unavailable */
    }
    closeSpacesMenu();
  };
  // Recently opened spaces for the "Most recent space only" view.
  const [recentSpaceIds, setRecentSpaceIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('klyro:recentSpaceIds');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string').slice(0, 8) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    const id = (currentProject as any)?.id || (currentProject as any)?._id;
    if (!id) return;
    setRecentSpaceIds((prev) => {
      const sid = String(id);
      if (prev[0] === sid) return prev;
      const next = [sid, ...prev.filter((x) => x !== sid)].slice(0, 8);
      try {
        window.localStorage.setItem('klyro:recentSpaceIds', JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, [currentProject]);
  const toggleStarredSpace = (id: string) => {
    setStarredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem('klyro:starredSpaces', JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };
  const spaceIdOf = (p: any) => String(p.id || p._id);
  const viewerId = user ? String((user as any).id || (user as any)._id || '') : '';
  // A space owned by someone else (joined via invite/key) renders a Shared pill.
  const isSharedSpace = (p: any) => {
    const owner = p?.ownerId?.id || p?.ownerId?._id || p?.ownerId;
    return Boolean(viewerId && owner && String(owner) !== viewerId);
  };
  const starredSpaces = displayProjects.filter((p) => starredIds.includes(spaceIdOf(p)));
  const unstarredSpaces = displayProjects.filter((p) => !starredIds.includes(spaceIdOf(p)));
  const recentSpace =
    recentSpaceIds.map((id) => displayProjects.find((p) => spaceIdOf(p) === id)).find(Boolean) || null;
  const listedUnstarred =
    spacesView === 'all' ? unstarredSpaces : spacesView === 'recent' && recentSpace ? [recentSpace] : [];

  // Jira-style list directory: resolve assignee/reporter ids to people.
  const spaceUserById = useMemo(() => {
    const map = new Map<string, any>();
    for (const m of members) {
      const uid = (m.user?.id || m.userId)?.toString?.() ?? m.user?.id ?? m.userId;
      if (uid && m.user) map.set(String(uid), m.user);
    }
    if (user) {
      const myId = (user as any).id || (user as any)._id;
      if (myId && !map.has(String(myId))) {
        map.set(String(myId), { id: myId, name: (user as any).name, username: (user as any).username, avatarUrl: (user as any).avatarUrl });
      }
    }
    return map;
  }, [members, user]);
  const idStr = (v: any): string | null => {
    if (v === null || v === undefined) return null;
    const s = v?.toString?.() ?? String(v);
    return s || null;
  };
  const assigneeOf = (t: any) => {
    if (t.assignee && typeof t.assignee === 'object') return t.assignee;
    const raw = t.assigneeIds || (t.assigneeId ? [t.assigneeId] : (typeof t.assignee === 'string' ? [t.assignee] : []));
    const first = Array.isArray(raw) ? raw[0] : raw;
    const key = idStr(first);
    return (key && spaceUserById.get(key)) || null;
  };
  const reporterOf = (t: any) => {
    if (t.reporter && typeof t.reporter === 'object') return t.reporter;
    const key = idStr(t.reporterId);
    return (key && spaceUserById.get(key)) || null;
  };
  const toggleRowExpanded = (id: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  // Jira-style list source: project-scoped totals + toolbar-filtered visible set.
  const spaceTotalTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const pid = t.projectId?.id || t.projectId?._id || t.projectId;
        const cid = currentProject?.id || currentProject?._id;
        return !cid || !pid || pid === cid;
      }),
    [tasks, currentProject]
  );
  const spaceVisibleTasks = useMemo(
    () =>
      spaceTotalTasks.filter((t) => {
        if (spaceStatusFilter !== 'all' && t.status !== spaceStatusFilter) return false;
        if (spaceSearchQuery && !t.title?.toLowerCase().includes(spaceSearchQuery.toLowerCase())) return false;
        if (spaceAssigneeFilter !== 'all') {
          const a = assigneeOf(t);
          if (!a || String(a.id) !== spaceAssigneeFilter) return false;
        }
        // Rovo-style AI filter (Ask Mako intent): applies on top of manual filters.
        if (aiListFilter) {
          const me = user ? String((user as any).id || (user as any)._id || '') : null;
          const aidOf = (tt: any) => {
            const aa = assigneeOf(tt);
            return aa ? String((aa as any).id ?? (aa as any)._id ?? (aa as any).userId ?? (aa as any).email ?? '') || null : null;
          };
          if (!matchesAiFilter(t, aiListFilter, { userId: me, assigneeIdOf: aidOf })) return false;
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spaceTotalTasks, spaceStatusFilter, spaceSearchQuery, spaceAssigneeFilter, spaceUserById, aiListFilter, user]
  );
  // Active queue's task set (Queues tab shares the List table component).
  const queueTasks = useMemo(() => {
    const q = allSpaceQueues.find((x) => x.id === spaceQueue);
    if (!q) return spaceTotalTasks.filter((t) => t.status !== 'done');
    if (q.snapshot) return spaceTotalTasks.filter((t) => matchCustomQueue(t, q.snapshot));
    return spaceTotalTasks.filter((t) => q.match(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceTotalTasks, spaceQueue, customQueues, currentProject, user]);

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
    <>
      {(activeNav === 'AI Assistant' || activeNav === 'Ai') && (
        <MakoFullscreenPage
          workspaceId={currentWorkspace?.id || currentWorkspace?._id || ''}
          projectId={currentProject?.id || currentProject?._id}
          onClose={() => setActiveNav(prevNavRef.current || 'Home')}
          onMeetingScheduled={(m) =>
            setMeetings((prev) =>
              prev.some((x) => String(x.id || x._id) === String(m?.id || m?._id))
                ? prev
                : [...prev, m]
            )
          }
        />
      )}
      <div className="flex h-screen bg-[#F8FAFC] dark:bg-black text-slate-900 dark:text-white font-sans antialiased overflow-hidden">
      {/* ---------------- LEFT SIDEBAR ---------------- */}
      <aside className="w-60 flex-shrink-0 bg-white dark:bg-black flex flex-col justify-between select-none">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Brand Logo Header — h-12 to align with the slim top bar */}
          <div className="h-12 px-4 border-b border-[#EDF1F7] dark:border-zinc-800 flex items-center justify-between shrink-0">
            <Link href="/" className="flex items-center gap-2">
              <Logo size="sm" theme={resolvedTheme === 'dark' ? 'dark' : 'light'} showTagline={false} />
            </Link>
          </div>

          {/* No context switcher: the sidebar is Home-to-Spaces only.
              Team org management lives in Settings → Organizations. When an
              org is open, a compact row leads back to Personal. */}
          {selectedOrgId && selectedOrgId !== '__workspace__' ? (
            <div className="px-3 pt-3">
              <div className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-[#2563EB] text-white text-xs font-bold">
                  {(selectedOrg?.name || 'O').slice(0, 1).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Context
                  </span>
                  <span className="block text-[13px] font-bold text-slate-800 dark:text-white truncate">
                    {selectedOrg?.name || 'Organization'}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOrgSelect(null)}
                className="mt-1 w-full text-left px-3 py-1 text-[11px] font-semibold text-[#0C66E4] hover:underline"
              >
                ← Back to Personal
              </button>
            </div>
          ) : null}


          {/* Navigation Items — single Jira-style sidebar for every context:
              Home, Milestones, Roadmaps + Spaces. The organization context
              additionally shows People below. Personal context is personal
              work only — no team sections. */}
          <div className="flex flex-col flex-1 min-h-0 pt-2 border-r border-[#EDF1F7] dark:border-zinc-800">
              {/* Primary Navigation matching @[Klyro revamp] + milestones, roadmap, and Ai */}
              <nav className="px-3 space-y-1 text-[13px]">
                {[
                  { name: 'Home', icon: Home },
                  { name: 'Milestones', icon: Flag },
                  { name: 'Roadmaps', icon: GitBranch },
                  // Personal context only: Goals lives on the sidebar, not Home.
                  ...(!isOrgScope ? [{ name: 'Goals', icon: Target }] : []),
                ].map((item) => {
                  const active = activeNav === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        if (item.name === 'People') {
                          setSelectedTeamId(null);
                        }
                        if (item.name === 'Goals') {
                          setGoalsInitialTab('goals');
                        }
                        setActiveNav(item.name);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] font-medium transition ${
                        active
                          ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <item.icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#0C66E4] dark:text-white' : 'text-slate-400 dark:text-zinc-400'}`} />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Spaces — inline expandable nav group (row + collapsible projects) */}
              <div className="mt-1 flex min-h-0 flex-col px-3">
                <div
                  className="flex shrink-0 items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] hover:bg-slate-50 dark:hover:bg-zinc-900 transition"
                  onMouseEnter={() => setSpacesHover(true)}
                  onMouseLeave={() => setSpacesHover(false)}
                >
                  <button
                    type="button"
                    onClick={toggleSpacesExpanded}
                    aria-expanded={spacesExpanded}
                    aria-label={spacesExpanded ? 'Collapse spaces' : 'Expand spaces'}
                    title={spacesExpanded ? 'Collapse' : 'Expand'}
                    className="w-[18px] h-[18px] flex items-center justify-center rounded text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition shrink-0"
                  >
                    {spacesHover ? (
                      spacesExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                      )
                    ) : (
                      <Orbit className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={toggleSpacesExpanded}
                    aria-expanded={spacesExpanded}
                    title={spacesExpanded ? 'Collapse spaces' : 'Expand spaces'}
                    className={`flex-1 min-w-0 truncate text-left font-medium transition ${
                      activeNav === 'Spaces'
                        ? 'text-[#0C66E4] dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Spaces
                  </button>
                  {canCreateSpace && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalForm((prev) => ({
                          ...prev,
                          name: '',
                          key: '',
                          description: '',
                          visibility: 'workspace',
                          color: '#0C66E4',
                        }));
                        setActiveModal('create-project');
                      }}
                      aria-label="Create space"
                      title="Create space"
                      className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      if (spacesMenuPos) closeSpacesMenu();
                      else openSpacesMenu(e.currentTarget as HTMLElement);
                    }}
                    aria-expanded={spacesMenuPos !== null}
                    aria-label="Space options"
                    title="Space options"
                    className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden />
                  </button>
                </div>

                {/* Spaces List — starred section + capped recents + More spaces */}
                {spacesExpanded && (
                <div className="ml-4 min-h-0 max-h-80 space-y-1 overflow-y-auto pb-3">
                  {displayProjects.length === 0 ? (
                    <div className="px-2 py-3 text-center">
                      <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {!isOrgScope ? 'No spaces yet.' : 'No spaces yet in this organization.'}
                      </p>
                      {canCreateSpace ? (
                        <button
                          type="button"
                          onClick={() => {
                            setModalForm((prev) => ({
                              ...prev,
                              name: '',
                              key: '',
                              description: '',
                              visibility: 'workspace',
                              color: '#0C66E4',
                            }));
                            setActiveModal('create-project');
                          }}
                          className="mt-2 text-xs font-semibold text-[#0C66E4] dark:text-[#579DFF] hover:underline"
                        >
                          + Create space
                        </button>
                      ) : (
                        <p className="mt-2 text-[11px] text-slate-400 dark:text-zinc-500">
                          Ask an admin to create a space.
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      {spacesView !== 'recent' && starredSpaces.length > 0 && (
                        <div className="space-y-1">
                          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                            Starred
                          </p>
                          {starredSpaces.map((proj) => {
                            const pid = spaceIdOf(proj);
                            const isSelected =
                              String(currentProject?.id || currentProject?._id) === pid &&
                              activeNav === 'Spaces';
                            return (
                              <div
                                key={pid}
                                className={`group w-full flex items-center gap-2 px-3 py-[7px] rounded-lg text-[13px] font-medium transition ${
                                  isSelected
                                    ? 'bg-[#E9F2FF] text-[#0C66E4] font-semibold dark:bg-blue-950 dark:text-blue-200'
                                    : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCurrentProject(proj);
                                    setProjectFilter(proj.id || proj._id);
                                    setActiveNav('Spaces');
                                  }}
                                  className="flex items-center gap-2 flex-1 min-w-0 text-left"
                                >
                                  <div
                                    className="w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] text-white shrink-0 shadow-sm"
                                    style={{ backgroundColor: proj.color || getSpaceColor(proj.name || proj.key || 'S') }}
                                  >
                                    {(proj.key ? proj.key.slice(0, 2) : proj.name ? proj.name.slice(0, 1) : 'S').toUpperCase()}
                                  </div>
                                  <span className="truncate flex-1">{proj.name}</span>
                                  {isSharedSpace(proj) && (
                                    <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-violet-300 shrink-0">
                                      Shared
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleStarredSpace(pid)}
                                  aria-label={`Unstar ${proj.name}`}
                                  title="Unstar"
                                  className="p-1 rounded text-amber-500 hover:text-amber-600 transition shrink-0"
                                >
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {spacesView === 'all' && listedUnstarred.length > 0 && (
                        <p className="px-3 pt-1 text-[13px] font-medium text-slate-500 dark:text-zinc-400">
                          Recent
                        </p>
                      )}
                      {listedUnstarred.map((proj) => {
                        const pid = spaceIdOf(proj);
                        const isSelected =
                          String(currentProject?.id || currentProject?._id) === pid &&
                          activeNav === 'Spaces';
                        return (
                          <div
                            key={pid}
                            className={`group w-full flex items-center gap-2 px-3 py-[7px] rounded-lg text-[13px] font-medium transition ${
                              isSelected
                                ? 'bg-[#E9F2FF] text-[#0C66E4] font-semibold dark:bg-blue-950 dark:text-blue-200'
                                : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentProject(proj);
                                setProjectFilter(proj.id || proj._id);
                                setActiveNav('Spaces');
                              }}
                              className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                            >
                              <div
                                className="w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] text-white shrink-0 shadow-sm"
                                style={{ backgroundColor: proj.color || getSpaceColor(proj.name || proj.key || 'S') }}
                              >
                                {(proj.key ? proj.key.slice(0, 2) : proj.name ? proj.name.slice(0, 1) : 'S').toUpperCase()}
                              </div>
                              <span className="truncate flex-1">{proj.name}</span>
                              {isSharedSpace(proj) && (
                                <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-violet-300 shrink-0">
                                  Shared
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleStarredSpace(pid)}
                              aria-label={`Star ${proj.name}`}
                              title="Star"
                              className="p-1 rounded text-slate-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-amber-500 transition shrink-0"
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                      {spacesView === 'all' && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('Projects')}
                        title="View all projects"
                        aria-label="View all projects"
                        className="w-full flex items-center gap-2 px-3 py-[7px] rounded-lg bg-slate-100 dark:bg-zinc-800 text-[13px] font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-200/70 dark:hover:bg-zinc-700 transition text-left"
                      >
                        <span className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-slate-500 dark:text-zinc-400">
                          <List className="w-4 h-4" />
                        </span>
                        <span className="flex-1">More spaces</span>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                      )}
                      {spacesView === 'starred' && starredSpaces.length === 0 && (
                        <p className="px-3 py-2 text-[11px] text-slate-400 dark:text-zinc-500">
                          No starred spaces yet. Hover a space and click the star to pin it here.
                        </p>
                      )}
                      {spacesView === 'recent' && !recentSpace && (
                        <p className="px-3 py-2 text-[11px] text-slate-400 dark:text-zinc-500">
                          Open a space and it will appear here.
                        </p>
                      )}
                    </>
                  )}
                </div>
                )}
              </div>
              {/* Spaces ··· popup: Manage spaces + Change view */}
              {spacesMenuPos && (
                <>
                  <div className="fixed inset-0 z-40" onClick={closeSpacesMenu} />
                  <div
                    className="fixed z-50 w-60 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl py-1.5"
                    style={{ left: spacesMenuPos.x, top: spacesMenuPos.y }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        closeSpacesMenu();
                        setActiveNav('ManageSpaces');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
                    >
                      <Settings className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Manage spaces</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpacesMenuViewOpen((v) => !v)}
                      aria-expanded={spacesMenuViewOpen}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#0C66E4] dark:text-[#579DFF] hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
                    >
                      <List className="w-4 h-4 shrink-0" />
                      <span className="flex-1">Change view</span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${spacesMenuViewOpen ? 'rotate-90' : ''}`}
                      />
                    </button>
                    {spacesMenuViewOpen && (
                      <div className="px-1.5 pb-1 pt-0.5 space-y-0.5">
                        {(
                          [
                            { id: 'all', label: 'Starred and recent spaces' },
                            { id: 'starred', label: 'Starred spaces only' },
                            { id: 'recent', label: 'Most recent space only' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => chooseSpacesView(opt.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition text-left ${
                              spacesView === opt.id
                                ? 'bg-[#E9F2FF] dark:bg-[#0C66E4]/20 text-[#0C66E4] dark:text-white'
                                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                spacesView === opt.id ? 'border-[#0C66E4]' : 'border-slate-300 dark:border-zinc-600'
                              }`}
                            >
                              {spacesView === opt.id && (
                                <span className="w-2 h-2 rounded-full bg-[#0C66E4] dark:bg-white" />
                              )}
                            </span>
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
              {/* People — organization context only (never in Personal context). */}
              {selectedOrgId && !isSoloPersonal && (
                <nav className="px-3 pb-2 space-y-1 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTeamId(null);
                      setActiveNav('People');
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] font-medium transition ${
                      activeNav === 'People'
                        ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Users className={`w-[18px] h-[18px] shrink-0 ${activeNav === 'People' ? 'text-[#0C66E4] dark:text-white' : 'text-slate-400 dark:text-zinc-400'}`} />
                    <span className="truncate">People</span>
                  </button>
                </nav>
          )}
          </div>
        </div>
      </aside>

      {/* ---------------- MAIN CONTENT AREA ---------------- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F8FAFC] dark:bg-black">
        {/* Top Navbar — slim Jira-style bar */}
        <header className="h-12 border-b border-[#EDF1F7] dark:border-zinc-800 px-4 flex items-center justify-between flex-shrink-0 bg-white dark:bg-black">
          {/* Quick Search & Command Palette trigger */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Search Klyro (⌘K)"
            className="relative w-96 max-w-[45vw] text-left group"
          >
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 group-hover:text-slate-600 dark:group-hover:text-zinc-300 transition" />
            <div className="w-full bg-[#F1F5F9] dark:bg-zinc-900 border border-transparent dark:border-zinc-800 group-hover:border-slate-300 dark:group-hover:border-zinc-700 rounded-lg pl-9 pr-14 py-1.5 text-xs text-slate-500 dark:text-zinc-400 group-hover:text-slate-700 dark:group-hover:text-zinc-200 transition">
              Search anything...
            </div>
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 dark:text-zinc-400 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded px-1 py-px">
              ⌘K
            </kbd>
          </button>

          {/* User & Notification Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveNav('AI Assistant')}
              title="Open Mako — AI Assistant"
              aria-label="Open Mako AI Assistant"
              className={`flex items-center gap-2 h-[30px] px-3 rounded-xl border bg-gradient-to-r from-[#FFE9E7] via-[#EFE9FF] to-[#E3F3FE] dark:from-[#33244A] dark:via-[#26224F] dark:to-[#14324A] text-[13px] font-semibold transition shrink-0 ${
                activeNav === 'AI Assistant' || activeNav === 'Ai'
                  ? 'border-[#6366F1] text-[#4338CA] dark:text-white shadow-xs'
                  : 'border-[#6366F1]/50 text-[#4338CA] dark:text-indigo-200 hover:border-[#6366F1] hover:shadow-xs'
              }`}
            >
              <img src="/brand/kai-logo.png" alt="Mako" className="w-6 h-6 object-contain shrink-0" />
              <span>Ask Mako</span>
            </button>
            <NotificationCenter />
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-900 transition"
              aria-label="Help"
            >
              <HelpCircle className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('Settings')}
              title="Settings"
              aria-label="Settings"
              className={`p-1.5 rounded-lg transition ${
                activeNav === 'Settings'
                  ? 'bg-[#E9F2FF] dark:bg-[#0C66E4] text-[#0C66E4] dark:text-white'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-900'
              }`}
            >
              <Settings className="w-[18px] h-[18px]" />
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
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-[10px] font-bold">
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
                      <div className="text-[11px] text-slate-400 dark:text-zinc-400 truncate">{user?.email || userHandle}</div>
                    </div>
                  </div>

                  <Link
                    href="/u/me"
                    onClick={() => setProfileMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition"
                  >
                    <User className="w-4 h-4 text-slate-400 dark:text-zinc-300" />
                    <span>Profile</span>
                  </Link>

                  <Link
                    href="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition"
                  >
                    <Settings className="w-4 h-4 text-slate-400 dark:text-zinc-300" />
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
                          : 'text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900'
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
                      <ChevronRight className={`w-3.5 h-3.5 ${themeMenuOpen ? 'text-slate-700 dark:text-zinc-100' : 'text-slate-400 dark:text-zinc-400'}`} />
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
                              : 'text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900'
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

                          {/* Mini Window Preview: Light — always white regardless of app theme */}
                          <div
                            className="w-12 h-8 rounded-md border overflow-hidden p-1 flex flex-col justify-between shrink-0"
                            style={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }}
                          >
                            <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: '#E2E8F0' }} />
                            <div className="space-y-0.5">
                              <div className="h-1 w-3/4 rounded-sm" style={{ backgroundColor: '#E2E8F0' }} />
                              <div className="h-1 w-1/2 rounded-sm" style={{ backgroundColor: '#F1F5F9' }} />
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
                              : 'text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900'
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

                          {/* Mini Window Preview: Dark — always black regardless of app theme */}
                          <div
                            className="w-12 h-8 rounded-md border overflow-hidden p-1 flex flex-col justify-between shrink-0"
                            style={{ backgroundColor: '#000000', borderColor: '#3F3F46' }}
                          >
                            <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: '#27272A' }} />
                            <div className="space-y-0.5">
                              <div className="h-1 w-3/4 rounded-sm" style={{ backgroundColor: '#27272A' }} />
                              <div className="h-1 w-1/2 rounded-sm" style={{ backgroundColor: '#18181B' }} />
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
                              : 'text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900'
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

                          {/* Mini Window Preview: Match browser — black/white 50/50 split, always */}
                          <div
                            className="w-12 h-8 rounded-md border overflow-hidden flex shrink-0"
                            style={{ borderColor: '#52525B' }}
                          >
                            <div
                              className="w-1/2 h-full p-1 flex flex-col justify-between"
                              style={{ backgroundColor: '#000000', borderRight: '1px solid #27272A' }}
                            >
                              <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: '#27272A' }} />
                              <div className="h-1 w-full rounded-sm" style={{ backgroundColor: '#3F3F46' }} />
                            </div>
                            <div
                              className="w-1/2 h-full p-1 flex flex-col justify-between"
                              style={{ backgroundColor: '#FFFFFF' }}
                            >
                              <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: '#E2E8F0' }} />
                              <div className="h-1 w-full rounded-sm" style={{ backgroundColor: '#F1F5F9' }} />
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
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 rounded-xl transition"
                  >
                    <UserPlus className="w-4 h-4 text-slate-400 dark:text-zinc-300" />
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

        {/* Offline banner — global shell requirement */}
        {!isOnline && (
          <div role="alert" className="flex-shrink-0 bg-amber-50 border-b border-amber-200 px-6 py-2 text-center text-[11px] font-semibold text-amber-700">
            You&apos;re offline — browsing cached data. Changes will retry when you reconnect.
          </div>
        )}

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

              {displayTasks.length > 0 ? (
                <KanbanBoard
                  tasks={displayTasks}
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
                    {/* Pending invites — rescindable by anyone who can invite */}
                    {spaceInvites.length > 0 && (
                      <div className="border-t border-[#EDF1F7] dark:border-zinc-800 px-5 py-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">
                          Pending invites · {spaceInvites.length}
                        </p>
                        <ul className="space-y-1.5">
                          {spaceInvites.map((inv: any) => {
                            const uid = String(inv.userId || inv.user?.id || '');
                            return (
                              <li key={inv.id || uid} className="flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center text-xs font-bold shrink-0">
                                  {(inv.user?.name || 'U').slice(0, 1).toUpperCase()}
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className="block text-xs font-semibold truncate">{inv.user?.name || 'Unknown'}</span>
                                  <span className="block text-[10px] text-slate-400 truncate">@{inv.user?.username || 'user'} · invited</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const pid = currentProject?.id || currentProject?._id;
                                    if (!pid || !uid) return;
                                    const res = await fetch(`/api/v1/projects/${pid}/members/${uid}`, { method: 'DELETE' });
                                    if (res.ok) refreshSpaceInvites(String(pid));
                                  }}
                                  className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition shrink-0"
                                >
                                  Rescind
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

          {/* TAB 2: PROJECTS VIEW */}
          {activeNav === 'Projects' && (
            <ProjectsView
              projects={displayProjects}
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
              tasks={displayTasks}
              currentUserId={user?.id || (user as any)?._id || null}
              canCreate={canCreateProject}
              initialStatus={urlState.current?.ps || undefined}
              initialHealth={urlState.current?.ph || undefined}
              initialMine={urlState.current?.mine === '1'}
              onFiltersChange={(f) => {
                if (typeof window === 'undefined') return;
                const sp = new URLSearchParams(window.location.search);
                if (f.status !== 'all') sp.set('ps', f.status); else sp.delete('ps');
                if (f.health !== 'all') sp.set('ph', f.health); else sp.delete('ph');
                if (f.mine) sp.set('mine', '1'); else sp.delete('mine');
                const qs = sp.toString();
                window.history.replaceState(null, '', qs ? `/workspace?${qs}` : '/workspace');
              }}
            />
          )}

          {/* TAB: MANAGE SPACES (from the sidebar ··· menu) */}
          {activeNav === 'ManageSpaces' && (
            <ManageSpacesView
              projects={displayProjects}
              tasks={displayTasks}
              members={members}
              orgId={selectedOrgId}
              currentProjectId={(currentProject as any)?.id || (currentProject as any)?._id || null}
              canCreate={canCreateProject}
              onOpenProject={(p) => {
                setCurrentProject(p);
                setProjectFilter(p.id || p._id);
                setActiveNav('Spaces');
              }}
              onCreateProject={() => {
                setModalForm((prev) => ({
                  ...prev,
                  name: '',
                  key: '',
                  description: '',
                  visibility: 'workspace',
                  color: '#0C66E4',
                }));
                setActiveModal('create-project');
              }}
              onDeleteProject={(id) => handleDeleteProjects([id])}
              onProjectUpdated={(updated) => {
                const uid = (updated as any)?.id || (updated as any)?._id;
                setProjects((prev) =>
                  prev.map((p: any) => ((p.id || p._id) === uid ? { ...p, ...updated } : p))
                );
                setCurrentProject((prev: any) =>
                  prev && (prev.id || prev._id) === uid ? { ...prev, ...updated } : prev
                );
              }}
              starredIds={starredIds}
              onToggleStar={(id) => toggleStarredSpace(id)}
              spaceIdOf={spaceIdOf}
              getSpaceColor={getSpaceColor}
            />
          )}

          {/* TAB: MILESTONES VIEW */}
          {activeNav === 'Milestones' && currentWorkspace && (
            <MilestonesView
              workspaceId={currentWorkspace.id || currentWorkspace._id}
              projects={displayProjects}
              onSelectTask={(t) => setSelectedTask(t)}
              onRefreshTasks={refreshTasks}
            />
          )}

          {/* TAB: DEVELOPMENT & VCS VIEW */}
          {activeNav === 'Development' && currentWorkspace && (
            <DevelopmentView
              projects={displayProjects}
              initialProjectId={currentProject?.id || currentProject?._id}
              onCreateProject={() => setActiveModal('create-project')}
            />
          )}

          {/* TAB: AUTOMATION ENGINE VIEW */}
          {activeNav === 'Automations' && currentWorkspace && (
            <AutomationsView
              workspaceId={currentWorkspace.id || currentWorkspace._id}
              projects={displayProjects}
            />
          )}

          {/* TAB 3: ROADMAP VIEW */}
          {activeNav === 'Roadmaps' && (
            <RoadmapView
              currentProject={currentProject}
              projects={displayProjects}
              onSelectProject={(p) => setCurrentProject(p)}
              onCreateProject={() => setActiveModal('create-project')}
              onOpenTask={handleOpenTaskById}
            />
          )}

          {/* TAB 4: CALENDAR VIEW */}
          {activeNav === 'Calendar' && (
            <CalendarView
              tasks={displayTasks}
              meetings={displayMeetings}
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
                projects={displayProjects}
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
              projects={displayProjects}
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
                {/* 1. Space Header — Jira arrangement: eyebrow + single identity row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setCurrentProject(null)}
                      title="Back to all spaces"
                      className="text-[14px] font-medium text-slate-400 dark:text-zinc-400 hover:text-[#0C66E4] dark:hover:text-white transition"
                    >
                      Spaces
                    </button>
                    <div className="mt-1 flex items-center gap-2 min-w-0">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-sm text-white shadow-sm shrink-0"
                        style={{
                          backgroundColor: currentProject.color || getSpaceColor(currentProject.name || currentProject.key || 'S'),
                        }}
                      >
                        {(currentProject.key ? currentProject.key.slice(0, 2) : currentProject.name ? currentProject.name.slice(0, 1) : 'S').toUpperCase()}
                      </div>
                      <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                        {currentProject.name}
                      </h1>
                      <button
                        type="button"
                        onClick={() => setSpaceTab('members')}
                        title="Space members"
                        aria-label="Space members"
                        className="p-1.5 border border-[#EDF1F7] dark:border-zinc-800 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-900 text-slate-500 dark:text-zinc-400 transition shrink-0"
                      >
                        <Users className="w-4 h-4" />
                      </button>
                      <SpaceHeaderMenu
                        project={currentProject}
                        onOpenShare={() => setShareProject(currentProject)}
                        onProjectUpdated={(updated) => {
                          setCurrentProject((prev: any) => ({ ...prev, ...updated }));
                          const uid = (updated as any)?.id || (updated as any)?._id;
                          setProjects((prev) =>
                            prev.map((p: any) =>
                              (p.id || p._id) === uid ? { ...p, ...updated } : p
                            )
                          );
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Space Horizontal Tabs (Jira order + ours) */}
                <div className="flex items-center gap-6 border-b border-[#EDF1F7] dark:border-zinc-800 text-[13px] font-medium overflow-x-auto">
                  <SpaceTabBar
                    projectKey={String(currentProject.id || currentProject._id)}
                    spaceTab={spaceTab}
                    onSelectTab={(id) => setSpaceTab(id as any)}
                    visibleIds={orgIdOf(currentProject) ? undefined : PERSONAL_SPACE_TABS}
                  />
                  {/* Shortcuts dropdown (Jira tab-bar pattern) */}
                  <div className="relative ml-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShortcutsOpen((v) => !v);
                        setShortcutCopied(false);
                      }}
                      aria-expanded={shortcutsOpen}
                      className="pb-2.5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Link2 className="w-4 h-4 shrink-0" />
                      Shortcuts
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${shortcutsOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {shortcutsOpen && (
                      <div className="absolute right-0 z-20 mt-1 w-56 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl p-1.5 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const pid = currentProject.id || currentProject._id;
                            const url = `${window.location.origin}/workspace?${new URLSearchParams({
                              ...(selectedOrgId ? { org: selectedOrgId } : {}),
                              view: 'Spaces',
                              project: pid,
                            }).toString()}`;
                            navigator.clipboard.writeText(url).catch(() => {});
                            setShortcutCopied(true);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-300 transition"
                        >
                          {shortcutCopied ? 'Link copied!' : 'Copy link to space'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(currentProject.key || '').catch(() => {});
                            setShortcutCopied(true);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-300 transition"
                        >
                          {shortcutCopied ? 'Key copied!' : `Copy space key (${currentProject.key || '—'})`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Space Tab Content */}
                {spaceTab === 'list' && (
                  <div className="space-y-4">
                    {/* Toolbar — Jira order: search, assignees, filter, group */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                        <AskAiToolbarButton onClick={() => setAskAiOpen((v) => !v)} />
                        <div className="relative w-44 sm:w-60 shrink-0">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search…"
                            value={spaceSearchQuery}
                            onChange={(e) => setSpaceSearchQuery(e.target.value)}
                            aria-label="Search in this space"
                            className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                          />
                        </div>
                        {/* Rovo-style AI filter pill (Ask Mako intent) */}
                        {aiListFilter && (
                          <button
                            type="button"
                            onClick={() => setAiListFilter(null)}
                            title={`AI filter: ${describeAiFilter(aiListFilter)} — click to clear`}
                            className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 bg-[#E9F2FF] dark:bg-[#0C66E4]/20 border border-[#0C66E4]/40 rounded-xl text-xs font-bold text-[#0C66E4] dark:text-[#579DFF] hover:bg-[#d8e9ff] transition shrink-0 max-w-full"
                          >
                            <span className="shrink-0">Filter{aiFilterFacetCount(aiListFilter) > 1 ? ` ${aiFilterFacetCount(aiListFilter)}` : ''}</span>
                            <span aria-label="Clear AI filter" className="p-0.5 rounded-md hover:bg-[#0C66E4]/15 shrink-0">✕</span>
                          </button>
                        )}
                        {/* Assignee avatar filter */}
                        <div className="flex items-center -space-x-1.5" role="group" aria-label="Filter by assignee">
                          <button
                            key="all"
                            type="button"
                            onClick={() => setSpaceAssigneeFilter('all')}
                            title="All assignees"
                            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[9px] font-bold transition ${
                              spaceAssigneeFilter === 'all'
                                ? 'border-[#0C66E4] bg-[#0C66E4] text-white'
                                : 'border-white dark:border-zinc-900 bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            All
                          </button>
                          {(() => {
                            const seen = new Map<string, any>();
                            for (const t of tasks) {
                              const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                              const cid = currentProject.id || currentProject._id;
                              if (pid && cid && pid !== cid) continue;
                              const a = assigneeOf(t);
                              const aid = a ? String(a.id ?? a._id ?? a.userId ?? a.email ?? a.name ?? '') : '';
                              if (aid && !seen.has(aid)) seen.set(aid, a);
                              if (seen.size >= 6) break;
                            }
                            return [...seen.entries()].map(([aid, a]) => {
                              const active = spaceAssigneeFilter === aid;
                              return (
                                <button
                                  key={aid}
                                  type="button"
                                  onClick={() => setSpaceAssigneeFilter(active ? 'all' : aid)}
                                  title={a.name || 'Assignee'}
                                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[9px] font-bold transition overflow-hidden ${
                                    active ? 'border-[#0C66E4]' : 'border-white dark:border-zinc-900 hover:opacity-80'
                                  } ${a.avatarUrl ? '' : 'bg-slate-200 text-slate-600'}`}
                                >
                                  {a.avatarUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={a.avatarUrl} alt={a.name || ''} className="w-full h-full object-cover" />
                                  ) : (
                                    (a.name || 'U').slice(0, 1).toUpperCase()
                                  )}
                                </button>
                              );
                            });
                          })()}
                        </div>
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
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setColsOpen((v) => !v)}
                            aria-label="Configure columns"
                            aria-expanded={colsOpen}
                            title="Configure columns"
                            className={`p-1.5 rounded-xl border transition ${
                              colsOpen
                                ? 'border-[#0C66E4] text-[#0C66E4] bg-blue-50/50'
                                : 'border-[#EDF1F7] dark:border-zinc-800 text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <Columns3 className="w-4 h-4" />
                          </button>
                          {colsOpen && (
                            <div className="absolute right-0 z-20 mt-1.5 w-44 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl p-2 space-y-0.5">
                              {[
                                { id: 'assignee', label: 'Assignee', on: showAssigneeCols, set: setShowAssigneeCols },
                                { id: 'reporter', label: 'Reporter', on: showReporterCol, set: setShowReporterCol },
                                { id: 'priority', label: 'Priority', on: showPriorityCol, set: setShowPriorityCol },
                                { id: 'status', label: 'Status', on: showStatusCol, set: setShowStatusCol },
                                { id: 'resolution', label: 'Resolution', on: showResolutionCol, set: setShowResolutionCol },
                                { id: 'created', label: 'Created', on: showCreatedCol, set: setShowCreatedCol },
                                { id: 'updated', label: 'Updated', on: showUpdatedCol, set: setShowUpdatedCol },
                                { id: 'due', label: 'Due date', on: showDueCol, set: setShowDueCol },
                              ].map((c) => (
                                <label
                                  key={c.id}
                                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer text-xs font-medium text-slate-700 dark:text-zinc-300"
                                >
                                  <input
                                    type="checkbox"
                                    checked={c.on}
                                    onChange={(e) => c.set(e.target.checked)}
                                    className="rounded accent-[#0C66E4]"
                                  />
                                  {c.label}
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Table View — shared with the Queues tab */}
                    {askAiOpen && (
                      <AskAiQueryBar
                        projectId={String(currentProject.id || currentProject._id)}
                        workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
                        userId={user ? String((user as any).id || (user as any)._id || '') : null}
                        onAnswer={(answer) => {
                          setAskAiAnswer(answer);
                        }}
                        onApplyFilter={(query, filter) => {
                          // Rovo behavior: the interpretation filters the list
                          // itself. Build the cited rows + count summary here.
                          const me = user ? String((user as any).id || (user as any)._id || '') : null;
                          const aidOf = (tt: any) => {
                            const aa = assigneeOf(tt);
                            return aa ? String((aa as any).id ?? (aa as any)._id ?? (aa as any).userId ?? (aa as any).email ?? '') || null : null;
                          };
                          const matched = spaceTotalTasks.filter((t) => matchesAiFilter(t, filter, { userId: me, assigneeIdOf: aidOf }));
                          setAiListFilter(filter);
                          setAskAiOpen(false);
                          setAskAiAnswer({
                            query,
                            answer: matched.length > 0
                              ? `Filtered the list: ${describeAiFilter(filter)} — ${matched.length} of ${spaceTotalTasks.length} work items.`
                              : `Nothing matches ${describeAiFilter(filter)} in this space right now.`,
                            results: matched.slice(0, 8).map((t: any) => ({
                              kind: 'task',
                              id: String(t.id || t._id),
                              key: t.key,
                              title: t.title,
                            })),
                          });
                        }}
                        onClose={() => setAskAiOpen(false)}
                      />
                    )}
                    <SpaceTaskTable
                      tasks={spaceVisibleTasks}
                      totalCount={spaceTotalTasks.length}
                      groupBy={spaceGroupBy}
                      showAssigneeCols={showAssigneeCols}
                      showReporterCol={showReporterCol}
                      showPriorityCol={showPriorityCol}
                      showStatusCol={showStatusCol}
                      showResolutionCol={showResolutionCol}
                      showCreatedCol={showCreatedCol}
                      showUpdatedCol={showUpdatedCol}
                      showDueCol={showDueCol}
                      labels={spaceLabels}
                      expandedRows={expandedRows}
                      onToggleRow={toggleRowExpanded}
                      onSelectTask={(task) => setSelectedTask(task)}
                      onMoveTask={handleMoveTask}
                      onDeleteTask={handleDeleteTask}
                      onRefresh={refreshTasks}
                      onCreate={() => {
                        setCreateDefaultStatus('backlog');
                        setShowCreateTask(true);
                      }}
                      onClearFilters={() => {
                        setSpaceSearchQuery('');
                        setSpaceStatusFilter('all');
                        setSpaceAssigneeFilter('all');
                      }}
                      assigneeOf={assigneeOf}
                      reporterOf={reporterOf}
                      fmtDateTime={fmtDateTime}
                    />
                    {/* Inline AI answer — scoped to this space, under the list */}
                    {askAiAnswer && (
                      <AskAiAnswerPanel
                        answer={askAiAnswer}
                        tasks={spaceTotalTasks}
                        onSelectTask={(task) => setSelectedTask(task)}
                        onAskAnother={() => {
                          setAskAiAnswer(null);
                          setAskAiOpen(true);
                        }}
                        onClose={() => setAskAiAnswer(null)}
                      />
                    )}
                  </div>
                )}

                {spaceTab === 'queues' && (
                  <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 items-start">
                    {/* Queue switcher: presets with live counts + saved views */}
                    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-2 shadow-sm">
                      <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        Queues
                      </p>
                      <div className="space-y-0.5">
                        {allSpaceQueues.map((q) => {
                          const count = q.snapshot
                            ? spaceTotalTasks.filter((t) => matchCustomQueue(t, q.snapshot)).length
                            : spaceTotalTasks.filter((t) => q.match(t)).length;
                          const active = spaceQueue === q.id;
                          return (
                            <div
                              key={q.id}
                              className={`group flex items-center rounded-xl transition ${
                                active
                                  ? 'bg-[#E9F2FF] dark:bg-[#0C66E4]/15'
                                  : 'hover:bg-slate-50 dark:hover:bg-zinc-900'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSpaceQueue(q.id)}
                                className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-left"
                              >
                                <span
                                  className={`text-xs truncate ${
                                    active
                                      ? 'font-bold text-[#0C66E4] dark:text-white'
                                      : 'font-medium text-slate-700 dark:text-zinc-300'
                                  }`}
                                >
                                  {q.name}
                                </span>
                                <span
                                  className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                                    active ? 'bg-white dark:bg-black/40 text-[#0C66E4] dark:text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500'
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                              {q.snapshot && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = customQueues.filter((x) => x.id !== q.id);
                                    persistQueues(next);
                                    if (spaceQueue === q.id) setSpaceQueue('all-open');
                                  }}
                                  aria-label={`Delete queue ${q.name}`}
                                  title="Delete queue"
                                  className="mr-1 p-1 rounded text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="border-t border-[#EDF1F7] dark:border-zinc-800 mt-2 pt-2 px-1">
                        {showSaveQueue ? (
                          <div className="space-y-2 p-1">
                            <input
                              value={newQueueName}
                              onChange={(e) => setNewQueueName(e.target.value)}
                              placeholder="Queue name…"
                              aria-label="Queue name"
                              maxLength={40}
                              autoFocus
                              className="w-full border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-900 focus:outline-none focus:border-[#0C66E4]"
                            />
                            <p className="text-[10px] text-slate-400 px-0.5">
                              Snapshots the current List filters.
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowSaveQueue(false);
                                  setNewQueueName('');
                                }}
                                className="flex-1 py-1.5 border border-slate-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold text-slate-500"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!newQueueName.trim()}
                                onClick={() => {
                                  const id = `custom-${Date.now()}`;
                                  persistQueues([
                                    ...customQueues,
                                    {
                                      id,
                                      projectId: queueProjectId(),
                                      name: newQueueName.trim(),
                                      snapshot: {
                                        status: spaceStatusFilter,
                                        assignee: spaceAssigneeFilter,
                                        search: spaceSearchQuery.trim(),
                                      },
                                    },
                                  ]);
                                  setSpaceQueue(id);
                                  setShowSaveQueue(false);
                                  setNewQueueName('');
                                }}
                                className="flex-1 py-1.5 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-40 text-white rounded-lg text-[11px] font-bold transition"
                              >
                                Save queue
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowSaveQueue(true)}
                            className="w-full flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-bold text-[#0C66E4] hover:bg-blue-50/50 dark:hover:bg-blue-950/20 rounded-xl transition"
                          >
                            <Plus className="w-3.5 h-3.5" /> Save current view
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Shared table over the active queue */}
                    <SpaceTaskTable
                      tasks={queueTasks}
                      totalCount={spaceTotalTasks.length}
                      groupBy={spaceGroupBy}
                      showAssigneeCols={showAssigneeCols}
                      showReporterCol={showReporterCol}
                      showPriorityCol={showPriorityCol}
                      showStatusCol={showStatusCol}
                      showResolutionCol={showResolutionCol}
                      showCreatedCol={showCreatedCol}
                      showUpdatedCol={showUpdatedCol}
                      showDueCol={showDueCol}
                      labels={spaceLabels}
                      expandedRows={expandedRows}
                      onToggleRow={toggleRowExpanded}
                      onSelectTask={(task) => setSelectedTask(task)}
                      onMoveTask={handleMoveTask}
                      onDeleteTask={handleDeleteTask}
                      onRefresh={refreshTasks}
                      onCreate={() => {
                        setCreateDefaultStatus('backlog');
                        setShowCreateTask(true);
                      }}
                      onClearFilters={() => setSpaceQueue('all-open')}
                      assigneeOf={assigneeOf}
                      reporterOf={reporterOf}
                      fmtDateTime={fmtDateTime}
                    />
                  </div>
                )}

                {spaceTab === 'portal' && (
                  <PortalView
                    projectId={currentProject.id || currentProject._id}
                    projectName={currentProject.name}
                    canManage={!selectedOrgId || canOrg(selectedOrg, 'org.update')}
                    onSelectTask={(task) => setSelectedTask(task)}
                    onTasksChanged={refreshTasks}
                  />
                )}

                {spaceTab === 'board' && (
                  <KanbanBoard
                    tasks={tasks.filter((t) => {
                      const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                      const cid = currentProject.id || currentProject._id;
                      return !pid || !cid || pid === cid;
                    })}
                    // Personal-created spaces keep Backlog out of the Board (own tab).
                    // Team-created spaces keep every column.
                    excludeStatuses={orgIdOf(currentProject) ? undefined : ['backlog']}
                    onAddTask={(status) => {
                      setCreateDefaultStatus(status || 'backlog');
                      setShowCreateTask(true);
                    }}
                    onSelectTask={(task) => setSelectedTask(task)}
                    onMoveTask={handleMoveTask}
                  />
                )}

                {spaceTab === 'roadmap' && (
                  <RoadmapView
                    currentProject={currentProject}
                    projects={displayProjects}
                    onSelectProject={(p) => setCurrentProject(p)}
                    onCreateProject={() => setActiveModal('create-project')}
                    onOpenTask={handleOpenTaskById}
                  />
                )}

                {spaceTab === 'backlog' && (
                  <div className="space-y-4">
                    <SprintPanels
                      projectId={String(currentProject.id || currentProject._id)}
                      workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
                      tasks={spaceTotalTasks}
                      onChanged={refreshTasks}
                      onSelectTask={(task) => setSelectedTask(task)}
                      onMoveStatus={handleMoveTask}
                      assigneeOf={assigneeOf}
                    />
                  </div>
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
                  <div className="space-y-4">
                    {(() => {
                      const list = tasks.filter((t) => {
                        const pid = t.projectId?.id || t.projectId?._id || t.projectId;
                        const cid = currentProject.id || currentProject._id;
                        return !pid || !cid || pid === cid;
                      });
                      const now = Date.now();
                      const DAY = 86400000;
                      const inLast7 = (v: any) => {
                        if (!v) return false;
                        const ts = new Date(v).getTime();
                        return !Number.isNaN(ts) && now - ts <= 7 * DAY && now - ts >= 0;
                      };
                      const isDueSoon = (t: any) => {
                        if (!t.dueDate || t.status === 'done') return false;
                        const ts = new Date(t.dueDate).getTime();
                        return !Number.isNaN(ts) && ts >= now - DAY && ts <= now + 7 * DAY;
                      };
                      const completed7 = list.filter(
                        (t) => t.status === 'done' && (inLast7(t.updatedAt) || (!t.updatedAt && inLast7(t.createdAt)))
                      ).length;
                      const updated7 = list.filter((t) => inLast7(t.updatedAt)).length;
                      const created7 = list.filter((t) => inLast7(t.createdAt)).length;
                      const due7 = list.filter(isDueSoon).length;
                      const stats = [
                        { label: 'completed', sub: 'in the last 7 days', value: completed7, Icon: CheckSquare },
                        { label: 'updated', sub: 'in the last 7 days', value: updated7, Icon: Pencil },
                        { label: 'created', sub: 'in the last 7 days', value: created7, Icon: Package },
                        { label: 'due soon', sub: 'in the next 7 days', value: due7, Icon: Calendar },
                      ];
                      const STATUS_COLORS: Record<string, string> = {
                        backlog: '#A855F7',
                        todo: '#64748B',
                        in_progress: '#2563EB',
                        in_review: '#F59E0B',
                        done: '#10B981',
                      };
                      const FALLBACK_COLORS = ['#6366F1', '#EC4899', '#14B8A6', '#F97316', '#8B5CF6'];
                      const KNOWN_FILTERS = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];
                      const counts = new Map<string, number>();
                      for (const t of list) {
                        const k = String(t.status || 'todo');
                        counts.set(k, (counts.get(k) || 0) + 1);
                      }
                      let fi = 0;
                      const segments = [...counts.entries()].map(([key, count]) => {
                        const color = STATUS_COLORS[key] || FALLBACK_COLORS[fi++ % FALLBACK_COLORS.length];
                        return { key, count, color };
                      });
                      const total = list.length;
                      const R = 70;
                      const CIRC = 2 * Math.PI * R;
                      let acc = 0;
                      const arcs = segments.map((s) => {
                        const frac = total > 0 ? s.count / total : 0;
                        const len = Math.max(frac * CIRC - 3, 0.5);
                        const off = acc;
                        acc += frac * CIRC;
                        const mid = (off + (frac * CIRC) / 2) / CIRC;
                        const ang = mid * Math.PI * 2 - Math.PI / 2;
                        const pop = 10;
                        return {
                          ...s,
                          len,
                          off,
                          dx: Math.cos(ang) * pop,
                          dy: Math.sin(ang) * pop,
                          tx: 90 + Math.cos(ang) * 108,
                          ty: 90 + Math.sin(ang) * 108,
                        };
                      });
                      const hoveredArc = donutHover ? arcs.find((a) => a.key === donutHover) || null : null;
                      const prettyLabel = (k: string) =>
                        ({ backlog: 'Backlog', todo: 'To Do', in_progress: 'In Progress', in_review: 'In Review', done: 'Done' } as Record<string, string>)[k] ||
                        k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
                      const goList = (statusKey?: string) => {
                        if (statusKey && KNOWN_FILTERS.includes(statusKey)) setSpaceStatusFilter(statusKey);
                        else if (!statusKey) setSpaceStatusFilter('all');
                        setSpaceTab('list');
                      };
                      return (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {stats.map((s) => (
                              <div
                                key={s.label}
                                className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex items-center gap-4"
                              >
                                <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                                  <s.Icon className="w-5 h-5 text-slate-600 dark:text-zinc-300" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">
                                    {s.value} {s.label}
                                  </p>
                                  <p className="text-xs text-slate-400 mt-0.5">{s.sub}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-6 shadow-sm">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Status overview</h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                              Get a snapshot of the status of your work items.{' '}
                              <button
                                type="button"
                                onClick={() => goList()}
                                className="font-semibold text-[#0C66E4] dark:text-[#579DFF] hover:underline"
                              >
                                View all work items
                              </button>
                            </p>
                            {total === 0 ? (
                              <p className="text-xs text-slate-400 mt-6 text-center">No work items in this space yet.</p>
                            ) : (
                              <div className="mt-5 flex flex-col sm:flex-row items-center gap-8">
                                <div className="relative shrink-0">
                                  <svg viewBox="0 0 180 180" className="w-48 h-48" role="img" aria-label={`${total} total work items by status`}>
                                    <circle cx="90" cy="90" r={R} fill="none" strokeWidth="24" className="stroke-slate-100 dark:stroke-zinc-800" />
                                    {arcs.map((a) => {
                                      const active = donutHover === a.key;
                                      const dimmed = donutHover !== null && !active;
                                      return (
                                        <g
                                          key={a.key}
                                          style={{
                                            transform: active ? `translate(${a.dx}px, ${a.dy}px)` : 'none',
                                            opacity: dimmed ? 0.25 : 1,
                                            transition: 'transform 180ms ease, opacity 180ms ease',
                                            cursor: 'pointer',
                                          }}
                                          onMouseEnter={() => setDonutHover(a.key)}
                                          onMouseLeave={() => setDonutHover(null)}
                                          onClick={() => goList(a.key)}
                                        >
                                          <circle
                                            cx="90"
                                            cy="90"
                                            r={R}
                                            fill="none"
                                            stroke={a.color}
                                            strokeWidth="24"
                                            strokeDasharray={`${a.len} ${CIRC - a.len}`}
                                            strokeDashoffset={-a.off}
                                            transform="rotate(-90 90 90)"
                                          />
                                        </g>
                                      );
                                    })}
                                  </svg>
                                  {hoveredArc && (
                                    <div
                                      className="absolute z-10 pointer-events-none"
                                      style={{
                                        left: `${(hoveredArc.tx / 180) * 100}%`,
                                        top: `${(hoveredArc.ty / 180) * 100}%`,
                                        transform: 'translate(-50%, -130%)',
                                      }}
                                    >
                                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-white text-xs font-medium shadow-xl border border-slate-200 dark:border-zinc-700 whitespace-nowrap">
                                        <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: hoveredArc.color }} />
                                        <span>{prettyLabel(hoveredArc.key)}</span>
                                        <span className="tabular-nums font-bold">{hoveredArc.count}</span>
                                      </div>
                                    </div>
                                  )}
                                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                    <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{total}</span>
                                    <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Total work items</span>
                                  </div>
                                </div>
                                <ul className="space-y-2.5 w-full sm:w-auto sm:min-w-[220px]">
                                  {arcs.map((a) => (
                                    <li key={a.key}>
                                      <button
                                        type="button"
                                        onClick={() => goList(a.key)}
                                        onMouseEnter={() => setDonutHover(a.key)}
                                        onMouseLeave={() => setDonutHover(null)}
                                        title="View in list"
                                        className="w-full flex items-center gap-2.5 text-sm hover:opacity-80 transition text-left"
                                      >
                                        <span className="w-3 h-3 rounded-[4px] shrink-0" style={{ backgroundColor: a.color }} />
                                        <span className="text-slate-700 dark:text-zinc-300 font-medium truncate">
                                          {prettyLabel(a.key)}: <span className="tabular-nums font-bold">{a.count}</span>
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {spaceTab === 'reports' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(() => {
                      const list = spaceTotalTasks;
                      const done = list.filter((t) => t.status === 'done').length;
                      const open = list.length - done;
                      const overdue = list.filter((t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date()).length;
                      const byStatus: Record<string, number> = {};
                      const byPriority: Record<string, number> = {};
                      for (const t of list) {
                        byStatus[t.status || 'todo'] = (byStatus[t.status || 'todo'] || 0) + 1;
                        byPriority[t.priority || 'medium'] = (byPriority[t.priority || 'medium'] || 0) + 1;
                      }
                      const maxStatus = Math.max(1, ...Object.values(byStatus));
                      const cards = [
                        { label: 'Total items', value: list.length, hint: `${done} done · ${open} open` },
                        { label: 'Overdue', value: overdue, hint: overdue > 0 ? 'Needs attention' : 'Nothing overdue', alert: overdue > 0 },
                        {
                          label: 'Completion',
                          value: `${list.length > 0 ? Math.round((done / list.length) * 100) : 0}%`,
                          hint: `${done} of ${list.length} done`,
                        },
                      ];
                      return (
                        <>
                          {cards.map((c) => (
                            <div key={c.label} className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
                              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{c.label}</div>
                              <div className={`text-3xl font-bold mt-2 ${c.alert ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                                {c.value}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1">{c.hint}</div>
                            </div>
                          ))}
                          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm md:col-span-2">
                            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">By status</div>
                            <div className="space-y-2">
                              {Object.entries(byStatus).length === 0 && (
                                <p className="text-xs text-slate-400">No items yet.</p>
                              )}
                              {Object.entries(byStatus).map(([s, n]) => (
                                <div key={s} className="flex items-center gap-2 text-xs">
                                  <span className="w-24 capitalize text-slate-600 dark:text-zinc-400 font-medium truncate">{s.replace(/_/g, ' ')}</span>
                                  <div className="flex-1 h-2 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-[#0C66E4] rounded-full" style={{ width: `${(n / maxStatus) * 100}%` }} />
                                  </div>
                                  <span className="w-8 text-right tabular-nums text-slate-500">{n}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
                            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">By priority</div>
                            <div className="space-y-2">
                              {Object.entries(byPriority).length === 0 && (
                                <p className="text-xs text-slate-400">No items yet.</p>
                              )}
                              {Object.entries(byPriority).map(([p, n]) => (
                                <div key={p} className="flex items-center justify-between text-xs">
                                  <span className="capitalize text-slate-600 dark:text-zinc-400 font-medium">{p}</span>
                                  <span className="tabular-nums text-slate-500">{n}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {spaceTab === 'components' && (
            <div className="bg-white dark:bg-black -m-6 rounded-none border-0 shadow-none h-[calc(100vh-3rem)] min-h-[560px] flex flex-col overflow-hidden">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Components</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Labels grouping work in {currentProject.name}.</p>
                    {labelsLoading ? (
                      <p className="text-xs text-slate-400 mt-4">Loading components…</p>
                    ) : spaceLabels.length === 0 ? (
                      <div className="py-8 text-center">
                        <p className="text-xs text-slate-500 font-medium">No components yet</p>
                        <p className="text-[11px] text-slate-400 mt-1">Labels added to work items appear here.</p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 mt-4">
                        {spaceLabels.map((l: any) => {
                          const lid = l.id || l._id;
                          const count = spaceTotalTasks.filter((t) =>
                            ((t.labelIds || []) as any[]).map((x: any) => String(x)).includes(String(lid))
                          ).length;
                          return (
                            <span
                              key={lid}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold"
                              style={{
                                backgroundColor: `${l.color || '#2563EB'}14`,
                                borderColor: `${l.color || '#2563EB'}40`,
                                color: l.color || '#2563EB',
                              }}
                              title={`${count} item${count === 1 ? '' : 's'}`}
                            >
                              {l.name}
                              <span className="tabular-nums opacity-70">{count}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {spaceTab === 'archived' && (
                  <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-5 py-4 border-b border-[#EDF1F7] dark:border-zinc-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Archived work items</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {archivedLoading ? 'Loading…' : `${archivedTasks.length} archived — restore anytime within 30 days.`}
                      </p>
                    </div>
                    {archivedLoading ? (
                      <p className="text-xs text-slate-400 text-center py-10">Loading archived items…</p>
                    ) : archivedTasks.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="text-xs text-slate-500 font-medium">No archived items</p>
                        <p className="text-[11px] text-slate-400 mt-1">Archived work lands here instead of being deleted.</p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#EDF1F7] dark:divide-zinc-800">
                        {archivedTasks.map((t: any) => (
                          <li key={t.id || t._id} className="px-5 py-3 flex items-center gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 truncate">
                                {t.taskKey || t.key ? (
                                  <span className="font-mono text-slate-400">{t.taskKey || t.key} · </span>
                                ) : null}
                                {t.title}
                              </p>
                              <p className="text-[10px] text-slate-400 mt-0.5 capitalize">
                                {(t.status || 'todo').replace(/_/g, ' ')}
                                {t.archivedAt && ` · archived ${new Date(t.archivedAt).toLocaleDateString()}`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => restoreArchivedTask(t.id || t._id)}
                              className="px-3 py-1.5 text-[11px] font-bold text-[#0C66E4] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                            >
                              Restore
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {spaceTab === 'development' && (
                  <DevelopmentView
                    projects={displayProjects}
                    initialProjectId={currentProject.id || currentProject._id}
                    onCreateProject={() => setActiveModal('create-project')}
                  />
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
                        <p className="text-xs font-medium text-slate-500">
                          No members listed for this space yet
                        </p>
                        <button type="button" onClick={() => setShareProject(currentProject)} className="text-xs font-semibold text-[#0C66E4] hover:underline">
                          + Invite people
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {spaceTab === 'teams' && (
                  <SpaceTeamsView
                    spaceId={currentProject.id || currentProject._id}
                    spaceName={currentProject.name}
                    canManage={canCreateSpace}
                  />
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
                tasks={displayTasks}
                canCreate={canCreateSpace}
                starredIds={starredIds}
                onToggleStar={toggleStarredSpace}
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
                onCreate={() => { if (!isSoloPersonal) setShowCreateOrg(true); }}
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
                canCreate={!selectedOrgId || canOrg(selectedOrg, 'team.create')}
              />
            )
          )}


          {/* TAB: SETTINGS */}
          {activeNav === 'Settings' && (
            selectedOrgId && selectedOrgId !== '__workspace__' ? (
              <OrganizationView
                organizationId={selectedOrgId}
                onOpenTeam={(tid) => setSelectedTeamId(tid)}
                initialTab={orgTab}
                onTabChange={setOrgTab}
                currentUserId={user?.id || (user as any)?._id || null}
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
                initialTab={orgTab}
                onTabChange={setOrgTab}
                currentUserId={user?.id || (user as any)?._id || null}
              />
            ) : (
              <NoOrganization onCreate={() => { if (!isSoloPersonal) setShowCreateOrg(true); }} />
            )
          )}

          {/* TAB: PERSONAL INBOX (quick-capture notes — Personal context only) */}
          {activeNav === 'Inbox' && !isOrgScope && (
            <InboxView
              notes={notes}
              workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
              onRefresh={async () => {
                await refreshNotes();
              }}
              onOpenTask={(t) => setSelectedTask(t)}
            />
          )}

          {/* TAB: PERSONAL AGENDA (dated tasks + meetings — Personal context only) */}
          {activeNav === 'Agenda' && !isOrgScope && (
            <AgendaView
              tasks={displayTasks}
              meetings={displayMeetings}
              onSelectTask={(t) => setSelectedTask(t)}
              onScheduleMeeting={() => setActiveModal('schedule-meeting')}
              onNavigateTasks={() => setActiveNav('Tasks')}
            />
          )}

          {/* TAB: PERSONAL GOALS + WEEKLY REVIEW (Personal context only) */}
          {activeNav === 'Goals' && !isOrgScope && (
            <GoalsView
              goals={goals}
              projects={displayProjects}
              tasks={displayTasks}
              workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
              initialTab={goalsInitialTab}
              onRefreshGoals={refreshGoals}
              onSelectTask={(t) => setSelectedTask(t)}
              onNavigateSpaces={() => setActiveNav('Spaces')}
            />
          )}

          {/* TAB 6: HOME OVERVIEW (Default) — canonical OrgHomeDashboard (home-dashboard.md). Checklist removed per request (showChecklist={false}). */}
          {activeNav === 'Home' && (
            <>
            <OrgHomeDashboard
              user={user}
              userInitials={userInitials}
              greeting={getTimeAwareGreeting((user as any)?.timezone)}
              orgName={selectedOrg?.name || null}
              scope={homeScope}
              onScopeChange={setHomeScope}
              counters={homeCounters}
              checklist={[]}
              checklistProgress={{ done: 0, total: 3 }}
              checklistDismissed
              onDismissChecklist={() => {}}
              canManageOrg={false}
              showChecklist={false}
              projects={displayProjects}
              tasks={displayTasks}
              meetings={displayMeetings}
              onNavigate={(nav: any) => setActiveNav(nav)}
              onCreateProject={() => setActiveModal('create-project')}
              onCreateTask={() => {
                setCreateDefaultStatus('backlog');
                setShowCreateTask(true);
              }}
              onInvite={() => setActiveModal('invite-members')}
              onScheduleMeeting={() => setActiveModal('schedule-meeting')}
              onToggleTask={toggleTask}
              hideMeetingsPanel={!isOrgScope}
              nudge={(() => {
                if (isOrgScope) return null;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const open = displayTasks.filter((t) => t.status !== 'done');
                const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate) < today).length;
                const dueToday = open.filter((t) => {
                  if (!t.dueDate) return false;
                  const d = new Date(t.dueDate);
                  return d >= today && d < new Date(today.getTime() + 86400000);
                }).length;
                if (overdue === 0 && dueToday === 0) return null;
                return {
                  text: `${overdue > 0 ? `${overdue} overdue` : ''}${overdue > 0 && dueToday > 0 ? ' · ' : ''}${dueToday > 0 ? `${dueToday} due today` : ''}`,
                  onOpen: () => setActiveNav('Agenda'),
                };
              })()}
              quickCapture={
                !isOrgScope
                  ? {
                      count: notes.length,
                      onOpenInbox: () => setActiveNav('Inbox'),
                      onSubmit: async (title: string) => {
                        const wsId = currentWorkspace?.id || currentWorkspace?._id;
                        if (!wsId) return;
                        const res = await fetch(`/api/v1/workspaces/${wsId}/notes`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ title }),
                        });
                        if (!res.ok) {
                          const json = await res.json().catch(() => ({}));
                          throw new Error(json.error || 'Could not save note');
                        }
                        await refreshNotes();
                      },
                    }
                  : null
              }
            />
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

              {/* INVITE MEMBERS MODAL (quota enforced server-side) */}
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
          onOpenTask={(t) => setSelectedTask(t)}
          onNavigatePrev={() => navigateTask(-1)}
          onNavigateNext={() => navigateTask(1)}
          canNavigatePrev={selectedTaskIndex > 0}
          canNavigateNext={selectedTaskIndex >= 0 && selectedTaskIndex < tasks.length - 1}
          projects={displayProjects}
          onScheduleMeeting={() => setActiveModal('schedule-meeting')}
          onOpenMeeting={() => setActiveNav('Meetings')}
          onOpenRoadmap={() => setActiveNav('Roadmaps')}
          onOpenProject={(p) => {
            setSelectedTask(null);
            setCurrentProject(p);
            setActiveNav('Spaces');
          }}
          onOpenSpace={(orgId) => {
            setSelectedTask(null);
            handleOrgSelect(orgId);
          }}
        />
      )}

      {/* ---------------- CREATE TASK (§4) ---------------- */}
      <CreateTaskModal
        open={showCreateTask}
        projects={displayProjects}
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

      {/* ---------------- CREATE ORGANIZATION MODAL — never for solo personal ---------------- */}
      {showCreateOrg && !isSoloPersonal && (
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
      {/* ---------------- UNIVERSAL COMMAND PALETTE (Cmd+K) ---------------- */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        workspaceId={currentWorkspace?.id || currentWorkspace?._id || null}
        onOpenAiAssistant={() => setActiveNav('AI Assistant')}
        onOpenCreateTask={() => setShowCreateTask(true)}
        onOpenCreateSpace={() => setActiveModal('create-project')}
      />
    </div>
    </>
  );
}
