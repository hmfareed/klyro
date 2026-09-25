import mongoose, { Schema, Document, Model } from 'mongoose';

// -------------------------------------------------------------
// User Model
// -------------------------------------------------------------
export interface IUserDocument extends Document {
  email: string;
  passwordHash?: string | null;
  googleId?: string | null;
  emailVerifiedAt?: Date | null;
  username: string;
  name: string;
  headline?: string;
  bio?: string;
  avatarUrl?: string;
  location?: string;
  website?: string;
  skills: string[];
  interests: string[];
  onboardingCompleted: boolean;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpiresAt?: Date | null;
  platformRole: 'user' | 'moderator' | 'admin' | 'super_admin';
  status: 'active' | 'suspended' | 'banned' | 'deleted';
  counters: {
    followers: number;
    following: number;
    posts: number;
    publicProjects: number;
  };
  lastActiveAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    googleId: { type: String, sparse: true, default: null },
    emailVerifiedAt: { type: Date, default: null },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    headline: { type: String, default: '' },
    bio: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    location: { type: String, default: '' },
    website: { type: String, default: '' },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    onboardingCompleted: { type: Boolean, default: false },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
    emailVerificationTokenHash: { type: String, default: null },
    emailVerificationExpiresAt: { type: Date, default: null },
    platformRole: {
      type: String,
      enum: ['user', 'moderator', 'admin', 'super_admin'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'banned', 'deleted'],
      default: 'active',
    },
    counters: {
      followers: { type: Number, default: 0 },
      following: { type: Number, default: 0 },
      posts: { type: Number, default: 0 },
      publicProjects: { type: Number, default: 0 },
    },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// -------------------------------------------------------------
// Workspace Model
// -------------------------------------------------------------
export interface IWorkspaceDocument extends Document {
  name: string;
  slug: string;
  ownerId: mongoose.Types.ObjectId;
  plan: 'free' | 'pro' | 'team';
  settings: {
    defaultProjectVisibility: 'private' | 'workspace' | 'public';
    aiEnabled: boolean;
    allowedEmailDomains: string[];
  };
  counters: {
    members: number;
    projects: number;
    storageBytes: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspaceDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['free', 'pro', 'team'], default: 'free' },
    settings: {
      defaultProjectVisibility: {
        type: String,
        enum: ['private', 'workspace', 'public'],
        default: 'workspace',
      },
      aiEnabled: { type: Boolean, default: true },
      allowedEmailDomains: { type: [String], default: [] },
    },
    counters: {
      members: { type: Number, default: 1 },
      projects: { type: Number, default: 0 },
      storageBytes: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// -------------------------------------------------------------
// Project Model
// -------------------------------------------------------------
export interface IProjectDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  key: string;
  description: string;
  icon: string;
  color: string;
  coverUrl?: string;
  tags: string[];
  visibility: 'private' | 'workspace' | 'public';
  status: 'planning' | 'active' | 'paused' | 'completed' | 'archived';
  startDate?: Date;
  targetDate?: Date;
  taskSeq: number;
  progress: {
    percent: number;
    health: 'on_track' | 'at_risk' | 'blocked';
    counts: {
      total: number;
      done: number;
      inProgress: number;
      blocked: number;
      overdue: number;
    };
  };
  counters: {
    members: number;
    stars: number;
    bookmarks: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProjectDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    key: { type: String, required: true, uppercase: true, trim: true, default: 'KLY' },
    description: { type: String, default: '' },
    icon: { type: String, default: 'folder' },
    color: { type: String, default: '#6366f1' },
    coverUrl: { type: String },
    tags: { type: [String], default: [] },
    visibility: {
      type: String,
      enum: ['private', 'workspace', 'public'],
      default: 'workspace',
      index: true,
    },
    status: {
      type: String,
      enum: ['planning', 'active', 'paused', 'completed', 'archived'],
      default: 'active',
    },
    startDate: { type: Date },
    targetDate: { type: Date },
    taskSeq: { type: Number, default: 0 },
    progress: {
      percent: { type: Number, default: 0 },
      health: {
        type: String,
        enum: ['on_track', 'at_risk', 'blocked'],
        default: 'on_track',
      },
      counts: {
        total: { type: Number, default: 0 },
        done: { type: Number, default: 0 },
        inProgress: { type: Number, default: 0 },
        blocked: { type: Number, default: 0 },
        overdue: { type: Number, default: 0 },
      },
    },
    counters: {
      members: { type: Number, default: 1 },
      stars: { type: Number, default: 0 },
      bookmarks: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

ProjectSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });

// -------------------------------------------------------------
// Task Model
// -------------------------------------------------------------
export interface ITaskDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  number: number;
  key: string;
  title: string;
  description: string;
  type: 'task' | 'bug' | 'feature' | 'chore';
  status: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled';
  boardOrder: string;
  priority: 'urgent' | 'high' | 'medium' | 'low' | 'none';
  assigneeIds: mongoose.Types.ObjectId[];
  reporterId: mongoose.Types.ObjectId;
  labelIds: mongoose.Types.ObjectId[];
  milestoneId?: mongoose.Types.ObjectId;
  roadmapItemId?: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId;
  blockedBy: mongoose.Types.ObjectId[];
  blocks: mongoose.Types.ObjectId[];
  startDate?: Date;
  dueDate?: Date;
  estimateHours?: number;
  spentSeconds: number;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<ITaskDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    number: { type: Number, required: true },
    key: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: {
      type: String,
      enum: ['task', 'bug', 'feature', 'chore'],
      default: 'task',
    },
    status: {
      type: String,
      enum: ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'],
      default: 'todo',
      index: true,
    },
    boardOrder: { type: String, default: '0|hzzzzz:' },
    priority: {
      type: String,
      enum: ['urgent', 'high', 'medium', 'low', 'none'],
      default: 'medium',
    },
    assigneeIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    labelIds: [{ type: Schema.Types.ObjectId }],
    milestoneId: { type: Schema.Types.ObjectId },
    roadmapItemId: { type: Schema.Types.ObjectId },
    parentId: { type: Schema.Types.ObjectId, ref: 'Task' },
    blockedBy: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
    blocks: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
    startDate: { type: Date },
    dueDate: { type: Date },
    estimateHours: { type: Number },
    spentSeconds: { type: Number, default: 0 },
    checklist: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        done: { type: Boolean, default: false },
      },
    ],
    completedAt: { type: Date },
  },
  { timestamps: true }
);

TaskSchema.index({ projectId: 1, number: 1 }, { unique: true });
TaskSchema.index({ projectId: 1, status: 1, boardOrder: 1 });

// -------------------------------------------------------------
// Meeting Model
// -------------------------------------------------------------
export interface IMeetingDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  title: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  timezone: string;
  hostId: mongoose.Types.ObjectId;
  status: 'scheduled' | 'live' | 'ended' | 'canceled';
  roomName?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MeetingSchema = new Schema<IMeetingDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    title: { type: String, required: true, trim: true },
    scheduledStart: { type: Date, required: true },
    scheduledEnd: { type: Date, required: true },
    timezone: { type: String, default: 'UTC' },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'ended', 'canceled'],
      default: 'scheduled',
    },
    roomName: { type: String },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

// -------------------------------------------------------------
// WorkspaceMember Model
// -------------------------------------------------------------
export interface IWorkspaceMemberDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'owner' | 'admin' | 'member' | 'guest';
  status: 'active' | 'suspended';
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceMemberSchema = new Schema<IWorkspaceMemberDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['owner', 'admin', 'member', 'guest'], default: 'member' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

WorkspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

// -------------------------------------------------------------
// Model Exports
// -------------------------------------------------------------
export const User: Model<IUserDocument> =
  mongoose.models.User || mongoose.model<IUserDocument>('User', UserSchema);

export const Workspace: Model<IWorkspaceDocument> =
  mongoose.models.Workspace || mongoose.model<IWorkspaceDocument>('Workspace', WorkspaceSchema);

export const WorkspaceMember: Model<IWorkspaceMemberDocument> =
  mongoose.models.WorkspaceMember ||
  mongoose.model<IWorkspaceMemberDocument>('WorkspaceMember', WorkspaceMemberSchema);

export const Project: Model<IProjectDocument> =
  mongoose.models.Project || mongoose.model<IProjectDocument>('Project', ProjectSchema);

export const Task: Model<ITaskDocument> =
  mongoose.models.Task || mongoose.model<ITaskDocument>('Task', TaskSchema);

export const Meeting: Model<IMeetingDocument> =
  mongoose.models.Meeting || mongoose.model<IMeetingDocument>('Meeting', MeetingSchema);

