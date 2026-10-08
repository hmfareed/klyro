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
  coverImageUrl?: string;
  jobTitle?: string;
  company?: string;
  phone?: string;
  timezone?: string;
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
  // Account separation (Jira-style): 'personal' = solo-only, can never own/join
  // an organization or invite others. 'team' = can create/join organizations.
  accountType: 'personal' | 'team';
  subscription?: {
    plan: 'free' | 'pro' | 'team';
    status: 'active' | 'past_due' | 'canceled' | 'incomplete';
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    currentPeriodEnd?: Date | null;
  };
  tokenVersion: number;
  notificationSettings?: {
    events: Record<string, boolean>;
    channels: Record<string, boolean>;
  };
  isVerified?: boolean;
  profileVisibility?: 'public' | 'workspace' | 'private';
  activityVisibility?: 'everyone' | 'workspace' | 'team' | 'nobody';
  hiddenActivityEventIds?: string[];
  showAchievements?: boolean;
  messagePermission?: 'everyone' | 'workspace' | 'team' | 'following' | 'nobody';
  privacySections?: {
    projects: boolean;
    teams: boolean;
    achievements: boolean;
    activity: boolean;
    skills: boolean;
    socialLinks: boolean;
    followers: boolean;
    following: boolean;
  };
  counters: {
    followers: number;
    following: number;
    posts: number;
    publicProjects: number;
  };
  twoFactor?: {
    enabled: boolean;
    secretEncrypted?: string | null;
    recoveryCodeHashes?: string[];
    confirmedAt?: Date | null;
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
    coverImageUrl: { type: String, default: '' },
    jobTitle: { type: String, default: '' },
    company: { type: String, default: '' },
    phone: { type: String, default: '' },
    timezone: { type: String, default: '' },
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
    accountType: {
      type: String,
      enum: ['personal', 'team'],
      default: 'team',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'banned', 'deleted'],
      default: 'active',
    },
    tokenVersion: { type: Number, default: 0 },
    subscription: {
      plan: { type: String, enum: ['free', 'pro', 'team'], default: 'free' },
      status: {
        type: String,
        enum: ['active', 'past_due', 'canceled', 'incomplete'],
        default: 'active',
      },
      stripeCustomerId: { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd: { type: Date, default: null },
    },
    notificationSettings: {
      events: {
        teamInvitations: { type: Boolean, default: true },
        spaceInvitations: { type: Boolean, default: true },
        followRequests: { type: Boolean, default: true },
        newFollowers: { type: Boolean, default: true },
        messageRequests: { type: Boolean, default: true },
        messages: { type: Boolean, default: true },
        achievementUnlocked: { type: Boolean, default: true },
        projectActivity: { type: Boolean, default: true },
        roadmapActivity: { type: Boolean, default: true },
        mentions: { type: Boolean, default: true },
      },
      channels: {
        inApp: { type: Boolean, default: true },
        email: { type: Boolean, default: false },
        push: { type: Boolean, default: false },
      },
    },
    isVerified: { type: Boolean, default: false },
    profileVisibility: {
      type: String,
      enum: ['public', 'workspace', 'private'],
      default: 'workspace',
    },
    activityVisibility: {
      type: String,
      enum: ['everyone', 'workspace', 'team', 'nobody'],
      default: 'workspace',
    },
    hiddenActivityEventIds: { type: [String], default: [] },
    showAchievements: { type: Boolean, default: true },
    messagePermission: {
      type: String,
      enum: ['everyone', 'workspace', 'team', 'following', 'nobody'],
      default: 'workspace',
    },
    privacySections: {
      projects: { type: Boolean, default: true },
      teams: { type: Boolean, default: true },
      achievements: { type: Boolean, default: true },
      activity: { type: Boolean, default: true },
      skills: { type: Boolean, default: true },
      socialLinks: { type: Boolean, default: true },
      followers: { type: Boolean, default: true },
      following: { type: Boolean, default: true },
    },
    counters: {
      followers: { type: Number, default: 0 },
      following: { type: Number, default: 0 },
      posts: { type: Number, default: 0 },
      publicProjects: { type: Number, default: 0 },
    },
    twoFactor: {
      enabled: { type: Boolean, default: false },
      secretEncrypted: { type: String, default: null },
      recoveryCodeHashes: { type: [String], default: [] },
      confirmedAt: { type: Date, default: null },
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
  // 'personal' = solo workspace owned by a personal account: single member,
  // no invites, no organization linkage. 'team' = shared workspace.
  kind: 'personal' | 'team';
  taskSeq: number;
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
    kind: { type: String, enum: ['personal', 'team'], default: 'team' },
    taskSeq: { type: Number, default: 0 },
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
  // §32 — the project's primary owning team. Participating teams live in ProjectTeam.
  teamId?: mongoose.Types.ObjectId;
  ownerTeamId?: mongoose.Types.ObjectId | null;
  organizationId?: mongoose.Types.ObjectId | null;
  contributingTeamIds?: mongoose.Types.ObjectId[];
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
  /** JSM-style request types: templated portal forms that create tasks. */
  requestTypes: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    taskType: 'task' | 'bug' | 'feature' | 'chore';
    priority: 'urgent' | 'high' | 'medium' | 'low' | 'none' | 'no_priority';
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProjectDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    key: { type: String, required: true, uppercase: true, trim: true, default: 'KLY' },
    description: { type: String, default: '' },
    icon: { type: String, default: 'folder' },
    color: { type: String, default: '#6366f1' },
    coverUrl: { type: String },
    tags: { type: [String], default: [] },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    ownerTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    contributingTeamIds: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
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
    requestTypes: {
      type: [
        {
          id: { type: String, required: true },
          name: { type: String, required: true, trim: true },
          description: { type: String, default: '' },
          icon: { type: String, default: 'help' },
          taskType: {
            type: String,
            enum: ['task', 'bug', 'feature', 'chore'],
            default: 'task',
          },
          priority: {
            type: String,
            enum: ['urgent', 'high', 'medium', 'low', 'none', 'no_priority'],
            default: 'medium',
          },
          createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

ProjectSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });

// -------------------------------------------------------------
// Task Model — first-class work object (§1-2, §6, §56, §64)
// Personal (projectId null) | Project | Shared (via TaskAccess).
// Key stable across moves (§6). Soft lifecycle: active →
// archived → trash → permanent deletion (§64).
// -------------------------------------------------------------
export interface ITaskDocument extends Document {
  projectId?: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  number: number;
  key: string;
  title: string;
  description: string;
  type: 'task' | 'bug' | 'feature' | 'chore';
  status:
    | 'backlog'
    | 'planned'
    | 'ready'
    | 'todo'
    | 'in_progress'
    | 'in_review'
    | 'blocked'
    | 'done'
    | 'canceled'
    | 'cancelled';
  boardOrder: string;
  priority: 'urgent' | 'high' | 'medium' | 'low' | 'none' | 'no_priority';
  ownerId: mongoose.Types.ObjectId;
  assigneeIds: mongoose.Types.ObjectId[];
  reporterId: mongoose.Types.ObjectId;
  labelIds: mongoose.Types.ObjectId[];
  teamId?: mongoose.Types.ObjectId | null;
  milestoneId?: mongoose.Types.ObjectId;
  sprintId?: mongoose.Types.ObjectId | null;
  storyPoints?: number;
  roadmapItemId?: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId;
  blockedBy: mongoose.Types.ObjectId[];
  blocks: mongoose.Types.ObjectId[];
  startDate?: Date;
  dueDate?: Date;
  estimateHours?: number;
  spentSeconds: number;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  attachments?: Array<{
    id: string;
    name: string;
    size: number;
    mimeType: string;
    key: string;
    url: string;
    uploadedBy?: string;
    createdAt?: Date;
  }>;
  version: number;
  completedAt?: Date;
  archivedAt?: Date | null;
  trashedAt?: Date | null;
  researchItems?: Array<{
    id: string;
    title: string;
    url: string;
    source: string;
    createdAt?: Date;
  }>;
  vcsBranches?: Array<{ name: string; url?: string; createdAt: Date }>;
  vcsPullRequests?: Array<{
    id: string;
    number: number;
    title: string;
    url: string;
    state: 'open' | 'closed' | 'merged';
    checksStatus: 'pending' | 'success' | 'failure';
    branch: string;
    createdAt: Date;
    mergedAt?: Date;
  }>;
  vcsCommits?: Array<{
    sha: string;
    message: string;
    author: string;
    url: string;
    timestamp: Date;
  }>;
  customFieldValues?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<ITaskDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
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
      enum: [
        'backlog',
        'planned',
        'ready',
        'todo',
        'in_progress',
        'in_review',
        'blocked',
        'done',
        'canceled',
        'cancelled',
      ],
      default: 'todo',
      index: true,
    },
    boardOrder: { type: String, default: '0|hzzzzz:' },
    priority: {
      type: String,
      enum: ['urgent', 'high', 'medium', 'low', 'none', 'no_priority'],
      default: 'medium',
    },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assigneeIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    labelIds: [{ type: Schema.Types.ObjectId }],
    milestoneId: { type: Schema.Types.ObjectId },
    sprintId: { type: Schema.Types.ObjectId, ref: 'Sprint', default: null, index: true },
    storyPoints: { type: Number, default: null },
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
    attachments: [
      {
        id: { type: String, required: true },
        name: { type: String, required: true },
        size: { type: Number, required: true },
        mimeType: { type: String, required: true },
        key: { type: String, required: true },
        url: { type: String, required: true },
        uploadedBy: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    version: { type: Number, default: 1 },
    completedAt: { type: Date },
    researchItems: [
      {
        id: { type: String, required: true },
        title: { type: String, required: true, maxlength: 200 },
        url: { type: String, required: true, maxlength: 2000 },
        source: { type: String, default: 'link' },
        createdAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    archivedAt: { type: Date, default: null },
    trashedAt: { type: Date, default: null },
    vcsBranches: [
      {
        name: { type: String, required: true },
        url: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    vcsPullRequests: [
      {
        id: { type: String, required: true },
        number: { type: Number, required: true },
        title: { type: String, required: true },
        url: { type: String, required: true },
        state: { type: String, enum: ['open', 'closed', 'merged'], default: 'open' },
        checksStatus: { type: String, enum: ['pending', 'success', 'failure'], default: 'pending' },
        branch: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
        mergedAt: { type: Date },
      },
    ],
    vcsCommits: [
      {
        sha: { type: String, required: true },
        message: { type: String, required: true },
        author: { type: String, required: true },
        url: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    customFieldValues: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

TaskSchema.index({ projectId: 1, number: 1 }, { unique: true, sparse: true });
TaskSchema.index({ workspaceId: 1, number: 1 });
TaskSchema.index({ projectId: 1, status: 1, boardOrder: 1 });
TaskSchema.index({ workspaceId: 1, archivedAt: 1, trashedAt: 1 });

// -------------------------------------------------------------
// TaskAccess Model (§54) — canonical task, many accessors (§74).
// Joining NEVER duplicates the task; workspaces are views.
// -------------------------------------------------------------
export interface ITaskAccessDocument extends Document {
  taskId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'viewer' | 'commenter' | 'editor' | 'owner';
  source: 'OWNER' | 'DIRECT_INVITE' | 'SHARE_KEY' | 'ORGANIZATION' | 'PROJECT';
  createdAt: Date;
  updatedAt: Date;
}

const TaskAccessSchema = new Schema<ITaskAccessDocument>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['viewer', 'commenter', 'editor', 'owner'],
      required: true,
    },
    source: {
      type: String,
      enum: ['OWNER', 'DIRECT_INVITE', 'SHARE_KEY', 'ORGANIZATION', 'PROJECT'],
      required: true,
    },
  },
  { timestamps: true }
);

TaskAccessSchema.index({ taskId: 1, userId: 1 }, { unique: true });

// -------------------------------------------------------------
// Sprint Model (Agile Scrum / Sprints & Burndown)
// -------------------------------------------------------------
export type SprintStatus = 'planned' | 'active' | 'completed' | 'cancelled';

export interface ISprintSnapshot {
  date: Date;
  remainingPoints: number;
  remainingTasks: number;
  completedPoints: number;
}

export interface ISprintDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  name: string;
  goal?: string;
  status: SprintStatus;
  startDate: Date;
  endDate: Date;
  completedAt?: Date | null;
  totalPoints?: number;
  completedPoints?: number;
  snapshots?: ISprintSnapshot[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SprintSchema = new Schema<ISprintDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    goal: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['planned', 'active', 'completed', 'cancelled'],
      default: 'planned',
      index: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    totalPoints: { type: Number, default: 0 },
    completedPoints: { type: Number, default: 0 },
    snapshots: [
      {
        date: { type: Date, required: true },
        remainingPoints: { type: Number, required: true },
        remainingTasks: { type: Number, required: true },
        completedPoints: { type: Number, required: true },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

SprintSchema.index({ projectId: 1, status: 1 });
SprintSchema.index({ projectId: 1, startDate: 1 });

export const Sprint: Model<ISprintDocument> =
  mongoose.models.Sprint || mongoose.model<ISprintDocument>('Sprint', SprintSchema);


// -------------------------------------------------------------
// TaskShareLink Model (§55) — store ONLY tokenHash, never raw.
// token format: KLY-TASK-XXXXXX (cryptographically random).
// Existing collaborators keep access after regenerate (§50).
// -------------------------------------------------------------
export interface ITaskShareLinkDocument extends Document {
  taskId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  tokenHash: string;
  permission: 'view' | 'comment' | 'edit';
  expiresAt?: Date | null;
  maxUses: number; // 0 = unlimited
  useCount: number;
  revokedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TaskShareLinkSchema = new Schema<ITaskShareLinkDocument>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    permission: { type: String, enum: ['view', 'comment', 'edit'], default: 'view' },
    expiresAt: { type: Date, default: null },
    maxUses: { type: Number, default: 0 },
    useCount: { type: Number, default: 0 },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TaskShareLinkSchema.index({ taskId: 1, revokedAt: 1 });

// -------------------------------------------------------------
// Meeting Model
// -------------------------------------------------------------
export interface IMeetingDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  title: string;
  agenda: Array<{ id: string; text: string; done: boolean; order: number }>;
  scheduledStart: Date;
  scheduledEnd: Date;
  timezone: string;
  hostId: mongoose.Types.ObjectId;
  participants: Array<{
    userId: mongoose.Types.ObjectId;
    role: 'host' | 'co-host' | 'participant' | 'guest';
    status: 'accepted' | 'declined' | 'tentative' | 'joined';
  }>;
  status: 'scheduled' | 'live' | 'ended' | 'canceled';
  roomName?: string;
  isLocked?: boolean;
  waitingParticipants?: Array<{
    userId: mongoose.Types.ObjectId;
    name: string;
    requestedAt: Date;
  }>;
  recording?: {
    status: 'idle' | 'recording' | 'saved';
    recordingUrl?: string;
    duration?: number;
    startedAt?: Date;
    stoppedAt?: Date;
  };
  notes?: string;
  actionItems: Array<{
    id: string;
    text: string;
    assigneeId?: mongoose.Types.ObjectId;
    dueDate?: Date;
    taskId?: mongoose.Types.ObjectId;
    done?: boolean;
  }>;
  startedAt?: Date;
  endedAt?: Date;
  aiSummary?: string;
  keyDecisions?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const MeetingSchema = new Schema<IMeetingDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    title: { type: String, required: true, trim: true },
    agenda: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        done: { type: Boolean, default: false },
        order: { type: Number, default: 0 },
      },
    ],
    scheduledStart: { type: Date, required: true },
    scheduledEnd: { type: Date, required: true },
    timezone: { type: String, default: 'UTC' },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        role: { type: String, enum: ['host', 'co-host', 'participant', 'guest'], default: 'participant' },
        status: { type: String, enum: ['accepted', 'declined', 'tentative', 'joined'], default: 'accepted' },
      },
    ],
    status: {
      type: String,
      enum: ['scheduled', 'live', 'ended', 'canceled'],
      default: 'scheduled',
    },
    roomName: { type: String, index: true, sparse: true },
    isLocked: { type: Boolean, default: false },
    waitingParticipants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        name: { type: String },
        requestedAt: { type: Date, default: Date.now },
      },
    ],
    recording: {
      status: { type: String, enum: ['idle', 'recording', 'saved'], default: 'idle' },
      recordingUrl: { type: String },
      duration: { type: Number },
      startedAt: { type: Date },
      stoppedAt: { type: Date },
    },
    notes: { type: String, default: '' },
    actionItems: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
        dueDate: { type: Date },
        taskId: { type: Schema.Types.ObjectId, ref: 'Task' },
        done: { type: Boolean, default: false },
      },
    ],
    startedAt: { type: Date },
    endedAt: { type: Date },
    aiSummary: { type: String, default: '' },
    keyDecisions: [{ type: String }],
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
// ProjectMember Model
// -------------------------------------------------------------
export interface IProjectMemberDocument extends Document {
    projectId: mongoose.Types.ObjectId;
    workspaceId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    role: 'owner' | 'maintainer' | 'contributor' | 'viewer';
    status: 'active' | 'suspended' | 'invited';
  createdAt: Date;
  updatedAt: Date;
}

const ProjectMemberSchema = new Schema<IProjectMemberDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      role: { type: String, enum: ['owner', 'maintainer', 'contributor', 'viewer'], default: 'contributor' },
      status: { type: String, enum: ['active', 'suspended', 'invited'], default: 'active' },
  },
  { timestamps: true }
);

ProjectMemberSchema.index({ projectId: 1, userId: 1 }, { unique: true });

// -------------------------------------------------------------
// Milestone Model
// -------------------------------------------------------------
export interface IMilestoneDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  dueDate?: Date;
  status: 'open' | 'in_progress' | 'completed' | 'missed';
  order: number;
  progress: {
    total: number;
    done: number;
    percent: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const MilestoneSchema = new Schema<IMilestoneDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed', 'missed'],
      default: 'open',
    },
    order: { type: Number, default: 0 },
    progress: {
      total: { type: Number, default: 0 },
      done: { type: Number, default: 0 },
      percent: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

MilestoneSchema.index({ projectId: 1, order: 1 });

// -------------------------------------------------------------
// Label Model
// -------------------------------------------------------------
export interface ILabelDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  name: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

const LabelSchema = new Schema<ILabelDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, default: '#6366f1' },
  },
  { timestamps: true }
);

LabelSchema.index({ projectId: 1, name: 1 }, { unique: true });

// -------------------------------------------------------------
// Comment Model
// -------------------------------------------------------------
export interface ICommentDocument extends Document {
  entityType: 'task' | 'roadmapItem' | 'roadmap' | 'post' | 'milestone';
  entityId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  body: string;
  mentions: mongoose.Types.ObjectId[];
  parentId?: mongoose.Types.ObjectId;
  editedAt?: Date;
  deletedAt?: Date;
  reactions: any;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<ICommentDocument>(
  {
    entityType: {
      type: String,
      enum: ['task', 'roadmapItem', 'roadmap', 'post', 'milestone'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true },
    mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    parentId: { type: Schema.Types.ObjectId, ref: 'Comment' },
    editedAt: { type: Date },
    deletedAt: { type: Date },
    reactions: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

CommentSchema.index({ entityType: 1, entityId: 1, _id: -1 });
CommentSchema.index({ parentId: 1 });

// -------------------------------------------------------------
// Invitation Model
// -------------------------------------------------------------
export interface IInvitationDocument extends Document {
  scope: 'workspace' | 'project' | 'organization';
  workspaceId?: mongoose.Types.ObjectId;
  organizationId?: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  teamIds?: mongoose.Types.ObjectId[];
  email?: string;
  userId?: mongoose.Types.ObjectId;
  role: string;
  tokenHash: string;
  kind: 'email' | 'link' | 'user';
  isPrimary: boolean;
  maxUses: number;
  usedCount: number;
  expiresAt: Date;
  status: 'pending' | 'accepted' | 'revoked' | 'expired' | 'declined';
  invitedBy: mongoose.Types.ObjectId;
  acceptedBy?: mongoose.Types.ObjectId;
  declinedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitationDocument>(
  {
    scope: { type: String, enum: ['workspace', 'project', 'organization'], required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: false, default: null },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    teamIds: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    email: { type: String, lowercase: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    role: { type: String, required: true },
    tokenHash: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['email', 'link', 'user'], default: 'link' },
    isPrimary: { type: Boolean, default: false },
    maxUses: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'revoked', 'expired', 'declined'],
      default: 'pending',
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    acceptedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    declinedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

InvitationSchema.index({ workspaceId: 1, status: 1 });

// -------------------------------------------------------------
// JoinRequest Model
// -------------------------------------------------------------
export interface IJoinRequestDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  message: string;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const JoinRequestSchema = new Schema<IJoinRequestDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'withdrawn'],
      default: 'pending',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

JoinRequestSchema.index(
  { projectId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);

// -------------------------------------------------------------
// ActivityEvent Model
// -------------------------------------------------------------
export interface IActivityEventDocument extends Document {
  /** Optional: organization-scoped events are not tied to a personal workspace. */
  workspaceId?: mongoose.Types.ObjectId | null;
  projectId?: mongoose.Types.ObjectId;
  actor: {
    type: 'user' | 'system' | 'integration' | 'automation';
    id: mongoose.Types.ObjectId;
    name: string;
    avatarUrl?: string;
  };
  verb: string;
  entityType: string;
  entityId: mongoose.Types.ObjectId;
  entityTitle: string;
  before?: any;
  after?: any;
  meta?: any;
  source: 'klyro' | 'github' | 'vercel' | 'figma' | 'slack';
  createdAt: Date;
  updatedAt: Date;
}

const ActivityEventSchema = new Schema<IActivityEventDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    actor: {
      type: {
        type: String,
        enum: ['user', 'system', 'integration', 'automation'],
        default: 'user',
      },
      id: { type: Schema.Types.ObjectId, required: true },
      name: { type: String, default: '' },
      avatarUrl: { type: String },
    },
    verb: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    entityTitle: { type: String, default: '' },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    meta: { type: Schema.Types.Mixed },
    source: {
      type: String,
      enum: ['klyro', 'github', 'vercel', 'figma', 'slack'],
      default: 'klyro',
    },
  },
  { timestamps: true }
);

ActivityEventSchema.index({ projectId: 1, _id: -1 });
ActivityEventSchema.index({ entityType: 1, entityId: 1, _id: -1 });

// -------------------------------------------------------------
// Notification Model
// -------------------------------------------------------------
export interface INotificationDocument extends Document {
  userId: mongoose.Types.ObjectId;
  type: string;
  actorId?: mongoose.Types.ObjectId;
  entityType?: string;
  entityId?: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  workspaceId?: mongoose.Types.ObjectId;
  title: string;
  body: string;
  url: string;
  readAt?: Date | null;
  seenAt?: Date | null;
  groupKey?: string;
  status?: 'pending' | 'accepted' | 'declined' | null;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    entityType: { type: String },
    entityId: { type: Schema.Types.ObjectId },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace' },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    url: { type: String, default: '' },
    readAt: { type: Date, default: null },
    seenAt: { type: Date, default: null },
    groupKey: { type: String },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: null,
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, readAt: 1, _id: -1 });

// -------------------------------------------------------------
// Outbox Model
// -------------------------------------------------------------
export interface IOutboxDocument extends Document {
  type: string;
  payload: any;
  status: 'pending' | 'processing' | 'done' | 'failed';
  attempts: number;
  availableAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OutboxSchema = new Schema<IOutboxDocument>(
  {
    type: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'done', 'failed'],
      default: 'pending',
    },
    attempts: { type: Number, default: 0 },
    availableAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

OutboxSchema.index({ status: 1, availableAt: 1 });

// -------------------------------------------------------------
// Roadmap Model — Visual Workspace Engine root
// Spec §4-5, §13-18, §56, §64: canvas viewport, settings,
// templates, sharing. Backward-compatible: all new fields optional
// with sensible defaults.
// -------------------------------------------------------------
export interface IRoadmapDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  workspaceId?: mongoose.Types.ObjectId;
  ownerId?: mongoose.Types.ObjectId;
  name: string;
  description: string;
  viewDefaults: {
    mode: 'timeline' | 'graph' | 'board' | 'canvas';
    zoom: 'week' | 'month' | 'quarter';
    showDependencies: boolean;
    showIcons: boolean;
    showProgress: boolean;
  };
  // Infinite canvas viewport (Spec §4)
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
  // Canvas settings: grid, snapping, background
  settings: {
    grid: boolean;
    gridSize: number;
    snapToGrid: boolean;
    background: string;
  };
  lanes: Array<{ id: string; name: string; color: string; order: number }>;
  theme: string;
  shareToken?: string;
  shareEnabled: boolean;
  // Template support (Spec §15)
  isTemplate: boolean;
  templateKey?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const RoadmapSchema = new Schema<IRoadmapDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    viewDefaults: {
      mode: { type: String, enum: ['timeline', 'graph', 'board', 'canvas'], default: 'timeline' },
      zoom: { type: String, enum: ['week', 'month', 'quarter'], default: 'month' },
      showDependencies: { type: Boolean, default: true },
      showIcons: { type: Boolean, default: true },
      showProgress: { type: Boolean, default: true },
    },
    viewport: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      zoom: { type: Number, default: 1 },
    },
    settings: {
      grid: { type: Boolean, default: true },
      gridSize: { type: Number, default: 20 },
      snapToGrid: { type: Boolean, default: true },
      background: { type: String, default: '#F8FAFC' },
    },
    lanes: [
      {
        id: { type: String, required: true },
        name: { type: String, required: true },
        color: { type: String, default: '#3b82f6' },
        order: { type: Number, default: 0 },
      },
    ],
    theme: { type: String, default: 'light' },
    shareToken: { type: String },
    shareEnabled: { type: Boolean, default: false },
    isTemplate: { type: Boolean, default: false },
    templateKey: { type: String },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

// -------------------------------------------------------------
// RoadmapItem Model — canvas object (Spec §6-14, §56)
// A roadmap object is either a timeline deliverable (legacy) or a
// free-placed canvas object: shape | text | date | task | frame |
// milestone | epic | feature | release | checkpoint | note.
// Canvas geometry (x,y,w,h,rotation), style, content, and live links
// to tasks/milestones/calendar events are all stored here so the
// same data can render to timeline, board, list, canvas, SVG, PNG.
// -------------------------------------------------------------
export type RoadmapObjectType =
  | 'milestone'
  | 'epic'
  | 'feature'
  | 'release'
  | 'checkpoint'
  | 'note'
  | 'shape'
  | 'text'
  | 'date'
  | 'task'
  | 'frame'
  | 'section'
  | 'goal'
  | 'project'
  | 'phase'
  | 'decision'
  | 'risk'
  | 'event'
  | 'meeting'
  | 'sticky-note'
  | 'person'
  | 'image'
  | 'link'
  | 'file'
  | 'pen'
  | 'line'
  | 'arrow'
  | 'connector'
  | 'header'
  | 'phase'
  | 'metric'
  | 'progress'
  | 'team'
  | 'release';

export interface IRoadmapItemDocument extends Document {
  roadmapId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  type: RoadmapObjectType;
  title: string;
  description: string;
  laneId?: string;
  start: Date;
  end?: Date;
  status: 'planned' | 'in_progress' | 'done' | 'at_risk' | 'blocked';
  icon: string;
  color: string;
  dependsOn: Array<{ itemId: mongoose.Types.ObjectId; type: 'finish_to_start' | 'start_to_start' }>;
  milestoneId?: mongoose.Types.ObjectId;
  taskFilter?: any;
  // --- Canvas geometry (Spec §4) ---
  position?: { x: number; y: number };
  width?: number;
  height?: number;
  rotation?: number;
  zIndex?: number;
  // Shape kind for type='shape' (Spec §6): rectangle, rounded-rect,
  // circle, ellipse, triangle, diamond, hexagon, parallelogram,
  // star, cloud, document, database, server, person, folder...
  shapeKind?: string;
  // Free-form content + visual style (Spec §7, §9, §10)
  // content: { text, font, size, weight, dateMeta... }
  // style: { fill, border, borderWidth, radius, opacity, shadow... }
  content?: any;
  style?: any;
  // --- Live links (Spec §11-12): canvas object <-> real objects ---
  linkedTaskId?: mongoose.Types.ObjectId;
  linkedProjectId?: mongoose.Types.ObjectId;
  linkedMilestoneId?: mongoose.Types.ObjectId;
  linkedCalendarEventId?: mongoose.Types.ObjectId;
  // --- Frames / grouping / layers (Spec §13-14) ---
  frameId?: string;
  groupId?: string;
  locked?: boolean;
  hidden?: boolean;
  progress: number;
  createdAt: Date;
  updatedAt: Date;
}

const RoadmapItemSchema = new Schema<IRoadmapItemDocument>(
  {
    roadmapId: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    type: {
      type: String,
      enum: [
        'milestone',
        'epic',
        'feature',
        'release',
        'checkpoint',
        'note',
        'shape',
        'text',
        'date',
        'task',
        'frame',
        'section',
        'goal',
        'project',
        'phase',
        'decision',
        'risk',
        'event',
        'meeting',
        'sticky-note',
        'person',
        'image',
        'link',
        'file',
        'pen',
        'line',
        'arrow',
        'connector',
        'header',
        'phase',
        'metric',
        'progress',
        'team',
        'release',
      ],
      default: 'feature',
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    laneId: { type: String },
    start: { type: Date, required: true },
    end: { type: Date },
    status: {
      type: String,
      enum: ['planned', 'in_progress', 'done', 'at_risk', 'blocked'],
      default: 'planned',
    },
    icon: { type: String, default: 'sparkles' },
    color: { type: String, default: 'blue' },
    dependsOn: [
      {
        itemId: { type: Schema.Types.ObjectId, ref: 'RoadmapItem' },
        type: { type: String, enum: ['finish_to_start', 'start_to_start'], default: 'finish_to_start' },
      },
    ],
    milestoneId: { type: Schema.Types.ObjectId, ref: 'Milestone' },
    taskFilter: { type: Schema.Types.Mixed },
    position: {
      x: { type: Number },
      y: { type: Number },
    },
    width: { type: Number },
    height: { type: Number },
    rotation: { type: Number, default: 0 },
    zIndex: { type: Number, default: 0 },
    shapeKind: { type: String },
    content: { type: Schema.Types.Mixed },
    style: { type: Schema.Types.Mixed },
    linkedTaskId: { type: Schema.Types.ObjectId, ref: 'Task' },
    linkedProjectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    linkedMilestoneId: { type: Schema.Types.ObjectId, ref: 'Milestone' },
    linkedCalendarEventId: { type: Schema.Types.ObjectId, ref: 'Meeting' },
    frameId: { type: String },
    groupId: { type: String },
    locked: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    progress: { type: Number, default: 0, min: 0, max: 100 },
  },
  { timestamps: true }
);

RoadmapItemSchema.index({ roadmapId: 1, frameId: 1 });
RoadmapItemSchema.index({ linkedTaskId: 1 });

// -------------------------------------------------------------
// RoadmapConnection Model — lines & arrows (Spec §8)
// Straight | elbow | curved | orthogonal, with arrow heads and
// semantic labels (Requires, Depends on, Leads to, Blocks...).
// -------------------------------------------------------------
export interface IRoadmapConnectionDocument extends Document {
  roadmapId: mongoose.Types.ObjectId;
  sourceObjectId: mongoose.Types.ObjectId;
  targetObjectId: mongoose.Types.ObjectId;
  sourceAnchor?: string;
  targetAnchor?: string;
  connectionType: 'straight' | 'elbow' | 'curved' | 'orthogonal';
  arrowStyle: 'none' | 'end' | 'both' | 'dot';
  startArrow?: string;
  endArrow?: string;
  semanticType?: string;
  label?: string;
  style?: any;
  createdAt: Date;
  updatedAt: Date;
}

const RoadmapConnectionSchema = new Schema<IRoadmapConnectionDocument>(
  {
    roadmapId: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true, index: true },
    sourceObjectId: { type: Schema.Types.ObjectId, ref: 'RoadmapItem', required: true, index: true },
    targetObjectId: { type: Schema.Types.ObjectId, ref: 'RoadmapItem', required: true, index: true },
    sourceAnchor: { type: String },
    targetAnchor: { type: String },
    connectionType: {
      type: String,
      enum: ['straight', 'elbow', 'curved', 'orthogonal'],
      default: 'straight',
    },
    arrowStyle: { type: String, enum: ['none', 'end', 'both', 'dot'], default: 'end' },
    startArrow: { type: String },
    endArrow: { type: String },
    semanticType: { type: String },
    label: { type: String, default: '' },
    style: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

RoadmapConnectionSchema.index({ roadmapId: 1, sourceObjectId: 1 });
RoadmapConnectionSchema.index({ roadmapId: 1, targetObjectId: 1 });

// -------------------------------------------------------------
// RoadmapSnapshot Model — version history (Spec §16)
// -------------------------------------------------------------
export interface IRoadmapSnapshotDocument extends Document {
  roadmapId: mongoose.Types.ObjectId;
  version: number;
  note?: string;
  data: any;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const RoadmapSnapshotSchema = new Schema<IRoadmapSnapshotDocument>(
  {
    roadmapId: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
    version: { type: Number, required: true },
    note: { type: String, default: '' },
    data: { type: Schema.Types.Mixed, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

RoadmapSnapshotSchema.index({ roadmapId: 1, version: -1 });

// -------------------------------------------------------------
// UserFollow Model — Step 2 (§§11-13)
// Following is NOT team membership. status pending = follow request
// on private profiles; active = following.
// -------------------------------------------------------------
export type UserFollowStatus = 'active' | 'pending';

export interface IUserFollowDocument extends Document {
  followerId: mongoose.Types.ObjectId;
  followingId: mongoose.Types.ObjectId;
  status: UserFollowStatus;
  createdAt: Date;
  updatedAt: Date;
}

const UserFollowSchema = new Schema<IUserFollowDocument>(
  {
    followerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    followingId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['active', 'pending'], default: 'active' },
  },
  { timestamps: true }
);

UserFollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
UserFollowSchema.index({ followingId: 1, status: 1, createdAt: -1 });
UserFollowSchema.index({ followerId: 1, status: 1, createdAt: -1 });

// -------------------------------------------------------------
// UserSocialLink Model — Step 2 (§§8-9)
// Display-only professional/social URLs. NEVER implies OAuth access
// (see Connected Accounts, derived from User.googleId etc.).
// -------------------------------------------------------------
export type SocialLinkPlatform =
  | 'github'
  | 'linkedin'
  | 'x'
  | 'dribbble'
  | 'behance'
  | 'website'
  | 'other';

export interface IUserSocialLinkDocument extends Document {
  userId: mongoose.Types.ObjectId;
  platform: SocialLinkPlatform;
  url: string;
  label?: string;
  isVisible: boolean;
  visibility: 'everyone' | 'workspace' | 'team' | 'only-me';
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSocialLinkSchema = new Schema<IUserSocialLinkDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    platform: {
      type: String,
      enum: ['github', 'linkedin', 'x', 'dribbble', 'behance', 'website', 'other'],
      required: true,
    },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    label: { type: String, default: '', maxlength: 80 },
    isVisible: { type: Boolean, default: true },
    visibility: {
      type: String,
      enum: ['everyone', 'workspace', 'team', 'only-me'],
      default: 'everyone',
    },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

UserSocialLinkSchema.index({ userId: 1, sortOrder: 1 });

// -------------------------------------------------------------
// -------------------------------------------------------------
// Organization Model — §39
// The company / top-level security boundary. A Workspace is a
// personal space; an Organization is shared. Organization is the
// canonical parent of Teams (§40, §50).
// -------------------------------------------------------------
export interface IOrganizationDocument extends Document {
  name: string;
  slug: string;
  description: string;
  logoUrl: string;
  createdBy: mongoose.Types.ObjectId;
  ownerId?: mongoose.Types.ObjectId;
  size?: string;
  industry?: string;
  settings: {
    onlyAdminsCreateTeams: boolean;
    allowMemberJoinRequests: boolean;
    guestsCanJoinTeams: boolean;
    allowExternalInvitations: boolean;
    defaultTeamVisibility: 'workspace' | 'private' | 'open' | 'invite_only';
    whoCanCreateTeams?: 'owner_admin' | 'any_member';
    whoCanCreateProjects?: 'owner_admin' | 'any_member';
    allowedEmailDomains?: string[];
    autoJoinByDomain?: boolean;
    defaultProjectVisibility?: string;
  };
  counters: {
    members: number;
    teams: number;
    projects?: number;
  };
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganizationDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 500 },
    logoUrl: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
    size: { type: String, default: '' },
    industry: { type: String, default: '' },
    settings: {
      // §59 — policies that teams inherit.
      onlyAdminsCreateTeams: { type: Boolean, default: false },
      allowMemberJoinRequests: { type: Boolean, default: true },
      guestsCanJoinTeams: { type: Boolean, default: false },
      allowExternalInvitations: { type: Boolean, default: true },
      defaultTeamVisibility: {
        type: String,
        default: 'workspace',
      },
      whoCanCreateTeams: { type: String, enum: ['owner_admin', 'any_member'], default: 'owner_admin' },
      whoCanCreateProjects: { type: String, enum: ['owner_admin', 'any_member'], default: 'any_member' },
      allowedEmailDomains: { type: [String], default: [] },
      autoJoinByDomain: { type: Boolean, default: false },
      defaultProjectVisibility: { type: String, default: 'workspace' },
    },
    counters: {
      members: { type: Number, default: 1 },
      teams: { type: Number, default: 0 },
      projects: { type: Number, default: 0 },
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

OrganizationSchema.index({ slug: 1 }, { unique: true });
OrganizationSchema.index({ deletedAt: 1, name: 1 });

// -------------------------------------------------------------
// OrganizationMember Model — §3, §39
// Organization roles: owner | admin | member | guest.
// Unique per (organization, user).
// -------------------------------------------------------------
export interface IOrganizationMemberDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'owner' | 'admin' | 'member' | 'guest';
  status: 'active' | 'suspended';
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationMemberSchema = new Schema<IOrganizationMemberDocument>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member', 'guest'],
      default: 'member',
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

OrganizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
OrganizationMemberSchema.index({ userId: 1, organizationId: 1 });

// -------------------------------------------------------------
// TeamJoinLink Model — §43, §49
// A reusable, shareable join link, distinct from an individual
// invitation: many people can use it. Only the SHA-256 hash of the
// token is stored; the raw token exists solely in the create /
// regenerate response.
//
// mode = DIRECT  -> an authenticated visitor joins immediately
// mode = REQUEST -> the visitor creates a join request for approval
// -------------------------------------------------------------
export type TeamJoinMode = 'DIRECT' | 'REQUEST';

export interface ITeamJoinLinkDocument extends Document {
  teamId: mongoose.Types.ObjectId;
  organizationId?: mongoose.Types.ObjectId | null;
  tokenHash: string;
  mode: TeamJoinMode;
  role: 'admin' | 'member';
  expiresAt?: Date | null;
  disabledAt?: Date | null;
  createdBy: mongoose.Types.ObjectId;
  useCount: number;
  lastUsedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TeamJoinLinkSchema = new Schema<ITeamJoinLinkDocument>(
  {
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    tokenHash: { type: String, required: true, unique: true },
    mode: { type: String, enum: ['DIRECT', 'REQUEST'], default: 'DIRECT' },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    expiresAt: { type: Date, default: null },
    disabledAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    useCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TeamJoinLinkSchema.index({ teamId: 1, disabledAt: 1 });
TeamJoinLinkSchema.index({ expiresAt: 1 });

// -------------------------------------------------------------
// Team Model — §40
// -------------------------------------------------------------
// Teams are workspace-scoped collaboration groups. Adding someone
// NEVER happens directly: always via TeamInvitation + accept.
// -------------------------------------------------------------
export type TeamRole = 'owner' | 'admin' | 'member';

/**
 * 'organization' — an org-wide (or legacy workspace) team, linkable to many spaces.
 * 'space'        — a sub-team (e.g. Frontend, Backend) that lives inside ONE space
 *                  (`projectId`). Its members are always a subset of the space's members.
 */
export type TeamScope = 'organization' | 'space';

export interface ITeamDocument extends Document {
  /** Legacy personal-space owner. Retained so existing teams keep working. */
  workspaceId?: mongoose.Types.ObjectId | null;
  /** §40 — the owning organization. Null for legacy workspace-scoped teams. */
  organizationId?: mongoose.Types.ObjectId | null;
  scope: TeamScope;
  /** The owning Space (Project) when scope === 'space'. */
  projectId?: mongoose.Types.ObjectId | null;
  name: string;
  slug: string;
  normalizedName: string;
  description: string;
  color: string;
  icon: string;
  visibility: 'workspace' | 'private' | 'open' | 'invite_only';
  avatarUrl?: string;
  leadIds?: mongoose.Types.ObjectId[];
  autoAddMembersToProjects?: boolean;
  defaultProjectVisibility?: string;
  createdBy: mongoose.Types.ObjectId;
  counters: {
    members: number;
    projects: number;
  };
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TeamSchema = new Schema<ITeamDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    scope: { type: String, enum: ['organization', 'space'], default: 'organization', index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // §11 — uniqueness is enforced on the normalized form, not the raw name.
    normalizedName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 500 },
    color: { type: String, default: '#2563EB' },
    icon: { type: String, default: 'code' },
    visibility: {
      type: String,
      default: 'workspace',
      index: true,
    },
    avatarUrl: { type: String, default: '' },
    leadIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    autoAddMembersToProjects: { type: Boolean, default: false },
    defaultProjectVisibility: { type: String, default: 'workspace' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    counters: {
      members: { type: Number, default: 1 },
      projects: { type: Number, default: 0 },
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// §11 / §40 — uniqueness is per owning scope, among live teams. A team is
// unique inside exactly one scope: its organization, (for legacy teams) its
// workspace, or (for sub-teams) its space. `scope` in the partial filter keeps
// space sub-teams out of the org/workspace families, so "Frontend" can exist in
// several spaces of the same organization.
//
// Explicit `_v2` names: the legacy indexes (same keys, no `scope` filter) are
// dropped by scripts/migrations/2026-10-space-sub-teams.ts.
const ORG_SCOPE_FILTER = { scope: 'organization', deletedAt: null };
TeamSchema.index(
  { workspaceId: 1, slug: 1 },
  {
    name: 'ws_slug_unique_v2',
    unique: true,
    partialFilterExpression: { workspaceId: { $type: 'objectId' }, ...ORG_SCOPE_FILTER },
  }
);
TeamSchema.index(
  { organizationId: 1, slug: 1 },
  {
    name: 'org_slug_unique_v2',
    unique: true,
    partialFilterExpression: { organizationId: { $type: 'objectId' }, ...ORG_SCOPE_FILTER },
  }
);
TeamSchema.index(
  { workspaceId: 1, normalizedName: 1 },
  {
    name: 'ws_name_unique_v2',
    unique: true,
    partialFilterExpression: { workspaceId: { $type: 'objectId' }, ...ORG_SCOPE_FILTER },
  }
);
TeamSchema.index(
  { organizationId: 1, normalizedName: 1 },
  {
    name: 'org_name_unique_v2',
    unique: true,
    partialFilterExpression: { organizationId: { $type: 'objectId' }, ...ORG_SCOPE_FILTER },
  }
);
TeamSchema.index(
  { projectId: 1, slug: 1 },
  {
    name: 'space_slug_unique',
    unique: true,
    partialFilterExpression: { projectId: { $type: 'objectId' }, scope: 'space', deletedAt: null },
  }
);
TeamSchema.index(
  { projectId: 1, normalizedName: 1 },
  {
    name: 'space_name_unique',
    unique: true,
    partialFilterExpression: { projectId: { $type: 'objectId' }, scope: 'space', deletedAt: null },
  }
);
TeamSchema.index({ workspaceId: 1, name: 1 });
TeamSchema.index({ organizationId: 1, name: 1 });

// -------------------------------------------------------------
// TeamMember Model — Step 3 (§20)
// Created ONLY via invitation acceptance (or team creation for
// the initial owner). Never by direct insert from the UI.
// -------------------------------------------------------------
export interface ITeamMemberDocument extends Document {
  teamId: mongoose.Types.ObjectId;
  organizationId?: mongoose.Types.ObjectId | null;
  userId: mongoose.Types.ObjectId;
  role: TeamRole;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TeamMemberSchema = new Schema<ITeamMemberDocument>(
  {
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

TeamMemberSchema.index({ teamId: 1, userId: 1 }, { unique: true });
TeamMemberSchema.index({ userId: 1, teamId: 1 });
TeamMemberSchema.index({ organizationId: 1, userId: 1 });

// -------------------------------------------------------------
// ProjectTeam Model — §33
// A project has ONE primary team (Project.teamId) and may also
// participate with several other teams through this join table.
// Unique per (project, team) so re-assigning is idempotent.
// -------------------------------------------------------------
export type ProjectTeamRole = 'owner' | 'contributor' | 'observer';

export interface IProjectTeamDocument extends Document {
  projectId: mongoose.Types.ObjectId;
  teamId: mongoose.Types.ObjectId;
  role: ProjectTeamRole;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectTeamSchema = new Schema<IProjectTeamDocument>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    role: {
      type: String,
      enum: ['owner', 'contributor', 'observer'],
      default: 'contributor',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ProjectTeamSchema.index({ projectId: 1, teamId: 1 }, { unique: true });
ProjectTeamSchema.index({ teamId: 1, projectId: 1 });

// -------------------------------------------------------------
// TeamInvitation Model — Step 3 (§§15-19)
// pending → accepted | declined | cancelled | expired.
// Expiry is evaluated lazily (on read/accept); no cron required.
// -------------------------------------------------------------
export type TeamInvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface ITeamInvitationDocument extends Document {
  teamId: mongoose.Types.ObjectId;
  organizationId?: mongoose.Types.ObjectId | null;
  invitedUserId?: mongoose.Types.ObjectId | null;
  /** §25/§42 — set when the invitee is not yet an organization member. */
  email?: string | null;
  /** §48 — only ever the SHA-256 hash; the raw token is never stored. */
  tokenHash?: string | null;
  type?: 'DIRECT' | 'LINK' | 'REQUEST';
  invitedByUserId: mongoose.Types.ObjectId;
  role: TeamRole;
  message?: string;
  status: TeamInvitationStatus;
  expiresAt?: Date;
  respondedAt?: Date;
  acceptedAt?: Date;
  declinedAt?: Date;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TeamInvitationSchema = new Schema<ITeamInvitationDocument>(
  {
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    invitedUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    email: { type: String, default: null, lowercase: true, trim: true, index: true },
    tokenHash: { type: String, default: null, index: true },
    type: { type: String, enum: ['DIRECT', 'LINK', 'REQUEST'], default: 'DIRECT' },
    invitedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    message: { type: String, default: '', maxlength: 300 },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'cancelled', 'expired'],
      default: 'pending',
    },
    expiresAt: { type: Date },
    respondedAt: { type: Date },
    acceptedAt: { type: Date },
    declinedAt: { type: Date },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

TeamInvitationSchema.index({ teamId: 1, invitedUserId: 1, status: 1 });
TeamInvitationSchema.index({ teamId: 1, email: 1, status: 1 });
TeamInvitationSchema.index({ invitedUserId: 1, status: 1, createdAt: -1 });

// -------------------------------------------------------------
// UserAchievement Model — Step 6 (§§31-33)
// One row per user per achievement key. progress is recomputed
// live from real data; completed flips once with earnedAt.
// hidden implements per-achievement visibility (§33).
// -------------------------------------------------------------
export interface IUserAchievementDocument extends Document {
  userId: mongoose.Types.ObjectId;
  key: string;
  progress: number;
  completed: boolean;
  earnedAt?: Date;
  hidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserAchievementSchema = new Schema<IUserAchievementDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    key: { type: String, required: true, maxlength: 60 },
    progress: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    earnedAt: { type: Date },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);

UserAchievementSchema.index({ userId: 1, key: 1 }, { unique: true });

// -------------------------------------------------------------
// UserSkill Model — Step 7 (§34)
// Skill + proficiency + experience + description, added by the user.
// Proficiency is self-declared, never inferred from task counts.
// Endorsements arrive in a later step.
// -------------------------------------------------------------
export interface IUserSkillDocument extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  nameKey: string;
  proficiency?: number | null;
  experience: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSkillSchema = new Schema<IUserSkillDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    nameKey: { type: String, required: true, lowercase: true, trim: true, maxlength: 40 },
    proficiency: { type: Number, min: 0, max: 100, default: null },
    experience: { type: String, default: '', maxlength: 60 },
    description: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

UserSkillSchema.index({ userId: 1, nameKey: 1 }, { unique: true });
UserSkillSchema.index({ userId: 1, createdAt: 1 });

// -------------------------------------------------------------
// Conversation Model — Step 7 (§§36-39)
// One shared conversation system for profile messaging. v1 covers
// direct (1:1) conversations; group threads reuse the same tables.
// -------------------------------------------------------------
export interface IConversationDocument extends Document {
  type: 'direct' | 'group';
  createdBy: mongoose.Types.ObjectId;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversationDocument>(
  {
    type: { type: String, enum: ['direct', 'group'], default: 'direct' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastMessageAt: { type: Date },
  },
  { timestamps: true }
);

ConversationSchema.index({ updatedAt: -1 });

// -------------------------------------------------------------
// ConversationMember Model — Step 7 (§39)
// lastReadAt powers unread counts.
// -------------------------------------------------------------
export interface IConversationMemberDocument extends Document {
  conversationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'owner' | 'admin' | 'member';
  lastReadAt?: Date;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationMemberSchema = new Schema<IConversationMemberDocument>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    lastReadAt: { type: Date },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ConversationMemberSchema.index({ conversationId: 1, userId: 1 }, { unique: true });
ConversationMemberSchema.index({ userId: 1, conversationId: 1 });

// -------------------------------------------------------------
// Channel Model — Enterprise Slack-style Channels
// -------------------------------------------------------------
export type ChannelType = 'workspace' | 'project' | 'team' | 'group' | 'dm';

export interface IChannelDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId | null;
  teamId?: mongoose.Types.ObjectId | null;
  name: string;
  slug: string;
  topic?: string;
  description?: string;
  type: ChannelType;
  isPrivate: boolean;
  createdBy: mongoose.Types.ObjectId;
  lastMessageAt?: Date | null;
  messageCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ChannelSchema = new Schema<IChannelDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    topic: { type: String, default: '', maxlength: 250 },
    description: { type: String, default: '', maxlength: 1000 },
    type: { type: String, enum: ['workspace', 'project', 'team', 'group', 'dm'], default: 'workspace', index: true },
    isPrivate: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastMessageAt: { type: Date, default: null },
    messageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ChannelSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });
ChannelSchema.index({ workspaceId: 1, type: 1, updatedAt: -1 });

// -------------------------------------------------------------
// ChannelMember Model
// -------------------------------------------------------------
export interface IChannelMemberDocument extends Document {
  channelId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'owner' | 'admin' | 'member';
  lastReadMessageId?: mongoose.Types.ObjectId | null;
  lastReadAt?: Date | null;
  notifyLevel: 'all' | 'mentions' | 'none';
  isMuted: boolean;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ChannelMemberSchema = new Schema<IChannelMemberDocument>(
  {
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    lastReadMessageId: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    lastReadAt: { type: Date, default: null },
    notifyLevel: { type: String, enum: ['all', 'mentions', 'none'], default: 'all' },
    isMuted: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ChannelMemberSchema.index({ channelId: 1, userId: 1 }, { unique: true });
ChannelMemberSchema.index({ userId: 1, channelId: 1 });

// -------------------------------------------------------------
// Message Model — Step 7 & Channel Chat (§39, 15-chat-and-group-chats)
// Threads, reactions, mentions, and file attachments support.
// -------------------------------------------------------------
export interface IMessageReaction {
  emoji: string;
  userIds: mongoose.Types.ObjectId[];
}

export interface IMessageAttachment {
  url: string;
  name: string;
  size: number;
  type: string;
}

export interface IMessageDocument extends Document {
  channelId?: mongoose.Types.ObjectId | null;
  conversationId?: mongoose.Types.ObjectId | null;
  senderId: mongoose.Types.ObjectId;
  body: string;
  attachments?: IMessageAttachment[];
  threadRootId?: mongoose.Types.ObjectId | null;
  replyCount?: number;
  lastReplyAt?: Date | null;
  reactions?: IMessageReaction[];
  mentions?: mongoose.Types.ObjectId[];
  editedAt?: Date | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessageDocument>(
  {
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', default: null, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', default: null, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    attachments: [
      {
        url: { type: String, required: true },
        name: { type: String, required: true },
        size: { type: Number, required: true },
        type: { type: String, required: true },
      },
    ],
    threadRootId: { type: Schema.Types.ObjectId, ref: 'Message', default: null, index: true },
    replyCount: { type: Number, default: 0 },
    lastReplyAt: { type: Date, default: null },
    reactions: [
      {
        emoji: { type: String, required: true },
        userIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      },
    ],
    mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

MessageSchema.index({ channelId: 1, createdAt: -1 });
MessageSchema.index({ conversationId: 1, _id: -1 });
MessageSchema.index({ threadRootId: 1, createdAt: 1 });

// -------------------------------------------------------------
// MessageRequest Model — Step 7 (§§37-38)
// External users ask first; a conversation exists only after accept.
// -------------------------------------------------------------
export type MessageRequestStatus = 'pending' | 'accepted' | 'declined';

export interface IMessageRequestDocument extends Document {
  fromUserId: mongoose.Types.ObjectId;
  toUserId: mongoose.Types.ObjectId;
  body: string;
  status: MessageRequestStatus;
  conversationId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MessageRequestSchema = new Schema<IMessageRequestDocument>(
  {
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    toUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
  },
  { timestamps: true }
);

MessageRequestSchema.index({ toUserId: 1, status: 1, createdAt: -1 });
MessageRequestSchema.index({ fromUserId: 1, toUserId: 1, status: 1 });

// -------------------------------------------------------------
// UsernameHistory Model — Step 8a (§43)
// Old profile URLs keep resolving to the current account. Direct
// username lookup always wins; history is only a fallback.
// -------------------------------------------------------------
export interface IUsernameHistoryDocument extends Document {
  userId: mongoose.Types.ObjectId;
  oldUsername: string;
  changedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UsernameHistorySchema = new Schema<IUsernameHistoryDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    oldUsername: { type: String, required: true, lowercase: true, trim: true, index: true },
    changedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

UsernameHistorySchema.index({ oldUsername: 1, changedAt: -1 });

// -------------------------------------------------------------
// HiddenProfileProject Model — Step 8a (§45)
// Per-project profile visibility. Project permission always takes
// precedence; this only further restricts profile display.
// -------------------------------------------------------------
export interface IHiddenProfileProjectDocument extends Document {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const HiddenProfileProjectSchema = new Schema<IHiddenProfileProjectDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  },
  { timestamps: true }
);

HiddenProfileProjectSchema.index({ userId: 1, projectId: 1 }, { unique: true });

// -------------------------------------------------------------
// UserSession Model — Step 8b (§48)
// Registry of issued session tokens for the Active Sessions list.
// Revocation is enforced through User.tokenVersion: bumping it
// kills every token issued before the bump (checked in getSession
// with a short cache). Per-session rows carry revokedAt for display.
// -------------------------------------------------------------
export interface IUserSessionDocument extends Document {
  userId: mongoose.Types.ObjectId;
  jti: string;
  userAgent: string;
  ip: string;
  revokedAt?: Date;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSessionSchema = new Schema<IUserSessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jti: { type: String, required: true, unique: true },
    userAgent: { type: String, default: '', maxlength: 300 },
    ip: { type: String, default: '', maxlength: 60 },
    revokedAt: { type: Date },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

UserSessionSchema.index({ userId: 1, createdAt: -1 });

// -------------------------------------------------------------
// UserBlock Model — Step 8c (§49)
// One direction recorded; enforcement applies both ways. Creating a
// block severs follows, requests and pending invitations between the
// pair. Team/project memberships are never silently removed.
// -------------------------------------------------------------
export interface IUserBlockDocument extends Document {
  blockerId: mongoose.Types.ObjectId;
  blockedId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UserBlockSchema = new Schema<IUserBlockDocument>(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    blockedId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

UserBlockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });

// -------------------------------------------------------------
// UserReport Model — Step 8c (§50)
// Queued for administrative review. Duplicate pending reports with
// the same reason dedupe instead of multiplying.
// -------------------------------------------------------------
export type UserReportReason = 'spam' | 'harassment' | 'impersonation' | 'inappropriate' | 'other';
export type UserReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

export interface IUserReportDocument extends Document {
  reporterId: mongoose.Types.ObjectId;
  reportedUserId: mongoose.Types.ObjectId;
  reason: UserReportReason;
  details: string;
  status: UserReportStatus;
  createdAt: Date;
  updatedAt: Date;
}

const UserReportSchema = new Schema<IUserReportDocument>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: {
      type: String,
      enum: ['spam', 'harassment', 'impersonation', 'inappropriate', 'other'],
      required: true,
    },
    details: { type: String, default: '', maxlength: 2000 },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'actioned', 'dismissed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

UserReportSchema.index({ reportedUserId: 1, status: 1, createdAt: -1 });
UserReportSchema.index({ reporterId: 1, reportedUserId: 1, reason: 1, status: 1 });

// -------------------------------------------------------------
// UserOnboarding Model — Profile Onboarding (§onboarding)
// One row per user. Tracks current step + per-step completion so
// progress survives refresh/navigation and resumes on return.
// Step values: 1=identity, 2=specializations, 3=tech-stack,
// 4=profile, 5=complete.
// -------------------------------------------------------------
export interface IUserOnboardingDocument extends Document {
  userId: mongoose.Types.ObjectId;
  currentStep: number;
  identityCompleted: boolean;
  specializationsCompleted: boolean;
  techStackCompleted: boolean;
  profileCompleted: boolean;
  completed: boolean;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserOnboardingSchema = new Schema<IUserOnboardingDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    currentStep: { type: Number, default: 1, min: 1, max: 5 },
    identityCompleted: { type: Boolean, default: false },
    specializationsCompleted: { type: Boolean, default: false },
    techStackCompleted: { type: Boolean, default: false },
    profileCompleted: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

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

export const ProjectMember: Model<IProjectMemberDocument> =
  mongoose.models.ProjectMember || mongoose.model<IProjectMemberDocument>('ProjectMember', ProjectMemberSchema);

export const Task: Model<ITaskDocument> =
  mongoose.models.Task || mongoose.model<ITaskDocument>('Task', TaskSchema);

export const TaskAccess: Model<ITaskAccessDocument> =
  mongoose.models.TaskAccess || mongoose.model<ITaskAccessDocument>('TaskAccess', TaskAccessSchema);

export const TaskShareLink: Model<ITaskShareLinkDocument> =
  mongoose.models.TaskShareLink ||
  mongoose.model<ITaskShareLinkDocument>('TaskShareLink', TaskShareLinkSchema);

export const Meeting: Model<IMeetingDocument> =
  mongoose.models.Meeting || mongoose.model<IMeetingDocument>('Meeting', MeetingSchema);

export const Milestone: Model<IMilestoneDocument> =
  mongoose.models.Milestone || mongoose.model<IMilestoneDocument>('Milestone', MilestoneSchema);

export const Label: Model<ILabelDocument> =
  mongoose.models.Label || mongoose.model<ILabelDocument>('Label', LabelSchema);

export const Comment: Model<ICommentDocument> =
  mongoose.models.Comment || mongoose.model<ICommentDocument>('Comment', CommentSchema);

export const Invitation: Model<IInvitationDocument> =
  mongoose.models.Invitation || mongoose.model<IInvitationDocument>('Invitation', InvitationSchema);

export const JoinRequest: Model<IJoinRequestDocument> =
  mongoose.models.JoinRequest || mongoose.model<IJoinRequestDocument>('JoinRequest', JoinRequestSchema);

export const ActivityEvent: Model<IActivityEventDocument> =
  mongoose.models.ActivityEvent || mongoose.model<IActivityEventDocument>('ActivityEvent', ActivityEventSchema);

// -------------------------------------------------------------
// TaskHistory Model — immutable per-task history stream (§28, §61).
// One row per meaningful change: field, oldValue, newValue + actor.
// Never edited or deleted by normal users.
// -------------------------------------------------------------
export type TaskHistoryAction =
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'ASSIGNEE_CHANGED'
  | 'TITLE_CHANGED'
  | 'DESCRIPTION_CHANGED'
  | 'DUE_DATE_CHANGED'
  | 'START_DATE_CHANGED'
  | 'LABELS_CHANGED'
  | 'PARENT_CHANGED'
  | 'COMMENT_CREATED'
  | 'COMMENT_DELETED'
  | 'SUBTASK_CREATED'
  | 'FILE_ATTACHED'
  | 'FILE_REMOVED';

export interface ITaskHistoryDocument extends Document {
  taskId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId | null;
  workspaceId?: mongoose.Types.ObjectId | null;
  actorId?: mongoose.Types.ObjectId | null;
  action: TaskHistoryAction;
  field?: string;
  oldValue?: string;
  newValue?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

const TaskHistorySchema = new Schema<ITaskHistoryDocument>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: {
      type: String,
      enum: [
        'STATUS_CHANGED',
        'PRIORITY_CHANGED',
        'ASSIGNEE_CHANGED',
        'TITLE_CHANGED',
        'DESCRIPTION_CHANGED',
        'DUE_DATE_CHANGED',
        'START_DATE_CHANGED',
        'LABELS_CHANGED',
        'PARENT_CHANGED',
        'COMMENT_CREATED',
        'COMMENT_DELETED',
        'SUBTASK_CREATED',
        'FILE_ATTACHED',
        'FILE_REMOVED',
      ],
      required: true,
    },
    field: { type: String },
    oldValue: { type: String },
    newValue: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

TaskHistorySchema.index({ taskId: 1, _id: -1 });

// -------------------------------------------------------------
// TaskWatcher Model (§10, §62) — users watching a work item.
// -------------------------------------------------------------
export interface ITaskWatcherDocument extends Document {
  taskId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  createdAt: Date;
}

const TaskWatcherSchema = new Schema<ITaskWatcherDocument>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

TaskWatcherSchema.index({ taskId: 1, userId: 1 }, { unique: true });

// -------------------------------------------------------------
// WorkLog Model (§29, §63) — time tracked against a work item.
// -------------------------------------------------------------
export interface IWorkLogDocument extends Document {
  taskId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId | null;
  workspaceId?: mongoose.Types.ObjectId | null;
  userId: mongoose.Types.ObjectId;
  durationSeconds: number;
  startedAt: Date;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const WorkLogSchema = new Schema<IWorkLogDocument>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    durationSeconds: { type: Number, required: true, min: 60 },
    startedAt: { type: Date, required: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

WorkLogSchema.index({ taskId: 1, startedAt: -1 });

export const Notification: Model<INotificationDocument> =
  mongoose.models.Notification || mongoose.model<INotificationDocument>('Notification', NotificationSchema);

export const TaskHistory: Model<ITaskHistoryDocument> =
  mongoose.models.TaskHistory || mongoose.model<ITaskHistoryDocument>('TaskHistory', TaskHistorySchema);

export const TaskWatcher: Model<ITaskWatcherDocument> =
  mongoose.models.TaskWatcher || mongoose.model<ITaskWatcherDocument>('TaskWatcher', TaskWatcherSchema);

export const WorkLog: Model<IWorkLogDocument> =
  mongoose.models.WorkLog || mongoose.model<IWorkLogDocument>('WorkLog', WorkLogSchema);

export const Outbox: Model<IOutboxDocument> =
  mongoose.models.Outbox || mongoose.model<IOutboxDocument>('Outbox', OutboxSchema);

export const Roadmap: Model<IRoadmapDocument> =
  mongoose.models.Roadmap || mongoose.model<IRoadmapDocument>('Roadmap', RoadmapSchema);

export const RoadmapItem: Model<IRoadmapItemDocument> =
  mongoose.models.RoadmapItem || mongoose.model<IRoadmapItemDocument>('RoadmapItem', RoadmapItemSchema);

export const RoadmapSnapshot: Model<IRoadmapSnapshotDocument> =
  mongoose.models.RoadmapSnapshot ||
  mongoose.model<IRoadmapSnapshotDocument>('RoadmapSnapshot', RoadmapSnapshotSchema);

export const RoadmapConnection: Model<IRoadmapConnectionDocument> =
  mongoose.models.RoadmapConnection ||
  mongoose.model<IRoadmapConnectionDocument>('RoadmapConnection', RoadmapConnectionSchema);

export const UserFollow: Model<IUserFollowDocument> =
  mongoose.models.UserFollow || mongoose.model<IUserFollowDocument>('UserFollow', UserFollowSchema);

export const UserSocialLink: Model<IUserSocialLinkDocument> =
  mongoose.models.UserSocialLink ||
  mongoose.model<IUserSocialLinkDocument>('UserSocialLink', UserSocialLinkSchema);

export const Team: Model<ITeamDocument> =
  mongoose.models.Team || mongoose.model<ITeamDocument>('Team', TeamSchema);

export const TeamMember: Model<ITeamMemberDocument> =
  mongoose.models.TeamMember || mongoose.model<ITeamMemberDocument>('TeamMember', TeamMemberSchema);

export const Organization: Model<IOrganizationDocument> =
  mongoose.models.Organization ||
  mongoose.model<IOrganizationDocument>('Organization', OrganizationSchema);

export const OrganizationMember: Model<IOrganizationMemberDocument> =
  mongoose.models.OrganizationMember ||
  mongoose.model<IOrganizationMemberDocument>('OrganizationMember', OrganizationMemberSchema);

export const TeamJoinLink: Model<ITeamJoinLinkDocument> =
  mongoose.models.TeamJoinLink ||
  mongoose.model<ITeamJoinLinkDocument>('TeamJoinLink', TeamJoinLinkSchema);

export const TeamInvitation: Model<ITeamInvitationDocument> =
  mongoose.models.TeamInvitation ||
  mongoose.model<ITeamInvitationDocument>('TeamInvitation', TeamInvitationSchema);

export const ProjectTeam: Model<IProjectTeamDocument> =
  mongoose.models.ProjectTeam ||
  mongoose.model<IProjectTeamDocument>('ProjectTeam', ProjectTeamSchema);

export const UserAchievement: Model<IUserAchievementDocument> =
  mongoose.models.UserAchievement ||
  mongoose.model<IUserAchievementDocument>('UserAchievement', UserAchievementSchema);

export const UserSkill: Model<IUserSkillDocument> =
  mongoose.models.UserSkill || mongoose.model<IUserSkillDocument>('UserSkill', UserSkillSchema);

export const Conversation: Model<IConversationDocument> =
  mongoose.models.Conversation || mongoose.model<IConversationDocument>('Conversation', ConversationSchema);

export const ConversationMember: Model<IConversationMemberDocument> =
  mongoose.models.ConversationMember ||
  mongoose.model<IConversationMemberDocument>('ConversationMember', ConversationMemberSchema);

export const Channel: Model<IChannelDocument> =
  mongoose.models.Channel || mongoose.model<IChannelDocument>('Channel', ChannelSchema);

export const ChannelMember: Model<IChannelMemberDocument> =
  mongoose.models.ChannelMember ||
  mongoose.model<IChannelMemberDocument>('ChannelMember', ChannelMemberSchema);

export const Message: Model<IMessageDocument> =
  mongoose.models.Message || mongoose.model<IMessageDocument>('Message', MessageSchema);

export const MessageRequest: Model<IMessageRequestDocument> =
  mongoose.models.MessageRequest ||
  mongoose.model<IMessageRequestDocument>('MessageRequest', MessageRequestSchema);

export const UsernameHistory: Model<IUsernameHistoryDocument> =
  mongoose.models.UsernameHistory ||
  mongoose.model<IUsernameHistoryDocument>('UsernameHistory', UsernameHistorySchema);

export const HiddenProfileProject: Model<IHiddenProfileProjectDocument> =
  mongoose.models.HiddenProfileProject ||
  mongoose.model<IHiddenProfileProjectDocument>('HiddenProfileProject', HiddenProfileProjectSchema);

export const UserSession: Model<IUserSessionDocument> =
  mongoose.models.UserSession || mongoose.model<IUserSessionDocument>('UserSession', UserSessionSchema);

export const UserBlock: Model<IUserBlockDocument> =
  mongoose.models.UserBlock || mongoose.model<IUserBlockDocument>('UserBlock', UserBlockSchema);

export const UserReport: Model<IUserReportDocument> =
  mongoose.models.UserReport || mongoose.model<IUserReportDocument>('UserReport', UserReportSchema);

export const UserOnboarding: Model<IUserOnboardingDocument> =
  mongoose.models.UserOnboarding ||
  mongoose.model<IUserOnboardingDocument>('UserOnboarding', UserOnboardingSchema);

// ─── Security Audit Logging (§58, §59) ───────────────────────────────────────

export type AuditEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_SET'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'GOOGLE_CONNECTED'
  | 'SESSION_CREATED'
  | 'SESSION_REVOKED'
  | 'MFA_ENABLED'
  | 'MFA_DISABLED'
  | 'MEMBER_INVITED'
  | 'MEMBER_REMOVED'
  | 'ROLE_CHANGED'
  | 'TEAM_CREATED'
  | 'TEAM_UPDATED'
  | 'TEAM_DELETED'
  | 'TEAM_MEMBER_INVITED'
  | 'TEAM_MEMBER_JOINED'
  | 'TEAM_MEMBER_REMOVED'
  | 'TEAM_MEMBER_ROLE_CHANGED'
  | 'TEAM_OWNERSHIP_TRANSFERRED'
  | 'TEAM_PROJECT_ADDED'
  | 'TEAM_PROJECT_REMOVED'
  | 'TEAM_JOIN_LINK_CREATED'
  | 'TEAM_JOIN_LINK_DISABLED'
  | 'TEAM_JOIN_LINK_REGENERATED'
  | 'TEAM_JOIN_REQUEST_CREATED'
  | 'TEAM_JOIN_REQUEST_APPROVED'
  | 'TEAM_JOIN_REQUEST_REJECTED'
  | 'ORGANIZATION_CREATED'
  | 'ORGANIZATION_UPDATED'
  | 'ORGANIZATION_DELETED'
  | 'ORGANIZATION_MEMBER_ADDED'
  | 'ORGANIZATION_MEMBER_REMOVED'
  | 'ORGANIZATION_MEMBER_ROLE_CHANGED'
  | 'ORGANIZATION_OWNERSHIP_TRANSFERRED'
  | 'ORGANIZATION_INVITATION_CREATED'
  | 'ORGANIZATION_INVITATION_ACCEPTED'
  | 'ORGANIZATION_INVITATION_DECLINED'
  | 'WORKSPACE_DELETED'
  | 'ACCOUNT_DELETED'
  | 'DATA_EXPORT_REQUESTED'
  | 'ADMIN_USER_INVITED'
  | 'ADMIN_USER_REMOVED'
  | 'ADMIN_ROLE_CHANGED'
  | 'ADMIN_USER_SUSPENDED'
  | 'ADMIN_USER_REACTIVATED'
  | 'INTEGRATION_CONNECTED'
  | 'INTEGRATION_DISCONNECTED'
  | 'API_KEY_CREATED'
  | 'API_KEY_REVOKED'
  | 'SECURITY_SETTING_CHANGED';

export interface IAuditLogDocument extends Document {
  organizationId?: mongoose.Types.ObjectId | null;
  userId?: mongoose.Types.ObjectId | null;
  workspaceId?: mongoose.Types.ObjectId | null;
  event: AuditEventType;
  actor: {
    userId?: string;
    emailMasked?: string;
    ipMasked?: string;
    userAgent?: string;
  };
  target?: {
    type?: string;
    id?: string;
    name?: string;
  };
  metadata?: Record<string, any>;
  status: 'success' | 'failure';
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLogDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null, index: true },
    event: { type: String, required: true, index: true },
    actor: {
      userId: { type: String, default: null },
      emailMasked: { type: String, default: null },
      ipMasked: { type: String, default: null },
      userAgent: { type: String, default: null },
    },
    target: {
      type: { type: String, default: null },
      id: { type: String, default: null },
      name: { type: String, default: null },
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['success', 'failure'], default: 'success' },
  },
  { timestamps: { createdAt: true, updatedAt: false } } // Immutable: no updatedAt
);

AuditLogSchema.index({ organizationId: 1, createdAt: -1 });
AuditLogSchema.index({ userId: 1, createdAt: -1 });
AuditLogSchema.index({ workspaceId: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLogDocument> =
  mongoose.models.AuditLog || mongoose.model<IAuditLogDocument>('AuditLog', AuditLogSchema);

// ─── ApiKey Model ─────────────────────────────────────────────────────────────
// Public REST API keys for programmatic/integration access.
// Raw key is shown ONCE at creation and never stored — only the SHA-256 hash.
// Key format: kly_live_<48 hex chars>   (prefix stored for display, hash for lookup)

export const API_KEY_SCOPES = [
  'tasks:read',
  'tasks:write',
  'projects:read',
  'projects:write',
  'roadmaps:read',
  'roadmaps:write',
  'members:read',
  'teams:read',
  'organizations:read',
  'webhooks:manage',
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export interface IApiKeyDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  name: string;
  /** First 16 chars of the raw key — shown in UI, safe to store (no secret value) */
  prefix: string;
  /** SHA-256(rawKey) — used for constant-time lookup */
  keyHash: string;
  scopes: ApiKeyScope[];
  /** null = never expires */
  expiresAt: Date | null;
  /** null = never used */
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ApiKeySchema = new Schema<IApiKeyDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    createdBy:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name:           { type: String, required: true, trim: true, maxlength: 100 },
    prefix:         { type: String, required: true },          // e.g. "kly_live_a3f8c2d1"
    keyHash:        { type: String, required: true, unique: true, index: true },
    scopes:         [{ type: String, enum: API_KEY_SCOPES }],
    expiresAt:      { type: Date, default: null },
    lastUsedAt:     { type: Date, default: null },
    revokedAt:      { type: Date, default: null },
  },
  { timestamps: true }
);

ApiKeySchema.index({ organizationId: 1, revokedAt: 1 });

export const ApiKey: Model<IApiKeyDocument> =
  mongoose.models.ApiKey || mongoose.model<IApiKeyDocument>('ApiKey', ApiKeySchema);

// ─── SsoConfig Model (Enterprise SAML 2.0 & SSO) ──────────────────────────────

export type IdpProviderType = 'okta' | 'azure_ad' | 'google_workspace' | 'generic_saml' | 'oidc';

export interface ISsoConfigDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  domain: string; // e.g. "acme.corp"
  idpType: IdpProviderType;
  entryPoint: string; // IdP SSO endpoint URL
  issuer: string; // IdP Entity ID
  cert: string; // X.509 Certificate in PEM format
  enforceSso: boolean; // Require members with matching domain to authenticate via SSO
  allowIdpInitiated: boolean;
  jitProvisioning: boolean; // Just-in-time account creation
  defaultRole: 'member' | 'guest';
  status: 'active' | 'inactive' | 'testing';
  domainVerified: boolean;
  domainVerificationToken: string;
  verifiedAt?: Date | null;
  allowedEmailDomains: string[];
  oidcClientId?: string;
  oidcClientSecretEncrypted?: string;
  oidcDiscoveryUrl?: string;
  sessionMaxAgeMinutes?: number;
  createdAt: Date;
  updatedAt: Date;
}

const SsoConfigSchema = new Schema<ISsoConfigDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true, index: true },
    domain: { type: String, required: true, lowercase: true, trim: true, index: true },
    idpType: {
      type: String,
      enum: ['okta', 'azure_ad', 'google_workspace', 'generic_saml', 'oidc'],
      default: 'generic_saml',
    },
    entryPoint: { type: String, required: true, trim: true },
    issuer: { type: String, required: true, trim: true },
    cert: { type: String, required: true, trim: true },
    enforceSso: { type: Boolean, default: false },
    allowIdpInitiated: { type: Boolean, default: true },
    jitProvisioning: { type: Boolean, default: true },
    defaultRole: { type: String, enum: ['member', 'guest'], default: 'member' },
    status: { type: String, enum: ['active', 'inactive', 'testing'], default: 'testing' },
    domainVerified: { type: Boolean, default: false },
    domainVerificationToken: { type: String, required: true },
    verifiedAt: { type: Date, default: null },
    allowedEmailDomains: { type: [String], default: [] },
    oidcClientId: { type: String, default: null },
    oidcClientSecretEncrypted: { type: String, default: null },
    oidcDiscoveryUrl: { type: String, default: null },
    sessionMaxAgeMinutes: { type: Number, default: 1440 }, // 24 hours default
  },
  { timestamps: true }
);

export const SsoConfig: Model<ISsoConfigDocument> =
  mongoose.models.SsoConfig || mongoose.model<ISsoConfigDocument>('SsoConfig', SsoConfigSchema);

// ─── Webhook Subscription & Delivery Models ───────────────────────────────────

export type WebhookStatus = 'active' | 'inactive' | 'failing';

export interface IWebhookSubscriptionDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  workspaceId?: mongoose.Types.ObjectId | null;
  name: string;
  url: string;
  secret: string; // HMAC secret for signing payloads
  events: string[]; // e.g. ['*'] or ['task.created', 'task.completed', ...]
  status: WebhookStatus;
  consecutiveFailures: number;
  lastDeliveredAt?: Date | null;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookSubscriptionSchema = new Schema<IWebhookSubscriptionDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    url: { type: String, required: true, trim: true },
    secret: { type: String, required: true },
    events: [{ type: String, required: true }],
    status: { type: String, enum: ['active', 'inactive', 'failing'], default: 'active', index: true },
    consecutiveFailures: { type: Number, default: 0 },
    lastDeliveredAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WebhookSubscriptionSchema.index({ organizationId: 1, status: 1 });

export const WebhookSubscription: Model<IWebhookSubscriptionDocument> =
  mongoose.models.WebhookSubscription ||
  mongoose.model<IWebhookSubscriptionDocument>('WebhookSubscription', WebhookSubscriptionSchema);

export type WebhookDeliveryStatus = 'pending' | 'success' | 'failed' | 'retrying';

export interface IWebhookDeliveryDocument extends Document {
  subscriptionId: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  event: string;
  payload: any;
  statusCode?: number | null;
  durationMs?: number | null;
  attempt: number;
  maxAttempts: number;
  status: WebhookDeliveryStatus;
  responseBody?: string | null;
  error?: string | null;
  nextRetryAt?: Date | null;
  createdAt: Date;
}

const WebhookDeliverySchema = new Schema<IWebhookDeliveryDocument>(
  {
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'WebhookSubscription', required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    event: { type: String, required: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    statusCode: { type: Number, default: null },
    durationMs: { type: Number, default: null },
    attempt: { type: Number, default: 1 },
    maxAttempts: { type: Number, default: 5 },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'retrying'],
      default: 'pending',
      index: true,
    },
    responseBody: { type: String, default: null },
    error: { type: String, default: null },
    nextRetryAt: { type: Date, default: null, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

WebhookDeliverySchema.index({ subscriptionId: 1, createdAt: -1 });
WebhookDeliverySchema.index({ status: 1, nextRetryAt: 1 });

export const WebhookDelivery: Model<IWebhookDeliveryDocument> =
  mongoose.models.WebhookDelivery ||
  mongoose.model<IWebhookDeliveryDocument>('WebhookDelivery', WebhookDeliverySchema);

// ==========================================
// 23. FileAsset & Attachment Models (§5)
// ==========================================
export interface IFileAssetDocument extends Document {
  organizationId?: mongoose.Types.ObjectId;
  workspaceId?: mongoose.Types.ObjectId;
  uploadedBy: mongoose.Types.ObjectId;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  storageKey: string;
  checksum?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

const FileAssetSchema = new Schema<IFileAssetDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true, sparse: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true, sparse: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    storageKey: { type: String, required: true, unique: true },
    checksum: { type: String },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const FileAsset: Model<IFileAssetDocument> =
  mongoose.models.FileAsset || mongoose.model<IFileAssetDocument>('FileAsset', FileAssetSchema);

export interface IAttachmentDocument extends Document {
  fileId: mongoose.Types.ObjectId;
  resourceType: 'task' | 'project' | 'comment' | 'meeting';
  resourceId: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const AttachmentSchema = new Schema<IAttachmentDocument>(
  {
    fileId: { type: Schema.Types.ObjectId, ref: 'FileAsset', required: true, index: true },
    resourceType: { type: String, enum: ['task', 'project', 'comment', 'meeting'], required: true, index: true },
    resourceId: { type: String, required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AttachmentSchema.index({ resourceType: 1, resourceId: 1 });

export const Attachment: Model<IAttachmentDocument> =
  mongoose.models.Attachment || mongoose.model<IAttachmentDocument>('Attachment', AttachmentSchema);

// ==========================================
// 24. Repository Model (§1.4)
// ==========================================
export interface IRepositoryDocument extends Document {
  organizationId?: mongoose.Types.ObjectId;
  workspaceId?: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  provider: 'github' | 'gitlab' | 'bitbucket';
  externalId: string;
  name: string;
  fullName: string;
  description?: string;
  defaultBranch: string;
  htmlUrl: string;
  cloneUrl?: string;
  isPrivate: boolean;
  isArchived: boolean;
  ownerName: string;
  syncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RepositorySchema = new Schema<IRepositoryDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true, sparse: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true, sparse: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    provider: { type: String, enum: ['github', 'gitlab', 'bitbucket'], default: 'github' },
    externalId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    defaultBranch: { type: String, default: 'main' },
    htmlUrl: { type: String, required: true },
    cloneUrl: { type: String },
    isPrivate: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    ownerName: { type: String, required: true },
    syncedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

RepositorySchema.index({ projectId: 1, fullName: 1 });

export const Repository: Model<IRepositoryDocument> =
  mongoose.models.Repository || mongoose.model<IRepositoryDocument>('Repository', RepositorySchema);

// ==========================================
// 25. AutomationRule Model (§2.3)
// ==========================================
export interface IAutomationRuleDocument extends Document {
  organizationId?: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  trigger: string;
  conditions: Array<{
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'in';
    value: any;
  }>;
  actions: Array<{
    type: string;
    params: Record<string, any>;
  }>;
  enabled: boolean;
  runCount: number;
  lastRunAt?: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationRuleSchema = new Schema<IAutomationRuleDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true, sparse: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    trigger: { type: String, required: true, index: true },
    conditions: [
      {
        field: { type: String, required: true },
        operator: { type: String, enum: ['equals', 'not_equals', 'contains', 'in'], default: 'equals' },
        value: { type: Schema.Types.Mixed },
      },
    ],
    actions: [
      {
        type: { type: String, required: true },
        params: { type: Schema.Types.Mixed, default: {} },
      },
    ],
    enabled: { type: Boolean, default: true, index: true },
    runCount: { type: Number, default: 0 },
    lastRunAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AutomationRuleSchema.index({ workspaceId: 1, trigger: 1, enabled: 1 });

export const AutomationRule: Model<IAutomationRuleDocument> =
  mongoose.models.AutomationRule || mongoose.model<IAutomationRuleDocument>('AutomationRule', AutomationRuleSchema);

// ==========================================
// 26. AutomationExecution Model (§2.2, §2.8)
// ==========================================
export interface IAutomationExecutionDocument extends Document {
  ruleId: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  ruleName: string;
  trigger: string;
  status: 'success' | 'failed' | 'skipped';
  eventData?: any;
  actionsExecuted?: any[];
  error?: string;
  executedAt: Date;
  durationMs: number;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationExecutionSchema = new Schema<IAutomationExecutionDocument>(
  {
    ruleId: { type: Schema.Types.ObjectId, ref: 'AutomationRule', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    ruleName: { type: String, required: true },
    trigger: { type: String, required: true, index: true },
    status: { type: String, enum: ['success', 'failed', 'skipped'], required: true },
    eventData: { type: Schema.Types.Mixed },
    actionsExecuted: { type: [Schema.Types.Mixed], default: [] },
    error: { type: String },
    executedAt: { type: Date, default: Date.now },
    durationMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

AutomationExecutionSchema.index({ workspaceId: 1, executedAt: -1 });

export const AutomationExecution: Model<IAutomationExecutionDocument> =
  mongoose.models.AutomationExecution ||
  mongoose.model<IAutomationExecutionDocument>('AutomationExecution', AutomationExecutionSchema);

// -------------------------------------------------------------
// AiConversation Model — Persistent AI chat threads (Phase 1)
// Each conversation is scoped to a user + workspace, optionally
// tied to a project for context-aware responses.
// -------------------------------------------------------------
export interface IAiConversationDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId | null;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

const AiConversationSchema = new Schema<IAiConversationDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200, default: 'New conversation' },
  },
  { timestamps: true }
);

AiConversationSchema.index({ workspaceId: 1, userId: 1, updatedAt: -1 });

// -------------------------------------------------------------
// AiMessage Model — Individual messages in an AI conversation
// role: 'user' | 'assistant'
// intent: detected intent of the user turn for analytics/routing
// citations: references to tasks/meetings/projects used in answer
// -------------------------------------------------------------
export interface IAiMessageCitation {
  kind: 'task' | 'meeting' | 'roadmap' | 'comment' | 'file' | 'project' | 'deployment' | 'vcs';
  id: string;
  label: string;
  key?: string;
}

export interface IAiMessageDocument extends Document {
  conversationId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  citations?: IAiMessageCitation[];
  eventDraft?: any;
  taskDraft?: any;
  scheduledMeeting?: any;
  createdTask?: any;
  attachments?: { name: string; mimeType: string; size: number; text: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const AiMessageSchema = new Schema<IAiMessageDocument>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'AiConversation', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 20000 },
    intent: { type: String, default: null },
    citations: [
      {
        kind: { type: String, enum: ['task', 'meeting', 'roadmap', 'comment', 'file', 'project', 'deployment', 'vcs'], required: true },
        id: { type: String, required: true },
        label: { type: String, required: true },
        key: { type: String },
      },
    ],
    eventDraft: { type: Schema.Types.Mixed, default: null },
    taskDraft: { type: Schema.Types.Mixed, default: null },
    scheduledMeeting: { type: Schema.Types.Mixed, default: null },
    createdTask: { type: Schema.Types.Mixed, default: null },
    attachments: [
      {
        name: { type: String, required: true },
        mimeType: { type: String, default: 'application/octet-stream' },
        size: { type: Number, default: 0 },
        text: { type: String, default: '' },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);


AiMessageSchema.index({ conversationId: 1, createdAt: 1 });

export const AiConversation: Model<IAiConversationDocument> =
  mongoose.models.AiConversation ||
  mongoose.model<IAiConversationDocument>('AiConversation', AiConversationSchema);

export const AiMessage: Model<IAiMessageDocument> =
  mongoose.models.AiMessage || mongoose.model<IAiMessageDocument>('AiMessage', AiMessageSchema);

// -------------------------------------------------------------
// Note Model — personal quick-capture inbox ("Notes & ideas").
// Workspace-scoped, owner-private. A note can be triaged into a task
// (convertedTaskId) without ever leaving the personal context.
// -------------------------------------------------------------
export interface INoteDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  title: string;
  body: string;
  color: string;
  pinned: boolean;
  convertedTaskId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const NoteSchema = new Schema<INoteDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, default: '' },
    color: { type: String, default: '#FEF3C7' },
    pinned: { type: Boolean, default: false },
    convertedTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
  },
  { timestamps: true }
);

NoteSchema.index({ workspaceId: 1, updatedAt: -1 });
NoteSchema.index({ workspaceId: 1, ownerId: 1, updatedAt: -1 });

export const Note: Model<INoteDocument> =
  mongoose.models.Note || mongoose.model<INoteDocument>('Note', NoteSchema);

// -------------------------------------------------------------
// Goal Model — personal cross-space goals with an optional target date.
// Progress is derived client-side from linked spaces/tasks; the record
// itself stays small: title, detail, target, status, linked project ids.
// -------------------------------------------------------------
export interface IGoalDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  title: string;
  detail: string;
  targetDate?: Date | null;
  status: 'active' | 'done' | 'archived';
  linkedProjectIds: mongoose.Types.ObjectId[];
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const GoalSchema = new Schema<IGoalDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    detail: { type: String, default: '' },
    targetDate: { type: Date, default: null },
    status: { type: String, enum: ['active', 'done', 'archived'], default: 'active' },
    linkedProjectIds: [{ type: Schema.Types.ObjectId, ref: 'Project', default: [] }],
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

GoalSchema.index({ workspaceId: 1, status: 1, updatedAt: -1 });
GoalSchema.index({ workspaceId: 1, ownerId: 1, status: 1 });

export const Goal: Model<IGoalDocument> =
  mongoose.models.Goal || mongoose.model<IGoalDocument>('Goal', GoalSchema);

// -------------------------------------------------------------
// CustomFieldDefinition Model — enterprise custom fields with
// formula expressions, rollup aggregations, and typed validation.
// -------------------------------------------------------------
export interface ICustomFieldDefinitionDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId | null;
  name: string;
  key: string;
  description?: string;
  type: string;
  config: any;
  required: boolean;
  defaultValue?: any;
  order: number;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomFieldDefinitionSchema = new Schema<ICustomFieldDefinitionDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: {
      type: String,
      enum: [
        'text',
        'number',
        'select',
        'multi_select',
        'date',
        'checkbox',
        'user',
        'url',
        'rating',
        'formula',
        'rollup',
      ],
      required: true,
    },
    config: { type: Schema.Types.Mixed, default: {} },
    required: { type: Boolean, default: false },
    defaultValue: { type: Schema.Types.Mixed },
    order: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

CustomFieldDefinitionSchema.index({ workspaceId: 1, projectId: 1, key: 1 }, { unique: true });
CustomFieldDefinitionSchema.index({ workspaceId: 1, order: 1 });

export const CustomFieldDefinition: Model<ICustomFieldDefinitionDocument> =
  mongoose.models.CustomFieldDefinition ||
  mongoose.model<ICustomFieldDefinitionDocument>('CustomFieldDefinition', CustomFieldDefinitionSchema);

// ==========================================
// 30. Bookmark Model (Spec §15)
// ==========================================
export interface IBookmarkDocument extends Document {
  userId: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  resourceType: 'task' | 'project' | 'message' | 'meeting' | 'file' | 'roadmap' | 'milestone';
  resourceId: string;
  title: string;
  subtitle?: string;
  url: string;
  meta?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const BookmarkSchema = new Schema<IBookmarkDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    resourceType: {
      type: String,
      enum: ['task', 'project', 'message', 'meeting', 'file', 'roadmap', 'milestone'],
      required: true,
      index: true,
    },
    resourceId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    url: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

BookmarkSchema.index({ userId: 1, resourceType: 1, resourceId: 1 }, { unique: true });
BookmarkSchema.index({ userId: 1, workspaceId: 1, createdAt: -1 });

export const Bookmark: Model<IBookmarkDocument> =
  mongoose.models.Bookmark || mongoose.model<IBookmarkDocument>('Bookmark', BookmarkSchema);

// ==========================================
// 31. Deployment Model (Spec §8.1)
// ==========================================
export interface IDeploymentDocument extends Document {
  organizationId?: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  repositoryId?: mongoose.Types.ObjectId;
  provider: 'vercel' | 'github_actions' | 'custom';
  externalId: string;
  environment: 'production' | 'preview' | 'staging' | 'development';
  status: 'building' | 'ready' | 'error' | 'canceled';
  url: string;
  name?: string;
  commitSha?: string;
  commitMessage?: string;
  branch?: string;
  creator?: string;
  meta?: Record<string, any>;
  startedAt?: Date;
  finishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DeploymentSchema = new Schema<IDeploymentDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true, sparse: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    repositoryId: { type: Schema.Types.ObjectId, ref: 'Repository', index: true, sparse: true },
    provider: {
      type: String,
      enum: ['vercel', 'github_actions', 'custom'],
      default: 'vercel',
      required: true,
    },
    externalId: { type: String, required: true, index: true },
    environment: {
      type: String,
      enum: ['production', 'preview', 'staging', 'development'],
      default: 'preview',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['building', 'ready', 'error', 'canceled'],
      default: 'ready',
      required: true,
      index: true,
    },
    url: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    commitSha: { type: String, trim: true, index: true },
    commitMessage: { type: String },
    branch: { type: String, trim: true, index: true },
    creator: { type: String },
    meta: { type: Schema.Types.Mixed, default: {} },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
  },
  { timestamps: true }
);

DeploymentSchema.index({ workspaceId: 1, projectId: 1, createdAt: -1 });
DeploymentSchema.index({ externalId: 1, provider: 1 }, { unique: true });
DeploymentSchema.index({ commitSha: 1 });
DeploymentSchema.index({ branch: 1 });

export const Deployment: Model<IDeploymentDocument> =
  mongoose.models.Deployment || mongoose.model<IDeploymentDocument>('Deployment', DeploymentSchema);

// ==========================================
// 32. FigmaFile Model (Spec §9)
// ==========================================
export interface IFigmaFileDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  taskId?: mongoose.Types.ObjectId;
  name: string;
  fileKey: string;
  nodeId?: string;
  url: string;
  embedUrl: string;
  thumbnailUrl?: string;
  lastModified?: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FigmaFileSchema = new Schema<IFigmaFileDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', index: true, sparse: true },
    name: { type: String, required: true, trim: true },
    fileKey: { type: String, required: true, index: true },
    nodeId: { type: String, trim: true },
    url: { type: String, required: true, trim: true },
    embedUrl: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String },
    lastModified: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

FigmaFileSchema.index({ workspaceId: 1, projectId: 1, createdAt: -1 });
FigmaFileSchema.index({ taskId: 1, createdAt: -1 });
FigmaFileSchema.index({ fileKey: 1 });

export const FigmaFile: Model<IFigmaFileDocument> =
  mongoose.models.FigmaFile || mongoose.model<IFigmaFileDocument>('FigmaFile', FigmaFileSchema);

// ==========================================
// 33. SlackIntegration Model (Spec §10)
// ==========================================
export interface ISlackIntegrationDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  webhookUrl: string;
  channel: string;
  enabled: boolean;
  notifyOnTaskCreated: boolean;
  notifyOnTaskCompleted: boolean;
  notifyOnMeetingStarted: boolean;
  notifyOnDeploymentFailed: boolean;
  botToken?: string;
  signingSecret?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SlackIntegrationSchema = new Schema<ISlackIntegrationDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true, sparse: true },
    webhookUrl: { type: String, required: true, trim: true },
    channel: { type: String, default: '#general', trim: true },
    enabled: { type: Boolean, default: true },
    notifyOnTaskCreated: { type: Boolean, default: true },
    notifyOnTaskCompleted: { type: Boolean, default: true },
    notifyOnMeetingStarted: { type: Boolean, default: true },
    notifyOnDeploymentFailed: { type: Boolean, default: true },
    botToken: { type: String, trim: true },
    signingSecret: { type: String, trim: true },
  },
  { timestamps: true }
);

SlackIntegrationSchema.index({ workspaceId: 1, projectId: 1 }, { unique: true });

export const SlackIntegration: Model<ISlackIntegrationDocument> =
  mongoose.models.SlackIntegration ||
  mongoose.model<ISlackIntegrationDocument>('SlackIntegration', SlackIntegrationSchema);




