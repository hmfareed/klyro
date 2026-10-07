'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Trash2,
  Calendar,
  User,
  UserPlus,
  Check,
  Plus,
  Pin,
  PinOff,
  Sparkles,
  Loader2,
  Bold,
  Italic,
  List,
  ListOrdered,
  Link2,
  Code2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MoreHorizontal,
  Copy,
  Archive,
  LogOut,
  Share2,
  Eye,
  EyeOff,
  CheckSquare,
  Bug,
  Zap,
  ListTodo,
  Type,
  Search,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Minus,
  Equal,
  Target,
  ShieldAlert,
  Layers,
  GitFork,
  Timer,
  Disc,
  SlidersHorizontal,
  UserCheck,
  Trophy,
    Compass,
    Video,
    Youtube,
    Instagram,
    Twitter,
    Github,
    Music2,
    GitBranch,
  Pencil,
  FolderInput,
  PanelRight,
  Maximize2,
  Minimize2,
  Users,
  Users2,
  Tag,
  Clock,
  Flag,
  Send,
  Globe,
  FileText,
  Activity,
  MessageSquare,
  Paperclip,
  CalendarDays,
  Workflow,
  GripVertical,
  Crosshair,
  AtSign,
  CircleUser,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { TASK_STATUSES_CANONICAL } from '@klyro/types';
import { useAuth } from '@/lib/auth-context';
import { TaskComments } from './TaskComments';
import { TaskAttachments } from './TaskAttachments';
import { TaskDependencies } from './TaskDependencies';
import { TaskDevelopmentPanel } from './TaskDevelopmentPanel';
import { TaskHistoryList, describeHistory, type HistoryEntry } from './TaskHistoryList';
import { TaskWorkLog } from './TaskWorkLog';
import { TaskCustomFieldsSection } from './custom-fields/TaskCustomFieldsSection';
import { CustomFieldsManagerModal } from './custom-fields/CustomFieldsManagerModal';
import { BookmarkButton } from '@/components/bookmarks/BookmarkButton';

interface TaskDetailModalProps {
  task: any | null;
  onClose: () => void;
  onUpdate: (taskId: string, updates: Record<string, any>) => Promise<boolean | void>;
  onDelete: (taskId: string) => Promise<void>;
  onShare?: (task: any) => void;
  onDuplicate?: (taskId: string, opts?: Record<string, boolean>) => Promise<any>;
  onArchive?: (taskId: string, archived: boolean) => Promise<void>;
  onLeave?: (taskId: string) => Promise<void>;
  onOpenTask?: (task: any) => void;
  onNavigatePrev?: () => void;
  onNavigateNext?: () => void;
  canNavigatePrev?: boolean;
  canNavigateNext?: boolean;
  projects?: any[];
  onScheduleMeeting?: () => void;
  onOpenMeeting?: () => void;
  onOpenRoadmap?: () => void;
  onOpenProject?: (project: any) => void;
  onOpenSpace?: (organizationId: string) => void;
  initialTab?: string;
}

const STATUS_LABELS: Record<string, string> = {
  backlog: 'Backlog',
  planned: 'Planned',
  ready: 'Ready',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  blocked: 'Blocked',
  done: 'Done',
  canceled: 'Cancelled',
  cancelled: 'Cancelled',
};

const STATUS_STYLES: Record<string, string> = {
  backlog: 'bg-slate-100 text-slate-600',
  planned: 'bg-slate-100 text-slate-600',
  ready: 'bg-cyan-50 text-cyan-700',
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-50 text-blue-600',
  in_review: 'bg-purple-50 text-purple-600',
  blocked: 'bg-rose-50 text-rose-600',
  done: 'bg-emerald-50 text-emerald-600',
  canceled: 'bg-slate-100 text-slate-400',
  cancelled: 'bg-slate-100 text-slate-400',
};

const TYPE_OPTIONS = [
  { id: 'task', label: 'Task', icon: CheckSquare, cls: 'bg-blue-50 text-[#0C66E4]' },
  { id: 'bug', label: 'Bug', icon: Bug, cls: 'bg-red-50 text-red-600' },
  { id: 'feature', label: 'Feature', icon: Zap, cls: 'bg-purple-50 text-purple-600' },
  { id: 'chore', label: 'Chore', icon: ListTodo, cls: 'bg-green-50 text-green-600' },
];

const PRIORITY_OPTIONS = [
  { id: 'urgent', label: 'Urgent' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
  { id: 'none', label: 'No priority' },
];

function PriorityIcon({ priority, className }: { priority?: string; className?: string }) {
  const p = priority || 'medium';
  if (p === 'urgent') return <ArrowUp className={`text-rose-600 ${className || 'w-3.5 h-3.5 stroke-[2.5]'}`} />;
  if (p === 'high') return <ArrowUp className={`text-amber-600 ${className || 'w-3.5 h-3.5 stroke-[2.5]'}`} />;
  if (p === 'medium') return <Equal className={`text-yellow-500 ${className || 'w-3.5 h-3.5 stroke-[2.5]'}`} />;
  if (p === 'low') return <ArrowDown className={`text-blue-500 ${className || 'w-3.5 h-3.5 stroke-[2.5]'}`} />;
  return <Minus className={`text-slate-400 ${className || 'w-3.5 h-3.5 stroke-[2.5]'}`} />;
}

const PINNABLE_FIELDS = [
  { id: 'assignee', label: 'Assignee' },
  { id: 'priority', label: 'Priority' },
  { id: 'labels', label: 'Labels' },
  { id: 'dueDate', label: 'Due date' },
  { id: 'reporter', label: 'Reporter' },
  { id: 'estimate', label: 'Estimate' },
] as const;

type PinnableField = (typeof PINNABLE_FIELDS)[number]['id'];
type ActivityTab = 'all' | 'comments' | 'history' | 'worklog';
type AiKind = 'improve' | 'criteria' | 'subtasks' | 'related' | null;

const ESTIMATE_UNITS = [
  { id: 'minutes', label: 'minutes', factor: 1 / 60 },
  { id: 'hours', label: 'hours', factor: 1 },
  { id: 'days', label: 'days', factor: 8 },
] as const;

function pinnedKey(taskId: string): string {
  return `klyro:pinnedFields:${taskId}`;
}

function toDateInputValue(v: any): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(+d)) return '';
  return d.toISOString().slice(0, 10);
}

function toDateTimeValue(dateStr: string): string | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T12:00:00`);
  return Number.isNaN(+d) ? null : d.toISOString();
}

function fmtDate(v: any): string {
  if (!v) return 'None';
  const d = new Date(v);
  if (Number.isNaN(+d)) return 'None';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(v: any): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(+d)) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function memberId(m: any): string {
  return String(m?.user?.id || m?.user?._id || m?.userId || m?.id || m?._id || '');
}

function memberName(m: any): string {
  return m?.user?.name || m?.user?.username || m?.name || m?.username || m?.email || 'Member';
}

function memberAvatar(m: any): string {
  return m?.user?.avatarUrl || m?.avatarUrl || '';
}

  function memberRole(m: any): string {
    return String(m?.role || m?.userRole || '').toLowerCase();
  }

  /** Deterministic avatar tint per person (Jira-style colored initials). */
  function avatarColorFor(name: string): string {
    const palette = ['#F97316', '#8B5CF6', '#0EA5E9', '#10B981', '#EF4444', '#EAB308', '#EC4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    return palette[Math.abs(h) % palette.length];
  }

function relTime(ts: number | null, now: number): string | null {
  if (!ts) return null;
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ts).toLocaleDateString();
}

/** Jira-style date field: value in a bordered pill, "None" when empty. */
function DateField({
  value,
  onSave,
  canEdit,
  placeholder,
  showChevron,
  min,
  max,
}: {
  value: any;
  onSave: (iso: string | null) => void;
  canEdit: boolean;
  placeholder?: string;
  showChevron?: boolean;
  min?: string;
  max?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open ]);

  const formatted = fmtDate(value);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          if (!canEdit) return;
          setDraft(toDateInputValue(value));
          setOpen(true);
        }}
        disabled={!canEdit}
        title={canEdit ? 'Change date' : undefined}
        className={`items-center gap-2 h-[22px] text-[12px] font-medium transition min-w-0 max-w-full ${
          showChevron ? 'flex w-full justify-between' : 'inline-flex'
        } ${
          formatted === 'None'
            ? 'text-slate-400 hover:text-slate-600'
            : 'text-slate-800 hover:text-[#0C66E4]'
        } ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <div className="flex items-center gap-2 min-w-0 overflow-hidden h-[22px]">
          <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="truncate leading-4">{formatted === 'None' ? placeholder || 'None' : formatted}</span>
        </div>
        {showChevron && canEdit && <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1 self-center" />}
      </button>
    );
  }

  return (
    <div ref={wrapRef} className="flex items-center gap-1.5">
      <input
        type="date"
        value={draft}
        min={min}
        max={max}
        autoFocus
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (v) {
            onSave(toDateTimeValue(v));
            setOpen(false);
          }
        }}
        className="min-w-0 flex-1 bg-white border border-[#0C66E4] rounded-md px-1.5 py-1 text-[11px] font-semibold text-slate-800 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          onSave(null);
          setOpen(false);
        }}
        title="Clear date"
        aria-label="Clear date"
        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function TaskDetailModal({
  task,
  onClose,
  onUpdate,
  onDelete,
  onShare,
  onDuplicate,
  onArchive,
  onLeave,
  onOpenTask,
  onNavigatePrev,
  onNavigateNext,
  canNavigatePrev,
  canNavigateNext,
  projects = [],
  onScheduleMeeting,
  onOpenMeeting,
  onOpenRoadmap,
  onOpenProject,
  onOpenSpace,
  initialTab,
}: TaskDetailModalProps) {
  const { user } = useAuth();
  const currentUserId = String(user?.id || (user as any)?._id || '');
  const currentUserName = (user as any)?.name || 'You';

  const taskId = task ? String(task.id || task._id) : '';
  const projectId = task
    ? String(task.projectId?.id || task.projectId?._id || task.projectId || '')
    : '';
  const workspaceId = task
    ? String(task.workspaceId?.id || task.workspaceId?._id || task.workspaceId || '')
    : '';
  const taskKey = task?.key || (task?.number ? `KLY-${task.number}` : 'Task');

  // Status options: platform workflow (single source of truth) + legacy value.
  const statusOptions = (() => {
    const list = [...TASK_STATUSES_CANONICAL] as string[];
    if (task?.status && !list.includes(task.status)) list.push(task.status);
    return list;
  })();

  // Title (click-to-edit)
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  // Description (click-to-edit, autosave)
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [descDirty, setDescDirty] = useState(false);
  const [descSaving, setDescSaving] = useState(false);
  const [descSavedAt, setDescSavedAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [mentionOpen, setMentionOpen] = useState(false);
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const descTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Acceptance criteria
  const [criteria, setCriteria] = useState<Array<{ id: string; text: string; done: boolean }>>([]);
  const [newCriterion, setNewCriterion] = useState('');
  const [showAddCriterion, setShowAddCriterion] = useState(false);
  const criterionInputRef = useRef<HTMLInputElement | null>(null);

  // Custom fields manager modal
  const [showCustomFieldsManager, setShowCustomFieldsManager] = useState(false);
  const [editingCriterionId, setEditingCriterionId] = useState<string | null>(null);
  const [criterionDraft, setCriterionDraft] = useState('');

  // Details + pinned fields
  const [members, setMembers] = useState<any[]>([]);
  const [spaceLabels, setSpaceLabels] = useState<any[]>([]);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#6366f1');
  const [creatingLabel, setCreatingLabel] = useState(false);
  const [pinned, setPinned] = useState<PinnableField[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [spaceTeams, setSpaceTeams] = useState<any[]>([]);
  const [creatingMilestone, setCreatingMilestone] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [estimateAmount, setEstimateAmount] = useState('');
  const [estimateUnit, setEstimateUnit] = useState<(typeof ESTIMATE_UNITS)[number]['id']>('hours');
  const [isEditingEstimate, setIsEditingEstimate] = useState(false);
  const estimateInputRef = useRef<HTMLInputElement | null>(null);
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [pinnedAssigneeOpen, setPinnedAssigneeOpen] = useState(false);
  // Portalled assignee menu anchor (fixed position under the trigger) so
  // overflow-hidden ancestors can never clip the popup like Jira's.
  const [assigneeMenuPos, setAssigneeMenuPos] = useState<{ x: number; y: number; w: number } | null>(null);

  const toggleAssigneeMenu = (
    which: 'main' | 'pinned',
    anchor: HTMLElement | null,
    isOpen: boolean
  ) => {
    if (!canEdit) return;
    if (isOpen) {
      if (which === 'main') setAssigneeOpen(false);
      else setPinnedAssigneeOpen(false);
      setAssigneeMenuPos(null);
      return;
    }
    if (which === 'main') {
      setAssigneeOpen(true);
      setPinnedAssigneeOpen(false);
    } else {
      setPinnedAssigneeOpen(true);
      setAssigneeOpen(false);
    }
    if (anchor && typeof window !== 'undefined') {
      const r = anchor.getBoundingClientRect();
      const w = Math.max(r.width, 248);
      setAssigneeMenuPos({
        x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)),
        y: r.bottom + 6,
        w,
      });
    }
  };

  const closeAssigneeMenu = () => {
    setAssigneeOpen(false);
    setPinnedAssigneeOpen(false);
    setAssigneeMenuPos(null);
  };

  // Dismiss the portalled menu on outside click / Escape / scroll (detached otherwise).
  useEffect(() => {
    if (!assigneeMenuPos) return;
    function onDocClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (!t.closest?.('[data-assignee-menu]')) closeAssigneeMenu();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeAssigneeMenu();
    }
    function onScroll() {
      closeAssigneeMenu();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assigneeMenuPos]);
  const [assigneeSearch, setAssigneeSearch] = useState('');

  // Parent + project context (team)
  const [parentTask, setParentTask] = useState<any | null>(null);
  const [parentSearch, setParentSearch] = useState('');
  const [parentResults, setParentResults] = useState<any[]>([]);
  const [parentSearching, setParentSearching] = useState(false);
  const [changingParent, setChangingParent] = useState(false);
  const [projectTeamName, setProjectTeamName] = useState<string | null>(null);

  // Subtasks
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [subtasksLoading, setSubtasksLoading] = useState(true);
  const [subtasksLoaded, setSubtasksLoaded] = useState(false);
  const [subtasksError, setSubtasksError] = useState<string | null>(null);
  const [newSubtask, setNewSubtask] = useState('');
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [subMenuId, setSubMenuId] = useState<string | null>(null);
  const subtaskInputRef = useRef<HTMLInputElement | null>(null);

  // Roadmap context
  const [roadmapLinks, setRoadmapLinks] = useState<any[]>([]);
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  // Breadcrumb context + content tabs
  const [projectObj, setProjectObj] = useState<any | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [contentTab, setContentTab] = useState<
    'details' | 'activity' | 'comments' | 'files' | 'development' | 'research' | 'roadmap'
  >((initialTab as any) || 'details');
  const aiCardRef = useRef<HTMLDivElement | null>(null);
  const [aiCollapsed, setAiCollapsed] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [keyCopied, setKeyCopied] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    link: false,
    bullet: false,
    number: false,
    code: false,
  });

  // Activity tabs (+ merged All)
  const [activityTab, setActivityTab] = useState<ActivityTab>('comments');
  const [allComments, setAllComments] = useState<any[]>([]);
  const [allHistory, setAllHistory] = useState<HistoryEntry[]>([]);

  // Watchers
  const [watching, setWatching] = useState(false);
  const [watchCount, setWatchCount] = useState(0);
  const [watchBusy, setWatchBusy] = useState(false);
  const [watchers, setWatchers] = useState<any[]>([]);
  const [watchersOpen, setWatchersOpen] = useState(false);
  const [configureOpen, setConfigureOpen] = useState(false);

  // Project visibility (Share & Permissions)
  const [projectVisibility, setProjectVisibility] = useState<string>('');
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [visibilityOpen, setVisibilityOpen] = useState(false);

  // Sidebar AI assistant (work-item Q&A with citations)
  const [aiQ, setAiQ] = useState('');
  const [aiAsking, setAiAsking] = useState(false);
  const [aiChat, setAiChat] = useState<
    Array<{
      q: string;
      a: string | null;
      error?: string;
      citations?: Array<{ kind: string; id: string; label: string; key?: string }>;
    }>
  >([]);

  // AI action panel (review-before-apply)
  const [aiKind, setAiKind] = useState<AiKind>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<any>(null);
  const [aiSelected, setAiSelected] = useState<number[]>([]);

  // Inline field Kai — per-box suggestions (no top panel). Each field owns its flow:
  // description auto-fills + refine/ignore/apply; criteria & subtasks auto-run on
  // focus, then collapse to a "View N suggestions" pill with add/refine/ignore/accept.
  const [descKai, setDescKai] = useState<null | {
    status: 'thinking' | 'ready' | 'error';
    original: string;
    wasEditing: boolean;
    error?: string;
    showRefine: boolean;
    refinePrompt: string;
  }>(null);
  const [critKai, setCritKai] = useState<null | {
    items: string[];
    selected: number[];
    expanded: boolean;
    loading: boolean;
    error: string | null;
  }>(null);
  const critKaiAuto = useRef(false);
  const [subKai, setSubKai] = useState<null | {
    items: Array<{ title: string; description?: string }>;
    selected: number[];
    expanded: boolean;
    loading: boolean;
    error: string | null;
  }>(null);
  const subKaiAuto = useRef(false);

  // Bundled relations — one ?include= fetch seeds subtasks/dependencies/
  // comments so sections paint with the popup instead of N round trips.
  const [initialDeps, setInitialDeps] = useState<any | null>(null);
  const [initialComments, setInitialComments] = useState<any[] | null>(null);
  const [relationsReady, setRelationsReady] = useState(false);
  const bundleReqRef = useRef(0);
  const bundlePromiseRef = useRef<Promise<boolean> | null>(null);

  // Header menu + dialogs + save state
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveProjectId, setMoveProjectId] = useState('');
  const [cloneOpen, setCloneOpen] = useState(false);
  const [fieldFilter, setFieldFilter] = useState('');
  const [findFieldOpen, setFindFieldOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [railOpen, setRailOpen] = useState(() => {
    try {
      return window.localStorage.getItem('klyro:workitem-rail') !== 'closed';
    } catch {
      return true;
    }
  });
  const [railTab, setRailTab] = useState<'activity' | 'mentions'>('activity');
  const [cloneOpts, setCloneOpts] = useState({
    includeDescription: true,
    includeSubtasks: true,
    includeLabels: true,
    includeDependencies: true,
    includeAssignees: false,
  });
  const [cloning, setCloning] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const depsRef = useRef<HTMLDivElement | null>(null);
  const activityRef = useRef<HTMLDivElement | null>(null);
  const pushedRef = useRef(false);

  const fetchSubtasks = async () => {
    if (!projectId || !taskId) {
      setSubtasks([]);
      setSubtasksLoading(false);
      setSubtasksLoaded(true);
      return;
    }
    // If the open-bundle already delivered subtasks, skip the extra fetch.
    const seeded = await (bundlePromiseRef.current ?? Promise.resolve(false));
    if (seeded) return;
    setSubtasksLoading(true);
    setSubtasksError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/tasks?parentId=${taskId}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to load subtasks');
      }
      const j = await res.json();
      setSubtasks(j.data || []);
      setSubtasksLoaded(true);
    } catch (err: any) {
      setSubtasks([]);
      setSubtasksError(err?.message || 'Failed to load subtasks');
    } finally {
      setSubtasksLoading(false);
    }
  };

  const fetchScope = () => {
    if (!projectId) {
      setMembers([]);
      setSpaceLabels([]);
      setMilestones([]);
      setSpaceTeams([]);
      setSubtasks([]);
      return;
    }
    fetch(`/api/v1/projects/${projectId}/members`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setMembers(j.data || []))
      .catch(() => setMembers([]));
    fetch(`/api/v1/projects/${projectId}/labels`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setSpaceLabels(j.data || []))
      .catch(() => setSpaceLabels([]));
    fetch(`/api/v1/projects/${projectId}/milestones`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setMilestones(j?.data || []))
      .catch(() => setMilestones([]));
    fetch(`/api/v1/projects/${projectId}/teams`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setSpaceTeams(j?.data || []))
      .catch(() => setSpaceTeams([]));
    void fetchSubtasks();
    fetch(`/api/v1/projects/${projectId}`)
      .then((r: any) => (r.ok ? r.json() : null))
      .then((j: any) => {
        const p: any = j?.data || j;
        if (!p) return;
        setProjectObj(p);
        if (p.visibility) setProjectVisibility(String(p.visibility));
        const orgId = p.organizationId ? String(p.organizationId) : '';
        const teamId = String(p.ownerTeamId || p.teamId || '');
        if (orgId) {
          fetch(`/api/v1/organizations/${orgId}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((oj) => {
              const o = oj?.data || oj;
              if (o?.name) setOrgName(o.name);
            })
            .catch(() => {});
        }
        if (orgId && teamId) {
          fetch(`/api/v1/organizations/${orgId}/teams`)
            .then((r) => (r.ok ? r.json() : null))
            .then((tj) => {
              const list = tj?.data?.data || tj?.data || [];
              const found = (Array.isArray(list) ? list : []).find(
                (t: any) => String(t.id || t._id) === teamId
              );
              if (found) setProjectTeamName(found.name);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  };

  const fetchConnections = () => {
      setRoadmapLoading(true);
    fetch(`/api/v1/tasks/${taskId}/roadmaps`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setRoadmapLinks(j.data || []))
      .catch(() => setRoadmapLinks([]))
      .finally(() => setRoadmapLoading(false));
  };

  // ── Init / reset per task ──
  useEffect(() => {
    if (!task) return;
    setEditingTitle(false);
    setTitleDraft(task.title || '');
    setEditingDesc(false);
    setDescDraft(task.description || '');
    setDescDirty(false);
    setMentionOpen(false);
    setLabelsOpen(false);
    setMenuOpen(false);
    setDeleteOpen(false);
    setDeleteConfirm('');
    setMoveOpen(false);
    setCloneOpen(false);
    setFieldFilter('');
    setFindFieldOpen(false);
    setConfigureOpen(false);
    setWatchersOpen(false);
    setAiQ('');
    setAiChat([]);
    try {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get('tab');
      if (t && ['details', 'activity', 'comments', 'files', 'development', 'research', 'roadmap'].includes(t)) {
        setContentTab(t as any);
      } else {
        setContentTab('details');
      }
    } catch {
      setContentTab('details');
    }
    setSubtasksLoaded(false);
    setSubtasksError(null);
    setActivityTab('comments');
    setAllComments([]);
    setAllHistory([]);
    setAiKind(null);
    setAiPreview(null);
    setAiError(null);
    setDescKai(null);
    setCritKai(null);
    critKaiAuto.current = false;
    setSubKai(null);
    subKaiAuto.current = false;
    const hours = task.estimateHours;
    if (hours != null && hours !== '') {
      setEstimateAmount(String(hours));
      setEstimateUnit('hours');
    } else {
      setEstimateAmount('');
      setEstimateUnit('hours');
    }
    setCriteria(Array.isArray(task.checklist) ? task.checklist : []);
    setNewCriterion('');
    setEditingCriterionId(null);
    setAssigneeOpen(false);
    setPinnedAssigneeOpen(false);
    setAssigneeSearch('');
    setParentTask(null);
    setParentSearch('');
    setParentResults([]);
    setChangingParent(false);
    setProjectTeamName(null);
    setSpaceTeams([]);
    try {
      const raw = window.localStorage.getItem(pinnedKey(taskId));
      const defaultPinned: PinnableField[] = ['assignee', 'priority', 'dueDate'];
      const parsed = raw ? JSON.parse(raw) : defaultPinned;
      setPinned(
        Array.isArray(parsed) && parsed.length > 0
          ? parsed.filter((f: string) =>
              (PINNABLE_FIELDS as readonly { id: string }[]).some((p) => p.id === f)
            )
          : defaultPinned
      );
    } catch {
      setPinned(['assignee', 'priority', 'dueDate']);
    }
    // Single bundled fetch for relations (subtasks/dependencies/comments).
    // fetchSubtasks + the sections below wait on it: seeded data paints
    // instantly with the popup and nobody fires a duplicate request.
    setRelationsReady(false);
    setInitialDeps(null);
    setInitialComments(null);
    setSubtasks([]);
    setSubtasksLoading(true);
    setSubtasksLoaded(false);
    setSubtasksError(null);
    const bundleReq = ++bundleReqRef.current;
    bundlePromiseRef.current = (async (): Promise<boolean> => {
      try {
        const res = await fetch(`/api/v1/tasks/${taskId}?include=subtasks,dependencies,comments`);
        const j = res.ok ? await res.json().catch(() => null) : null;
        if (!j || bundleReq !== bundleReqRef.current) return false;
        const inc = j.included || {};
        let seededSubs = false;
        if (Array.isArray(inc.subtasks)) {
          setSubtasks(inc.subtasks);
          setSubtasksLoaded(true);
          setSubtasksLoading(false);
          setSubtasksError(null);
          seededSubs = true;
        }
        if (inc.dependencies) setInitialDeps(inc.dependencies);
        if (Array.isArray(inc.comments)) setInitialComments(inc.comments);
        return seededSubs;
      } catch {
        return false;
      } finally {
        if (bundleReq === bundleReqRef.current) setRelationsReady(true);
      }
    })();
    fetchScope();
    fetchConnections();
    const pid = task.parentId ? String(task.parentId) : '';
    if (pid) {
      fetch(`/api/v1/tasks/${pid}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => setParentTask(j?.data || null))
        .catch(() => setParentTask(null));
    }
    void refreshWatchers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, projectId]);

  // Keep checklist + estimate in sync when the task prop refreshes.
  useEffect(() => {
    if (Array.isArray(task?.checklist)) setCriteria(task.checklist);
  }, [task?.checklist]);
  useEffect(() => {
    if (task && !document.activeElement?.matches?.('input')) {
      const hours = task.estimateHours;
      setEstimateAmount(hours != null && hours !== '' ? String(hours) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.estimateHours]);

  // Browser-back closes the modal (one deep-link entry pushed per open
  // session; prev/next navigation replaces state so history stays clean).
  useEffect(() => {
    if (!taskId || pushedRef.current) return;
    pushedRef.current = true;
    try {
      window.history.pushState(
        { klyroTask: taskId },
        '',
        `${window.location.pathname}?task=${encodeURIComponent(taskId)}`
      );
    } catch {
      // history unavailable
    }
    function onPop() {
      onClose();
    }
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, [taskId, onClose]);

  // Close header menu on outside click. Esc closes the modal when not typing.
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuOpen && !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
      const t = e.target as HTMLElement;
      if (pinnedAssigneeOpen && !t.closest?.('[data-pinned-assignee]')) setPinnedAssigneeOpen(false);
      if (assigneeOpen && !t.closest?.('[data-details-assignee]')) setAssigneeOpen(false);
      if (subMenuId && !t.closest?.('[data-submenu]')) setSubMenuId(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (pinnedAssigneeOpen || assigneeOpen) {
        setPinnedAssigneeOpen(false);
        setAssigneeOpen(false);
        return;
      }
      if (deleteOpen || moveOpen || cloneOpen) {
        setDeleteOpen(false);
        setMoveOpen(false);
        setCloneOpen(false);
        return;
      }
      if (menuOpen) {
        setMenuOpen(false);
        return;
      }
      if (descDirty) {
        if (!confirm('You have unsaved changes in description. Discard changes and close?')) {
          return;
        }
      }
      onClose();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, subMenuId, deleteOpen, moveOpen, cloneOpen, pinnedAssigneeOpen, assigneeOpen, descDirty, onClose]);

  const handleSafeClose = () => {
    if (descDirty) {
      if (!confirm('You have unsaved changes in description. Discard changes and close?')) {
        return;
      }
    }
    onClose();
  };

  const handleSelectTab = (tabId: typeof contentTab) => {
    setContentTab(tabId);
    try {
      const url = new URL(window.location.href);
      if (tabId === 'details') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', tabId);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    function trapTab(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !modalRef.current) return;
      const focusable = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener('keydown', trapTab);
    return () => window.removeEventListener('keydown', trapTab);
  }, []);

  // Parent search (debounced, excludes self + known subtasks).
  useEffect(() => {
    const q = parentSearch.trim();
    if (!changingParent || q.length < 2 || !workspaceId) {
      setParentResults([]);
      setParentSearching(false);
      return;
    }
    setParentSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(q)}&limit=10`
        );
        const json = await res.json();
        const items = Array.isArray(json.data) ? json.data : json.data?.items || [];
        const subIds = new Set(subtasks.map((s: any) => String(s.id || s._id)));
        setParentResults(
          items.filter(
            (it: any) =>
              (it.category === 'task' || it.category === 'work' || it.type === 'task' || it.key) &&
              String(it.id || it._id) !== taskId &&
              !subIds.has(String(it.id || it._id))
          ).slice(0, 8)
        );
      } catch {
        setParentResults([]);
      } finally {
        setParentSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [parentSearch, changingParent, workspaceId, taskId, subtasks]);

  // Description autosave (debounced while editing).
  useEffect(() => {
    if (!editingDesc || !descDirty) return;
    setDescSaving(true);
    if (descTimer.current) clearTimeout(descTimer.current);
    descTimer.current = setTimeout(async () => {
      const ok = await saveFieldRef.current({ description: descDraft });
      setDescSaving(false);
      if (ok) {
        setDescDirty(false);
        setDescSavedAt(Date.now());
      }
    }, 1500);
    return () => {
      if (descTimer.current) clearTimeout(descTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descDraft, editingDesc, descDirty]);

  // Relative "saved x ago" ticker.
  useEffect(() => {
    if (!descSavedAt) return;
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, [descSavedAt]);

  if (!task) return null;

  const assigneeId = String(
    (task.assignee as any)?.id || task.assigneeId || task.assigneeIds?.[0] || task.assignee || ''
  );
  const assignee = members.find((m) => memberId(m) === assigneeId) || null;
  const myMembership = members.find((m) => memberId(m) === currentUserId) || null;
  const myRole = memberRole(myMembership);
  // Server is the real gate; the UI additionally disables destructive or
  // edit actions for known viewer roles so they are not misleading.
  const canEdit = myRole ? myRole !== 'viewer' && myRole !== 'guest' : true;
  const canManage =
    myRole === 'owner' || myRole === 'admin' || myRole === 'maintainer' || (!myRole && true);
  const reporterId = String(task.reporterId || task.ownerId || '');
  const reporter =
    members.find((m) => memberId(m) === reporterId) ||
    (reporterId && reporterId === currentUserId ? { user: user } : null);
  const taskLabelIds: string[] = Array.isArray(task.labelIds)
    ? task.labelIds.map(String)
    : [];
  const labelById = new Map(
    spaceLabels.map((l: any) => [String(l.id || l._id), l])
  );
  const openSubtasks = subtasks.filter((s) => s.status !== 'done');
  const doneCriteria = criteria.filter((c) => c.done).length;
  const typeDef = TYPE_OPTIONS.find((t) => t.id === (task.type || 'task')) || TYPE_OPTIONS[0];

  const saveField = async (patch: Record<string, any>): Promise<boolean> => {
    setSaveError(null);
    if (patch.dueDate && task.startDate && new Date(patch.dueDate) < new Date(task.startDate)) {
      setSaveError('Due date cannot be earlier than start date');
      return false;
    }
    if (patch.startDate && task.dueDate && new Date(patch.startDate) > new Date(task.dueDate)) {
      setSaveError('Start date cannot be later than due date');
      return false;
    }
    setSaving(true);
    try {
      const ok = await onUpdate(taskId, patch);
      if (ok === false) {
        setSaveError('Could not save. Your change was reverted.');
        return false;
      }
      setSavedTick(true);
      setTimeout(() => setSavedTick(false), 1500);
      return true;
    } catch (err: any) {
      setSaveError(err?.message || 'Could not save. Your change was reverted.');
      return false;
    } finally {
      setSaving(false);
    }
  };
  const saveFieldRef = useRef(saveField);
  saveFieldRef.current = saveField;

  const changeStatus = (next: string) => {
    if (next === task.status) return;
    if (next === 'done' && openSubtasks.length > 0) {
      if (
        !confirm(
          `${openSubtasks.length} subtask${openSubtasks.length === 1 ? ' is' : 's are'} still open. Complete this work item anyway?`
        )
      ) {
        return;
      }
    }
    void saveField({ status: next });
  };

  const saveTitle = () => {
    const value = titleDraft.trim();
    setEditingTitle(false);
    if (value && value !== task.title) {
      void saveField({ title: value });
    } else {
      setTitleDraft(task.title || '');
    }
  };

  const togglePin = (field: PinnableField) => {
    setPinned((prev) => {
      const next = prev.includes(field)
        ? prev.filter((f) => f !== field)
        : [...prev, field];
      try {
        window.localStorage.setItem(pinnedKey(taskId), JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const movePinned = (field: PinnableField, direction: 'up' | 'down') => {
    setPinned((prev) => {
      const idx = prev.indexOf(field);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      try {
        window.localStorage.setItem(pinnedKey(taskId), JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const toggleWatch = async () => {
    if (watchBusy) return;
    setWatchBusy(true);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/watchers`, {
        method: watching ? 'DELETE' : 'POST',
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setWatching(Boolean(json.data?.watching ?? !watching));
        if (typeof json.data?.count === 'number') setWatchCount(json.data.count);
        else setWatchCount((c) => c + (watching ? -1 : 1));
      }
    } finally {
      setWatchBusy(false);
    }
  };

  const refreshWatchers = async () => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/watchers`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        setWatchers(json.data.watchers || []);
        setWatchCount(Number(json.data.count ?? (json.data.watchers || []).length));
        setWatching(Boolean(json.data.watching));
      }
    } catch {
      // best-effort
    }
  };

  const removeWatcher = async (userId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/watchers/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      if (res.ok) await refreshWatchers();
    } catch {
      // best-effort
    }
  };

  const saveVisibility = async (visibility: string) => {
    if (!projectId || savingVisibility) return;
    setSavingVisibility(true);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not update visibility');
      setProjectVisibility(visibility);
      setProjectObj((prev: any) => (prev ? { ...prev, visibility } : prev));
    } catch (err: any) {
      setSaveError(err.message || 'Could not update visibility');
    } finally {
      setSavingVisibility(false);
    }
  };

  // Sidebar AI Q&A (permission-scoped context, citations clickable).
  const askAi = async (question: string) => {
    const q = question.trim();
    if (!q || aiAsking) return;
    setAiAsking(true);
    setAiChat((prev) => [...prev, { q, a: null }]);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/ai/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Mako could not answer.');
      setAiChat((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          q,
          a: json.data?.answer || '',
          citations: json.data?.citations || [],
        };
        return next;
      });
    } catch (err: any) {
      const message = err.message || 'Mako could not answer.';
      setAiChat((prev) => {
        const next = [...prev];
        next[next.length - 1] = { q, a: null, error: message };
        return next;
      });
    } finally {
      setAiAsking(false);
    }
  };

  const openCitation = async (c: { kind: string; id: string }) => {
    try {
      if (c.kind === 'task') {
        const res = await fetch(`/api/v1/tasks/${c.id}`);
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.data) onOpenTask?.(json.data);
      } else if (c.kind === 'meeting') {
        onOpenMeeting?.();
      } else if (c.kind === 'roadmap') {
        onOpenRoadmap?.();
      }
    } catch {
      // best-effort
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const taskUrl = () =>
    `${window.location.origin}${window.location.pathname}?task=${encodeURIComponent(taskId)}`;

  // ── Description helpers ──
  const updateActiveFormats = () => {
    const el = descRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const selected = value.slice(selectionStart, selectionEnd);
    const before = value.slice(0, selectionStart);
    const after = value.slice(selectionEnd);
    const lineStart = before.lastIndexOf('\n') + 1;
    const lineEndIdx = after.indexOf('\n');
    const lineEnd = lineEndIdx === -1 ? value.length : selectionEnd + lineEndIdx;
    const line = value.slice(lineStart, lineEnd);

    const isBold =
      (selected.startsWith('**') && selected.endsWith('**')) ||
      (before.endsWith('**') && after.startsWith('**')) ||
      (before.lastIndexOf('**') > before.lastIndexOf('\n') && after.indexOf('**') !== -1 && after.indexOf('**') < (after.indexOf('\n') === -1 ? 9999 : after.indexOf('\n')));
    const isItalic =
      (selected.startsWith('*') && selected.endsWith('*')) ||
      (before.endsWith('*') && after.startsWith('*'));
    const isLink =
      (selected.startsWith('[') && selected.includes('](')) ||
      (before.lastIndexOf('[') > before.lastIndexOf('\n') && after.indexOf(')') !== -1 && after.indexOf(')') < (after.indexOf('\n') === -1 ? 9999 : after.indexOf('\n')));
    const isBullet = /^\s*[-*]\s+/.test(line);
    const isNumber = /^\s*\d+\.\s+/.test(line);
    const isCode =
      (selected.startsWith('`') && selected.endsWith('`')) ||
      (before.endsWith('`') && after.startsWith('`')) ||
      (before.includes('```') && after.includes('```'));

    setActiveFormats({
      bold: Boolean(isBold),
      italic: Boolean(isItalic),
      link: Boolean(isLink),
      bullet: Boolean(isBullet),
      number: Boolean(isNumber),
      code: Boolean(isCode),
    });
  };

  const handleInsertLink = () => {
    if (!editingDesc) {
      enterDescEdit();
      setTimeout(handleInsertLink, 60);
      return;
    }
    const el = descRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const selected = value.slice(selectionStart, selectionEnd);
    const url = prompt('Enter link URL (e.g. https://example.com):');
    if (!url) return;
    const linkText = selected.trim() ? selected : 'link text';
    const markdown = `[${linkText}](${url})`;
    const next = value.slice(0, selectionStart) + markdown + value.slice(selectionEnd);
    setDescDraft(next);
    setDescDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      const pos = selectionStart + markdown.length;
      el.setSelectionRange(pos, pos);
      updateActiveFormats();
    });
  };

  const applyWrap = (prefix: string, suffix = '', linePrefix = '') => {
    const el = descRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const selected = value.slice(selectionStart, selectionEnd) || 'text';
    let replacement: string;
    if (linePrefix) {
      replacement = selected
        .split('\n')
        .map((line) => `${linePrefix}${line}`)
        .join('\n');
    } else {
      replacement = `${prefix}${selected}${suffix}`;
    }
    const next =
      value.slice(0, selectionStart) + replacement + value.slice(selectionEnd);
    setDescDraft(next);
    setDescDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      const pos = selectionStart + replacement.length;
      el.setSelectionRange(pos, pos);
      updateActiveFormats();
    });
  };

  const insertMention = (m: any) => {
    const uname = m?.user?.username || m?.username || '';
    if (!uname) return;
    const el = descRef.current;
    const at = ` @${uname} `;
    if (!el) {
      setDescDraft((prev) => `${prev}${at}`);
    } else {
      const { selectionStart, selectionEnd, value } = el;
      setDescDraft(`${value.slice(0, selectionStart)}${at}${value.slice(selectionEnd)}`);
      requestAnimationFrame(() => {
        el.focus();
        const pos = selectionStart + at.length;
        el.setSelectionRange(pos, pos);
        updateActiveFormats();
      });
    }
    setDescDirty(true);
    setMentionOpen(false);
  };

  const saveDescriptionNow = async () => {
    if (descTimer.current) clearTimeout(descTimer.current);
    setDescSaving(true);
    const ok = await saveField({ description: descDraft });
    setDescSaving(false);
    if (ok) {
      setDescDirty(false);
      setDescSavedAt(Date.now());
      setEditingDesc(false);
    }
  };

  const enterDescEdit = () => {
    if (!canEdit) return;
    setDescDraft(task.description || '');
    setDescDirty(false);
    setEditingDesc(true);
  };

  const descToolbarButton = (
    title: string,
    onClick: () => void,
    icon: React.ReactNode,
    isActive = false
  ) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-lg text-[11px] transition inline-flex items-center justify-center ${
        isActive ? 'bg-[#EBF3FF] text-[#0C66E4] font-semibold ring-1 ring-[#0C66E4]/30' : 'text-slate-600 hover:bg-slate-200/70'
      }`}
    >
      {icon}
    </button>
  );

  // ── AI action panel (review-before-apply, never silent) ──
  const openAi = (kind: Exclude<AiKind, null>) => {
    setAiKind(kind);
    setAiPreview(null);
    setAiError(null);
    setAiSelected([]);
    if (kind === 'improve') {
      setAiPrompt('');
      void runAiImprove('');
    } else if (kind === 'criteria') {
      void runAiCriteria();
    } else if (kind === 'subtasks') {
      void runAiSubtasks();
    } else if (kind === 'related') {
      void runAiRelated();
    }
  };

  const runAiImprove = async (prompt: string) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const context = [
        `Task title: ${task.title || 'Untitled task'}`,
        task.description ? `Current description: ${task.description}` : '',
        prompt.trim() ? `Request: ${prompt.trim()}` : 'Request: improve this description',
      ]
        .filter(Boolean)
        .join('\n');
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: context.slice(0, 4000), action: 'improve' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI improve failed');
      setAiPreview({ text: json.data?.result || '' });
    } catch (err: any) {
      setAiError(err.message || 'AI improve failed');
    } finally {
      setAiLoading(false);
    }
  };

  const runAiCriteria = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const context = [
        `Task title: ${task.title || 'Untitled task'}`,
        task.description ? `Description: ${task.description}` : '',
        'Request: suggest acceptance criteria as a short list, one per line',
      ]
        .filter(Boolean)
        .join('\n');
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: context.slice(0, 4000), action: 'generate_acceptance_criteria' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI suggest failed');
      const items: string[] = String(json.data?.result || '')
        .split('\n')
        .map((l: string) => l.replace(/^[\s*\-\d.)\]•✓✔☐☑]+/, '').trim())
        .filter((l: string) => l.length > 1)
        .slice(0, 10);
      setAiPreview({ items });
      setAiSelected(items.map((_, i) => i));
    } catch (err: any) {
      setAiError(err.message || 'AI suggest failed');
    } finally {
      setAiLoading(false);
    }
  };

  const runAiSubtasks = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/v1/ai/task-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title || 'Untitled task',
          description: task.description || undefined,
          projectId: projectId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI breakdown failed');
      const items = (json.data?.subtasks || []).slice(0, 10);
      setAiPreview({ subtasks: items });
      setAiSelected(items.map((_: any, i: number) => i));
    } catch (err: any) {
      setAiError(err.message || 'AI breakdown failed');
    } finally {
      setAiLoading(false);
    }
  };

  const runAiRelated = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const keywords = String(task.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 3)
        .join(' ');
      if (!keywords || !workspaceId) throw new Error('Not enough context to search.');
      const res = await fetch(
        `/api/v1/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(keywords)}&limit=10`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Search failed');
      const items = Array.isArray(json.data) ? json.data : json.data?.items || [];
      setAiPreview({
        related: items
          .filter(
            (it: any) =>
              (it.category === 'task' || it.category === 'work' || it.type === 'task' || it.key) &&
              String(it.id || it._id) !== taskId
          )
          .slice(0, 6),
      });
    } catch (err: any) {
      setAiError(err.message || 'Related search failed');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAi = async () => {
    if (!aiPreview || !aiKind) return;
    if (aiKind === 'improve' && aiPreview.text) {
      setDescDraft(aiPreview.text);
      setEditingDesc(false);
      await saveField({ description: aiPreview.text });
    } else if (aiKind === 'criteria' && Array.isArray(aiPreview.items)) {
      const existing = new Set(criteria.map((c) => c.text.toLowerCase()));
      const fresh = aiPreview.items
        .filter((_: string, i: number) => aiSelected.includes(i))
        .map((t: string) => String(t).trim())
        .filter((t: string) => t && !existing.has(t.toLowerCase()))
        .map((t: string) => ({
          id: `c-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          text: t.slice(0, 300),
          done: false,
        }));
      if (fresh.length > 0) persistCriteria([...criteria, ...fresh]);
    } else if (aiKind === 'subtasks' && Array.isArray(aiPreview.subtasks) && projectId) {
      for (const i of aiSelected) {
        const s = aiPreview.subtasks[i];
        if (!s?.title?.trim()) continue;
        try {
          const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: String(s.title).trim().slice(0, 500),
              description: String(s.description || '').slice(0, 5000),
              parentId: taskId,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.data) {
            setSubtasks((prev) => [...prev, json.data]);
          }
        } catch {
          // keep going with the rest
        }
      }
    }
    setAiKind(null);
    setAiPreview(null);
  };

  // ── Inline field Kai runners (never touch the top aiKind panel) ──
  const runDescKai = async (prompt?: string) => {
    if (!canEdit) return;
    const prev = descKai;
    const original = prev?.original ?? (editingDesc ? descDraft : task.description || '');
    const wasEditing = prev?.wasEditing ?? editingDesc;
    if (!editingDesc) {
      setDescDraft(original);
      setEditingDesc(true);
    }
    if (descTimer.current) clearTimeout(descTimer.current);
    setDescDirty(false);
    setDescKai({ status: 'thinking', original, wasEditing, showRefine: prev?.showRefine ?? false, refinePrompt: '' });
    try {
      const context = [
        `Task title: ${task.title || 'Untitled task'}`,
        original ? `Current description: ${original}` : '',
        prompt?.trim() ? `Request: ${prompt.trim()}` : 'Request: improve this description',
      ]
        .filter(Boolean)
        .join('\n');
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: context.slice(0, 4000), action: 'improve' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Mako could not improve the description');
      const text = String(json.data?.result || '').trim();
      if (!text) throw new Error('Mako returned an empty suggestion');
      // Auto-fill the box as a draft (NOT dirty, so autosave stays quiet until Apply).
      setDescDraft(text);
      setDescDirty(false);
      setDescKai({ status: 'ready', original, wasEditing, showRefine: false, refinePrompt: '' });
    } catch (err: any) {
      setDescKai({ status: 'error', original, wasEditing, error: err?.message || 'Mako failed', showRefine: false, refinePrompt: '' });
    }
  };

  const ignoreDescKai = () => {
    if (!descKai) return;
    if (descTimer.current) clearTimeout(descTimer.current);
    setDescDraft(descKai.original);
    setDescDirty(false);
    setEditingDesc(descKai.wasEditing);
    setDescKai(null);
  };

  const applyDescKai = async () => {
    if (!descKai || descKai.status !== 'ready') return;
    await saveDescriptionNow();
    setDescKai(null);
  };

  const runCritKai = async (prompt?: string) => {
    if (!canEdit) return;
    setCritKai({ items: [], selected: [], expanded: false, loading: true, error: null });
    try {
      const context = [
        `Task title: ${task.title || 'Untitled task'}`,
        task.description ? `Description: ${task.description}` : '',
        prompt?.trim() ? `Request: ${prompt.trim()}` : 'Request: suggest acceptance criteria as a short list, one per line',
      ]
        .filter(Boolean)
        .join('\n');
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: context.slice(0, 4000), action: 'generate_acceptance_criteria' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Mako suggest failed');
      const items: string[] = String(json.data?.result || '')
        .split('\n')
        .map((l: string) => l.replace(/^[\s*\-\d.)\]•✓✔☐☑]+/, '').trim())
        .filter((l: string) => l.length > 1)
        .slice(0, 10);
      if (items.length === 0) throw new Error('Mako returned no suggestions');
      setCritKai({ items, selected: items.map((_, i) => i), expanded: false, loading: false, error: null });
    } catch (err: any) {
      setCritKai({ items: [], selected: [], expanded: false, loading: false, error: err?.message || 'Mako suggest failed' });
    }
  };

  const applyCritKai = () => {
    if (!critKai || critKai.selected.length === 0) return;
    const existing = new Set(criteria.map((c) => c.text.toLowerCase()));
    const fresh = critKai.items
      .filter((_: string, i: number) => critKai.selected.includes(i))
      .map((t: string) => String(t).trim())
      .filter((t: string) => t && !existing.has(t.toLowerCase()))
      .map((t: string) => ({
        id: `c-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        text: t.slice(0, 300),
        done: false,
      }));
    if (fresh.length > 0) persistCriteria([...criteria, ...fresh]);
    setCritKai(null);
  };

  const runSubKai = async () => {
    if (!canEdit) return;
    setSubKai({ items: [], selected: [], expanded: false, loading: true, error: null });
    try {
      const res = await fetch('/api/v1/ai/task-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title || 'Untitled task',
          description: task.description || undefined,
          projectId: projectId || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Mako breakdown failed');
      const items = (json.data?.subtasks || []).slice(0, 10);
      if (items.length === 0) throw new Error('Mako returned no suggestions');
      setSubKai({ items, selected: items.map((_: any, i: number) => i), expanded: false, loading: false, error: null });
    } catch (err: any) {
      setSubKai({ items: [], selected: [], expanded: false, loading: false, error: err?.message || 'Mako breakdown failed' });
    }
  };

  const applySubKai = async () => {
    if (!subKai || subKai.selected.length === 0 || !projectId) return;
    for (const i of subKai.selected) {
      const s = subKai.items[i];
      if (!s?.title?.trim()) continue;
      try {
        const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: String(s.title).trim().slice(0, 500),
            description: String(s.description || '').slice(0, 5000),
            parentId: taskId,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.data) {
          setSubtasks((prev) => [...prev, json.data]);
        }
      } catch {
        // keep going with the rest
      }
    }
    setSubKai(null);
  };

  // Rainbow-ringed "Mako is thinking" pill rendered on top of a field's text area.
  const kaiThinkingPill = (label: string) => (
    <div className="mako-rainbow-border animate-pulse">
      <div className="mako-rainbow-inner flex items-center gap-2 px-3 py-2 bg-white dark:bg-zinc-950">
        <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
        <span className="text-[11px] font-bold text-[#4338CA] dark:text-indigo-200">{label}</span>
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6366F1] shrink-0" />
      </div>
    </div>
  );

  // ── Acceptance criteria ──
  const persistCriteria = (next: Array<{ id: string; text: string; done: boolean }>) => {
    setCriteria(next);
    void saveField({ checklist: next });
  };

  const [dragCriterionId, setDragCriterionId] = useState<string | null>(null);

  const reorderCriterion = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const next = [...criteria];
    const from = next.findIndex((c) => c.id === fromId);
    const to = next.findIndex((c) => c.id === toId);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    persistCriteria(next);
  };

  const toggleCriterion = (id: string) => {
    persistCriteria(criteria.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
  };

  const removeCriterion = (id: string) => {
    persistCriteria(criteria.filter((c) => c.id !== id));
  };

  const moveCriterion = (id: string, dir: -1 | 1) => {
    const i = criteria.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= criteria.length) return;
    const next = [...criteria];
    [next[i], next[j]] = [next[j], next[i]];
    persistCriteria(next);
  };

  const saveCriterionEdit = () => {
    const value = criterionDraft.trim().slice(0, 300);
    if (editingCriterionId && value) {
      persistCriteria(criteria.map((c) => (c.id === editingCriterionId ? { ...c, text: value } : c)));
    }
    setEditingCriterionId(null);
  };

  const addCriterion = (text?: string) => {
    const value = (text ?? newCriterion).trim();
    if (!value) return;
    persistCriteria([
      ...criteria,
      { id: `c-${Date.now()}-${Math.floor(Math.random() * 1000)}`, text: value.slice(0, 300), done: false },
    ]);
    setNewCriterion('');
  };

  // ── Subtasks ──
  const handleAddSubtask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const title = newSubtask.trim();
    if (!title || !projectId || addingSubtask) return;
    setAddingSubtask(true);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, parentId: taskId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        setSubtasks((prev) => [...prev, json.data]);
        setNewSubtask('');
      }
    } finally {
      setAddingSubtask(false);
    }
  };

  const toggleSubtask = async (sub: any) => {
    const sid = String(sub.id || sub._id);
    const nextStatus = sub.status === 'done' ? 'todo' : 'done';
    setSubtasks((prev) =>
      prev.map((s) => (String(s.id || s._id) === sid ? { ...s, status: nextStatus } : s))
    );
    try {
      await fetch(`/api/v1/tasks/${sid}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch {
      /* revert on next refresh */
    }
  };

  const subtaskAssigneeName = (sub: any): string | null => {
    const aid = String(sub.assigneeIds?.[0] || sub.assigneeId || '');
    if (!aid) return null;
    const m = members.find((x) => memberId(x) === aid);
    return m ? memberName(m) : null;
  };

  // ── Parent ──
  const changeParent = async (nextParentId: string | null) => {
    if (nextParentId === taskId) return;
    if (nextParentId) {
      const subIds = new Set(subtasks.map((s: any) => String(s.id || s._id)));
      if (subIds.has(nextParentId)) return;
      let cursor: string | null = nextParentId;
      for (let i = 0; i < 6 && cursor; i++) {
        if (cursor === taskId) return;
        try {
          const res: Response = await fetch(`/api/v1/tasks/${cursor}`);
          if (!res.ok) break;
          const json: any = await res.json();
          const p: any = json?.data?.parentId;
          cursor = p ? String(p) : null;
        } catch {
          break;
        }
      }
    }
    await saveField({ parentId: nextParentId });
    setParentTask(null);
    setChangingParent(false);
    setParentSearch('');
    setParentResults([]);
    if (nextParentId) {
      fetch(`/api/v1/tasks/${nextParentId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => setParentTask(j?.data || null))
        .catch(() => {});
    }
  };

  // ── Labels ──
  const toggleLabel = (labelId: string) => {
    const has = taskLabelIds.includes(String(labelId));
    const next = has
      ? taskLabelIds.filter((id) => id !== String(labelId))
      : [...taskLabelIds, String(labelId)];
    void saveField({ labelIds: next });
  };

  const createLabel = async () => {
    const name = newLabelName.trim().slice(0, 50);
    if (!name || !projectId || creatingLabel) return;
    setCreatingLabel(true);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/labels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color: newLabelColor }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        const lid = String(json.data.id || json.data._id);
        setSpaceLabels((prev) => [...prev, json.data]);
        setNewLabelName('');
        if (!taskLabelIds.includes(lid)) {
          void saveField({ labelIds: [...taskLabelIds, lid] });
        }
      }
    } finally {
      setCreatingLabel(false);
    }
  };

  // ── Milestone ──
  const createMilestone = async () => {
    const title = newMilestoneTitle.trim().slice(0, 200);
    if (!title || !projectId || creatingMilestone) return;
    setCreatingMilestone(true);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        const mid = String(json.data.id || json.data._id);
        setMilestones((prev) => [...prev, json.data]);
        setNewMilestoneTitle('');
        setCreatingMilestone(false);
        await saveField({ milestoneId: mid });
        return;
      }
    } finally {
      setCreatingMilestone(false);
    }
  };

  // ── Estimate (minutes / hours / days → stored hours) ──
  const saveEstimate = () => {
    if (estimateAmount.trim() === '') {
      if (task.estimateHours != null) {
        void saveField({ estimateHours: null });
      }
      setEstimateAmount('');
      setEstimateUnit('hours');
      setIsEditingEstimate(false);
      return;
    }
    const amount = Number(estimateAmount);
    if (Number.isNaN(amount) || amount < 0) {
      const hours = task.estimateHours;
      setEstimateAmount(hours != null && hours !== '' ? String(hours) : '');
      setEstimateUnit('hours');
      setIsEditingEstimate(false);
      return;
    }
    const factor = ESTIMATE_UNITS.find((u) => u.id === estimateUnit)?.factor || 1;
    const hours = Math.round(amount * factor * 100) / 100;
    if (hours !== task.estimateHours) {
      void saveField({ estimateHours: hours });
    }
    setIsEditingEstimate(false);
  };

  // ── Research items (reference URLs: YouTube, TikTok, Instagram, …) ──
  const [addingResearch, setAddingResearch] = useState(false);
  const [researchUrl, setResearchUrl] = useState('');
  const [researchTitle, setResearchTitle] = useState('');
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchSaving, setResearchSaving] = useState(false);

  const RESEARCH_SOURCES: Array<{ key: string; match: RegExp; Icon: any; cls: string }> = [
    { key: 'youtube', match: /(youtube\.com|youtu\.be)/i, Icon: Youtube, cls: 'bg-red-50 text-red-600' },
    { key: 'tiktok', match: /tiktok\.com/i, Icon: Music2, cls: 'bg-slate-900 text-white' },
    { key: 'instagram', match: /instagram\.com/i, Icon: Instagram, cls: 'bg-pink-50 text-pink-600' },
    { key: 'twitter', match: /(twitter\.com|x\.com)/i, Icon: Twitter, cls: 'bg-sky-50 text-sky-500' },
    { key: 'github', match: /github\.com/i, Icon: Github, cls: 'bg-slate-100 text-slate-800' },
    { key: 'linkedin', match: /linkedin\.com/i, Icon: Globe, cls: 'bg-blue-50 text-blue-700' },
  ];

  const detectResearchSource = (url: string): { key: string; Icon: any; cls: string } => {
    const found = RESEARCH_SOURCES.find((s) => s.match.test(url));
    if (found) return { key: found.key, Icon: found.Icon, cls: found.cls };
    return { key: 'link', Icon: Link2, cls: 'bg-slate-100 text-slate-500' };
  };

  const normalizeResearchUrl = (raw: string): string | null => {
    let v = raw.trim();
    if (!v) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
    try {
      const u = new URL(v);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      return u.toString();
    } catch {
      return null;
    }
  };

  const hostnameOf = (url: string): string => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };

  const addResearchItem = async () => {
    const url = normalizeResearchUrl(researchUrl);
    if (!url) {
      setResearchError('Paste a valid http(s) link.');
      return;
    }
    const current: any[] = Array.isArray(task.researchItems) ? task.researchItems : [];
    if (current.some((r: any) => r.url === url)) {
      setResearchError('That link is already attached.');
      return;
    }
    if (current.length >= 50) {
      setResearchError('Too many reference links (max 50).');
      return;
    }
    const { key } = detectResearchSource(url);
    const item = {
      id: `res-${Date.now().toString(36)}`,
      title: researchTitle.trim().slice(0, 200) || hostnameOf(url),
      url,
      source: key,
      createdAt: new Date().toISOString(),
    };
    setResearchSaving(true);
    setResearchError(null);
    try {
      const ok = await saveField({ researchItems: [...current, item] });
      if (ok === false) {
        setResearchError('Could not save. Your change was reverted.');
        return;
      }
      setResearchUrl('');
      setResearchTitle('');
      setAddingResearch(false);
    } finally {
      setResearchSaving(false);
    }
  };

  const removeResearchItem = async (id: string) => {
    const current: any[] = Array.isArray(task.researchItems) ? task.researchItems : [];
    await saveField({ researchItems: current.filter((r: any) => r.id !== id) });
  };

  const statusStyle = STATUS_STYLES[task.status] || STATUS_STYLES.todo;

  const pinBtn = (field: PinnableField) => {
    const isPinned = pinned.includes(field);
    return (
      <button
        type="button"
        onClick={() => togglePin(field)}
        title={isPinned ? 'Unpin field' : 'Pin field to top'}
        aria-label={isPinned ? `Unpin ${field}` : `Pin ${field}`}
        className={`p-1 rounded transition shrink-0 ${
          isPinned
            ? 'text-[#0C66E4]'
            : 'text-slate-300 hover:text-[#0C66E4]'
        }`}
      >
        {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
      </button>
    );
  };

  const FIELD_ICONS: Record<PinnableField, React.ComponentType<{ className?: string }>> = {
    assignee: User,
    priority: List,
    labels: Tag,
    dueDate: Calendar,
    reporter: UserCheck,
    estimate: Timer,
  };

  const detailRow = (
    field: PinnableField,
    label: string,
    control: React.ReactNode,
    CustomIcon?: React.ComponentType<{ className?: string }>
  ) => {
    const Icon = CustomIcon || FIELD_ICONS[field];
    if (fieldFilter && !label.toLowerCase().includes(fieldFilter.trim().toLowerCase())) {
      return null;
    }
    return (
      <div key={field} id={`sidebar-field-${field}`} className="group/row flex items-center justify-between gap-3 py-[7px] min-h-[30px]" data-field-label={label}>
        <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
          <Icon className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="truncate leading-4">{label}</span>
        </div>
        <div className="flex-1 min-w-0 max-w-full flex items-center overflow-hidden">{control}</div>
        <div className="opacity-0 group-hover/row:opacity-100 transition-opacity shrink-0">
          {pinBtn(field)}
        </div>
      </div>
    );
  };

  const hideRow = (label: string): React.CSSProperties | undefined =>
    fieldFilter && !label.toLowerCase().includes(fieldFilter.trim().toLowerCase())
      ? { display: 'none' }
      : undefined;

  const pinnedValue = (field: PinnableField): React.ReactNode => {
    switch (field) {
      case 'assignee':
        return assignee ? memberName(assignee) : 'Unassigned';
      case 'priority':
        return (
          PRIORITY_OPTIONS.find((p) => p.id === (task.priority || 'medium'))?.label || 'Medium'
        );
      case 'labels':
        return taskLabelIds.length > 0
          ? taskLabelIds
              .map((id) => labelById.get(id)?.name || id)
              .join(', ')
          : 'None';
      case 'dueDate':
        return fmtDate(task.dueDate);
      case 'reporter':
        return reporter ? memberName(reporter) : '—';
      case 'estimate':
        return task.estimateHours != null && task.estimateHours !== ''
          ? `${task.estimateHours}h`
          : 'None';
      default:
        return null;
    }
  };

  const toolbarBtn =
    'p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition';
  const menuItemCls =
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition text-left disabled:opacity-40 disabled:cursor-not-allowed';

  const filteredAssignees = members.filter((m) => {
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return true;
    return memberName(m).toLowerCase().includes(q);
  });

  const renderAssigneeMenu = (closeMenu: () => void) => {
    if (!assigneeMenuPos || typeof document === 'undefined') return null;
    const menu = (
    <div
      data-assignee-menu
      style={{ left: assigneeMenuPos.x, top: assigneeMenuPos.y, width: assigneeMenuPos.w }}
      className="fixed z-[70] bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-xl p-1.5"
    >
      <div className="relative mb-1">
        <span className="absolute left-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
          <User className="w-3.5 h-3.5 text-slate-400" />
        </span>
        <input
          value={assigneeSearch}
          onChange={(e) => setAssigneeSearch(e.target.value)}
          placeholder="Search people…"
          autoFocus
          aria-label="Search people"
          className="w-full bg-white dark:bg-zinc-900 border border-[#0C66E4] rounded-lg pl-10 pr-2 py-2 text-xs font-semibold text-slate-800 dark:text-zinc-100 placeholder-slate-400 placeholder:font-normal focus:outline-none"
        />
      </div>
      <div className="max-h-44 overflow-y-auto py-0.5">
        <button
          type="button"
          onClick={() => {
            closeMenu();
            setAssigneeSearch('');
            void saveField({ assigneeIds: [] });
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition"
        >
          <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 flex items-center justify-center shrink-0">
            <User className="w-3.5 h-3.5" />
          </span>
          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-600 dark:text-zinc-300 truncate">
            Unassigned
          </span>
          {!assigneeId && <Check className="w-3.5 h-3.5 text-[#0C66E4] shrink-0" />}
        </button>
        {filteredAssignees.map((m: any) => {
          const id = memberId(m);
          if (!id) return null;
          const isCurrent = id === assigneeId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                closeMenu();
                setAssigneeSearch('');
                void saveField({ assigneeIds: [id] });
              }}
              className={`w-full flex items-center gap-2.5 pl-2.5 pr-2 py-1.5 rounded-lg text-left transition relative ${
                isCurrent ? 'bg-slate-50 dark:bg-zinc-800' : 'hover:bg-slate-50 dark:hover:bg-zinc-800'
              }`}
            >
              {isCurrent && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#0C66E4]" aria-hidden />}
              <span
                className="w-7 h-7 rounded-full text-white flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0"
                style={{ backgroundColor: memberAvatar(m) ? undefined : avatarColorFor(memberName(m)) }}
              >
                {memberAvatar(m) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={memberAvatar(m)} alt="" className="w-full h-full object-cover" />
                ) : (
                  memberName(m).slice(0, 2).toUpperCase()
                )}
              </span>
              <span className="flex-1 min-w-0 text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                {memberName(m)}
              </span>
            </button>
          );
        })}
        {filteredAssignees.length === 0 && (
          <p className="px-2.5 py-2 text-[11px] text-slate-400 italic">No matching people.</p>
        )}
      </div>
      {currentUserId && assigneeId !== currentUserId && (
        <button
          type="button"
          onClick={() => {
            closeMenu();
            setAssigneeSearch('');
            void saveField({ assigneeIds: [currentUserId] });
          }}
          className="w-full mt-1 flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition"
        >
          <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 flex items-center justify-center shrink-0">
            <Zap className="w-3.5 h-3.5" />
          </span>
          <span className="flex-1 min-w-0 text-xs font-semibold text-slate-600 dark:text-zinc-300 truncate">
            Assign to me
          </span>
        </button>
      )}
    </div>
    );
    return createPortal(menu, document.body);
  };

  const renderLabelsDropdown = () => (
    <div className="mt-1.5 border border-slate-200 rounded-lg bg-white p-1.5 space-y-0.5 max-h-48 overflow-y-auto shadow-sm">
      {spaceLabels.length === 0 && !newLabelName && (
        <p className="px-2 py-1 text-[11px] text-slate-400">
          No labels in this space yet — create the first one below.
        </p>
      )}
      {spaceLabels.map((l: any) => {
        const lid = String(l.id || l._id);
        const checked = taskLabelIds.includes(lid);
        return (
          <label
            key={lid}
            className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 cursor-pointer text-[11px] font-medium text-slate-700"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleLabel(lid)}
              className="rounded border-slate-300 accent-[#0C66E4]"
            />
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: l.color || '#6366f1' }}
            />
            <span className="truncate">{l.name}</span>
          </label>
        );
      })}
      <div className="pt-1.5 mt-1 border-t border-slate-100">
        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          + Add label
        </p>
        <div className="flex items-center gap-1.5 px-1">
          <input
            value={newLabelName}
            onChange={(e) => setNewLabelName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void createLabel();
            }}
            placeholder="New label name"
            maxLength={50}
            className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] focus:outline-none focus:border-[#0C66E4]"
          />
          <input
            type="color"
            value={newLabelColor}
            onChange={(e) => setNewLabelColor(e.target.value)}
            title="Label color"
            className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer bg-white p-0.5 shrink-0"
          />
          <button
            type="button"
            onClick={() => void createLabel()}
            disabled={!newLabelName.trim() || creatingLabel}
            className="px-2.5 py-1.5 rounded-lg bg-[#0C66E4] text-white text-[11px] font-bold disabled:opacity-40 transition shrink-0"
          >
            {creatingLabel ? '…' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );

  const renderEstimateControl = () => {
    const hasValue = estimateAmount !== '' && estimateAmount != null;

    if (!hasValue && !isEditingEstimate) {
      return (
        <button
          type="button"
          onClick={() => {
            if (!canEdit) return;
            setIsEditingEstimate(true);
            setTimeout(() => estimateInputRef.current?.focus(), 20);
          }}
          disabled={!canEdit}
          className={`flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-400 ${
            canEdit ? 'hover:text-slate-600 cursor-pointer' : 'cursor-default'
          }`}
        >
          <Clock className="w-4 h-4 text-slate-400 shrink-0" />
          <span>None</span>
        </button>
      );
    }

    return (
      <div className="flex items-center gap-2 h-[22px] min-w-0 max-w-full">
        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
        <div className="flex items-center min-w-0">
          <input
            ref={estimateInputRef}
            type="text"
            inputMode="decimal"
            value={estimateAmount}
            disabled={!canEdit}
            onChange={(e) => setEstimateAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            onBlur={saveEstimate}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') {
                const hours = task.estimateHours;
                setEstimateAmount(hours != null && hours !== '' ? String(hours) : '');
                setIsEditingEstimate(false);
              }
            }}
            placeholder="0"
            aria-label="Estimate amount"
            style={{ width: `${Math.max(1, (estimateAmount || '0').length)}ch` }}
            className="bg-transparent text-[12px] font-medium text-slate-800 placeholder-slate-400 focus:outline-none p-0 [field-sizing:content] disabled:cursor-default"
          />
          <select
            value={estimateUnit}
            disabled={!canEdit}
            onChange={(e) => {
              const next = e.target.value as typeof estimateUnit;
              const amount = Number(estimateAmount);
              if (estimateAmount !== '' && !Number.isNaN(amount)) {
                const from = ESTIMATE_UNITS.find((u) => u.id === estimateUnit)?.factor || 1;
                const to = ESTIMATE_UNITS.find((u) => u.id === next)?.factor || 1;
                const converted = Math.round(((amount * from) / to) * 100) / 100;
                setEstimateAmount(String(converted));
              }
              setEstimateUnit(next);
            }}
            aria-label="Estimate unit"
            className="bg-transparent text-[12px] font-medium text-slate-800 hover:text-[#0C66E4] focus:outline-none cursor-pointer appearance-none ml-1 p-0 transition-colors"
          >
            {ESTIMATE_UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  const renderPinnedFieldControl = (field: PinnableField) => {
    switch (field) {
      case 'assignee':
        return (
          <div className="relative w-full" data-pinned-assignee>
            <button
              type="button"
              onClick={(e) => toggleAssigneeMenu('pinned', e.currentTarget, pinnedAssigneeOpen)}
              disabled={!canEdit}
              className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                  {assignee && memberAvatar(assignee) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={memberAvatar(assignee)} alt="" className="w-full h-full object-cover" />
                  ) : assignee ? (
                    memberName(assignee).slice(0, 1).toUpperCase()
                  ) : (
                    <User className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </span>
                <span className={`text-[12px] font-medium truncate ${!assignee ? 'text-slate-400' : 'text-slate-800'}`}>
                  {assignee ? memberName(assignee) : 'Unassigned'}
                </span>
              </div>
              {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
            </button>
            {pinnedAssigneeOpen && canEdit && renderAssigneeMenu(closeAssigneeMenu)}
          </div>
        );
      case 'priority':
        return (
          <div className="relative w-full">
            <div
              className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <PriorityIcon priority={task.priority} />
                <span className="text-[12px] font-medium text-slate-800 capitalize">
                  {PRIORITY_OPTIONS.find((p) => p.id === (task.priority || 'medium'))?.label || 'Medium'}
                </span>
              </div>
              {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
            </div>
            {canEdit && (
              <select
                value={task.priority === 'no_priority' ? 'none' : task.priority || 'medium'}
                onChange={(e) => void saveField({ priority: e.target.value })}
                aria-label="Change priority"
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              >
                {PRIORITY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      case 'dueDate':
        return (
          <div className="w-full">
            <DateField
              value={task.dueDate}
              canEdit={canEdit}
              onSave={(iso) => void saveField({ dueDate: iso })}
              showChevron={false}
              min={task.startDate ? toDateInputValue(task.startDate) : undefined}
            />
          </div>
        );
      case 'labels':
        return (
          <div className="relative w-full">
            <button
              type="button"
              onClick={() => canEdit && setLabelsOpen((v) => !v)}
              disabled={!canEdit}
              className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                {taskLabelIds.length > 0 ? (
                  <span className="flex items-center gap-1 flex-wrap">
                    {taskLabelIds.slice(0, 2).map((id) => (
                      <span
                        key={id}
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-600 border border-blue-100 truncate max-w-[80px]"
                      >
                        {labelById.get(id)?.name || id}
                      </span>
                    ))}
                    {taskLabelIds.length > 2 && (
                      <span className="text-[10px] text-slate-400 font-bold">
                        +{taskLabelIds.length - 2}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[12px] font-medium text-slate-400">None</span>
                )}
              </div>
              {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
            </button>
            {labelsOpen && canEdit && renderLabelsDropdown()}
          </div>
        );
      case 'reporter':
        return (
          <div className="w-full flex items-center gap-2 py-0.5">
            <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
              {reporter && memberAvatar(reporter) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={memberAvatar(reporter)} alt="" className="w-full h-full object-cover" />
              ) : reporter ? (
                memberName(reporter).slice(0, 1).toUpperCase()
              ) : (
                <User className="w-3.5 h-3.5 text-slate-400" />
              )}
            </span>
            <span className="text-[12px] font-medium text-slate-800 truncate">
              {reporter ? memberName(reporter) : reporterId || currentUserName || '—'}
            </span>
          </div>
        );
      case 'estimate':
        return renderEstimateControl();
      default:
        return null;
    }
  };

  // Merged All-tab feed (comments + non-comment history, newest last like Jira).
  const allFeed = (() => {
    const items: Array<{ ts: number; kind: 'comment' | 'history'; data: any }> = [];
    for (const c of allComments) {
      const ts = +new Date(c.createdAt || 0);
      if (!Number.isNaN(ts)) items.push({ ts, kind: 'comment', data: c });
    }
    for (const h of allHistory) {
      if (h.action === 'COMMENT_CREATED' || h.action === 'COMMENT_DELETED') continue;
      const ts = +new Date(h.createdAt || 0);
      if (!Number.isNaN(ts)) items.push({ ts, kind: 'history', data: h });
    }
    return items.sort((a, b) => a.ts - b.ts);
  })();

  const tabs: Array<{ id: ActivityTab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'comments', label: 'Comments' },
    { id: 'history', label: 'History' },
    { id: 'worklog', label: 'Work Log' },
  ];

  // Content tabs filter the main column (Details shows everything).
  const showSection = (
    id: 'details' | 'activity' | 'comments' | 'files' | 'development' | 'research' | 'roadmap'
  ) => contentTab === 'details' || contentTab === id;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center gap-0 p-2">
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`bg-white border border-slate-200 rounded-2xl w-full flex flex-col shadow-2xl overflow-hidden focus:outline-none ${
          expanded
            ? 'max-w-none h-[100dvh] !rounded-none'
            : railOpen
            ? 'max-w-[1480px] w-[calc(100vw-16px)] h-[calc(100dvh-16px)] max-h-[calc(100dvh-16px)] min-h-0'
            : 'max-w-[1180px] w-[calc(100vw-16px)] h-[calc(100dvh-16px)] max-h-[calc(100dvh-16px)] min-h-0'
        }`}
      >
        {/* ── Top bar — compact 44px, small text/buttons, rounded status pill ── */}
        <div className="h-[44px] min-h-[44px] max-h-[44px] px-3 border-b border-[#EEF2F7] bg-white flex items-center gap-1.5 shrink-0 overflow-hidden">
          <span className="inline-flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onNavigatePrev}
              disabled={!canNavigatePrev || !onNavigatePrev}
              title="Previous work item"
              aria-label="Previous work item"
              className="w-6 h-6 rounded-md text-[#98A2B3] hover:text-[#344054] hover:bg-[#F8FAFC] disabled:opacity-30 flex items-center justify-center transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onNavigateNext}
              disabled={!canNavigateNext || !onNavigateNext}
              title="Next work item"
              aria-label="Next work item"
              className="w-6 h-6 rounded-md text-[#98A2B3] hover:text-[#344054] hover:bg-[#F8FAFC] disabled:opacity-30 flex items-center justify-center transition"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </span>
          <a
            href={taskUrl()}
            onClick={(e) => e.preventDefault()}
            title={taskUrl()}
            className="text-[12px] font-bold text-[#2563EB] tracking-normal hover:underline shrink-0 leading-none cursor-pointer"
          >
            {taskKey}
          </a>
          <button
            type="button"
            onClick={() => {
              void copyText(taskUrl());
              setKeyCopied(true);
              setTimeout(() => setKeyCopied(false), 2000);
            }}
            title="Copy work-item link"
            aria-label="Copy direct work-item URL"
            className="w-5 h-5 rounded-md text-[#98A2B3] hover:text-[#2563EB] hover:bg-[#EFF4FF] flex items-center justify-center transition shrink-0"
          >
            {keyCopied || copied ? (
              <Check className="w-3 h-3 text-emerald-500" />
            ) : (
              <Link2 className="w-3 h-3" />
            )}
          </button>
          {/* Status — compact 24px pill, fully rounded, never rectangular */}
          <span className="relative inline-flex items-center shrink-0 ml-0.5 rounded-[8px] overflow-hidden">
            <select
              value={task.status || 'todo'}
              onChange={(e) => changeStatus(e.target.value)}
              disabled={!canEdit}
              aria-label="Change status"
              className="appearance-none h-6 pl-2 pr-6 text-[11px] font-semibold rounded-[8px] border border-transparent bg-[#EAF1FF] text-[#2E6BE6] hover:bg-[#DFE9FF] dark:bg-[#1E2A4A] dark:text-[#7AA5FF] dark:hover:bg-[#26355C] dark:[color-scheme:dark] focus:outline-none cursor-pointer disabled:cursor-not-allowed leading-none"
            >
              {statusOptions.map((id) => (
                <option key={id} value={id} className="text-slate-800 bg-white dark:text-zinc-100 dark:bg-zinc-900">
                  {STATUS_LABELS[id] || id}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 absolute right-1.5 pointer-events-none text-[#2E6BE6] dark:text-[#7AA5FF]" />
          </span>
          {task.archivedAt && (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Archived
            </span>
          )}
          {(descSaving || saving || savedTick) && (
            <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 shrink-0 w-[56px] justify-center">
              {descSaving || saving ? (
                <>Saving…</>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <Check className="w-3 h-3" /> Saved
                </span>
              )}
            </span>
          )}
          {/* Right cluster — compact 28px buttons */}
          <span className="flex-1" />
          <button
            type="button"
            onClick={toggleWatch}
            disabled={watchBusy}
            title={watching ? 'Stop watching' : 'Watch this work item'}
            aria-label={watching ? 'Stop watching' : 'Watch this work item'}
            aria-pressed={watching}
            className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition shrink-0 ${
              watching
                ? 'border-[#2563EB] bg-[#EFF4FF] text-[#2563EB] dark:border-[#2E5CB8] dark:bg-[#14294D] dark:text-[#7AA5FF]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#101828] hover:border-[#D0D5DD] dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-white dark:hover:border-zinc-500'
            }`}
          >
            <Eye className="w-[13px] h-[13px]" />
            <span>{watching ? 'Watching' : 'Watch'}</span>
            <span
              className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold tabular-nums ${
                watching ? 'bg-[#2563EB] text-white' : 'bg-[#F2F4F7] text-[#667085] dark:bg-zinc-700 dark:text-zinc-200'
              }`}
            >
              {watchCount}
            </span>
          </button>
          {onShare && (
            <button
              type="button"
              onClick={() => onShare(task)}
              className="h-7 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[11px] font-semibold text-[#475569] hover:text-[#101828] hover:border-[#D0D5DD] dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-white dark:hover:border-zinc-500 inline-flex items-center gap-1 transition shrink-0"
            >
              <UserPlus className="w-[13px] h-[13px]" />
              <span>Share</span>
            </button>
          )}
          {workspaceId && taskId && (
            <BookmarkButton
              workspaceId={workspaceId}
              resourceType="task"
              resourceId={taskId}
              title={task.title || 'Untitled task'}
              subtitle={`${taskKey || 'TASK'} · ${task.status || 'todo'}`}
              url={projectId ? `/spaces/${projectId}/work-items/${taskId}` : `/workspace?task=${taskId}`}
              meta={{ key: taskKey, status: task.status, priority: task.priority }}
              className="h-7 w-7"
            />
          )}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More actions"
              aria-expanded={menuOpen}
              className="w-7 h-7 rounded-lg text-[#667085] hover:text-[#344054] hover:bg-[#F8FAFC] dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800 flex items-center justify-center transition"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuOpen(false);
                    setCloneOpen(true);
                  }}
                  className={menuItemCls}
                >
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  disabled={!canManage}
                  title={canManage ? 'Move to another project' : 'Requires manager role'}
                  onClick={() => {
                    setMenuOpen(false);
                    setMoveProjectId('');
                    setMoveOpen(true);
                  }}
                  className={menuItemCls}
                >
                  <FolderInput className="w-4 h-4 text-slate-400" />
                  <span>Move to project</span>
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuOpen(false);
                    setChangingParent(true);
                    document.getElementById('sidebar-field-parent')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={menuItemCls}
                >
                  <GitFork className="w-4 h-4 text-slate-400" />
                  <span>Convert to subtask</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void copyText(taskKey);
                    setKeyCopied(true);
                    setTimeout(() => setKeyCopied(false), 2000);
                  }}
                  className={menuItemCls}
                >
                  <Type className="w-4 h-4 text-slate-400" />
                  <span>Copy ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void copyText(taskUrl());
                  }}
                  className={menuItemCls}
                >
                  <Link2 className="w-4 h-4 text-slate-400" />
                  <span>Copy link</span>
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuOpen(false);
                    setTitleDraft(task.title || '');
                    setEditingTitle(true);
                  }}
                  className={menuItemCls}
                >
                  <Pencil className="w-4 h-4 text-slate-400" />
                  <span>Edit title</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setContentTab('details');
                    setActivityTab('worklog');
                    activityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={menuItemCls}
                >
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>Log work</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setFieldFilter('');
                    setFindFieldOpen(true);
                  }}
                  className={menuItemCls}
                >
                  <Search className="w-4 h-4 text-slate-400" />
                  <span>Find field</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setContentTab('activity');
                  }}
                  className={menuItemCls}
                >
                  <ListTodo className="w-4 h-4 text-slate-400" />
                  <span>View activity</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuOpen(false);
                    subtaskInputRef.current?.focus();
                    document
                      .getElementById(`subtasks-${taskId}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={menuItemCls}
                >
                  <Plus className="w-4 h-4 text-slate-400" />
                  <span>Create subtask</span>
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuOpen(false);
                    depsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={menuItemCls}
                >
                  <GitBranch className="w-4 h-4 text-slate-400" />
                  <span>Create linked work</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setExpanded((v) => !v);
                  }}
                  className={menuItemCls}
                >
                  {expanded ? (
                    <Minimize2 className="w-4 h-4 text-slate-400" />
                  ) : (
                    <Maximize2 className="w-4 h-4 text-slate-400" />
                  )}
                  <span>{expanded ? 'Exit full screen' : 'Expand to full screen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setRailOpen((v) => {
                      try {
                        window.localStorage.setItem('klyro:workitem-rail', v ? 'closed' : 'open');
                      } catch {
                        // ignore
                      }
                      return !v;
                    });
                  }}
                  className={menuItemCls}
                >
                  <PanelRight className="w-4 h-4 text-slate-400" />
                  <span>{railOpen ? 'Hide activity panel' : 'Show activity panel'}</span>
                </button>
                {onArchive && (
                  <button
                    type="button"
                    disabled={!canManage}
                    title={canManage ? undefined : 'Requires manager role'}
                    onClick={() => {
                      setMenuOpen(false);
                      void onArchive(taskId, !task.archivedAt).catch(() => {});
                      onClose();
                    }}
                    className={menuItemCls}
                  >
                    <Archive className="w-4 h-4 text-slate-400" />
                    <span>{task.archivedAt ? 'Unarchive' : 'Archive'}</span>
                  </button>
                )}
                {onLeave && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          'Leave this shared task? You will lose access unless invited again.'
                        )
                      ) {
                        setMenuOpen(false);
                        void onLeave(taskId).catch(() => {});
                        onClose();
                      }
                    }}
                    className={menuItemCls}
                  >
                    <LogOut className="w-4 h-4 text-slate-400" />
                    <span>Leave</span>
                  </button>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  disabled={!canManage}
                  title={canManage ? undefined : 'Requires manager role'}
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                    setDeleteConfirm('');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[11px] font-medium text-rose-600 hover:bg-rose-50 transition text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg text-[#667085] hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950 flex items-center justify-center transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {saveError && (
          <div className="px-5 py-2 bg-rose-50 border-b border-rose-100 text-[11px] font-medium text-rose-700 flex items-center justify-between shrink-0">
            <span>{saveError}</span>
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="p-1 hover:bg-rose-100 rounded transition"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ── AI action panel (review-before-apply) ── */}
        {aiKind !== null && (
          <div className="px-5 py-3 border-b border-blue-100 bg-blue-50/50 shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Sparkles className="w-4 h-4 text-[#0C66E4]" />
              {(
                [
                  { id: 'improve', label: 'Improve description' },
                  { id: 'criteria', label: 'Suggest acceptance criteria' },
                  { id: 'subtasks', label: 'Suggest subtasks' },
                  { id: 'related', label: 'Find related work' },
                ] as const
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => openAi(a.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    aiKind === a.id
                      ? 'bg-[#0C66E4] text-white'
                      : 'text-[#0C66E4] hover:bg-blue-100'
                  }`}
                >
                  {a.label}
                </button>
              ))}
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => {
                  setAiKind(null);
                  setAiPreview(null);
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-700 transition"
                aria-label="Close AI panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(aiKind === 'improve') && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void runAiImprove(aiPrompt);
                  }}
                  placeholder="Optional hint, e.g. make it shorter… (Enter to regenerate)"
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                />
                <button
                  type="button"
                  onClick={() => void runAiImprove(aiPrompt)}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-[#0C66E4] text-white text-[11px] font-bold disabled:opacity-50 transition inline-flex items-center gap-1"
                >
                  {aiLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{aiLoading ? 'Working…' : 'Generate'}</span>
                </button>
              </div>
            )}
            {aiError && (
              <p className="mt-2 text-[11px] font-medium text-rose-600">{aiError}</p>
            )}
            {aiLoading && !aiPreview && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking…
              </p>
            )}
            {aiPreview && (
              <div className="mt-2 bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                {aiKind === 'improve' && typeof aiPreview.text === 'string' && (
                  <p className="text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                    {aiPreview.text}
                  </p>
                )}
                {aiKind === 'criteria' && Array.isArray(aiPreview.items) && (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {aiPreview.items.map((t: string, i: number) => (
                      <label key={i} className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiSelected.includes(i)}
                          onChange={() =>
                            setAiSelected((prev) =>
                              prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]
                            )
                          }
                          className="mt-0.5 rounded border-slate-300 accent-[#0C66E4]"
                        />
                        <span>{t}</span>
                      </label>
                    ))}
                  </div>
                )}
                {aiKind === 'subtasks' && Array.isArray(aiPreview.subtasks) && (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {aiPreview.subtasks.map((s: any, i: number) => (
                      <label key={i} className="flex items-start gap-2 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiSelected.includes(i)}
                          onChange={() =>
                            setAiSelected((prev) =>
                              prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]
                            )
                          }
                          className="mt-0.5 rounded border-slate-300 accent-[#0C66E4]"
                        />
                        <span>
                          <span className="block font-bold text-slate-800">{s.title}</span>
                          {s.description && (
                            <span className="block text-slate-500">{s.description}</span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                {aiKind === 'related' && Array.isArray(aiPreview.related) && (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {aiPreview.related.length === 0 && (
                      <p className="text-[11px] text-slate-400 italic">No related work found.</p>
                    )}
                    {aiPreview.related.map((it: any) => (
                      <button
                        key={String(it.id || it._id)}
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch(`/api/v1/tasks/${it.id || it._id}`);
                            const json = await res.json().catch(() => ({}));
                            if (res.ok && json.data) {
                              setAiKind(null);
                              setAiPreview(null);
                              onOpenTask?.(json.data);
                            }
                          } catch {
                            // ignore
                          }
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 transition"
                      >
                        <span className="block text-[11px] font-bold text-slate-800 truncate">
                          {it.key && (
                            <span className="font-mono text-[10px] text-[#0C66E4] mr-1">
                              {it.key}
                            </span>
                          )}
                          {it.title}
                        </span>
                        {it.subtitle && (
                          <span className="block text-[10px] text-slate-400 truncate">
                            {it.subtitle}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {(aiKind === 'improve' ||
                  (aiKind === 'criteria' && aiSelected.length > 0) ||
                  (aiKind === 'subtasks' && aiSelected.length > 0)) && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAiKind(null);
                        setAiPreview(null);
                      }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-100 transition"
                    >
                      Ignore
                    </button>
                    <button
                      type="button"
                      onClick={() => void applyAi()}
                      className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] transition"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Body: main + details (+ activity rail) ── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div
            className={`grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] ${
              railOpen ? 'min-[1200px]:grid-cols-[minmax(0,1fr)_300px_300px]' : ''
            }`}
          >
            {/* ═══ LEFT: main column ═══ */}
            <div className="p-5 sm:p-6 space-y-5 min-w-0">
              {/* Context breadcrumb — same 712px measure, flush with inputs */}
              <div className="flex items-center justify-between gap-2 text-[12px] -mb-2 w-full max-w-full">
                {(orgName || projectObj) ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-[#0C66E4] text-white flex items-center justify-center font-bold text-[10px] shrink-0 shadow-xs">
                      {projectObj?.icon && projectObj.icon !== 'folder' ? (
                        <span>{projectObj.icon}</span>
                      ) : (
                        <Layers className="w-3 h-3" />
                      )}
                    </span>
                    {orgName && (
                      <button
                        type="button"
                        onClick={() => {
                          const oid = projectObj?.organizationId
                            ? String(projectObj.organizationId)
                            : '';
                          if (oid && onOpenSpace) onOpenSpace(oid);
                        }}
                        title={onOpenSpace ? 'Open space' : undefined}
                        className={`truncate text-[#0C66E4] font-bold ${onOpenSpace ? 'hover:underline' : ''}`}
                      >
                        {orgName}
                      </button>
                    )}
                    {orgName && projectObj && <span className="text-slate-300">/</span>}
                    {projectObj && (
                      <button
                        type="button"
                        onClick={() => onOpenProject?.(projectObj)}
                        title={onOpenProject ? 'Open space' : undefined}
                        className={`truncate text-slate-600 font-semibold ${onOpenProject ? 'hover:text-[#0C66E4] hover:underline' : ''}`}
                      >
                        {projectObj.name || projectObj.key}
                      </button>
                    )}
                  </span>
                ) : (
                  <span />
                )}
              </div>

              {/* Title — same 712px measure as inputs */}
              <div className="space-y-1 w-full max-w-full">
                {editingTitle ? (
                  <input
                    autoFocus
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={saveTitle}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveTitle();
                      if (e.key === 'Escape') {
                        setTitleDraft(task.title || '');
                        setEditingTitle(false);
                      }
                    }}
                    disabled={!canEdit}
                    className="w-full text-[18px] font-bold text-slate-900 border border-[#0C66E4] rounded-lg px-2 py-1 focus:outline-none"
                  />
                ) : (
                  <h2
                    onClick={() => {
                      if (!canEdit) return;
                      setTitleDraft(task.title || '');
                      setEditingTitle(true);
                    }}
                    title={canEdit ? 'Click to edit title' : undefined}
                    className={`text-[20px] font-bold text-slate-900 tracking-tight leading-snug rounded-lg px-2 -mx-2 py-0.5 transition ${
                      canEdit ? 'cursor-text hover:bg-slate-50' : ''
                    }`}
                  >
                    {task.title || 'Untitled task'}
                  </h2>
                )}

                {(task.subtitle || task.summary) && (
                  <p className="text-[13px] text-slate-500 px-2 -mx-2 leading-relaxed">
                    {task.subtitle || task.summary}
                  </p>
                )}
              </div>

              {/* Content tabs — Roadmap is last tab; description ends 12px past it */}
              <div className="flex items-center gap-1 -mb-2 border-b border-slate-100 pb-0.5 overflow-x-auto w-full max-w-full">
                {(
                  [
                    { id: 'details', label: 'Details', icon: FileText, count: null },
                    { id: 'activity', label: 'Activity', icon: Activity, count: null },
                    {
                      id: 'comments',
                      label: 'Comments',
                      icon: MessageSquare,
                      count: allComments.length > 0 ? allComments.length : null,
                    },
                    {
                      id: 'files',
                      label: 'Files',
                      icon: Paperclip,
                      count: (task.attachments || []).length > 0 ? (task.attachments || []).length : null,
                    },
                    { id: 'development', label: 'Development', icon: Code2, count: null },
                    { id: 'research', label: 'Research', icon: Link2, count: (task.researchItems || []).length > 0 ? (task.researchItems || []).length : null },
                    { id: 'roadmap', label: 'Roadmap', icon: Workflow, count: null },
                  ] as const
                ).map((t) => {
                  const TabIcon = t.icon;
                  return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTab(t.id)}
                    className={`px-3 pb-2 text-[12px] font-semibold transition relative whitespace-nowrap inline-flex items-center gap-1.5 ${
                      contentTab === t.id
                        ? 'text-[#0C66E4]'
                        : 'text-slate-400 hover:text-slate-700 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                    {t.count !== null && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-slate-100 text-slate-500 inline-flex items-center justify-center text-[10px] font-bold tabular-nums">
                        {t.count}
                      </span>
                    )}
                    {contentTab === t.id && (
                      <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#0C66E4] rounded-full" />
                    )}
                  </button>
                  );
                })}
              </div>

              {/* Description */}
              {showSection('details') && (
              <div className="w-full max-w-full space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Description</span>
                  </h3>
                  <div>
                    {descSaving ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" /> Saving…
                      </span>
                    ) : descDirty ? (
                      <span className="text-[11px] text-amber-600 font-medium">Unsaved changes</span>
                    ) : (descSavedAt || task?.updatedAt) ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                        <Check className="w-3 h-3 text-emerald-500" /> Saved {relTime(descSavedAt || (task?.updatedAt ? +new Date(task.updatedAt) : null), nowTick) || 'just now'}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-xl p-3 bg-white w-full max-w-full">
                {editingDesc ? (
                  <div className="border border-slate-300 rounded-xl overflow-hidden focus-within:border-[#0C66E4] transition">
                    <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-slate-100 bg-slate-50/60 flex-wrap">
                      {descToolbarButton('Bold', () => applyWrap('**', '**'), <Bold className="w-3.5 h-3.5" />, activeFormats.bold)}
                      {descToolbarButton('Italic', () => applyWrap('*', '*'), <Italic className="w-3.5 h-3.5" />, activeFormats.italic)}
                      {descToolbarButton('Heading', () => applyWrap('## ', ''), <Type className="w-3.5 h-3.5" />, false)}
                      {descToolbarButton('Bullet list', () => applyWrap('', '', '- '), <List className="w-3.5 h-3.5" />, activeFormats.bullet)}
                      {descToolbarButton('Numbered list', () => applyWrap('', '', '1. '), <ListOrdered className="w-3.5 h-3.5" />, activeFormats.number)}
                      {descToolbarButton('Checklist', () => applyWrap('', '', '- [ ] '), <CheckSquare className="w-3.5 h-3.5" />, false)}
                      {descToolbarButton('Link', handleInsertLink, <Link2 className="w-3.5 h-3.5" />, activeFormats.link)}
                      {descToolbarButton('Code', () => applyWrap('`', '`'), <Code2 className="w-3.5 h-3.5" />, activeFormats.code)}
                      {descToolbarButton('Ask Mako to improve description', () => void runDescKai(), <img src="/brand/kai-logo.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />)}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMentionOpen((v) => !v)}
                          title="Mention someone"
                          className={`${toolbarBtn} font-bold text-[11px] leading-none`}
                        >
                          @
                        </button>
                        {mentionOpen && (
                          <div className="absolute left-0 top-full mt-1 z-30 w-56 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-1.5">
                            {members.length === 0 && (
                              <p className="px-2.5 py-2 text-[11px] text-slate-400">
                                No space members to mention.
                              </p>
                            )}
                            {members.map((m: any) => {
                              const uname =
                                m?.user?.username || m?.username || '';
                              if (!uname) return null;
                              return (
                                <button
                                  key={memberId(m) || uname}
                                  type="button"
                                  onClick={() => insertMention(m)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition"
                                >
                                  <span className="block text-[11px] font-bold text-slate-800 truncate">
                                    {memberName(m)}
                                  </span>
                                  <span className="block text-[11px] text-[#0C66E4] truncate">
                                    @{uname}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                    {/* ── Inline Kai (description): thinking pill / refine-ignore-apply ── */}
                    {descKai?.status === 'thinking' && (
                      <div className="px-2.5 pt-2">{kaiThinkingPill('Mako is improving your description…')}</div>
                    )}
                    {descKai?.status === 'error' && (
                      <div className="mx-2.5 mt-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-medium text-rose-700">
                        <span className="flex-1 truncate">{descKai.error}</span>
                        <button type="button" onClick={() => void runDescKai()} className="font-bold underline shrink-0">
                          Retry
                        </button>
                        <button type="button" onClick={ignoreDescKai} className="font-bold underline shrink-0">
                          Dismiss
                        </button>
                      </div>
                    )}
                    {descKai?.status === 'ready' && (
                      <div className="px-2.5 pt-2 space-y-2">
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE]">
                          <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
                          <span className="flex-1 text-[11px] font-bold text-[#4338CA]">Mako rewrote your description — review it below</span>
                          <button
                            type="button"
                            onClick={() => setDescKai((p) => (p ? { ...p, showRefine: !p.showRefine } : p))}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#4338CA] hover:bg-white/70 transition"
                          >
                            Refine
                          </button>
                          <button
                            type="button"
                            onClick={ignoreDescKai}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-white/70 transition"
                          >
                            Ignore
                          </button>
                          <button
                            type="button"
                            onClick={() => void applyDescKai()}
                            className="px-3 py-1 rounded-lg text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] transition"
                          >
                            Apply
                          </button>
                        </div>
                        {descKai.showRefine && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (descKai.refinePrompt.trim()) void runDescKai(descKai.refinePrompt);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              value={descKai.refinePrompt}
                              onChange={(e) => setDescKai((p) => (p ? { ...p, refinePrompt: e.target.value } : p))}
                              placeholder="Tell Mako how to refine it… (e.g. make it shorter)"
                              className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                            />
                            <button
                              type="submit"
                              disabled={!descKai.refinePrompt.trim()}
                              className="px-3 py-1.5 rounded-lg bg-[#0C66E4] text-white text-[11px] font-bold disabled:opacity-50 transition"
                            >
                              Regenerate
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                    <textarea
                      ref={descRef}
                      rows={6}
                      value={descDraft}
                      onChange={(e) => {
                        setDescDraft(e.target.value);
                        setDescDirty(true);
                      }}
                      onSelect={updateActiveFormats}
                      onKeyUp={updateActiveFormats}
                      onMouseUp={updateActiveFormats}
                      placeholder="Describe the work… (autosaves)"
                      className="w-full p-3 text-[11px] text-slate-800 leading-relaxed focus:outline-none resize-y min-h-[120px]"
                    />
                    <div className="flex items-center justify-end gap-2 px-2.5 py-2 border-t border-slate-100 bg-slate-50/60">
                      <button
                        type="button"
                        onClick={() => {
                          if (descTimer.current) clearTimeout(descTimer.current);
                          setDescDraft(task.description || '');
                          setDescDirty(false);
                          setDescSaving(false);
                          setEditingDesc(false);
                        }}
                        className="px-3.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-200/70 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveDescriptionNow}
                        className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] transition"
                      >
                        Save now
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-0.5 px-1 pb-1.5 flex-wrap">
                      {descToolbarButton('Bold', () => { enterDescEdit(); setTimeout(() => applyWrap('**', '**'), 50); }, <Bold className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Italic', () => { enterDescEdit(); setTimeout(() => applyWrap('*', '*'), 50); }, <Italic className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Link', handleInsertLink, <Link2 className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Bullet list', () => { enterDescEdit(); setTimeout(() => applyWrap('', '', '- '), 50); }, <List className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Numbered list', () => { enterDescEdit(); setTimeout(() => applyWrap('', '', '1. '), 50); }, <ListOrdered className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Code', () => { enterDescEdit(); setTimeout(() => applyWrap('`', '`'), 50); }, <Code2 className="w-3.5 h-3.5" />)}
                      {descToolbarButton('Ask Mako to improve description', () => void runDescKai(), <img src="/brand/kai-logo.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />)}
                    </div>
                    <div
                      onClick={enterDescEdit}
                      title={canEdit ? 'Click to edit description' : undefined}
                      className={`rounded-xl px-3 py-2.5 -mx-1 transition min-h-[44px] ${
                        canEdit ? 'cursor-text hover:bg-slate-50' : ''
                      }`}
                    >
                      {task.description ? (
                        <p className="text-[12px] text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {task.description}
                        </p>
                      ) : (
                        <p className="text-[12px] text-slate-400">Add a description…</p>
                      )}
                    </div>
                  </>
                )}
                </div>
              </div>
              )}

              {/* Acceptance criteria */}
              {showSection('details') && (
              <div className="w-full max-w-full space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Acceptance Criteria</span>
                    {criteria.length > 0 && (
                      <span className="text-slate-400 font-normal">
                        ({doneCriteria} of {criteria.length})
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2">
                    {criteria.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          {doneCriteria} / {criteria.length} complete
                        </span>
                        <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{
                              width: `${Math.round((doneCriteria / criteria.length) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                    {canEdit && !showAddCriterion && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCriterion(true);
                          setTimeout(() => criterionInputRef.current?.focus(), 50);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0C66E4] hover:bg-blue-50 border border-blue-200/80 rounded-lg transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add acceptance criterion</span>
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className={`border border-slate-200 rounded-xl p-3 space-y-2 bg-white w-full max-w-full ${canEdit && !showAddCriterion ? 'cursor-text' : ''}`}
                  title={canEdit && !showAddCriterion ? 'Click anywhere to add — Mako will suggest criteria' : undefined}
                  onClick={(e) => {
                    if (!canEdit || showAddCriterion) return;
                    if ((e.target as HTMLElement).closest('button, input, label, a, textarea')) return;
                    setShowAddCriterion(true);
                    setTimeout(() => criterionInputRef.current?.focus(), 50);
                  }}
                >
                  {criteria.length === 0 && !showAddCriterion && (
                    <p className="text-[11px] text-slate-400 italic px-1 py-1">
                      No acceptance criteria yet. Click anywhere here — Mako will draft some for you.
                    </p>
                  )}
                  {criteria.map((c, idx) => (
                    <div
                      key={c.id}
                      draggable={canEdit}
                      onDragStart={() => canEdit && setDragCriterionId(c.id)}
                      onDragEnd={() => setDragCriterionId(null)}
                      onDragOver={(e) => {
                        if (canEdit && dragCriterionId) e.preventDefault();
                      }}
                      onDrop={() => {
                        if (canEdit && dragCriterionId) {
                          reorderCriterion(dragCriterionId, c.id);
                          setDragCriterionId(null);
                        }
                      }}
                      className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition ${
                        dragCriterionId === c.id ? 'bg-blue-50 ring-1 ring-[#0C66E4]/30' : ''
                      }`}
                    >
                      {canEdit && (
                        <GripVertical className="w-3.5 h-3.5 text-slate-300 opacity-60 group-hover:opacity-100 cursor-grab active:cursor-grabbing shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={() => canEdit && toggleCriterion(c.id)}
                        disabled={!canEdit}
                        aria-label={c.done ? 'Reopen criterion' : 'Complete criterion'}
                        className={`w-4 h-4 rounded border flex items-center justify-center transition shrink-0 ${
                          c.done
                            ? 'bg-[#0C66E4] border-[#0C66E4] text-white'
                            : 'border-slate-300 hover:border-[#0C66E4] bg-white'
                        } ${canEdit ? '' : 'cursor-default'}`}
                      >
                        {c.done && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      {editingCriterionId === c.id ? (
                        <input
                          value={criterionDraft}
                          onChange={(e) => setCriterionDraft(e.target.value)}
                          onBlur={saveCriterionEdit}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveCriterionEdit();
                            if (e.key === 'Escape') setEditingCriterionId(null);
                          }}
                          autoFocus
                          maxLength={300}
                          className="flex-1 min-w-0 bg-white border border-[#0C66E4] rounded-lg px-2 py-1 text-[11px] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!canEdit) return;
                            setEditingCriterionId(c.id);
                            setCriterionDraft(c.text);
                          }}
                          title={canEdit ? 'Click to edit' : undefined}
                          className={`flex-1 min-w-0 text-left text-[12px] ${
                            c.done ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {c.text}
                        </button>
                      )}
                      {canEdit && (
                        <span className="hidden group-hover:inline-flex items-center shrink-0">
                          <button
                            type="button"
                            onClick={() => moveCriterion(c.id, -1)}
                            disabled={idx === 0}
                            aria-label="Move up"
                            className="p-1 rounded text-slate-300 hover:text-slate-600 disabled:opacity-30 transition"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCriterion(c.id, 1)}
                            disabled={idx === criteria.length - 1}
                            aria-label="Move down"
                            className="p-1 rounded text-slate-300 hover:text-slate-600 disabled:opacity-30 transition"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCriterion(c.id)}
                            aria-label="Remove criterion"
                            className="p-1 rounded text-slate-300 hover:text-rose-500 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                  {/* ── Inline Kai (criteria): thinking → View N suggestions → list ── */}
                  {critKai?.loading && kaiThinkingPill('Mako is drafting acceptance criteria…')}
                  {critKai && !critKai.loading && critKai.error && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-medium text-rose-700">
                      <span className="flex-1 truncate">{critKai.error}</span>
                      <button type="button" onClick={() => void runCritKai()} className="font-bold underline shrink-0">
                        Retry
                      </button>
                      <button type="button" onClick={() => setCritKai(null)} className="font-bold underline shrink-0">
                        Dismiss
                      </button>
                    </div>
                  )}
                  {critKai && !critKai.loading && !critKai.error && critKai.items.length > 0 && !critKai.expanded && (
                    <button
                      type="button"
                      onClick={() => setCritKai((p) => (p ? { ...p, expanded: true } : p))}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE] hover:shadow-[0_0_18px_rgba(99,102,241,0.35)] transition text-left"
                    >
                      <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
                      <span className="flex-1 text-[11px] font-bold text-[#4338CA]">Mako drafted {critKai.items.length} suggestions</span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9D4FE] text-[11px] font-bold text-[#4338CA]">
                        View {critKai.items.length} suggestion{critKai.items.length === 1 ? '' : 's'}
                      </span>
                    </button>
                  )}
                  {critKai && !critKai.loading && !critKai.error && critKai.expanded && (
                    <div className="rounded-xl border border-[#C9D4FE] dark:border-zinc-700 bg-[#F8FAFF] dark:bg-zinc-900 p-2.5 space-y-1">
                      {critKai.items.map((t, i) => (
                        <label key={i} className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition">
                          <input
                            type="checkbox"
                            checked={critKai.selected.includes(i)}
                            onChange={() =>
                              setCritKai((p) =>
                                p ? { ...p, selected: p.selected.includes(i) ? p.selected.filter((x) => x !== i) : [...p.selected, i] } : p
                              )
                            }
                            className="mt-0.5 rounded border-slate-300 accent-[#0C66E4] shrink-0"
                          />
                          <span className="text-[11px] text-slate-700 dark:text-zinc-200 leading-snug">{t}</span>
                        </label>
                      ))}
                      <div className="flex items-center justify-end gap-1.5 pt-1.5">
                        <button
                          type="button"
                          onClick={() => void runCritKai()}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#4338CA] dark:text-indigo-300 hover:bg-white dark:hover:bg-zinc-800 transition"
                        >
                          Refine
                        </button>
                        <button
                          type="button"
                          onClick={() => setCritKai(null)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 transition"
                        >
                          Ignore
                        </button>
                        <button
                          type="button"
                          onClick={applyCritKai}
                          disabled={critKai.selected.length === 0}
                          className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 transition"
                        >
                          Add{critKai.selected.length > 0 ? ` (${critKai.selected.length})` : ''}
                        </button>
                      </div>
                    </div>
                  )}
                  {showAddCriterion && (
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#0C66E4] bg-white transition">
                      <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        ref={criterionInputRef}
                        value={newCriterion}
                        onChange={(e) => setNewCriterion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (newCriterion.trim()) {
                              addCriterion();
                            }
                          } else if (e.key === 'Escape') {
                            setNewCriterion('');
                            setShowAddCriterion(false);
                          }
                        }}
                        onFocus={() => {
                          if (!canEdit || critKai || critKaiAuto.current) return;
                          critKaiAuto.current = true;
                          void runCritKai();
                        }}
                        placeholder="Add acceptance criterion (Enter to save & next, Esc to cancel)…"
                        maxLength={300}
                        className="flex-1 min-w-0 bg-transparent text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none"
                        autoFocus
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canEdit && !critKai && (
                          <button
                            type="button"
                            onClick={() => void runCritKai()}
                            title="Ask Mako for suggestions"
                            className="p-1.5 rounded-lg hover:bg-slate-100 transition shrink-0"
                          >
                            <img src="/brand/kai-logo.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNewCriterion('');
                            setShowAddCriterion(false);
                          }}
                          className="text-[11px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5"
                        >
                          Cancel
                        </button>
                        {newCriterion.trim() && (
                          <button
                            type="button"
                            onClick={() => addCriterion()}
                            className="px-2 py-0.5 rounded bg-[#0C66E4] text-white text-[11px] font-bold"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              )}

              {/* Subtasks */}
              {showSection('details') && projectId && (
                <div id={`subtasks-${taskId}`} className="w-full max-w-full space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
                      <ListTodo className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>Subtasks</span>
                      {subtasksLoaded && !subtasksError && (
                        <span className="text-slate-400 font-normal">({subtasks.length})</span>
                      )}
                    </h3>
                    <div className="flex items-center gap-2">
                      {subtasksLoaded && !subtasksError && subtasks.length > 0 && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                            {subtasks.filter((s) => s.status === 'done').length} / {subtasks.length} complete
                          </span>
                          <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all"
                              style={{
                                width: `${Math.round(
                                  (subtasks.filter((s) => s.status === 'done').length / subtasks.length) * 100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                      {canEdit && !addingSubtask && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingSubtask(true);
                            setTimeout(() => subtaskInputRef.current?.focus(), 50);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0C66E4] hover:bg-blue-50 border border-blue-200/80 rounded-lg transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add subtask</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    className={`border border-slate-200 rounded-xl p-3 bg-white w-full max-w-full space-y-2 ${canEdit && !addingSubtask ? 'cursor-text' : ''}`}
                    title={canEdit && !addingSubtask ? 'Click anywhere to add — Mako will suggest subtasks' : undefined}
                    onClick={(e) => {
                      if (!canEdit || addingSubtask) return;
                      if ((e.target as HTMLElement).closest('button, input, label, a, textarea, select')) return;
                      setAddingSubtask(true);
                      setTimeout(() => subtaskInputRef.current?.focus(), 50);
                    }}
                  >
                    {!subtasksLoaded && subtasksLoading ? (
                      <div className="space-y-2 animate-pulse p-1">
                        <div className="h-4 bg-slate-100 rounded w-3/4" />
                        <div className="h-4 bg-slate-100 rounded w-1/2" />
                      </div>
                    ) : subtasksError ? (
                      <div className="flex items-center justify-between p-3 bg-rose-50 border border-rose-200 rounded-xl text-[12px] text-rose-700">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="truncate">{subtasksError}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void fetchSubtasks()}
                          className="ml-3 px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 font-semibold text-[11px] transition shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {subtasks.length === 0 && !addingSubtask && (
                          <div className="py-2 text-center sm:text-left space-y-1">
                            <p className="text-[12px] font-medium text-slate-700">No subtasks yet</p>
                            <p className="text-[11px] text-slate-400">Break this work into smaller pieces to track granular progress. Click anywhere here — Mako will suggest some.</p>
                          </div>
                        )}
                        {subtasks.map((sub: any) => {
                          const sid = String(sub.id || sub._id);
                          const done = sub.status === 'done';
                          const aname = subtaskAssigneeName(sub);
                          return (
                            <div
                              key={sid}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 transition group"
                            >
                              <GripVertical className="w-3.5 h-3.5 text-slate-300 opacity-60 group-hover:opacity-100 shrink-0 cursor-grab" />
                              <button
                                type="button"
                                onClick={() => canEdit && void toggleSubtask(sub)}
                                disabled={!canEdit}
                                aria-label={done ? 'Reopen subtask' : 'Complete subtask'}
                                className={`w-4 h-4 rounded border flex items-center justify-center transition shrink-0 ${
                                  done
                                    ? 'bg-[#0C66E4] border-[#0C66E4] text-white'
                                    : 'border-slate-300 hover:border-[#0C66E4]'
                                } ${canEdit ? '' : 'cursor-default'}`}
                              >
                                {done && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenTask?.(sub)}
                                title="Open subtask"
                                className={`min-w-0 text-left text-[12px] font-medium truncate transition ${
                                  done ? 'line-through text-slate-400' : 'text-slate-800 hover:text-[#0C66E4]'
                                } ${aname ? 'flex-1' : 'flex-1'}`}
                              >
                                {sub.key && (
                                  <span className="font-mono text-[11px] font-bold text-[#0C66E4] mr-1.5 hover:underline">
                                    {sub.key}
                                  </span>
                                )}
                                {sub.title}
                              </button>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${STATUS_STYLES[sub.status] || STATUS_STYLES.todo}`}
                              >
                                {STATUS_LABELS[sub.status] || sub.status}
                              </span>
                              {aname && (
                                <span
                                  title={`Assigned to ${aname}`}
                                  className="inline-flex items-center gap-1.5 shrink-0"
                                >
                                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[9px] font-bold">
                                    {aname.slice(0, 1).toUpperCase()}
                                  </span>
                                  <span className="text-[12px] font-medium text-slate-600 hidden sm:block">
                                    {aname}
                                  </span>
                                </span>
                              )}
                              {sub.estimateHours ? (
                                <span className="text-[12px] font-medium text-slate-400 tabular-nums shrink-0">
                                  {sub.estimateHours}h
                                </span>
                              ) : null}
                              <div className="relative shrink-0" data-submenu>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSubMenuId((prev) => (prev === sid ? null : sid));
                                  }}
                                  aria-label="Subtask options"
                                  className="p-1 rounded text-slate-300 hover:text-slate-600 hover:bg-slate-100 transition opacity-0 group-hover:opacity-100"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                                {subMenuId === sid && (
                                  <div className="absolute right-0 top-full mt-1 z-30 w-40 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSubMenuId(null);
                                        onOpenTask?.(sub);
                                      }}
                                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition"
                                    >
                                      Open
                                    </button>
                                    {canManage && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          setSubMenuId(null);
                                          if (
                                            confirm(`Delete subtask “${sub.title || sub.key || ''}”?`)
                                          ) {
                                            await onDelete(sid).catch(() => {});
                                            setSubtasks((prev) =>
                                              prev.filter((s) => String(s.id || s._id) !== sid)
                                            );
                                          }
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-[11px] font-semibold text-rose-600 transition"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {/* ── Inline Kai (subtasks): thinking → View N suggestions → list ── */}
                        {subKai?.loading && kaiThinkingPill('Mako is breaking this work down…')}
                        {subKai && !subKai.loading && subKai.error && (
                          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-medium text-rose-700">
                            <span className="flex-1 truncate">{subKai.error}</span>
                            <button type="button" onClick={() => void runSubKai()} className="font-bold underline shrink-0">
                              Retry
                            </button>
                            <button type="button" onClick={() => setSubKai(null)} className="font-bold underline shrink-0">
                              Dismiss
                            </button>
                          </div>
                        )}
                        {subKai && !subKai.loading && !subKai.error && subKai.items.length > 0 && !subKai.expanded && (
                          <button
                            type="button"
                            onClick={() => setSubKai((p) => (p ? { ...p, expanded: true } : p))}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE] hover:shadow-[0_0_18px_rgba(99,102,241,0.35)] transition text-left"
                          >
                            <img src="/brand/kai-logo.png" alt="Mako" className="w-4 h-4 object-contain shrink-0" />
                            <span className="flex-1 text-[11px] font-bold text-[#4338CA]">Mako suggested {subKai.items.length} subtasks</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9D4FE] text-[11px] font-bold text-[#4338CA]">
                              View {subKai.items.length} suggestion{subKai.items.length === 1 ? '' : 's'}
                            </span>
                          </button>
                        )}
                        {subKai && !subKai.loading && !subKai.error && subKai.expanded && (
                          <div className="rounded-xl border border-[#C9D4FE] dark:border-zinc-700 bg-[#F8FAFF] dark:bg-zinc-900 p-2.5 space-y-1">
                            {subKai.items.map((s, i) => (
                              <label key={i} className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition">
                                <input
                                  type="checkbox"
                                  checked={subKai.selected.includes(i)}
                                  onChange={() =>
                                    setSubKai((p) =>
                                      p ? { ...p, selected: p.selected.includes(i) ? p.selected.filter((x) => x !== i) : [...p.selected, i] } : p
                                    )
                                  }
                                  className="mt-0.5 rounded border-slate-300 accent-[#0C66E4] shrink-0"
                                />
                                <span className="min-w-0">
                                  <span className="block text-[11px] font-bold text-slate-800 dark:text-zinc-100 leading-snug">{s.title}</span>
                                  {s.description && (
                                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">{s.description}</span>
                                  )}
                                </span>
                              </label>
                            ))}
                            <div className="flex items-center justify-end gap-1.5 pt-1.5">
                              <button
                                type="button"
                                onClick={() => void runSubKai()}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#4338CA] dark:text-indigo-300 hover:bg-white dark:hover:bg-zinc-800 transition"
                              >
                                Refine
                              </button>
                              <button
                                type="button"
                                onClick={() => setSubKai(null)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 transition"
                              >
                                Ignore
                              </button>
                              <button
                                type="button"
                                onClick={() => void applySubKai()}
                                disabled={subKai.selected.length === 0}
                                className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 transition"
                              >
                                Add{subKai.selected.length > 0 ? ` (${subKai.selected.length})` : ''}
                              </button>
                            </div>
                          </div>
                        )}
                        {addingSubtask && (
                          <form
                            onSubmit={handleAddSubtask}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#0C66E4] bg-white transition"
                          >
                            <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <input
                              ref={subtaskInputRef}
                              value={newSubtask}
                              onChange={(e) => setNewSubtask(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  setNewSubtask('');
                                  setAddingSubtask(false);
                                }
                              }}
                              onFocus={() => {
                                if (!canEdit || subKai || subKaiAuto.current) return;
                                subKaiAuto.current = true;
                                void runSubKai();
                              }}
                              placeholder="Subtask title… (Enter to save, Esc to cancel)"
                              disabled={addingSubtask}
                              className="flex-1 min-w-0 bg-transparent text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none py-1"
                              autoFocus
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              {canEdit && !subKai && (
                                <button
                                  type="button"
                                  onClick={() => void runSubKai()}
                                  title="Ask Mako for suggestions"
                                  className="p-1.5 rounded-lg hover:bg-slate-100 transition shrink-0"
                                >
                                  <img src="/brand/kai-logo.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setNewSubtask('');
                                  setAddingSubtask(false);
                                }}
                                className="text-[11px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5"
                              >
                                Cancel
                              </button>
                              {newSubtask.trim() && (
                                <button
                                  type="submit"
                                  disabled={addingSubtask}
                                  className="px-2 py-0.5 rounded bg-[#0C66E4] text-white text-[11px] font-bold"
                                >
                                  {addingSubtask ? 'Adding…' : 'Add'}
                                </button>
                              )}
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Linked work items — same 712px measure */}
              {showSection('details') && (
              <div ref={depsRef} className="border-t border-slate-100 pt-5 w-full max-w-full">
                <TaskDependencies
                  taskId={taskId}
                  workspaceId={workspaceId || undefined}
                  taskTitle={task.title}
                  taskDescription={task.description}
                  initialDependencies={initialDeps}
                  relationsReady={relationsReady}
                  onSelectTask={(depId) =>
                    fetch(`/api/v1/tasks/${depId}`)
                      .then((r) => (r.ok ? r.json() : null))
                      .then((j) => {
                        if (j?.data) onOpenTask?.(j.data);
                      })
                      .catch(() => {})
                  }
                />
              </div>
              )}

              {/* Files — same 712px measure */}
              {showSection('files') && (
              <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                <TaskAttachments taskId={taskId} initialAttachments={task.attachments} />
              </div>
              )}

              {/* Custom Fields — same 712px measure */}
              <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                <TaskCustomFieldsSection
                  taskId={taskId}
                  workspaceId={workspaceId}
                  projectId={projectId || undefined}
                  projectName={task.projectName || undefined}
                  canEdit={canEdit}
                  projectMembers={members}
                  onOpenManageFields={() => setShowCustomFieldsManager(true)}
                />
              </div>

              {/* Development — same 712px measure */}
              {showSection('development') && (
              <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                <TaskDevelopmentPanel
                  taskId={taskId}
                  taskKey={taskKey}
                  taskTitle={task.title}
                />
              </div>
              )}

              {/* Research items — reference URLs (YouTube, TikTok, Instagram, …) — same 712px measure */}
              {showSection('research') && (
              <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-primary" />
                    <span>Research items</span>
                    {(task.researchItems || []).length > 0 && (
                      <span className="text-slate-400 font-normal">({(task.researchItems || []).length})</span>
                    )}
                  </h3>
                  {canEdit && (
                    !addingResearch ? (
                      <button
                        type="button"
                        onClick={() => {
                          setResearchUrl('');
                          setResearchTitle('');
                          setResearchError(null);
                          setAddingResearch(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-blue-50 border border-blue-200/60 rounded-lg transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add link</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingResearch(false)}
                        className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition"
                      >
                        Cancel
                      </button>
                    )
                  )}
                </div>
                {addingResearch && canEdit ? (
                  <div className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                    <input
                      value={researchUrl}
                      onChange={(e) => setResearchUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void addResearchItem();
                      }}
                      placeholder="Paste a YouTube, TikTok, Instagram… link"
                      autoFocus
                      inputMode="url"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        value={researchTitle}
                        onChange={(e) => setResearchTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void addResearchItem();
                        }}
                        placeholder="Title (e.g. How to create an app)"
                        maxLength={200}
                        className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                      />
                      <button
                        type="button"
                        onClick={() => void addResearchItem()}
                        disabled={researchSaving || !researchUrl.trim()}
                        className="px-3.5 py-2 bg-[#0C66E4] hover:bg-[#0052CC] disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition shrink-0"
                      >
                        {researchSaving ? 'Saving…' : 'Add'}
                      </button>
                    </div>
                    {researchError && <p className="text-[11px] text-rose-600">{researchError}</p>}
                  </div>
                ) : (task.researchItems || []).length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic py-1">No research attached yet. Add videos or articles for reference.</p>
                ) : (
                  <div className="space-y-1.5">
                    {(task.researchItems || []).map((r: any) => {
                      const meta = detectResearchSource(r.url || '');
                      const Icon = meta.Icon;
                      return (
                        <div
                          key={r.id}
                          className="flex items-center gap-2.5 px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[11px]"
                        >
                          <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${meta.cls}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={r.url}
                              className="block font-bold text-slate-800 truncate hover:text-[#0C66E4] hover:underline transition"
                            >
                              {r.title}
                            </a>
                            <span className="block text-[11px] text-slate-400 truncate">
                              {hostnameOf(r.url || '')}
                            </span>
                          </div>
                          <a
                            href={r.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open link"
                            aria-label={`Open ${r.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0C66E4] hover:bg-white transition shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void removeResearchItem(r.id)}
                              title="Remove link"
                              aria-label={`Remove ${r.title}`}
                              className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-white transition shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {/* Roadmap context — same 712px measure */}
              {showSection('roadmap') && (
              <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                <h3 className="text-[11px] font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-primary" />
                  <span>Roadmap</span>
                  {roadmapLinks.length > 0 && (
                    <span className="text-slate-400 font-normal">({roadmapLinks.length})</span>
                  )}
                </h3>
                {roadmapLoading ? (
                  <p className="text-[11px] text-slate-400">Loading roadmap context…</p>
                ) : roadmapLinks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic py-1">
                    Not on any roadmap yet.
                    {task.milestoneId ? ' It has a milestone — roadmaps can pick it up.' : ''}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {roadmapLinks.map((l: any) => (
                      <button
                        key={l.itemId}
                        type="button"
                        onClick={onOpenRoadmap}
                        title="Open roadmaps"
                        className="w-full text-left px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl hover:border-slate-300 transition"
                      >
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {l.roadmapName}
                        </span>
                        <span className="block text-[11px] font-bold text-slate-800 truncate mt-0.5">
                          {l.itemTitle}
                        </span>
                        {l.milestoneTitle && (
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Milestone: {l.milestoneTitle}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              )}

              {/* Activity — same 712px measure */}
              {(contentTab === 'details' || contentTab === 'activity') && (
              <div ref={activityRef} className="border-t border-slate-100 pt-5 w-full max-w-full">
                <div className="flex items-center gap-1 mb-3 border-b border-slate-100">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActivityTab(t.id)}
                      className={`px-3 pb-2 text-[11px] font-bold transition relative ${
                        activityTab === t.id
                          ? 'text-[#0C66E4]'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {t.label}
                      {activityTab === t.id && (
                        <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#0C66E4] rounded-full" />
                      )}
                    </button>
                  ))}
                </div>
                {activityTab === 'all' && (
                  <div className="space-y-3">
                    {allFeed.length === 0 && (
                      <p className="text-[11px] text-slate-400 italic py-2">
                        Nothing yet — comments and history will appear here.
                      </p>
                    )}
                    {allFeed.map((item, i) =>
                      item.kind === 'comment' ? (
                        <div
                          key={`c-${item.data.id || item.data._id || i}`}
                          className="flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl text-[11px]"
                        >
                          <span className="w-6 h-6 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {(String(item.data.authorId?._id || item.data.authorId || '?')).slice(-2).toUpperCase()}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-slate-800 whitespace-pre-wrap break-words">
                              {String(item.data.body || '')}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              Comment · {fmtDateTime(item.data.createdAt)}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div
                          key={`h-${item.data.id || i}`}
                          className="flex items-start gap-2.5 py-1 text-[11px] text-slate-600"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                          <div className="flex-1 leading-relaxed">
                            {describeHistory(item.data)}
                            <span className="block text-[10px] text-slate-400">
                              {fmtDateTime(item.data.createdAt)}
                            </span>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
                {activityTab === 'comments' && (
                  <TaskComments
                    taskId={taskId}
                    currentUserId={currentUserId}
                    taskTitle={task.title}
                    taskDescription={task.description}
                    taskStatus={task.status}
                    initialComments={initialComments}
                    relationsReady={relationsReady}
                    bare
                    members={members}
                    projectId={projectId}
                    onCommentsLoaded={setAllComments}
                  />
                )}
                {activityTab === 'history' && (
                  <TaskHistoryList taskId={taskId} onLoaded={setAllHistory} />
                )}
                {activityTab === 'worklog' && (
                  <TaskWorkLog taskId={taskId} currentUserId={currentUserId} />
                )}
                {/* Keep All-tab data warm in the background */}
                {activityTab !== 'comments' && (
                  <div className="hidden">
                    <TaskComments
                      taskId={taskId}
                      currentUserId={currentUserId}
                      taskTitle={task.title}
                      taskDescription={task.description}
                      taskStatus={task.status}
                      initialComments={initialComments}
                      relationsReady={relationsReady}
                      bare
                      members={members}
                      projectId={projectId}
                      onCommentsLoaded={setAllComments}
                    />
                  </div>
                )}
                {activityTab !== 'history' && (
                  <div className="hidden">
                    <TaskHistoryList taskId={taskId} onLoaded={setAllHistory} />
                  </div>
                )}
              </div>
              )}
              {contentTab === 'comments' && (
                <div className="border-t border-slate-100 pt-5 w-full max-w-full">
                  <TaskComments
                    taskId={taskId}
                    currentUserId={currentUserId}
                    taskTitle={task.title}
                    taskDescription={task.description}
                    taskStatus={task.status}
                    initialComments={initialComments}
                    relationsReady={relationsReady}
                    members={members}
                    projectId={projectId}
                  />
                </div>
              )}
            </div>

            {/* ═══ RIGHT: details panel ═══ */}
            <aside className="border-t lg:border-t-0 lg:border-l border-slate-100 bg-white p-4 min-w-0 max-w-full overflow-x-hidden lg:sticky lg:top-0 lg:max-h-[calc(100dvh-61px)] lg:overflow-y-auto">
              <div className="space-y-1">
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    PINNED FIELDS
                  </h4>
                  <Pin className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <button
                  type="button"
                  onClick={() => setConfigureOpen((v) => !v)}
                  aria-expanded={configureOpen}
                  className="text-[11px] font-medium text-[#0C66E4] hover:underline transition"
                >
                  Configure
                </button>
              </div>
              {configureOpen && (
                <div className="border border-slate-200 rounded-xl p-2 space-y-0.5 mb-1 bg-white">
                  {PINNABLE_FIELDS.map((f) => {
                    const isPinned = pinned.includes(f.id);
                    const idx = pinned.indexOf(f.id);
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-50 text-[11px] font-medium text-slate-700"
                      >
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isPinned}
                            onChange={() => togglePin(f.id)}
                            className="rounded border-slate-300 accent-[#0C66E4]"
                          />
                          <span className="truncate">{f.label}</span>
                        </label>
                        {isPinned && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePinned(f.id, 'up')}
                              className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                              title="Move up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === pinned.length - 1}
                              onClick={() => movePinned(f.id, 'down')}
                              className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                              title="Move down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {pinned.length === 0 && !configureOpen ? (
                <p className="text-[11px] text-slate-400 italic">
                  Nothing pinned. Pin fields or open Configure.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {pinned.map((f) => {
                    const meta = PINNABLE_FIELDS.find((p) => p.id === f);
                    if (!meta) return null;
                    const Icon = FIELD_ICONS[f];
                    return (
                      <div key={f} className="flex items-center justify-between gap-3 py-[7px] min-h-[30px] min-w-0">
                        <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                          <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                          <span className="truncate leading-4">{meta.label}</span>
                        </div>
                        <div className="flex-1 min-w-0 max-w-full flex items-center overflow-hidden">
                          {renderPinnedFieldControl(f)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="my-3 border-t border-slate-100" />
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 pb-1">
                DETAILS
              </h4>
              {findFieldOpen && (
                <div className="relative mb-1">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={fieldFilter}
                    onChange={(e) => setFieldFilter(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setFieldFilter('');
                        setFindFieldOpen(false);
                      }
                    }}
                    placeholder="Find a field…"
                    autoFocus
                    className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-7 py-1.5 text-[11px] focus:outline-none focus:border-[#0C66E4]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setFieldFilter('');
                      setFindFieldOpen(false);
                    }}
                    aria-label="Clear field filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {!pinned.includes('assignee') &&
                detailRow(
                  'assignee',
                  'Assignee',
                  <div className="relative w-full" data-details-assignee>
                    <button
                      type="button"
                      onClick={(e) => toggleAssigneeMenu('main', e.currentTarget, assigneeOpen)}
                      disabled={!canEdit}
                      className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                        canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                          {assignee && memberAvatar(assignee) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={memberAvatar(assignee)} alt="" className="w-full h-full object-cover" />
                          ) : assignee ? (
                            memberName(assignee).slice(0, 1).toUpperCase()
                          ) : (
                            <User className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </span>
                        <span className={`text-[12px] font-medium truncate ${!assignee ? 'text-slate-400' : 'text-slate-800'}`}>
                          {assignee ? memberName(assignee) : 'Unassigned'}
                        </span>
                      </div>
                      {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
                    </button>
                    {assigneeOpen && canEdit && renderAssigneeMenu(closeAssigneeMenu)}
                    {!assignee && currentUserId && !assigneeOpen && canEdit && (
                      <button
                        type="button"
                        onClick={() => void saveField({ assigneeIds: [currentUserId] })}
                        className="block mt-0.5 ml-8 text-[11px] font-semibold text-[#0C66E4] hover:underline"
                      >
                        Assign to me
                      </button>
                    )}
                  </div>
                )}

              {!pinned.includes('priority') &&
                detailRow(
                  'priority',
                  'Priority',
                  <div className="relative w-full">
                    <div
                      className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                        canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PriorityIcon priority={task.priority} />
                        <span className="text-[12px] font-medium text-slate-800 capitalize">
                          {PRIORITY_OPTIONS.find((p) => p.id === (task.priority || 'medium'))?.label || 'Medium'}
                        </span>
                      </div>
                      {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
                    </div>
                    {canEdit && (
                      <select
                        value={task.priority === 'no_priority' ? 'none' : task.priority || 'medium'}
                        onChange={(e) => void saveField({ priority: e.target.value })}
                        aria-label="Change priority"
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      >
                        {PRIORITY_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

              {/* Parent */}
              <div id="sidebar-field-parent" className="group/row flex items-center justify-between gap-3 py-[7px] min-h-[30px]" style={hideRow('Parent')}>
                <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                  <GitFork className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="truncate leading-4">Parent</span>
                </div>
                <div className="flex-1 min-w-0">
                  {changingParent ? (
                    <div className="space-y-1.5">
                      <input
                        value={parentSearch}
                        onChange={(e) => setParentSearch(e.target.value)}
                        placeholder="Search work items…"
                        autoFocus
                        disabled={!canEdit}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                      />
                      {parentSearching && (
                        <p className="text-[11px] text-slate-400">Searching…</p>
                      )}
                      {!parentSearching && parentSearch.trim().length >= 2 && parentResults.length === 0 && (
                        <p className="text-[11px] text-slate-400">No matching work items.</p>
                      )}
                      {parentResults.map((it: any) => (
                        <button
                          key={String(it.id || it._id)}
                          type="button"
                          onClick={() => void changeParent(String(it.id || it._id))}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 transition"
                        >
                          <span className="block text-[11px] font-bold text-slate-800 truncate">
                            {it.key && (
                              <span className="font-mono text-[10px] text-[#0C66E4] mr-1">
                                {it.key}
                              </span>
                            )}
                            {it.title}
                          </span>
                          {it.subtitle && (
                            <span className="block text-[10px] text-slate-400 truncate">
                              {it.subtitle}
                            </span>
                          )}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setChangingParent(false);
                          setParentSearch('');
                          setParentResults([]);
                        }}
                        className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : parentTask ? (
                    <div className="flex items-center justify-between w-full gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <GitFork className="w-4 h-4 text-slate-400 shrink-0" />
                        <button
                          type="button"
                          onClick={() => parentTask && onOpenTask?.(parentTask)}
                          title="Open parent"
                          className="text-left text-[12px] font-medium text-slate-800 hover:text-[#0C66E4] truncate transition"
                        >
                          {parentTask.key && (
                            <span className="font-mono text-[11px] text-[#0C66E4] mr-1">
                              {parentTask.key}
                            </span>
                          )}
                          {parentTask.title || 'Parent'}
                        </button>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() => void changeParent(null)}
                            title="Remove parent"
                            aria-label="Remove parent"
                            className="p-1 rounded text-slate-300 hover:text-rose-500 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setChangingParent(true)}
                            title="Change parent"
                            className="p-0.5 text-slate-400 hover:text-slate-700 transition"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => canEdit && setChangingParent(true)}
                      disabled={!canEdit}
                      className={`w-full flex items-center justify-between text-left py-0.5 transition ${
                        canEdit ? 'hover:bg-slate-50 rounded-lg cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GitFork className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="text-[12px] font-medium text-slate-400">None</span>
                      </div>
                      {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto" />}
                    </button>
                  )}
                </div>
                <div className="w-6 shrink-0" />
              </div>

              {!pinned.includes('labels') &&
                detailRow(
                  'labels',
                  'Labels',
                  <div className="w-full">
                    <div className="flex items-center justify-between w-full">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                        <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                        {taskLabelIds.length === 0 ? (
                          <span className="text-[12px] font-medium text-slate-400">None</span>
                        ) : (
                          taskLabelIds.map((id) => {
                            const l = labelById.get(id);
                            return (
                              <span
                                key={id}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#E9F2FF] text-[#0C66E4]"
                              >
                                {l?.name || id.slice(-6)}
                              </span>
                            );
                          })
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setLabelsOpen((v) => !v)}
                            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-[11px] font-semibold transition"
                            aria-label="Add label"
                          >
                            +
                          </button>
                        )}
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setLabelsOpen((v) => !v)}
                          className="p-0.5 text-slate-400 hover:text-slate-700 transition shrink-0 ml-auto"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {labelsOpen && canEdit && renderLabelsDropdown()}
                  </div>,
                  Tag
                )}

              {/* Start date */}
              <div id="sidebar-field-startDate" className="group/row flex items-center justify-between gap-3 py-[7px] min-h-[30px]" style={hideRow('Start date')}>
                <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                  <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="truncate leading-4">Start date</span>
                </div>
                <div className="flex-1 min-w-0">
                  <DateField
                    value={task.startDate}
                    canEdit={canEdit}
                    onSave={(iso) => void saveField({ startDate: iso })}
                    showChevron={false}
                    max={task.dueDate ? toDateInputValue(task.dueDate) : undefined}
                  />
                </div>
                <div className="w-6 shrink-0" />
              </div>

              {!pinned.includes('dueDate') &&
                detailRow(
                  'dueDate',
                  'Due date',
                  <DateField
                    value={task.dueDate}
                    canEdit={canEdit}
                    onSave={(iso) => void saveField({ dueDate: iso })}
                    showChevron={false}
                    min={task.startDate ? toDateInputValue(task.startDate) : undefined}
                  />
                )}

              {!pinned.includes('reporter') &&
                detailRow(
                  'reporter',
                  'Reporter',
                  (() => {
                    const avatar = reporter ? memberAvatar(reporter) : '';
                    const name = reporter
                      ? memberName(reporter)
                      : reporterId || currentUserName || 'Mohammed Fareed';
                    return (
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                          {avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={avatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            name.slice(0, 1).toUpperCase()
                          )}
                        </span>
                        <span className="text-[12px] font-medium text-slate-800 truncate">
                          {name}
                        </span>
                      </div>
                    );
                  })()
                )}

              {!pinned.includes('estimate') &&
                detailRow(
                  'estimate',
                  'Estimate',
                  renderEstimateControl(),
                  Clock
                )}

              {projectId && (
                <div id="sidebar-field-milestone" className="group/row flex items-center justify-between gap-3 py-[7px] min-h-[30px]" style={hideRow('Milestone')}>
                  <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                    <Trophy className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate leading-4">Milestone</span>
                  </div>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2 relative">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Disc className="w-4 h-4 text-slate-400 shrink-0" />
                      {canEdit ? (
                        <select
                          value={task.milestoneId ? String(task.milestoneId) : ''}
                          onChange={(e) =>
                            void saveField({ milestoneId: e.target.value || null })
                          }
                          className={`w-full bg-transparent text-[12px] focus:outline-none cursor-pointer truncate appearance-none pr-5 ${
                            task.milestoneId ? 'text-slate-800 font-medium' : 'text-slate-400 font-medium'
                          }`}
                        >
                          <option value="" className="text-slate-400 font-medium">None</option>
                          {milestones.map((m: any) => (
                            <option key={m.id || m._id} value={m.id || m._id} className="text-slate-800 font-medium">
                              {m.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-[12px] truncate ${task.milestoneId ? 'text-slate-800 font-medium' : 'text-slate-400 font-medium'}`}>
                          {milestones.find((m: any) => String(m.id || m._id) === String(task.milestoneId))?.title || 'None'}
                        </span>
                      )}
                    </div>
                    {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto pointer-events-none" />}
                  </div>
                  <div className="w-6 shrink-0" />
                </div>
              )}
              {projectId && (
                <div id="sidebar-field-team" className="group/row flex items-center justify-between gap-3 py-[7px] min-h-[30px]" style={hideRow('Team')}>
                  <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                    <Users2 className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate leading-4">Team</span>
                  </div>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2 relative">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {canEdit ? (
                        <select
                          value={task.teamId ? String(task.teamId) : ''}
                          onChange={(e) =>
                            void saveField({ teamId: e.target.value || null })
                          }
                          className={`w-full bg-transparent text-[12px] focus:outline-none cursor-pointer truncate appearance-none pr-5 ${
                            task.teamId ? 'text-slate-800 font-medium' : 'text-slate-400 font-medium'
                          }`}
                        >
                          <option value="" className="text-slate-400 font-medium">None</option>
                          {spaceTeams.map((t: any) => (
                            <option key={t.id || t._id} value={t.id || t._id} className="text-slate-800 font-medium">
                              {t.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-[12px] truncate ${task.teamId ? 'text-slate-800 font-medium' : 'text-slate-400 font-medium'}`}>
                          {spaceTeams.find((t: any) => String(t.id || t._id) === String(task.teamId))?.name || 'None'}
                        </span>
                      )}
                    </div>
                    {canEdit && <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-auto pointer-events-none" />}
                  </div>
                  <div className="w-6 shrink-0" />
                </div>
              )}
              </div>

              {/* ── Share & Permissions ── */}
              <div className="my-4 border-t border-slate-100" />
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 pb-1">
                SHARE &amp; PERMISSIONS
              </h4>
              {projectId && (
                <div className="py-[7px]">
                  <div className="flex items-center justify-between gap-3 min-h-[30px]">
                    <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                      <Globe className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="truncate leading-4">Visibility</span>
                    </div>
                    <div className="flex-1 min-w-0 flex items-center gap-2">
                      <span className="text-[12px] font-medium text-slate-800 capitalize">
                        {projectVisibility || 'Public'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVisibilityOpen((v) => !v)}
                      aria-expanded={visibilityOpen}
                      className="ml-2 text-[11px] font-medium text-[#0C66E4] hover:underline shrink-0"
                    >
                      Manage
                    </button>
                  </div>
                  {visibilityOpen && (
                    <div className="mt-2 border border-slate-200 rounded-xl p-2 space-y-1 bg-white shadow-sm">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Visibility Settings
                      </p>
                      {[
                        { id: 'private', label: 'Private', desc: 'Only invited project members' },
                        { id: 'workspace', label: 'Workspace', desc: 'Anyone in this workspace' },
                        { id: 'public', label: 'Public', desc: 'Anyone with the link' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={savingVisibility || !canManage}
                          onClick={async () => {
                            await saveVisibility(opt.id);
                            setVisibilityOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] transition flex items-center justify-between ${
                            (projectVisibility || 'public').toLowerCase() === opt.id
                              ? 'bg-blue-50 text-[#0C66E4] font-bold'
                              : 'hover:bg-slate-50 text-slate-700 font-medium'
                          }`}
                        >
                          <div>
                            <span className="block">{opt.label}</span>
                            <span className="block text-[10px] text-slate-400 font-normal">{opt.desc}</span>
                          </div>
                          {(projectVisibility || 'public').toLowerCase() === opt.id && (
                            <Check className="w-3.5 h-3.5 text-[#0C66E4]" />
                          )}
                        </button>
                      ))}
                      {onShare && (
                        <div className="pt-1.5 mt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setVisibilityOpen(false);
                              onShare(task);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#0C66E4] hover:bg-blue-50 transition flex items-center gap-1.5"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Invite people & permissions…</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              <div className="py-[7px]">
                <div
                  className="flex items-center justify-between gap-3 min-h-[30px] cursor-pointer"
                  onClick={() => {
                    setWatchersOpen((v) => !v);
                    if (!watchersOpen) void refreshWatchers();
                  }}
                >
                  <div className="w-[96px] shrink-0 flex items-center gap-2 h-[22px] text-[12px] font-medium text-slate-600 overflow-hidden">
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate leading-4">Watchers</span>
                  </div>
                  <div className="flex-1 min-w-0 flex items-center gap-2">
                    <CircleUser className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-[12px] font-medium text-slate-800 tabular-nums">
                      {watchCount} member{watchCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setWatchersOpen((v) => !v);
                      if (!watchersOpen) void refreshWatchers();
                    }}
                    aria-expanded={watchersOpen}
                    className="ml-2 text-[11px] font-medium text-[#0C66E4] hover:underline shrink-0"
                  >
                    Manage
                  </button>
                </div>
                {watchersOpen && (
                  <div className="mt-2 border border-slate-200 rounded-xl p-2 space-y-1 max-h-56 overflow-y-auto bg-white shadow-sm">
                    {watchers.length === 0 && (
                      <p className="px-2 py-1.5 text-[11px] text-slate-400 italic">
                        No watchers yet.
                      </p>
                    )}
                    {watchers.map((w: any) => {
                      const mine = String(w.userId) === String(currentUserId);
                      return (
                        <div
                          key={String(w.userId)}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50"
                        >
                          <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[9px] font-bold overflow-hidden shrink-0">
                            {w.avatarUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={w.avatarUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              (w.name || '?').slice(0, 1).toUpperCase()
                            )}
                          </span>
                          <span className="flex-1 min-w-0 text-[11px] font-semibold text-slate-700 truncate">
                            {w.name}
                            {mine && <span className="text-slate-400 font-normal"> (you)</span>}
                          </span>
                          {(canManage || mine) && !mine ? (
                            <button
                              type="button"
                              onClick={() => void removeWatcher(String(w.userId))}
                              title="Remove watcher"
                              aria-label={`Remove ${w.name} from watchers`}
                              className="p-1 rounded text-slate-300 hover:text-rose-500 transition shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          ) : mine ? (
                            <button
                              type="button"
                              onClick={() => void toggleWatch()}
                              title="Stop watching"
                              className="text-[11px] font-bold text-slate-400 hover:text-rose-500 transition shrink-0"
                            >
                              Leave
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                    {canEdit && members.some((m) => !watchers.some((w: any) => String(w.userId) === String(memberId(m)))) && (
                      <div className="pt-2 mt-1 border-t border-slate-100">
                        <select
                          aria-label="Add watcher"
                          defaultValue=""
                          onChange={async (e) => {
                            const val = e.target.value;
                            if (!val) return;
                            try {
                              const res = await fetch(`/api/v1/tasks/${taskId}/watchers`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ userId: val }),
                              });
                              if (res.ok) await refreshWatchers();
                            } catch {}
                            e.target.value = '';
                          }}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-[#0C66E4]"
                        >
                          <option value="" disabled>+ Add watcher…</option>
                          {members
                            .filter((m) => !watchers.some((w: any) => String(w.userId) === String(memberId(m))))
                            .map((m) => (
                              <option key={memberId(m)} value={memberId(m)}>
                                {memberName(m)}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ── AI Assistant ── */}
              <div ref={aiCardRef} className="mt-4">
                <div className="border border-[#E0E7FF] dark:border-zinc-800 bg-gradient-to-b from-[#F7F9FF] via-[#F5F3FF] to-[#FAF8FF] dark:from-[#1C1B3D] dark:via-[#16162E] dark:to-[#101828] rounded-xl p-3.5 shadow-[0_4px_20px_rgba(12,102,228,0.04)] min-w-0 overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src="/brand/kai-logo.png" alt="Mako" width={18} height={18} className="shrink-0 w-[18px] h-[18px] object-contain" />
                      <h4 className="text-[13px] font-bold text-slate-900 truncate">
                        Ask Mako
                      </h4>
                      <span className="px-2 py-0.5 rounded-md bg-[#EDEFFE] text-[#5243AA] text-[10px] font-semibold">
                        Beta
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAiCollapsed((v) => !v)}
                      aria-expanded={!aiCollapsed}
                      aria-label={aiCollapsed ? 'Expand AI assistant' : 'Collapse AI assistant'}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/60 transition shrink-0"
                    >
                      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${aiCollapsed ? '-rotate-90' : ''}`} />
                    </button>
                  </div>
                  {!aiCollapsed && (
                    <>
                      <p className="mt-2 mb-2.5 text-[11px] text-slate-500 leading-snug">
                        Need help with this task? Ask AI to:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAi('criteria')}
                          disabled={aiAsking}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap transition disabled:opacity-50"
                        >
                          <CheckSquare className="w-3.5 h-3.5 text-[#0C66E4]" />
                          <span>Draft acceptance criteria</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAi('subtasks')}
                          disabled={aiAsking}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap transition disabled:opacity-50"
                        >
                          <GitFork className="w-3.5 h-3.5 text-purple-600" />
                          <span>Suggest subtasks</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void askAi('Please summarize this work item, its current status, goals, and latest updates.')}
                          disabled={aiAsking}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap transition disabled:opacity-50"
                        >
                          <FileText className="w-3.5 h-3.5 text-blue-600" />
                          <span>Summarize</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAi('improve')}
                          disabled={aiAsking}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap transition disabled:opacity-50"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-500" />
                          <span>Improve description</span>
                        </button>
                      </div>
                      {aiChat.length > 0 && (
                        <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
                          {aiChat.map((m, i) => (
                            <div key={i} className="bg-white border border-slate-100 rounded-xl p-2.5 shadow-xs">
                              <p className="text-[11px] font-bold text-slate-800">{m.q}</p>
                              {m.a ? (
                                <>
                                  <p className="mt-1 text-[11px] text-slate-600 whitespace-pre-wrap leading-relaxed">
                                    {m.a}
                                  </p>
                                  {(m.citations || []).length > 0 && (
                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                      {(m.citations || []).map((c, j) => (
                                        <button
                                          key={j}
                                          type="button"
                                          onClick={() => void openCitation(c)}
                                          title={`Open ${c.label}`}
                                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-[#0C66E4] text-[10px] font-bold transition"
                                        >
                                          {c.key && (
                                            <span className="font-mono">{c.key}</span>
                                          )}
                                          <span className="max-w-[140px] truncate">{c.label}</span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : m.error ? (
                                <p className="mt-1 text-[11px] text-rose-600">
                                  {m.error}{' '}
                                  <button
                                    type="button"
                                    onClick={() => void askAi(m.q)}
                                    className="font-bold underline"
                                  >
                                    Try again
                                  </button>
                                </p>
                              ) : (
                                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                                  <Loader2 className="w-3 h-3 animate-spin" /> Thinking…
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (aiQ.trim()) {
                            void askAi(aiQ);
                            setAiQ('');
                          }
                        }}
                        className="mt-3 relative flex items-center bg-white border border-slate-200 rounded-xl p-1 pl-3.5 shadow-xs"
                      >
                        <input
                          value={aiQ}
                          onChange={(e) => setAiQ(e.target.value)}
                          placeholder="Ask anything about this task..."
                          disabled={aiAsking}
                          className="w-full bg-transparent text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none pr-10 py-1.5 disabled:opacity-60"
                        />
                        <button
                          type="submit"
                          disabled={!aiQ.trim() || aiAsking}
                          aria-label="Ask AI"
                          className="w-8 h-8 rounded-lg bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-40 text-white flex items-center justify-center transition shrink-0"
                        >
                          {aiAsking ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                          )}
                        </button>
                      </form>
                      <p className="mt-2 text-[10px] text-slate-400 leading-snug">
                        AI can make mistakes. Always review suggestions.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </aside>

            {/* ═══ RIGHT RAIL: activity + mentions ═══ */}
            {railOpen && (
              <aside className="border-t min-[1200px]:border-t-0 min-[1200px]:border-l border-slate-100 bg-white min-w-0 flex flex-col min-[1200px]:sticky min-[1200px]:top-0 min-[1200px]:max-h-[calc(100dvh-61px)] min-[1200px]:overflow-y-auto min-[1200px]:rounded-l-2xl min-[1200px]:shadow-[-12px_0_32px_rgba(16,24,40,0.10)] min-[1200px]:relative min-[1200px]:z-10">
                <div className="flex items-center gap-4 px-4 pt-4 pb-0 border-b border-slate-100 sticky top-0 bg-white z-10">
                  {(
                    [
                      { id: 'activity', label: 'Activity', icon: Activity },
                      { id: 'mentions', label: 'Mentions', icon: AtSign },
                    ] as const
                  ).map((t) => {
                    const TabIcon = t.icon;
                    return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setRailTab(t.id)}
                      className={`pb-2 text-[11px] font-bold transition relative inline-flex items-center gap-1.5 ${
                        railTab === t.id
                          ? 'text-[#0C66E4]'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <TabIcon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                      {railTab === t.id && (
                        <span className="absolute bottom-0 left-1 right-1 h-0.5 bg-[#0C66E4] rounded-full" />
                      )}
                    </button>
                    );
                  })}
                </div>
                <div className="p-4 space-y-4">
                  {railTab === 'activity' ? (
                    allFeed.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">No activity yet.</p>
                    ) : (
                      allFeed.map((item, i) => {
                        const isComment = item.kind === 'comment';
                        const authorId = String(
                          isComment
                            ? item.data.authorId?._id || item.data.authorId || ''
                            : item.data.actor?.id || ''
                        );
                        const name = isComment
                          ? authorId === String(currentUserId)
                            ? currentUserName
                            : 'Team Member'
                          : item.data.actor?.name || 'Someone';
                        return (
                          <div key={`${item.kind}-${i}`} className="flex gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                              {(isComment ? item.data.authorAvatar : item.data.actor?.avatarUrl) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={
                                    isComment
                                      ? item.data.authorAvatar
                                      : item.data.actor?.avatarUrl
                                  }
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (name || '?').slice(0, 1).toUpperCase()
                              )}
                            </span>
                            <div className="flex-1 min-w-0 text-[12px]">
                              <p className="font-bold text-slate-800">{name}</p>
                              {isComment ? (
                                <>
                                  <p className="text-slate-500">added a comment</p>
                                  <p className="mt-1 text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words">
                                    “{String(item.data.body || '').slice(0, 220)}”
                                  </p>
                                </>
                              ) : item.data.action === 'STATUS_CHANGED' ? (
                                <div className="text-slate-500 leading-relaxed">
                                  <span>
                                    {(item.data.actor?.name || 'Someone') + ' changed status'}
                                  </span>
                                  <span className="mt-1 flex items-center gap-1.5">
                                    <span
                                      className={`px-1.5 py-px rounded text-[10px] font-bold ${STATUS_STYLES[item.data.oldValue?.toLowerCase?.().replace(/ /g, '_')] || 'bg-slate-100 text-slate-500'}`}
                                    >
                                      {item.data.oldValue || '—'}
                                    </span>
                                    <span className="text-slate-300">→</span>
                                    <span
                                      className={`px-1.5 py-px rounded text-[10px] font-bold ${STATUS_STYLES[item.data.newValue?.toLowerCase?.().replace(/ /g, '_')] || 'bg-blue-50 text-blue-600'}`}
                                    >
                                      {item.data.newValue || '—'}
                                    </span>
                                  </span>
                                </div>
                              ) : (
                                <div className="text-slate-500 leading-relaxed">
                                  {describeHistory(item.data)}
                                  {item.data.action === 'FILE_ATTACHED' && item.data.newValue && (
                                    <span className="mt-1 flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700">
                                      📎 {item.data.newValue}
                                    </span>
                                  )}
                                </div>
                              )}
                              <p className="mt-0.5 text-[10px] text-slate-400">
                                {relTime(+new Date(item.data.createdAt || 0), Date.now()) || ''}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )
                  ) : (() => {
                    const uname = String((user as any)?.username || '').toLowerCase();
                    const mentions = allComments.filter((c: any) =>
                      uname
                        ? String(c.body || '').toLowerCase().includes(`@${uname}`)
                        : false
                    );
                    if (!uname) {
                      return (
                        <p className="text-[11px] text-slate-400 italic">
                          Sign in with a username to see mentions.
                        </p>
                      );
                    }
                    return mentions.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">No mentions yet.</p>
                    ) : (
                      mentions.map((c: any, i: number) => (
                        <div key={String(c.id || c._id || i)} className="flex gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-blue-100 text-[#0C66E4] flex items-center justify-center text-[10px] font-bold shrink-0">
                            @
                          </span>
                          <div className="flex-1 min-w-0 text-[11px]">
                            <p className="text-slate-500">
                              You were mentioned in a comment
                            </p>
                            <p className="mt-1 text-slate-700 bg-blue-50/60 border border-blue-100 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words">
                              {String(c.body || '').slice(0, 220)}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {relTime(+new Date(c.createdAt || 0), Date.now()) || ''}
                            </p>
                          </div>
                        </div>
                      ))
                    );
                  })()}
                </div>
              </aside>
            )}
          </div>
        </div>
      </div>

      {/* ── Move dialog ── */}
      {moveOpen && (
        <div className="absolute inset-0 z-10 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-2xl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
            <h3 className="text-[13px] font-extrabold text-slate-900">Move work item</h3>
            <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
              Moving carries subtasks along. Space-scoped labels and milestone are cleared
              unless you re-set them afterwards.
            </p>
            <label className="block mt-3 text-[11px] font-semibold text-slate-700">
              Destination space
              <select
                value={moveProjectId}
                onChange={(e) => setMoveProjectId(e.target.value)}
                className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-[13px] focus:outline-none focus:border-[#0C66E4] bg-white"
              >
                <option value="">Select a space…</option>
                {projects
                  .filter((p: any) => String(p.id || p._id) !== String(projectId))
                  .map((p: any) => (
                    <option key={String(p.id || p._id)} value={String(p.id || p._id)}>
                      {p.key ? `${p.key} · ` : ''}{p.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveOpen(false)}
                className="px-4 py-2 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!moveProjectId}
                onClick={async () => {
                  setMoveOpen(false);
                  const ok = await saveField({ projectId: moveProjectId });
                  if (ok) fetchScope();
                }}
                className="px-4 py-2 rounded-xl text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-40 transition"
              >
                Move
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Clone dialog ── */}
      {cloneOpen && (
        <div className="absolute inset-0 z-10 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-2xl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
            <h3 className="text-[13px] font-extrabold text-slate-900">Duplicate work item</h3>
            <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
              The copy gets a brand-new key. Choose what to carry over:
            </p>
            <div className="mt-3 space-y-1.5">
              {(
                [
                  { id: 'includeDescription', label: 'Description' },
                  { id: 'includeLabels', label: 'Labels' },
                  { id: 'includeAssignees', label: 'Assignee' },
                  { id: 'includeSubtasks', label: 'Subtasks' },
                  { id: 'includeDependencies', label: 'Dependencies' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 cursor-pointer text-[11px] font-semibold text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={cloneOpts[opt.id]}
                    onChange={() =>
                      setCloneOpts((prev) => ({ ...prev, [opt.id]: !prev[opt.id] }))
                    }
                    className="rounded border-slate-300 accent-[#0C66E4]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloneOpen(false)}
                className="px-4 py-2 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cloning}
                onClick={async () => {
                  setCloning(true);
                  try {
                    let copy = null;
                    if (onDuplicate) {
                      copy = await onDuplicate(taskId, { ...cloneOpts });
                    } else if (projectId) {
                      const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          title: `${task.title || 'Untitled'} (Copy)`,
                          description: cloneOpts.includeDescription ? task.description : '',
                          priority: task.priority,
                          assigneeIds: cloneOpts.includeAssignees ? task.assigneeIds : [],
                          labelIds: cloneOpts.includeLabels ? task.labelIds : [],
                        }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (res.ok && json.data) copy = json.data;
                    }
                    setCloneOpen(false);
                    if (copy) onOpenTask?.(copy);
                  } finally {
                    setCloning(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-[11px] font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 transition"
              >
                {cloning ? 'Duplicating…' : 'Duplicate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirmation ── */}
      {deleteOpen && (
        <div className="absolute inset-0 z-10 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-2xl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
            <h3 className="text-[13px] font-extrabold text-slate-900">Delete work item?</h3>
            <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
              This will permanently remove <span className="font-mono font-bold">{taskKey}</span>
              {task.title ? ` — “${task.title}”` : ''}, including its comments, files and links.
              This cannot be undone. Prefer <span className="font-semibold">Archive</span> to hide
              it without deleting.
            </p>
            <label className="block mt-3 text-[11px] font-semibold text-slate-700">
              Type <span className="font-mono font-bold">{taskKey}</span> to confirm
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={taskKey}
                autoFocus
                className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-[13px] font-mono focus:outline-none focus:border-rose-500"
              />
            </label>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="px-4 py-2 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirm.trim() !== taskKey}
                onClick={() => {
                  setDeleteOpen(false);
                  void onDelete(taskId).catch(() => {});
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 transition"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Custom Fields Manager Modal ── */}
      {showCustomFieldsManager && (
        <CustomFieldsManagerModal
          open={showCustomFieldsManager}
          workspaceId={workspaceId}
          projectId={projectId || undefined}
          projectName={task.projectName || undefined}
          onClose={() => setShowCustomFieldsManager(false)}
        />
      )}
    </div>
  );
}
