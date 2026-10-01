'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  Calendar,
  User,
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
  Video,
  GitBranch,
  Pencil,
  FolderInput,
} from 'lucide-react';
import { TASK_STATUSES_CANONICAL } from '@klyro/types';
import { useAuth } from '@/lib/auth-context';
import { TaskComments } from './TaskComments';
import { TaskAttachments } from './TaskAttachments';
import { TaskDependencies } from './TaskDependencies';
import { TaskDevelopmentPanel } from './TaskDevelopmentPanel';
import { TaskHistoryList, describeHistory, type HistoryEntry } from './TaskHistoryList';
import { TaskWorkLog } from './TaskWorkLog';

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
  { id: 'high', label: 'Highest' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
  { id: 'none', label: 'No priority' },
];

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

/** Jira-style date field: value in a bordered pill, "None" when empty. */
function DateField({
  value,
  onSave,
  canEdit,
  placeholder,
}: {
  value: any;
  onSave: (iso: string | null) => void;
  canEdit: boolean;
  placeholder?: string;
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
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[13px] font-semibold transition ${
          formatted === 'None'
            ? 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'
            : 'border-slate-200 bg-white text-slate-800 hover:border-[#0C66E4]'
        } ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>{formatted === 'None' ? placeholder || 'None' : formatted}</span>
      </button>
    );
  }

  return (
    <div ref={wrapRef} className="flex items-center gap-1.5">
      <input
        type="date"
        value={draft}
        autoFocus
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (v) {
            onSave(toDateTimeValue(v));
            setOpen(false);
          }
        }}
        className="min-w-0 flex-1 bg-white border border-[#0C66E4] rounded-md px-1.5 py-1 text-[13px] font-semibold text-slate-800 focus:outline-none"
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
  const [mentionOpen, setMentionOpen] = useState(false);
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const descTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Acceptance criteria
  const [criteria, setCriteria] = useState<Array<{ id: string; text: string; done: boolean }>>([]);
  const [newCriterion, setNewCriterion] = useState('');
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
  const [creatingMilestone, setCreatingMilestone] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [estimateAmount, setEstimateAmount] = useState('');
  const [estimateUnit, setEstimateUnit] = useState<(typeof ESTIMATE_UNITS)[number]['id']>('hours');
  const [assigneeOpen, setAssigneeOpen] = useState(false);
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
  const [subtasksLoading, setSubtasksLoading] = useState(false);
  const [newSubtask, setNewSubtask] = useState('');
  const [addingSubtask, setAddingSubtask] = useState(false);
  const subtaskInputRef = useRef<HTMLInputElement | null>(null);

  // Meetings + roadmap context
  const [meetings, setMeetings] = useState<any[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(false);
  const [linkingMeeting, setLinkingMeeting] = useState(false);
  const [meetingCandidates, setMeetingCandidates] = useState<any[]>([]);
  const [roadmapLinks, setRoadmapLinks] = useState<any[]>([]);
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  // Activity tabs (+ merged All)
  const [activityTab, setActivityTab] = useState<ActivityTab>('comments');
  const [allComments, setAllComments] = useState<any[]>([]);
  const [allHistory, setAllHistory] = useState<HistoryEntry[]>([]);

  // Watchers
  const [watching, setWatching] = useState(false);
  const [watchCount, setWatchCount] = useState(0);
  const [watchBusy, setWatchBusy] = useState(false);

  // AI action panel (review-before-apply)
  const [aiKind, setAiKind] = useState<AiKind>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<any>(null);
  const [aiSelected, setAiSelected] = useState<number[]>([]);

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
  const pushedRef = useRef(false);

  const fetchScope = () => {
    if (!projectId) {
      setMembers([]);
      setSpaceLabels([]);
      setMilestones([]);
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
    setSubtasksLoading(true);
    fetch(`/api/v1/projects/${projectId}/tasks?parentId=${taskId}`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setSubtasks(j.data || []))
      .catch(() => setSubtasks([]))
      .finally(() => setSubtasksLoading(false));
    fetch(`/api/v1/projects/${projectId}`)
      .then((r: any) => (r.ok ? r.json() : null))
      .then((j: any) => {
        const p: any = j?.data || j;
        if (!p) return;
        const orgId = p.organizationId ? String(p.organizationId) : '';
        const teamId = String(p.ownerTeamId || p.teamId || '');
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
    setMeetingsLoading(true);
    fetch(`/api/v1/tasks/${taskId}/meetings`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setMeetings(j.data || []))
      .catch(() => setMeetings([]))
      .finally(() => setMeetingsLoading(false));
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
    setActivityTab('comments');
    setAllComments([]);
    setAllHistory([]);
    setAiKind(null);
    setAiPreview(null);
    setAiError(null);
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
    setAssigneeSearch('');
    setParentTask(null);
    setParentSearch('');
    setParentResults([]);
    setChangingParent(false);
    setProjectTeamName(null);
    try {
      const raw = window.localStorage.getItem(pinnedKey(taskId));
      const parsed = raw ? JSON.parse(raw) : [];
      setPinned(
        Array.isArray(parsed)
          ? parsed.filter((f: string) =>
              (PINNABLE_FIELDS as readonly { id: string }[]).some((p) => p.id === f)
            )
          : []
      );
    } catch {
      setPinned([]);
    }
    fetchScope();
    fetchConnections();
    const pid = task.parentId ? String(task.parentId) : '';
    if (pid) {
      fetch(`/api/v1/tasks/${pid}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => setParentTask(j?.data || null))
        .catch(() => setParentTask(null));
    }
    fetch(`/api/v1/tasks/${taskId}/watchers`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) {
          setWatching(Boolean(j.data.watching));
          setWatchCount(Number(j.data.count || 0));
        }
      })
      .catch(() => {});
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
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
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
      onClose();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, deleteOpen, moveOpen, cloneOpen, onClose]);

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
      if (ok) setDescDirty(false);
    }, 1500);
    return () => {
      if (descTimer.current) clearTimeout(descTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descDraft, editingDesc, descDirty]);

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
      setEditingDesc(false);
    }
  };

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

  // ── Acceptance criteria ──
  const persistCriteria = (next: Array<{ id: string; text: string; done: boolean }>) => {
    setCriteria(next);
    void saveField({ checklist: next });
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
    const amount = Number(estimateAmount);
    if (estimateAmount === '' || Number.isNaN(amount) || amount < 0) {
      const hours = task.estimateHours;
      setEstimateAmount(hours != null && hours !== '' ? String(hours) : '');
      setEstimateUnit('hours');
      return;
    }
    const factor = ESTIMATE_UNITS.find((u) => u.id === estimateUnit)?.factor || 1;
    const hours = Math.round(amount * factor * 100) / 100;
    if (hours !== task.estimateHours) {
      void saveField({ estimateHours: hours });
    }
  };

  // ── Meetings ──
  const linkMeeting = async (meetingId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/meetings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId, text: `${taskKey}: ${task.title || ''}` }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not link meeting');
      setLinkingMeeting(false);
      fetch(`/api/v1/tasks/${taskId}/meetings`)
        .then((r) => (r.ok ? r.json() : { data: [] }))
        .then((j) => setMeetings(j.data || []))
        .catch(() => {});
    } catch (err: any) {
      setSaveError(err.message || 'Could not link meeting');
    }
  };

  const loadMeetingCandidates = async () => {
    if (!workspaceId) return;
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/meetings`);
      const json = await res.json().catch(() => ({}));
      const list = json.data || [];
      const linked = new Set(meetings.map((m: any) => String(m.id || m._id)));
      setMeetingCandidates(list.filter((m: any) => !linked.has(String(m.id || m._id))));
    } catch {
      setMeetingCandidates([]);
    }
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

  const detailRow = (
    field: PinnableField,
    label: string,
    control: React.ReactNode
  ) => (
    <div key={field} className="group/row flex items-start gap-2 py-2">
      <span className="w-24 shrink-0 text-xs font-medium text-slate-500 pt-1.5">{label}</span>
      <div className="flex-1 min-w-0">{control}</div>
      {pinBtn(field)}
    </div>
  );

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
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-100 transition text-left disabled:opacity-40 disabled:cursor-not-allowed';

  const filteredAssignees = members.filter((m) => {
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return true;
    return memberName(m).toLowerCase().includes(q);
  });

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

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[1360px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* ── Top bar ── */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-1.5 flex-wrap shrink-0">
          {(onNavigatePrev || onNavigateNext) && (
            <span className="inline-flex items-center mr-1">
              <button
                type="button"
                onClick={onNavigatePrev}
                disabled={!canNavigatePrev}
                title="Previous work item"
                aria-label="Previous work item"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onNavigateNext}
                disabled={!canNavigateNext}
                title="Next work item"
                aria-label="Next work item"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={() => void copyText(taskUrl())}
            title="Copy work-item link"
            className="text-xs font-bold text-primary tracking-wide hover:underline"
          >
            {taskKey}
          </button>
          <button
            type="button"
            onClick={() => void copyText(taskUrl())}
            title="Copy direct work-item URL"
            aria-label="Copy direct work-item URL"
            className="p-1 rounded-md text-slate-400 hover:text-[#0C66E4] hover:bg-blue-50 transition"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          {/* Type changer */}
          <span className="relative inline-flex items-center">
            <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${typeDef.cls}`}>
              <typeDef.icon className="w-3.5 h-3.5" />
            </span>
            <select
              value={task.type || 'task'}
              onChange={(e) => void saveField({ type: e.target.value })}
              disabled={!canEdit}
              aria-label="Change work type"
              title="Change work type"
              className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {TYPE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </span>
          {/* Status from the platform workflow (single source of truth) */}
          <span className="relative inline-flex items-center rounded-md border border-transparent">
            <select
              value={task.status || 'todo'}
              onChange={(e) => changeStatus(e.target.value)}
              disabled={!canEdit}
              aria-label="Change status"
              className={`appearance-none bg-transparent pl-2.5 pr-7 py-1 text-xs font-bold rounded-md focus:outline-none cursor-pointer disabled:cursor-not-allowed ${statusStyle}`}
            >
              {statusOptions.map((id) => (
                <option key={id} value={id} className="text-slate-800">
                  {STATUS_LABELS[id] || id}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute right-1.5 pointer-events-none text-slate-500" />
          </span>
          {task.archivedAt && (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Archived
            </span>
          )}
          <span className="flex-1" />
          {descSaving || saving ? (
            <span className="text-[11px] text-slate-400 font-medium">Saving…</span>
          ) : (
            savedTick && (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )
          )}
          {/* AI actions */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (aiKind) {
                  setAiKind(null);
                  setAiPreview(null);
                } else {
                  openAi('improve');
                }
              }}
              title="Improve with AI"
              aria-label="Improve with AI"
              aria-expanded={aiKind !== null}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                aiKind !== null
                  ? 'bg-[#0C66E4] text-white'
                  : 'text-[#0C66E4] hover:bg-blue-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Improve Task</span>
            </button>
          </div>
          <button
            type="button"
            onClick={toggleWatch}
            disabled={watchBusy}
            title={watching ? 'Stop watching' : 'Watch this work item'}
            aria-label={watching ? 'Stop watching' : 'Watch this work item'}
            aria-pressed={watching}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              watching
                ? 'text-[#0C66E4] bg-blue-50 hover:bg-blue-100'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            {watching ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="tabular-nums">{watchCount}</span>
          </button>
          {onShare && (
            <button
              type="button"
              onClick={() => onShare(task)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-blue-50 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          )}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More actions"
              aria-expanded={menuOpen}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5">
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
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  disabled={!canManage}
                  title={canManage ? 'Move to another space' : 'Requires manager role'}
                  onClick={() => {
                    setMenuOpen(false);
                    setMoveProjectId('');
                    setMoveOpen(true);
                  }}
                  className={menuItemCls}
                >
                  <FolderInput className="w-4 h-4 text-slate-400" />
                  <span>Move</span>
                </button>
                {onDuplicate && (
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
                    <span>Clone</span>
                  </button>
                )}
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
                  onClick={() => {
                    setMenuOpen(false);
                    void copyText(taskKey);
                  }}
                  className={menuItemCls}
                >
                  <Type className="w-4 h-4 text-slate-400" />
                  <span>Copy key</span>
                </button>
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
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-rose-600 hover:bg-rose-50 transition text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {saveError && (
          <div className="px-5 py-2 bg-rose-50 border-b border-rose-100 text-xs font-medium text-rose-700 flex items-center justify-between shrink-0">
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
                  className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
                />
                <button
                  type="button"
                  onClick={() => void runAiImprove(aiPrompt)}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-[#0C66E4] text-white text-xs font-bold disabled:opacity-50 transition inline-flex items-center gap-1"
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
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking…
              </p>
            )}
            {aiPreview && (
              <div className="mt-2 bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                {aiKind === 'improve' && typeof aiPreview.text === 'string' && (
                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                    {aiPreview.text}
                  </p>
                )}
                {aiKind === 'criteria' && Array.isArray(aiPreview.items) && (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {aiPreview.items.map((t: string, i: number) => (
                      <label key={i} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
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
                      <label key={i} className="flex items-start gap-2 text-xs cursor-pointer">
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
                      <p className="text-xs text-slate-400 italic">No related work found.</p>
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
                        <span className="block text-xs font-bold text-slate-800 truncate">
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
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 transition"
                    >
                      Ignore
                    </button>
                    <button
                      type="button"
                      onClick={() => void applyAi()}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] transition"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Body: main + details ── */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* ═══ LEFT: main column ═══ */}
            <div className="p-5 sm:p-6 space-y-6 min-w-0">
              {/* Title (click-to-edit) */}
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
                  className="w-full text-xl font-bold text-slate-900 border border-[#0C66E4] rounded-lg px-2 py-1 focus:outline-none"
                />
              ) : (
                <h2
                  onClick={() => {
                    if (!canEdit) return;
                    setTitleDraft(task.title || '');
                    setEditingTitle(true);
                  }}
                  title={canEdit ? 'Click to edit title' : undefined}
                  className={`text-xl font-bold text-slate-900 leading-snug rounded-lg px-2 -mx-2 py-1 transition ${
                    canEdit ? 'cursor-text hover:bg-slate-50' : ''
                  }`}
                >
                  {task.title || 'Untitled task'}
                </h2>
              )}

              {/* Description (click-to-edit, autosave) */}
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <h3 className="text-xs font-bold text-slate-800">Description</h3>
                  {descSaving && (
                    <span className="text-[11px] text-slate-400 font-medium">Saving…</span>
                  )}
                  {!descSaving && descDirty && (
                    <span className="text-[11px] text-amber-600 font-medium">Unsaved changes</span>
                  )}
                </div>
                {editingDesc ? (
                  <div className="border border-slate-300 rounded-xl overflow-hidden focus-within:border-[#0C66E4] transition">
                    <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-slate-100 bg-slate-50/60 flex-wrap">
                      <button type="button" onClick={() => applyWrap('**', '**')} title="Bold" className={toolbarBtn}>
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('*', '*')} title="Italic" className={toolbarBtn}>
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('## ', '')} title="Heading" className={toolbarBtn}>
                        <Type className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('', '', '- ')} title="Bullet list" className={toolbarBtn}>
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('', '', '1. ')} title="Numbered list" className={toolbarBtn}>
                        <ListOrdered className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('', '', '- [ ] ')} title="Checklist" className={toolbarBtn}>
                        <CheckSquare className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('[', '](url)')} title="Link" className={toolbarBtn}>
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyWrap('`', '`')} title="Code" className={toolbarBtn}>
                        <Code2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMentionOpen((v) => !v)}
                          title="Mention someone"
                          className={`${toolbarBtn} font-bold text-[13px] leading-none`}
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
                                  <span className="block text-xs font-bold text-slate-800 truncate">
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
                    <textarea
                      ref={descRef}
                      rows={6}
                      value={descDraft}
                      onChange={(e) => {
                        setDescDraft(e.target.value);
                        setDescDirty(true);
                      }}
                      placeholder="Describe the work… (autosaves)"
                      className="w-full p-3 text-[13px] text-slate-800 leading-relaxed focus:outline-none resize-y min-h-[120px]"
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
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveDescriptionNow}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] transition"
                      >
                        Save now
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      if (!canEdit) return;
                      setDescDraft(task.description || '');
                      setDescDirty(false);
                      setEditingDesc(true);
                    }}
                    title={canEdit ? 'Click to edit description' : undefined}
                    className={`rounded-xl px-3 py-2.5 -mx-3 transition min-h-[44px] ${
                      canEdit ? 'cursor-text hover:bg-slate-50' : ''
                    }`}
                  >
                    {task.description ? (
                      <p className="text-[13px] text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {task.description}
                      </p>
                    ) : (
                      <p className="text-[13px] text-slate-400">Add a description…</p>
                    )}
                  </div>
                )}
              </div>

              {/* Acceptance criteria */}
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <h3 className="text-xs font-bold text-slate-800">Acceptance criteria</h3>
                  {criteria.length > 0 && (
                    <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                      {doneCriteria}/{criteria.length} complete
                    </span>
                  )}
                </div>
                {criteria.length > 0 && (
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mb-2">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{
                        width: `${Math.round((doneCriteria / criteria.length) * 100)}%`,
                      }}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  {criteria.map((c, idx) => (
                    <div
                      key={c.id}
                      className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition"
                    >
                      <button
                        type="button"
                        onClick={() => canEdit && toggleCriterion(c.id)}
                        disabled={!canEdit}
                        aria-label={c.done ? 'Reopen criterion' : 'Complete criterion'}
                        className={`w-4 h-4 rounded border flex items-center justify-center transition shrink-0 ${
                          c.done
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 hover:border-emerald-500'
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
                          className="flex-1 min-w-0 bg-white border border-[#0C66E4] rounded-lg px-2 py-1 text-[13px] focus:outline-none"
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
                          className={`flex-1 min-w-0 text-left text-[13px] ${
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
                  {canEdit && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        addCriterion();
                      }}
                      className="flex items-center gap-2 px-2.5 py-1"
                    >
                      <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        value={newCriterion}
                        onChange={(e) => setNewCriterion(e.target.value)}
                        placeholder="Add acceptance criterion"
                        maxLength={300}
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none py-1"
                      />
                      {newCriterion.trim() && (
                        <button
                          type="submit"
                          className="text-[11px] font-bold text-[#0C66E4] hover:underline"
                        >
                          Add
                        </button>
                      )}
                    </form>
                  )}
                </div>
              </div>

              {/* Subtasks */}
              {projectId && (
                <div id={`subtasks-${taskId}`}>
                  <h3 className="text-xs font-bold text-slate-800 mb-1.5">
                    Subtasks{' '}
                    <span className="text-slate-400 font-medium">
                      ({subtasks.filter((s) => s.status === 'done').length}/{subtasks.length})
                    </span>
                  </h3>
                  {subtasksLoading ? (
                    <p className="text-xs text-slate-400">Loading subtasks…</p>
                  ) : (
                    <div className="space-y-1">
                      {subtasks.length === 0 && (
                        <p className="text-xs text-slate-400 italic py-1">
                          No subtasks yet. Break this work into smaller pieces.
                        </p>
                      )}
                      {subtasks.map((sub: any) => {
                        const sid = String(sub.id || sub._id);
                        const done = sub.status === 'done';
                        const aname = subtaskAssigneeName(sub);
                        return (
                          <div
                            key={sid}
                            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 transition group"
                          >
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
                              className={`min-w-0 text-left text-[13px] font-medium truncate transition ${
                                done ? 'line-through text-slate-400' : 'text-slate-800 hover:text-[#0C66E4]'
                              } ${aname ? 'flex-1' : 'flex-1'}`}
                            >
                              {sub.key && (
                                <span className="font-mono text-[11px] text-[#0C66E4] mr-1.5">
                                  {sub.key}
                                </span>
                              )}
                              {sub.title}
                            </button>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${STATUS_STYLES[sub.status] || STATUS_STYLES.todo}`}
                            >
                              {STATUS_LABELS[sub.status] || sub.status}
                            </span>
                            {aname && (
                              <span
                                title={`Assigned to ${aname}`}
                                className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[9px] font-bold shrink-0"
                              >
                                {aname.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {canEdit && (
                        <form onSubmit={handleAddSubtask} className="flex items-center gap-2 px-2.5 py-1">
                          <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <input
                            ref={subtaskInputRef}
                            value={newSubtask}
                            onChange={(e) => setNewSubtask(e.target.value)}
                            placeholder="Add subtask"
                            disabled={addingSubtask}
                            className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none py-1.5"
                          />
                          {newSubtask.trim() && (
                            <button
                              type="submit"
                              disabled={addingSubtask}
                              className="text-[11px] font-bold text-[#0C66E4] hover:underline disabled:opacity-50"
                            >
                              {addingSubtask ? 'Adding…' : 'Add'}
                            </button>
                          )}
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Linked work items */}
              <div ref={depsRef} className="border-t border-slate-100 pt-5">
                <TaskDependencies
                  taskId={taskId}
                  workspaceId={workspaceId || undefined}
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

              {/* Files */}
              <div className="border-t border-slate-100 pt-5">
                <TaskAttachments taskId={taskId} initialAttachments={task.attachments} />
              </div>

              {/* Development */}
              <div className="border-t border-slate-100 pt-5">
                <TaskDevelopmentPanel
                  taskId={taskId}
                  taskKey={taskKey}
                  taskTitle={task.title}
                />
              </div>

              {/* Meetings */}
              <div className="border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-primary" />
                    <span>Meetings</span>
                    {meetings.length > 0 && (
                      <span className="text-slate-400 font-normal">({meetings.length})</span>
                    )}
                  </h3>
                  {canEdit && (
                    <span className="flex items-center gap-1.5">
                      {!linkingMeeting ? (
                        <>
                          {onScheduleMeeting && (
                            <button
                              type="button"
                              onClick={onScheduleMeeting}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-blue-50 border border-blue-200/60 rounded-lg transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Schedule meeting</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingMeeting(true);
                              loadMeetingCandidates();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg transition"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Link meeting</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLinkingMeeting(false)}
                          className="text-xs font-semibold text-slate-400 hover:text-slate-700 transition"
                        >
                          Cancel
                        </button>
                      )}
                    </span>
                  )}
                </div>
                {linkingMeeting ? (
                  <div className="border border-slate-200 rounded-xl p-2.5 space-y-1 max-h-48 overflow-y-auto">
                    {meetingCandidates.length === 0 ? (
                      <p className="text-xs text-slate-400 italic px-1 py-1.5">
                        No other meetings in this workspace to link.
                      </p>
                    ) : (
                      meetingCandidates.map((m: any) => (
                        <button
                          key={String(m.id || m._id)}
                          type="button"
                          onClick={() => void linkMeeting(String(m.id || m._id))}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 transition"
                        >
                          <span className="block text-xs font-bold text-slate-800 truncate">
                            {m.title}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {m.scheduledStart ? fmtDateTime(m.scheduledStart) : ''} ·{' '}
                            {(m.participants || []).length} participant
                            {(m.participants || []).length === 1 ? '' : 's'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                ) : meetingsLoading ? (
                  <p className="text-xs text-slate-400">Loading meetings…</p>
                ) : meetings.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-1">No meetings connected.</p>
                ) : (
                  <div className="space-y-1.5">
                    {meetings.map((m: any) => (
                      <div
                        key={String(m.id || m._id)}
                        className="flex items-center gap-2.5 px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            m.status === 'live'
                              ? 'bg-emerald-500 animate-pulse'
                              : m.status === 'ended'
                              ? 'bg-slate-300'
                              : 'bg-blue-500'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800 truncate">{m.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {m.scheduledStart ? fmtDateTime(m.scheduledStart) : ''} ·{' '}
                            {(m.participants || []).length} participant
                            {(m.participants || []).length === 1 ? '' : 's'}
                          </p>
                        </div>
                        {onOpenMeeting && (
                          <button
                            type="button"
                            onClick={onOpenMeeting}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#0C66E4] hover:bg-blue-50 transition shrink-0"
                          >
                            Open meeting <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Roadmap context */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-primary" />
                  <span>Roadmap</span>
                  {roadmapLinks.length > 0 && (
                    <span className="text-slate-400 font-normal">({roadmapLinks.length})</span>
                  )}
                </h3>
                {roadmapLoading ? (
                  <p className="text-xs text-slate-400">Loading roadmap context…</p>
                ) : roadmapLinks.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-1">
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
                        <span className="block text-xs font-bold text-slate-800 truncate mt-0.5">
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

              {/* Activity */}
              <div className="border-t border-slate-100 pt-5">
                <div className="flex items-center gap-1 mb-3 border-b border-slate-100">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActivityTab(t.id)}
                      className={`px-3 pb-2 text-xs font-bold transition relative ${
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
                      <p className="text-xs text-slate-400 italic py-2">
                        Nothing yet — comments and history will appear here.
                      </p>
                    )}
                    {allFeed.map((item, i) =>
                      item.kind === 'comment' ? (
                        <div
                          key={`c-${item.data.id || item.data._id || i}`}
                          className="flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs"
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
                          className="flex items-start gap-2.5 py-1 text-xs text-slate-600"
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
                    bare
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
                      bare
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
            </div>

            {/* ═══ RIGHT: details panel ═══ */}
            <aside className="border-t lg:border-t-0 lg:border-l border-slate-100 bg-slate-50/50 p-5 min-w-0 lg:sticky lg:top-0 lg:max-h-[calc(90vh-57px)] lg:overflow-y-auto">
              <div className="space-y-1">
              {pinned.length > 0 && (
                <div className="border border-slate-200 rounded-xl bg-white p-3 mb-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Pinned fields
                  </h4>
                  <div className="space-y-1.5">
                    {pinned.map((f) => {
                      const meta = PINNABLE_FIELDS.find((p) => p.id === f);
                      if (!meta) return null;
                      return (
                        <div key={f} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-400 font-medium">{meta.label}</span>
                          <span className="font-semibold text-slate-800 truncate text-right">
                            {pinnedValue(f)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-1">
                Details
              </h4>

              {detailRow(
                'assignee',
                'Assignee',
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => canEdit && setAssigneeOpen((v) => !v)}
                    disabled={!canEdit}
                    className={`w-full flex items-center gap-2 text-left rounded-lg px-1 -mx-1 py-0.5 transition ${
                      canEdit ? 'hover:bg-slate-100 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                      {assignee && memberAvatar(assignee) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={memberAvatar(assignee)} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className="flex-1 min-w-0 text-[13px] font-semibold text-slate-800 truncate">
                      {assignee ? memberName(assignee) : 'Unassigned'}
                    </span>
                    {canEdit && <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  </button>
                  {assigneeOpen && canEdit && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 min-w-[220px]">
                      <div className="relative mb-1">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          value={assigneeSearch}
                          onChange={(e) => setAssigneeSearch(e.target.value)}
                          placeholder="Search people…"
                          autoFocus
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2 py-1.5 text-xs focus:outline-none focus:border-[#0C66E4]"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setAssigneeOpen(false);
                            setAssigneeSearch('');
                            void saveField({ assigneeIds: [] });
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs font-semibold text-slate-500 transition"
                        >
                          Unassigned
                        </button>
                        {filteredAssignees.map((m: any) => {
                          const id = memberId(m);
                          if (!id) return null;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setAssigneeOpen(false);
                                setAssigneeSearch('');
                                void saveField({ assigneeIds: [id] });
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition text-left"
                            >
                              <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[9px] overflow-hidden shrink-0">
                                {memberAvatar(m) ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={memberAvatar(m)} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  memberName(m).slice(0, 1).toUpperCase()
                                )}
                              </span>
                              <span className="flex-1 min-w-0 text-xs font-semibold text-slate-800 truncate">
                                {memberName(m)}
                              </span>
                              {id === assigneeId && <Check className="w-3.5 h-3.5 text-[#0C66E4] shrink-0" />}
                            </button>
                          );
                        })}
                        {filteredAssignees.length === 0 && (
                          <p className="px-2.5 py-2 text-[11px] text-slate-400 italic">
                            No matching people.
                          </p>
                        )}
                      </div>
                      {currentUserId && assigneeId !== currentUserId && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssigneeOpen(false);
                            setAssigneeSearch('');
                            void saveField({ assigneeIds: [currentUserId] });
                          }}
                          className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-xs font-bold text-[#0C66E4] transition text-left"
                        >
                          Assign to me
                        </button>
                      )}
                    </div>
                  )}
                  {!assignee && currentUserId && !assigneeOpen && canEdit && (
                    <button
                      type="button"
                      onClick={() => void saveField({ assigneeIds: [currentUserId] })}
                      className="mt-0.5 ml-8 text-[11px] font-semibold text-[#0C66E4] hover:underline"
                    >
                      Assign to me
                    </button>
                  )}
                </div>
              )}

              {detailRow(
                'priority',
                'Priority',
                <select
                  value={task.priority === 'no_priority' ? 'none' : task.priority || 'medium'}
                  onChange={(e) => void saveField({ priority: e.target.value })}
                  disabled={!canEdit}
                  className="w-full bg-transparent text-[13px] font-semibold text-slate-800 focus:outline-none cursor-pointer capitalize disabled:cursor-default"
                >
                  {PRIORITY_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}

              {/* Parent */}
              <div className="group/row flex items-start gap-2 py-2">
                <span className="w-24 shrink-0 text-xs font-medium text-slate-500 pt-1.5">
                  Parent
                </span>
                <div className="flex-1 min-w-0">
                  {changingParent ? (
                    <div className="space-y-1.5">
                      <input
                        value={parentSearch}
                        onChange={(e) => setParentSearch(e.target.value)}
                        placeholder="Search work items…"
                        autoFocus
                        disabled={!canEdit}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0C66E4]"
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
                          <span className="block text-xs font-bold text-slate-800 truncate">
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
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => parentTask && onOpenTask?.(parentTask)}
                        title="Open parent"
                        className="flex-1 min-w-0 text-left text-[13px] font-semibold text-slate-800 hover:text-[#0C66E4] truncate transition"
                      >
                        {parentTask.key && (
                          <span className="font-mono text-[11px] text-[#0C66E4] mr-1">
                            {parentTask.key}
                          </span>
                        )}
                        {parentTask.title || 'Parent'}
                      </button>
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => void changeParent(null)}
                            title="Remove parent"
                            aria-label="Remove parent"
                            className="p-1 rounded text-slate-300 hover:text-rose-500 transition shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setChangingParent(true)}
                            title="Change parent"
                            className="text-[11px] font-semibold text-[#0C66E4] hover:underline shrink-0"
                          >
                            Change
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => canEdit && setChangingParent(true)}
                      disabled={!canEdit}
                      className={`text-[13px] text-slate-400 transition ${
                        canEdit ? 'hover:text-[#0C66E4]' : 'cursor-default'
                      }`}
                    >
                      None
                    </button>
                  )}
                </div>
              </div>

              {detailRow(
                'labels',
                'Labels',
                <div>
                  <button
                    type="button"
                    onClick={() => canEdit && setLabelsOpen((v) => !v)}
                    disabled={!canEdit}
                    className={`flex flex-wrap items-center gap-1.5 text-left w-full ${
                      canEdit ? '' : 'cursor-default'
                    }`}
                  >
                    {taskLabelIds.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[13px] text-slate-400">
                        <CheckSquare className="w-3.5 h-3.5" /> None
                      </span>
                    ) : (
                      taskLabelIds.map((id) => {
                        const l = labelById.get(id);
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold text-white"
                            style={{ backgroundColor: l?.color || '#6366f1' }}
                          >
                            {l?.name || id.slice(-6)}
                          </span>
                        );
                      })
                    )}
                  </button>
                  {labelsOpen && canEdit && (
                    <div className="mt-1.5 border border-slate-200 rounded-lg bg-white p-1.5 space-y-0.5 max-h-48 overflow-y-auto">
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
                            className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 cursor-pointer text-xs font-medium text-slate-700"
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
                            className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-[#0C66E4]"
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
                  )}
                </div>
              )}

              {/* Team (project context, read-only) */}
              {projectTeamName && (
                <div className="group/row flex items-start gap-2 py-2">
                  <span className="w-24 shrink-0 text-xs font-medium text-slate-500 pt-1.5">
                    Team
                  </span>
                  <span className="flex-1 min-w-0 text-[13px] font-semibold text-slate-800 truncate pt-1">
                    {projectTeamName}
                  </span>
                </div>
              )}

              <div className="group/row flex items-start gap-2 py-2">
                <span className="w-24 shrink-0 text-xs font-medium text-slate-500 pt-1.5">
                  Start date
                </span>
                <DateField
                  value={task.startDate}
                  canEdit={canEdit}
                  onSave={(iso) => void saveField({ startDate: iso })}
                />
              </div>

              {detailRow(
                'dueDate',
                'Due date',
                <DateField
                  value={task.dueDate}
                  canEdit={canEdit}
                  onSave={(iso) => void saveField({ dueDate: iso })}
                />
              )}

              {detailRow(
                'reporter',
                'Reporter',
                (() => {
                  const avatar = reporter ? memberAvatar(reporter) : '';
                  const name = reporter
                    ? memberName(reporter)
                    : reporterId || currentUserName || '—';
                  return (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                        {avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={avatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <span className="text-[13px] font-semibold text-slate-800 truncate">
                        {name}
                      </span>
                    </span>
                  );
                })()
              )}

              {detailRow(
                'estimate',
                'Estimate',
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={estimateAmount}
                    disabled={!canEdit}
                    onChange={(e) => setEstimateAmount(e.target.value)}
                    onBlur={saveEstimate}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    placeholder="None"
                    className="w-16 bg-transparent text-[13px] font-semibold text-slate-800 focus:outline-none disabled:cursor-default"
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
                        const converted = Math.round((amount * from) / to * 100) / 100;
                        setEstimateAmount(String(converted));
                      }
                      setEstimateUnit(next);
                    }}
                    aria-label="Estimate unit"
                    className="bg-transparent text-xs font-semibold text-slate-500 focus:outline-none cursor-pointer"
                  >
                    {ESTIMATE_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {projectId && (
                <div className="group/row flex items-start gap-2 py-2">
                  <span className="w-24 shrink-0 text-xs font-medium text-slate-500 pt-1.5">
                    Milestone
                  </span>
                  <div className="flex-1 min-w-0">
                    <select
                      value={task.milestoneId ? String(task.milestoneId) : ''}
                      onChange={(e) =>
                        void saveField({ milestoneId: e.target.value || null })
                      }
                      disabled={!canEdit}
                      className="w-full bg-transparent text-[13px] font-semibold text-slate-800 focus:outline-none cursor-pointer truncate disabled:cursor-default"
                    >
                      <option value="">None</option>
                      {milestones.map((m: any) => (
                        <option key={m.id || m._id} value={m.id || m._id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                    {canEdit &&
                      (creatingMilestone ? (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <input
                            value={newMilestoneTitle}
                            onChange={(e) => setNewMilestoneTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void createMilestone();
                              if (e.key === 'Escape') setCreatingMilestone(false);
                            }}
                            placeholder="New milestone title"
                            autoFocus
                            maxLength={200}
                            className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-[#0C66E4]"
                          />
                          <button
                            type="button"
                            onClick={() => void createMilestone()}
                            disabled={!newMilestoneTitle.trim()}
                            className="text-[11px] font-bold text-[#0C66E4] hover:underline disabled:opacity-40 shrink-0"
                          >
                            Create
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setNewMilestoneTitle('');
                            setCreatingMilestone(true);
                          }}
                          className="mt-1 text-[11px] font-semibold text-slate-400 hover:text-[#0C66E4] transition"
                        >
                          + Create milestone
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <p className="pt-2 text-[10px] text-slate-400 leading-relaxed">
                Click on the pin next to a field label to start pinning.
              </p>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* ── Move dialog ── */}
      {moveOpen && (
        <div className="absolute inset-0 z-10 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-2xl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
            <h3 className="text-sm font-extrabold text-slate-900">Move work item</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Moving carries subtasks along. Space-scoped labels and milestone are cleared
              unless you re-set them afterwards.
            </p>
            <label className="block mt-3 text-xs font-semibold text-slate-700">
              Destination space
              <select
                value={moveProjectId}
                onChange={(e) => setMoveProjectId(e.target.value)}
                className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#0C66E4] bg-white"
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
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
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
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-40 transition"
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
            <h3 className="text-sm font-extrabold text-slate-900">Clone work item</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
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
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 cursor-pointer text-xs font-semibold text-slate-700"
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
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cloning}
                onClick={async () => {
                  setCloning(true);
                  try {
                    const copy = await onDuplicate?.(taskId, { ...cloneOpts });
                    setCloneOpen(false);
                    if (copy) onOpenTask?.(copy);
                  } finally {
                    setCloning(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-50 transition"
              >
                {cloning ? 'Cloning…' : 'Clone'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirmation ── */}
      {deleteOpen && (
        <div className="absolute inset-0 z-10 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 rounded-2xl">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
            <h3 className="text-sm font-extrabold text-slate-900">Delete work item?</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              This will permanently remove <span className="font-mono font-bold">{taskKey}</span>
              {task.title ? ` — “${task.title}”` : ''}, including its comments, files and links.
              This cannot be undone. Prefer <span className="font-semibold">Archive</span> to hide
              it without deleting.
            </p>
            <label className="block mt-3 text-xs font-semibold text-slate-700">
              Type <span className="font-mono font-bold">{taskKey}</span> to confirm
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={taskKey}
                autoFocus
                className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-rose-500"
              />
            </label>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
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
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 transition"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
