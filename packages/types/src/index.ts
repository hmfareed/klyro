import { z } from 'zod';

// ==========================================
// 1. Roles & Permissions Enums
// ==========================================
export const PlatformRoleSchema = z.enum(['user', 'moderator', 'admin', 'super_admin']);
export type PlatformRole = z.infer<typeof PlatformRoleSchema>;

export const WorkspaceRoleSchema = z.enum(['owner', 'admin', 'member', 'guest']);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const ProjectRoleSchema = z.enum(['owner', 'maintainer', 'contributor', 'viewer']);
export type ProjectRole = z.infer<typeof ProjectRoleSchema>;

// ==========================================
// 2. User Schemas
// ==========================================
export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  emailVerifiedAt: z.date().nullable().optional(),
  username: z.string().min(3).max(30),
  name: z.string(),
  headline: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
  location: z.string().optional(),
  website: z.string().url().optional(),
  skills: z.array(z.string()).default([]),
  platformRole: PlatformRoleSchema.default('user'),
  status: z.enum(['active', 'suspended', 'banned', 'deleted']).default('active'),
  privacy: z.object({
    profile: z.enum(['public', 'members', 'private']).default('public'),
    showEmail: z.boolean().default(false),
  }).default({ profile: 'public', showEmail: false }),
  counters: z.object({
    followers: z.number().default(0),
    following: z.number().default(0),
    posts: z.number().default(0),
    publicProjects: z.number().default(0),
  }).default({ followers: 0, following: 0, posts: 0, publicProjects: 0 }),
  lastActiveAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type User = z.infer<typeof UserSchema>;

// ==========================================
// 3. Workspace Schemas
// ==========================================
export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string().min(2),
  slug: z.string().min(2),
  ownerId: z.string(),
  plan: z.enum(['free', 'pro', 'team']).default('free'),
  settings: z.object({
    defaultProjectVisibility: z.enum(['private', 'workspace', 'public']).default('workspace'),
    aiEnabled: z.boolean().default(true),
    allowedEmailDomains: z.array(z.string()).default([]),
  }).default({ defaultProjectVisibility: 'workspace', aiEnabled: true, allowedEmailDomains: [] }),
  counters: z.object({
    members: z.number().default(1),
    projects: z.number().default(0),
    storageBytes: z.number().default(0),
  }).default({ members: 1, projects: 0, storageBytes: 0 }),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

// ==========================================
// 4. Project Schemas
// ==========================================
export const ProjectStatusSchema = z.enum(['planning', 'active', 'paused', 'completed', 'archived']);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ProjectVisibilitySchema = z.enum(['private', 'workspace', 'public']);
export type ProjectVisibility = z.infer<typeof ProjectVisibilitySchema>;

export const ProjectHealthSchema = z.enum(['on_track', 'at_risk', 'blocked']);
export type ProjectHealth = z.infer<typeof ProjectHealthSchema>;

export const ProjectSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  ownerId: z.string(),
  name: z.string().min(2),
  slug: z.string().min(2),
  key: z.string().min(2).max(6).default('KLY'),
  description: z.string().default(''),
  icon: z.string().default('folder'),
  color: z.string().default('#6366f1'),
  coverUrl: z.string().optional(),
  tags: z.array(z.string()).default([]),
  visibility: ProjectVisibilitySchema.default('workspace'),
  status: ProjectStatusSchema.default('active'),
  startDate: z.date().optional(),
  targetDate: z.date().optional(),
  taskSeq: z.number().default(0),
  progress: z.object({
    percent: z.number().min(0).max(100).default(0),
    health: ProjectHealthSchema.default('on_track'),
    updatedAt: z.date().optional(),
    counts: z.object({
      total: z.number().default(0),
      done: z.number().default(0),
      inProgress: z.number().default(0),
      blocked: z.number().default(0),
      overdue: z.number().default(0),
    }).default({ total: 0, done: 0, inProgress: 0, blocked: 0, overdue: 0 }),
  }).default({
    percent: 0,
    health: 'on_track',
    counts: { total: 0, done: 0, inProgress: 0, blocked: 0, overdue: 0 },
  }),
  membersCount: z.number().default(1),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Project = z.infer<typeof ProjectSchema>;

// ==========================================
// 5. Tasks Schemas
// ==========================================
export const TaskStatusSchema = z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskPrioritySchema = z.enum(['urgent', 'high', 'medium', 'low', 'none']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const TaskTypeSchema = z.enum(['task', 'bug', 'feature', 'chore']);
export type TaskType = z.infer<typeof TaskTypeSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  workspaceId: z.string(),
  number: z.number(),
  key: z.string(), // e.g. KLY-12
  title: z.string().min(1),
  description: z.string().default(''),
  type: TaskTypeSchema.default('task'),
  status: TaskStatusSchema.default('todo'),
  boardOrder: z.string().default('0|hzzzzz:'),
  priority: TaskPrioritySchema.default('medium'),
  assigneeIds: z.array(z.string()).default([]),
  reporterId: z.string(),
  labelIds: z.array(z.string()).default([]),
  milestoneId: z.string().optional(),
  roadmapItemId: z.string().optional(),
  parentId: z.string().optional(),
  blockedBy: z.array(z.string()).default([]),
  blocks: z.array(z.string()).default([]),
  startDate: z.date().optional(),
  dueDate: z.date().optional(),
  estimateHours: z.number().optional(),
  spentSeconds: z.number().default(0),
  checklist: z.array(z.object({
    id: z.string(),
    text: z.string(),
    done: z.boolean(),
  })).default([]),
  completedAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Task = z.infer<typeof TaskSchema>;

// ==========================================
// 6. Roadmap & Milestone Schemas
// ==========================================
export const RoadmapItemTypeSchema = z.enum(['milestone', 'epic', 'feature', 'release', 'checkpoint', 'note']);
export type RoadmapItemType = z.infer<typeof RoadmapItemTypeSchema>;

export const RoadmapItemStatusSchema = z.enum(['planned', 'in_progress', 'done', 'at_risk', 'blocked']);
export type RoadmapItemStatus = z.infer<typeof RoadmapItemStatusSchema>;

export const RoadmapItemSchema = z.object({
  id: z.string(),
  roadmapId: z.string(),
  projectId: z.string(),
  type: RoadmapItemTypeSchema.default('feature'),
  title: z.string().min(1),
  description: z.string().optional(),
  laneId: z.string().optional(),
  startMonth: z.string(), // e.g. 'Sep', 'Oct'
  endMonth: z.string().optional(),
  status: RoadmapItemStatusSchema.default('planned'),
  icon: z.string().default('diamond'),
  color: z.string().default('indigo'),
  progress: z.number().min(0).max(100).default(0),
});
export type RoadmapItem = z.infer<typeof RoadmapItemSchema>;

// ==========================================
// 7. Meeting Schemas
// ==========================================
export const MeetingStatusSchema = z.enum(['scheduled', 'live', 'ended', 'canceled']);
export type MeetingStatus = z.infer<typeof MeetingStatusSchema>;

export const MeetingSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().optional(),
  title: z.string().min(1),
  scheduledStart: z.date(),
  scheduledEnd: z.date(),
  timezone: z.string().default('UTC'),
  hostId: z.string(),
  participants: z.array(z.object({
    userId: z.string(),
    role: z.enum(['host', 'participant', 'guest']).default('participant'),
    status: z.enum(['accepted', 'declined', 'tentative', 'joined']).default('accepted'),
  })).default([]),
  roomName: z.string().optional(),
  status: MeetingStatusSchema.default('scheduled'),
  notes: z.string().optional(),
  actionItems: z.array(z.object({
    id: z.string(),
    text: z.string(),
    assigneeId: z.string().optional(),
    dueDate: z.date().optional(),
    taskId: z.string().optional(),
  })).default([]),
});
export type Meeting = z.infer<typeof MeetingSchema>;

// ==========================================
// 8. Activity Schemas
// ==========================================
export const ActivityEventSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().optional(),
  actor: z.object({
    type: z.enum(['user', 'system', 'integration', 'automation']).default('user'),
    id: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
  }),
  verb: z.string(), // e.g. 'task.completed', 'project.created'
  entityType: z.string(), // 'task', 'project', 'meeting', 'file'
  entityId: z.string(),
  entityTitle: z.string(),
  createdAt: z.date(),
});
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;
