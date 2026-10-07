'use client';

import {
  LayoutDashboard,
  List,
  KanbanSquare,
  GitBranch,
  Code2,
  Calendar,
  FolderOpen,
  Users,
  Users2,
  Settings2,
  type LucideIcon,
} from 'lucide-react';

/**
 * Space is the product-facing name for the existing `Project` entity, and a work
 * item is the existing `Task`. No data migration — the API keeps speaking
 * `projects`/`tasks`. These types are the boundary that makes the rename
 * explicit and one-directional.
 */
export interface Space {
  id: string;
  name: string;
  key?: string;
  description?: string;
  icon?: string | null;
  color?: string | null;
  status?: 'planning' | 'active' | 'paused' | 'completed' | 'archived';
  visibility?: 'private' | 'workspace' | 'public';
  tags?: string[];
  startDate?: string | null;
  targetDate?: string | null;
  workspaceId?: string;
  organizationId?: string | null;
  progress?: {
    percent?: number;
    health?: 'on_track' | 'at_risk' | 'blocked';
    counts?: { total?: number; done?: number; inProgress?: number; blocked?: number; overdue?: number };
  };
  counters?: { members?: number; stars?: number; bookmarks?: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkItem {
  id: string;
  key?: string;
  number?: number;
  title: string;
  description?: string;
  type?: 'task' | 'bug' | 'feature' | 'chore' | string;
  status?: string;
  priority?: string;
  boardOrder?: string;
  projectId?: string;
  workspaceId?: string;
  ownerId?: string | null;
  assigneeIds?: string[];
  reporterId?: string | null;
  milestoneId?: string | null;
  labelIds?: string[];
  parentId?: string | null;
  blockedBy?: string[];
  blocks?: string[];
  startDate?: string | null;
  dueDate?: string | null;
  estimateHours?: number | null;
  spentSeconds?: number;
  storyPoints?: number | null;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
  archivedAt?: string | null;
}

export interface Member {
  id: string;
  userId?: string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  role?: string;
  joinedAt?: string;
  lastActiveAt?: string;
}

export interface SpaceFile {
  id: string;
  filename: string;
  mimeType?: string;
  size?: number;
  uploader?: { name?: string | null; avatarUrl?: string | null } | null;
  url?: string;
  workItemId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Cursor-paginated list envelopes returned by the existing routes. */
export interface Paged<T> {
  data?: T[];
  items?: T[];
  nextCursor?: string | null;
  total?: number;
}

export const SPACE_TABS = [
  { key: 'overview', label: 'Overview', path: '', Icon: LayoutDashboard },
  { key: 'list', label: 'List', path: 'list', Icon: List },
  { key: 'board', label: 'Board', path: 'board', Icon: KanbanSquare },
  { key: 'roadmap', label: 'Roadmap', path: 'roadmap', Icon: GitBranch },
  { key: 'development', label: 'Development', path: 'development', Icon: Code2 },
  { key: 'calendar', label: 'Calendar', path: 'calendar', Icon: Calendar },
  { key: 'files', label: 'Files', path: 'files', Icon: FolderOpen },
  { key: 'members', label: 'Members', path: 'members', Icon: Users },
  { key: 'teams', label: 'Teams', path: 'teams', Icon: Users2 },
  { key: 'settings', label: 'Settings', path: 'settings', Icon: Settings2 },
] as const satisfies readonly {
  key: string;
  label: string;
  path: string;
  Icon: LucideIcon;
}[];

export type SpaceTabKey = (typeof SPACE_TABS)[number]['key'];

export const tabHref = (spaceId: string, tab: string) =>
  tab ? `/spaces/${spaceId}/${tab}` : `/spaces/${spaceId}`;

export const workItemHref = (spaceId: string, itemId: string) =>
  `/spaces/${spaceId}/work-items/${itemId}`;

export const primaryNav = [
  { key: 'home', label: 'Home', href: '/workspace' },
  { key: 'spaces', label: 'Spaces', href: '/spaces' },
  { key: 'bookmarks', label: 'Saved Items', href: '#saved' },
  { key: 'projects', label: 'Projects', href: '/projects' },
  { key: 'milestones', label: 'Milestones', href: '/workspace?tab=Milestones' },
  { key: 'roadmaps', label: 'Roadmaps', href: '/workspace?tab=Roadmaps' },
  { key: 'people', label: 'People', href: '/people' },
  { key: 'ai', label: 'AI Assistant', href: '/workspace?tab=AI' },
  { key: 'settings', label: 'Settings', href: '/settings' },
] as const;

export const WORK_ITEM_TYPES = [
  { key: 'task', label: 'Task' },
  { key: 'bug', label: 'Bug' },
  { key: 'feature', label: 'Feature' },
  { key: 'chore', label: 'Chore' },
] as const;

/** Mirrors TaskStatusSchema in @klyro/types — keep the two in step. */
export const WORK_STATUSES = [
  'backlog',
  'planned',
  'ready',
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'done',
  'canceled',
] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

/** Mirrors TaskPrioritySchema in @klyro/types — keep the two in step. */
export const WORK_PRIORITIES = ['urgent', 'high', 'medium', 'low', 'no_priority'] as const;
export type WorkPriority = (typeof WORK_PRIORITIES)[number];

/** Revamp §8 — the Create menu is controlled by space settings, so this is data. */
export const DEFAULT_WORK_ITEM_TYPES = WORK_ITEM_TYPES.map((t) => t.key);

export const SPACE_VISIBILITY = [
  { value: 'workspace', label: 'Workspace' },
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
] as const;

export const SPACE_STATUS = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
] as const;

/** Revamp §11 grouping options. */
export const GROUP_BY = [
  { value: 'none', label: 'No grouping' },
  { value: 'status', label: 'Status' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'priority', label: 'Priority' },
  { value: 'type', label: 'Type' },
] as const;

export const SORT_BY = [
  { value: 'updated', label: 'Last activity' },
  { value: 'created', label: 'Created date' },
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'key', label: 'Key' },
] as const;
