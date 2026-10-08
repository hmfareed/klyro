import { z } from 'zod';

// ==========================================
// 1. Roles & Permissions Enums
// ==========================================
export const PlatformRoleSchema = z.enum(['user', 'moderator', 'admin', 'super_admin']);
export type PlatformRole = z.infer<typeof PlatformRoleSchema>;

export const WorkspaceRoleSchema = z.enum(['owner', 'admin', 'member', 'guest']);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

// Account separation (Jira-style): 'personal' = solo-only account that can never
// create/join an organization or invite others. 'team' = full collaboration account.
export const AccountTypeSchema = z.enum(['personal', 'team']);
export type AccountType = z.infer<typeof AccountTypeSchema>;

export const ProjectRoleSchema = z.enum(['owner', 'maintainer', 'contributor', 'viewer']);
export type ProjectRole = z.infer<typeof ProjectRoleSchema>;

// ==========================================
// 2. User Schemas & Validation Constants
// ==========================================
export const RESERVED_USERNAMES = [
  'admin',
  'administrator',
  'root',
  'system',
  'klyro',
  'support',
  'help',
  'api',
  'www',
  'auth',
  'login',
  'signup',
  'register',
  'logout',
  'dashboard',
  'settings',
  'billing',
  'terms',
  'privacy',
  'legal',
  'moderator',
  'team',
  'official',
  'security',
  'explore',
  'projects',
  'tasks',
] as const;

export const USERNAME_REGEX = /^[a-z0-9_-]{3,30}$/;

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  emailVerifiedAt: z.date().nullable().optional(),
  username: z.string().min(3).max(30),
  name: z.string(),
  headline: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  phone: z.string().optional(),
  timezone: z.string().optional(),
  location: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
  isVerified: z.boolean().default(false),
  profileVisibility: z.enum(['public', 'workspace', 'private']).default('workspace'),
  skills: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  onboardingCompleted: z.boolean().default(false),
  accountType: AccountTypeSchema.default('team'),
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

export const RegisterInputSchema = z.object({
  email: z.string().email('Please enter a valid email address').toLowerCase().trim(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password is too long'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(50, 'Name must be under 50 characters').trim(),
  accountType: AccountTypeSchema.optional().default('team'),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().email('Please enter a valid email address').toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
  twoFactorCode: z.string().optional(),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const PasswordResetRequestSchema = z.object({
  email: z.string().email('Please enter a valid email address').toLowerCase().trim(),
});
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;

export const PasswordResetConfirmSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password is too long'),
});
export type PasswordResetConfirm = z.infer<typeof PasswordResetConfirmSchema>;

export const OnboardingInputSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be 30 characters or fewer')
    .regex(USERNAME_REGEX, 'Username can only contain lowercase letters, numbers, underscores, and hyphens')
    .refine((val) => !RESERVED_USERNAMES.includes(val.toLowerCase() as any), {
      message: 'This username is reserved. Please pick another one.',
    }),
  name: z.string().min(2, 'Display name must be at least 2 characters').max(50).trim(),
  interests: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  headline: z.string().max(120, 'Headline must be 120 characters or fewer').optional().default(''),
  bio: z.string().max(300, 'Bio must be 300 characters or fewer').optional().default(''),
  avatarUrl: z.string().optional().default(''),
  location: z.string().max(80).optional().default(''),
  website: z.string().max(150).optional().default(''),
  workspaceName: z.string().max(50).optional().default(''),
  createDefaultProject: z.boolean().default(true),
  accountType: AccountTypeSchema.optional().default('team'),
});
export type OnboardingInput = z.infer<typeof OnboardingInputSchema>;

// ------------------------------------------
// Stepwise onboarding schemas (production flow)
// Steps: identity, specializations, tech-stack, profile, complete.
// Every step is validated on the server; drafts persist per user.
// ------------------------------------------
export const ONBOARDING_STEPS = [
  'identity',
  'specializations',
  'tech-stack',
  'profile',
  'complete',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_SPECIALIZATIONS = [
  'frontend-architecture',
  'backend-systems',
  'ai-llm-engineering',
  'devops-cloud',
  'mobile-development',
  'system-design',
  'open-source',
  'cybersecurity-auth',
  'developer-tooling',
] as const;

export const ONBOARDING_TECH_PRESETS = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Rust',
  'Go',
  'C++',
  'Java',
  'C#',
  'Swift',
  'Kotlin',
  'PHP',
  'Ruby',
  'SQL',
  'React',
  'Next.js',
  'Node.js',
  'Vue.js',
  'Tailwind CSS',
  'Docker',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'GraphQL',
] as const;

export const OnboardingIdentitySchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(80, 'Display name must be 80 characters or fewer'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be 30 characters or fewer')
    .regex(/^[a-z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens')
    .refine((val) => !RESERVED_USERNAMES.includes(val.toLowerCase() as any), {
      message: 'This username is reserved. Please pick another one.',
    }),
  avatarUrl: z.string().max(500).optional().default(''),
});
export type OnboardingIdentityInput = z.infer<typeof OnboardingIdentitySchema>;

export const OnboardingSpecializationsSchema = z.object({
  specializations: z
    .array(z.string().trim().min(1).max(60))
    .max(9, 'You can select up to 9 specializations')
    .default([]),
});
export type OnboardingSpecializationsInput = z.infer<typeof OnboardingSpecializationsSchema>;

export const OnboardingTechStackSchema = z.object({
  technologies: z
    .array(z.string().trim().min(1).max(40))
    .max(50, 'You can select up to 50 technologies')
    .default([]),
});
export type OnboardingTechStackInput = z.infer<typeof OnboardingTechStackSchema>;

const WebsiteSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .default('')
  .refine(
    (v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Please enter a valid website URL (e.g. https://github.com/user).' }
  );

export const OnboardingProfileSchema = z.object({
  headline: z.string().trim().max(120, 'Headline must be 120 characters or fewer').optional().default(''),
  bio: z.string().trim().max(300, 'Bio must be 300 characters or fewer').optional().default(''),
  location: z.string().trim().max(120, 'Location must be 120 characters or fewer').optional().default(''),
  website: WebsiteSchema,
});
export type OnboardingProfileInput = z.infer<typeof OnboardingProfileSchema>;

// ------------------------------------------
// Team Site onboarding (Jira-style flow).
// Team Site is the Organization concept: a shared space with its own
// URL (slug.klyro.site) where teams, work and projects live.
// Steps: create-site → work-type → use-cases → first-project → launch.
// ------------------------------------------
export const TEAM_SITE_WORK_TYPES = [
  'software-development',
  'product-management',
  'marketing',
  'design',
  'project-management',
  'operations',
  'it-support',
  'human-resources',
  'customer-service',
  'legal',
  'finance',
  'sales',
  'data-science',
  'other',
] as const;
export type TeamSiteWorkType = (typeof TEAM_SITE_WORK_TYPES)[number];

export const TEAM_SITE_SLUG_REGEX = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$/;

export const TeamSiteOnboardingInputSchema = z.object({
  siteName: z.string().trim().min(2, 'Site name must be at least 2 characters').max(80),
  siteSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Site URL must be at least 3 characters')
    .max(63, 'Site URL must be 63 characters or fewer')
    .regex(
      TEAM_SITE_SLUG_REGEX,
      'Use lowercase letters, numbers and hyphens (must start and end with a letter or number)'
    ),
  workType: z.enum(TEAM_SITE_WORK_TYPES),
  useCases: z
    .array(z.string().trim().min(1).max(80))
    .max(3, 'Choose up to 3 options')
    .default([]),
  projectName: z.string().trim().min(2, 'Project name must be at least 2 characters').max(80),
  // Identity is captured inline so a brand-new user can finish in one pass.
  // Empty values mean "already set — skip identity update".
  username: z
    .string()
    .trim()
    .toLowerCase()
    .max(30, 'Username must be 30 characters or fewer')
    .regex(/^[a-z0-9_-]*$/, 'Username can only contain letters, numbers, underscores, and hyphens')
    .optional()
    .default('')
    .refine((v) => !v || v.length >= 3, {
      message: 'Username must be at least 3 characters',
    })
    .refine((v) => !v || !RESERVED_USERNAMES.includes(v.toLowerCase() as any), {
      message: 'This username is reserved. Please pick another one.',
    }),
  name: z
    .string()
    .trim()
    .max(50, 'Display name must be 50 characters or fewer')
    .optional()
    .default('')
    .refine((v) => !v || v.length >= 2, {
      message: 'Display name must be at least 2 characters',
    }),
  avatarUrl: z.string().max(500).optional().default(''),
});
export type TeamSiteOnboardingInput = z.infer<typeof TeamSiteOnboardingInputSchema>;

export const GoogleAuthInputSchema = z.object({
  email: z.string().email(),
  name: z.string(),
  googleId: z.string(),
  avatarUrl: z.string().optional(),
});
export type GoogleAuthInput = z.infer<typeof GoogleAuthInputSchema>;

export const SessionUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  username: z.string(),
  name: z.string(),
  avatarUrl: z.string().optional(),
  accountType: AccountTypeSchema.optional().default('team'),
  platformRole: PlatformRoleSchema,
  status: z.enum(['active', 'suspended', 'banned', 'deleted']),
  onboardingCompleted: z.boolean(),
  workspaceId: z.string().optional(),
  workspaceRole: WorkspaceRoleSchema.optional(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

// ==========================================
// 2b. Profile Schemas (Step 1: §§1-7 — identity + header + avatar + online status)
// Fresh-data rule: every field falls back to empty, never seeded.
// ==========================================
export const OnlineStatusSchema = z.enum(['online', 'away', 'offline']);
export type OnlineStatus = z.infer<typeof OnlineStatusSchema>;

export const MessagePermissionSchema = z.enum(['everyone', 'workspace', 'team', 'following', 'nobody']);
export type MessagePermission = z.infer<typeof MessagePermissionSchema>;

export const MessageChannelSchema = z.enum(['direct', 'request', 'none']);
export type MessageChannel = z.infer<typeof MessageChannelSchema>;

export const UpdateProfileInputSchema = z.object({
  name: z.string().min(2, 'Display name must be at least 2 characters').max(50).trim().optional(),
  headline: z.string().max(120).optional(),
  bio: z.string().max(500).optional(),
  avatarUrl: z.string().max(500).optional(),
  coverImageUrl: z.string().max(500).optional(),
  jobTitle: z.string().max(80).optional(),
  company: z.string().max(80).optional(),
  location: z.string().max(80).optional(),
  timezone: z.string().max(60).optional(),
  website: z.string().max(200).optional(),
  phone: z.string().max(30).optional(),
  skills: z.array(z.string().max(40)).max(30).optional(),
  activityVisibility: z.enum(['everyone', 'workspace', 'team', 'nobody']).optional(),
  showAchievements: z.boolean().optional(),
  messagePermission: MessagePermissionSchema.optional(),
  profileVisibility: z.enum(['public', 'workspace', 'private']).optional(),
  privacySections: z.object({
    projects: z.boolean(),
    teams: z.boolean(),
    achievements: z.boolean(),
    activity: z.boolean(),
    skills: z.boolean(),
    socialLinks: z.boolean(),
    followers: z.boolean(),
    following: z.boolean(),
  }).partial().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

export const PublicProfileSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string(),
  headline: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  location: z.string().optional(),
  timezone: z.string().optional(),
  website: z.string().optional(),
  skills: z.array(z.string()).default([]),
  isVerified: z.boolean().default(false),
  onlineStatus: OnlineStatusSchema.default('offline'),
  lastActiveAt: z.date().optional(),
  memberSince: z.date().optional(),
  isSelf: z.boolean().default(false),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;

// ==========================================
// 2c. Social Links + Follow Schemas (Step 2: §§8-13)
// Social links are display-only URLs — never imply OAuth access.
// Following is NOT team membership and grants no project access.
// ==========================================
export const SocialPlatformSchema = z.enum([
  'github',
  'linkedin',
  'x',
  'dribbble',
  'behance',
  'website',
  'other',
]);
export type SocialPlatform = z.infer<typeof SocialPlatformSchema>;

const SocialUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(500)
  .refine((v) => /^https?:\/\/.+\..+/.test(v), {
    message: 'URL must start with http(s)://',
  });

export const CreateSocialLinkInputSchema = z.object({
  platform: SocialPlatformSchema,
  url: SocialUrlSchema,
  label: z.string().max(80).optional().default(''),
  isVisible: z.boolean().default(true),
});
export type CreateSocialLinkInput = z.infer<typeof CreateSocialLinkInputSchema>;

export const UpdateSocialLinkInputSchema = z.object({
  platform: SocialPlatformSchema.optional(),
  url: SocialUrlSchema.optional(),
  label: z.string().max(80).optional(),
  isVisible: z.boolean().optional(),
  visibility: z.enum(['everyone', 'workspace', 'team', 'only-me']).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});
export type UpdateSocialLinkInput = z.infer<typeof UpdateSocialLinkInputSchema>;

export const SocialLinkSchema = z.object({
  id: z.string(),
  userId: z.string(),
  platform: SocialPlatformSchema,
  url: z.string(),
  label: z.string().default(''),
  isVisible: z.boolean().default(true),
  visibility: z.enum(['everyone', 'workspace', 'team', 'only-me']).default('everyone'),
  sortOrder: z.number().default(0),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type SocialLink = z.infer<typeof SocialLinkSchema>;

export const FollowStatusSchema = z.enum(['active', 'pending']);
export type FollowStatus = z.infer<typeof FollowStatusSchema>;

export const FollowRelationshipSchema = z.object({
  isFollowing: z.boolean().default(false),
  status: FollowStatusSchema.nullable().default(null),
  isSelf: z.boolean().default(false),
});
export type FollowRelationship = z.infer<typeof FollowRelationshipSchema>;

export const ConnectedAccountSchema = z.object({
  provider: z.enum(['google', 'github', 'slack', 'figma']),
  connected: z.boolean(),
  label: z.string(),
});
export type ConnectedAccount = z.infer<typeof ConnectedAccountSchema>;

// ==========================================
// 2e. Achievement Schemas (Step 6: §§30-33)
// Earned from real activity only — never assigned manually.
// Definitions are platform constants; progress is recomputed live.
// ==========================================
export const AchievementCategorySchema = z.enum([
  'projects',
  'tasks',
  'collaboration',
  'teams',
  'roadmaps',
  'development',
]);
export type AchievementCategory = z.infer<typeof AchievementCategorySchema>;

export const AchievementDefinitionSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  icon: z.string(),
  category: AchievementCategorySchema,
  target: z.number().int().positive(),
  unit: z.string(),
});
export type AchievementDefinition = z.infer<typeof AchievementDefinitionSchema>;

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    key: 'project-builder',
    name: 'Project Builder',
    description: 'Created 5 projects',
    icon: 'trophy',
    category: 'projects',
    target: 5,
    unit: 'projects',
  },
  {
    key: 'roadmap-creator',
    name: 'Roadmap Creator',
    description: 'Created 5 roadmaps',
    icon: 'map',
    category: 'roadmaps',
    target: 5,
    unit: 'roadmaps',
  },
  {
    key: 'task-finisher',
    name: 'Task Finisher',
    description: 'Completed 50 tasks',
    icon: 'check',
    category: 'tasks',
    target: 50,
    unit: 'tasks',
  },
  {
    key: 'team-player',
    name: 'Team Player',
    description: 'Joined 5 teams',
    icon: 'users',
    category: 'teams',
    target: 5,
    unit: 'teams',
  },
  {
    key: 'launch-contributor',
    name: 'Launch Contributor',
    description: 'Contributed to a released project',
    icon: 'rocket',
    category: 'development',
    target: 1,
    unit: 'project',
  },
  {
    key: 'collaborator',
    name: 'Collaborator',
    description: 'Participated in 100 project discussions',
    icon: 'message',
    category: 'collaboration',
    target: 100,
    unit: 'comments',
  },
];

export const UserAchievementSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  icon: z.string(),
  category: AchievementCategorySchema,
  target: z.number(),
  progress: z.number(),
  completed: z.boolean(),
  earnedAt: z.date().optional().nullable(),
  hidden: z.boolean().default(false),
});
export type UserAchievement = z.infer<typeof UserAchievementSchema>;

export const UpdateAchievementVisibilitySchema = z.object({
  hidden: z.boolean(),
});
export type UpdateAchievementVisibility = z.infer<typeof UpdateAchievementVisibilitySchema>;

export const ChangeUsernameInputSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be 30 characters or fewer')
    .regex(USERNAME_REGEX, 'Username can only contain lowercase letters, numbers, underscores, and hyphens'),
});
export type ChangeUsernameInput = z.infer<typeof ChangeUsernameInputSchema>;

export const HideProfileProjectInputSchema = z.object({
  projectId: z.string().min(1, 'Project is required'),
});
export type HideProfileProjectInput = z.infer<typeof HideProfileProjectInputSchema>;

// ==========================================
// 2g. Notification + Security Schemas (Step 8b: §§47-48)
// Preferences persist here; in-app delivery honors them once the
// notification center lands. Email/push channels stay off until
// their transports exist.
// ==========================================
export const NOTIFICATION_EVENT_KEYS = [
  'teamInvitations',
  'followRequests',
  'newFollowers',
  'messageRequests',
  'messages',
  'achievementUnlocked',
  'projectActivity',
  'roadmapActivity',
  'mentions',
] as const;
export type NotificationEventKey = (typeof NOTIFICATION_EVENT_KEYS)[number];

export const NotificationSettingsSchema = z.object({
  events: z.object({
    teamInvitations: z.boolean(),
    followRequests: z.boolean(),
    newFollowers: z.boolean(),
    messageRequests: z.boolean(),
    messages: z.boolean(),
    achievementUnlocked: z.boolean(),
    projectActivity: z.boolean(),
    roadmapActivity: z.boolean(),
    mentions: z.boolean(),
  }).partial().optional(),
  channels: z.object({
    inApp: z.boolean(),
    email: z.boolean(),
    push: z.boolean(),
  }).partial().optional(),
});
export type NotificationSettingsInput = z.infer<typeof NotificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS = {
  events: {
    teamInvitations: true,
    followRequests: true,
    newFollowers: true,
    messageRequests: true,
    messages: true,
    achievementUnlocked: true,
    projectActivity: true,
    roadmapActivity: true,
    mentions: true,
  },
  channels: {
    inApp: true,
    email: false,
    push: false,
  },
};

export const ChangePasswordInputSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(100, 'New password is too long'),
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;

/** First password for passwordless accounts (Google-created). No current password exists to check. */
export const SetInitialPasswordInputSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(100, 'New password is too long'),
});
export type SetInitialPasswordInput = z.infer<typeof SetInitialPasswordInputSchema>;

// ==========================================
// 2h. Safety Schemas (Step 8c: §§49-51)
// Blocking severs follows/requests/invites between the pair and
// disables future ones both ways. Existing team/project memberships
// are never silently removed. Reports queue for admin review.
// ==========================================
export const ReportReasonSchema = z.enum(['spam', 'harassment', 'impersonation', 'inappropriate', 'other']);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

export const CreateReportInputSchema = z.object({
  reason: ReportReasonSchema,
  details: z.string().max(2000).default(''),
});
export type CreateReportInput = z.infer<typeof CreateReportInputSchema>;

export const BlockStatusSchema = z.object({
  blockedByMe: z.boolean(),
  blockedByThem: z.boolean(),
});
export type BlockStatus = z.infer<typeof BlockStatusSchema>;

// ==========================================
// 2f. Skill + Messaging Schemas (Step 7: §§34-40)
// Skills carry proficiency/experience/description — never inferred
// from task counts. Messaging reuses one conversation system.
// ==========================================
export const SkillSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  proficiency: z.number().min(0).max(100).nullable().default(null),
  experience: z.string().default(''),
  description: z.string().default(''),
  legacy: z.boolean().default(false),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Skill = z.infer<typeof SkillSchema>;

export const CreateSkillInputSchema = z.object({
  name: z.string().min(1, 'Skill name is required').max(40).trim(),
  proficiency: z.number().min(0).max(100).nullable().optional(),
  experience: z.string().max(60).default(''),
  description: z.string().max(300).default(''),
});
export type CreateSkillInput = z.infer<typeof CreateSkillInputSchema>;

export const UpdateSkillInputSchema = z.object({
  name: z.string().min(1).max(40).trim().optional(),
  proficiency: z.number().min(0).max(100).nullable().optional(),
  experience: z.string().max(60).optional(),
  description: z.string().max(300).optional(),
});
export type UpdateSkillInput = z.infer<typeof UpdateSkillInputSchema>;

export const SendMessageInputSchema = z.object({
  body: z.string().min(1, 'Message is required').max(5000).trim(),
});
export type SendMessageInput = z.infer<typeof SendMessageInputSchema>;

export const CreateMessageRequestInputSchema = z.object({
  username: z.string().min(1, 'Username is required').trim(),
  body: z.string().min(1, 'Message is required').max(2000).trim(),
});
export type CreateMessageRequestInput = z.infer<typeof CreateMessageRequestInputSchema>;

export const MessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  senderId: z.string(),
  sender: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
  }).optional(),
  body: z.string(),
  createdAt: z.date().optional(),
});
export type Message = z.infer<typeof MessageSchema>;

export const ConversationSchema = z.object({
  id: z.string(),
  type: z.enum(['direct', 'group']).default('direct'),
  otherUser: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
    headline: z.string().optional(),
  }).nullable().default(null),
  lastMessage: z.object({
    id: z.string(),
    senderId: z.string(),
    body: z.string(),
    createdAt: z.date().optional(),
  }).nullable().default(null),
  unread: z.number().default(0),
  lastMessageAt: z.date().optional().nullable(),
  createdAt: z.date().optional(),
});
export type Conversation = z.infer<typeof ConversationSchema>;

export const MessageRequestSchema = z.object({
  id: z.string(),
  fromUser: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
  }),
  body: z.string(),
  status: z.enum(['pending', 'accepted', 'declined']),
  createdAt: z.date().optional(),
});
export type MessageRequest = z.infer<typeof MessageRequestSchema>;

// ==========================================
// 2d. Team Schemas (Step 3: §§14-21)
// Add-to-Team NEVER adds directly — always an invitation that the
// invitee accepts. Membership is created only on acceptance.
// ==========================================
export const TeamRoleSchema = z.enum(['owner', 'admin', 'member']);
export type TeamRole = z.infer<typeof TeamRoleSchema>;

export const TeamInvitationStatusSchema = z.enum([
  'pending',
  'accepted',
  'declined',
  'cancelled',
  'expired',
]);
export type TeamInvitationStatus = z.infer<typeof TeamInvitationStatusSchema>;

/** §23/§43 — a link either grants membership directly or creates a request. */
export const TeamJoinModeSchema = z.enum(['DIRECT', 'REQUEST']);
export type TeamJoinMode = z.infer<typeof TeamJoinModeSchema>;

/** §42 — how an invitation was issued. */
export const TeamInvitationTypeSchema = z.enum(['DIRECT', 'LINK', 'REQUEST']);
export type TeamInvitationType = z.infer<typeof TeamInvitationTypeSchema>;

/** §13 — Workspace/Open | Private/Invite-only. */
export const TeamVisibilitySchema = z.enum(['workspace', 'private', 'open', 'invite_only']);
export type TeamVisibility = z.infer<typeof TeamVisibilitySchema>;

/** §14 — preset icon keys. No custom image upload in v1. */
export const TeamIconSchema = z.enum([
  'code',
  'palette',
  'layers',
  'megaphone',
  'shield',
  'rocket',
  'target',
  'compass',
]);
export type TeamIcon = z.infer<typeof TeamIconSchema>;
export const TEAM_ICONS = TeamIconSchema.options;

export const TeamScopeSchema = z.enum(['organization', 'space']);
export type TeamScope = z.infer<typeof TeamScopeSchema>;

export const CreateTeamInputSchema = z.object({
  /** §40 — the owning organization. Takes precedence over workspaceId. */
  organizationId: z.string().min(1).optional(),
  /** Optional when organizationId is given; the service resolves a fallback. */
  workspaceId: z.string().min(1).optional(),
  scope: TeamScopeSchema.default('organization'),
  projectId: z.string().optional(),
  name: z.string().min(2, 'Team name must be at least 2 characters').max(80).trim(),
  description: z.string().max(500).default(''),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex code').default('#2563EB'),
  icon: TeamIconSchema.default('code'),
  visibility: TeamVisibilitySchema.optional(),
  autoAddMembersToProjects: z.boolean().default(false),
  defaultProjectVisibility: z.string().optional(),
  leadIds: z.array(z.string()).optional(),
});
export type CreateTeamInput = z.infer<typeof CreateTeamInputSchema>;

export const CreateSpaceTeamInputSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters').max(80).trim(),
  description: z.string().max(500).default(''),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex code').default('#2563EB'),
  icon: TeamIconSchema.default('code'),
  leadUserId: z.string().optional(),
  invites: z.array(z.string().trim().min(1)).max(50).optional(),
  inviteRole: z.enum(['admin', 'member']).default('member'),
});
export type CreateSpaceTeamInput = z.infer<typeof CreateSpaceTeamInputSchema>;

export const InviteToSpaceTeamInputSchema = z.object({
  invites: z.array(z.string().trim().min(1)).min(1, 'Enter at least one username or email').max(50),
  role: z.enum(['admin', 'member']).optional().default('member'),
  message: z.string().max(300).optional().default(''),
});
export type InviteToSpaceTeamInput = z.infer<typeof InviteToSpaceTeamInputSchema>;

export type SpaceTeamInviteOutcome =
  | { input: string; status: 'invited'; targetUserId?: string; email?: string; channel: 'team_invite' | 'org_invite' }
  | { input: string; status: 'already_member'; user?: any }
  | { input: string; status: 'already_invited' }
  | { input: string; status: 'skipped'; reason: string };

/** §42 General settings — every field optional; at least one is required at the service. */
export const UpdateTeamInputSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Team name must be at least 2 characters')
      .max(80)
      .trim()
      .optional(),
    description: z.string().max(500).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex code').optional(),
    icon: TeamIconSchema.optional(),
    visibility: TeamVisibilitySchema.optional(),
    autoAddMembersToProjects: z.boolean().optional(),
    defaultProjectVisibility: z.string().optional(),
    leadIds: z.array(z.string()).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'Provide at least one field to update',
  });
export type UpdateTeamInput = z.infer<typeof UpdateTeamInputSchema>;

export const InviteToTeamInputSchema = z.object({
  username: z.string().min(1, 'Username is required').trim(),
  role: z.enum(['admin', 'member']).default('member'),
  message: z.string().max(300).default(''),
});
export type InviteToTeamInput = z.infer<typeof InviteToTeamInputSchema>;

/**
 * §25 — invite someone who is not yet an organization member, by email.
 * Accepting creates BOTH an organization membership and a team membership.
 */
export const InviteExternalToTeamInputSchema = z.object({
  email: z.string().email('Enter a valid email address').max(200).trim().toLowerCase(),
  role: z.enum(['admin', 'member']).default('member'),
  message: z.string().max(300).default(''),
});
export type InviteExternalToTeamInput = z.infer<typeof InviteExternalToTeamInputSchema>;

/**
 * §10 / §25 — add people who already belong to the workspace. Unlike invites,
 * this creates membership directly, so it is owner/admin only (§54).
 */
export const AddTeamMembersInputSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1, 'Select at least one person').max(50),
  role: z.enum(['admin', 'member']).default('member'),
});
export type AddTeamMembersInput = z.infer<typeof AddTeamMembersInputSchema>;

/** §21 / §54 — role changes. `owner` is never assignable; it moves via transfer only. */
export const UpdateTeamMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member'], {
    errorMap: () => ({ message: 'Role must be admin or member' }),
  }),
});
export type UpdateTeamMemberRoleInput = z.infer<typeof UpdateTeamMemberRoleSchema>;

export const TransferTeamOwnershipSchema = z.object({
  newOwnerId: z.string().min(1, 'Select a new owner'),
});
export type TransferTeamOwnershipInput = z.infer<typeof TransferTeamOwnershipSchema>;

/** §33 — how a team participates in a project. */
export const ProjectTeamRoleSchema = z.enum(['owner', 'contributor', 'observer']);
export type ProjectTeamRole = z.infer<typeof ProjectTeamRoleSchema>;

export const AssignTeamProjectInputSchema = z.object({
  teamId: z.string().min(1, 'Team is required'),
  role: ProjectTeamRoleSchema.default('contributor'),
  setAsPrimary: z.boolean().default(false),
});
export type AssignTeamProjectInput = z.infer<typeof AssignTeamProjectInputSchema>;

/** §7 — only these four filters in v1. */
export const TeamDirectoryFilterSchema = z.enum(['all', 'mine', 'managed', 'recent']);
export type TeamDirectoryFilter = z.infer<typeof TeamDirectoryFilterSchema>;
export const TEAM_DIRECTORY_FILTERS = TeamDirectoryFilterSchema.options;

/** §52 / §58 — directory + search are always server-side (§6), never full-dataset client scans. */
export const ListTeamsQuerySchema = z.object({
  /** §40 — organization scope takes precedence over workspaceId. */
  organizationId: z.string().optional(),
  workspaceId: z.string().optional(),
  scope: TeamScopeSchema.optional(),
  projectId: z.string().optional(),
  q: z.string().max(100).optional(),
  filter: TeamDirectoryFilterSchema.default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(60),
  cursor: z.string().optional(),
});
export type ListTeamsQuery = z.infer<typeof ListTeamsQuerySchema>;

export const TeamSearchQuerySchema = z.object({
  organizationId: z.string().optional(),
  workspaceId: z.string().optional(),
  q: z.string().min(1, 'Search is required').max(100),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type TeamSearchQuery = z.infer<typeof TeamSearchQuerySchema>;

export const TeamTasksQuerySchema = z.object({
  status: z.string().max(40).optional(),
  assigneeId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
export type TeamTasksQuery = z.infer<typeof TeamTasksQuerySchema>;

export const TeamActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
  cursor: z.string().optional(),
});
export type TeamActivityQuery = z.infer<typeof TeamActivityQuerySchema>;

export const TeamSchema = z.object({
  id: z.string(),
  /** The owning organization. Null for legacy workspace-scoped teams. */
  organizationId: z.string().nullable().optional(),
  workspaceId: z.string().optional(),
  workspaceName: z.string().optional(),
  organizationName: z.string().optional(),
  name: z.string(),
  slug: z.string().optional(),
  description: z.string().default(''),
  color: z.string().default('#2563EB'),
  icon: TeamIconSchema.optional(),
  visibility: TeamVisibilitySchema.optional(),
  avatarUrl: z.string().optional(),
  counters: z
    .object({
      members: z.number().default(1),
      projects: z.number().default(0),
    })
    .default({ members: 1, projects: 0 }),
  myRole: TeamRoleSchema.optional(),
  leadIds: z.array(z.string()).optional(),
  autoAddMembersToProjects: z.boolean().default(false),
  defaultProjectVisibility: z.string().optional(),
  previewAvatars: z.array(z.string()).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Team = z.infer<typeof TeamSchema>;

export const TeamMemberSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  user: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
    headline: z.string().optional(),
    isVerified: z.boolean().default(false),
  }),
  role: TeamRoleSchema,
  joinedAt: z.date().optional(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

/** §33 — participating-team relation for cross-team projects (§76 V2). */
export const ProjectTeamSchema = z.object({
  projectId: z.string(),
  teamId: z.string(),
  role: ProjectTeamRoleSchema.default('contributor'),
  createdAt: z.date().optional(),
});
export type ProjectTeam = z.infer<typeof ProjectTeamSchema>;

export const TeamInvitationSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  organizationId: z.string().nullable().optional(),
  team: z.object({
    id: z.string(),
    name: z.string(),
    color: z.string().optional(),
    workspaceName: z.string().optional(),
    organizationName: z.string().optional(),
  }).optional(),
  invitedUserId: z.string().nullable().optional(),
  invitedUser: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
  }).optional(),
  /** §42 — set for external (email) invitations. */
  email: z.string().optional(),
  type: TeamInvitationTypeSchema.optional(),
  invitedByUserId: z.string(),
  invitedByUser: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string(),
    avatarUrl: z.string().optional(),
  }).optional(),
  role: TeamRoleSchema,
  message: z.string().default(''),
  status: TeamInvitationStatusSchema,
  expiresAt: z.date().optional().nullable(),
  respondedAt: z.date().optional().nullable(),
  createdAt: z.date().optional(),
});
export type TeamInvitation = z.infer<typeof TeamInvitationSchema>;


// ==========================================
// 3b. Organization Schemas (§§1-3, 39-40)
// The canonical top-level access boundary:
// Organization -> OrganizationMember -> Team -> TeamMember
// A Workspace remains a *personal* space; an Organization is a company.
// ==========================================
export const OrganizationRoleSchema = z.enum(['owner', 'admin', 'member', 'guest']);
export type OrganizationRole = z.infer<typeof OrganizationRoleSchema>;

/** §59 — organization policies that teams inherit. */
export const OrganizationSettingsSchema = z.object({
  /** When true, only owners/admins may create teams. */
  onlyAdminsCreateTeams: z.boolean().default(false),
  /** When true, users may ask to join a team instead of needing an invite. */
  allowMemberJoinRequests: z.boolean().default(true),
  /** When true, guests cannot be added to teams. */
  guestsCanJoinTeams: z.boolean().default(false),
  /** Allow inviting people who are not organization members yet (§25). */
  allowExternalInvitations: z.boolean().default(true),
  defaultTeamVisibility: TeamVisibilitySchema.default('workspace'),
  whoCanCreateTeams: z.enum(['owner_admin', 'any_member']).default('owner_admin'),
  whoCanCreateProjects: z.enum(['owner_admin', 'any_member']).default('any_member'),
  allowedEmailDomains: z.array(z.string()).default([]),
  autoJoinByDomain: z.boolean().default(false),
  defaultProjectVisibility: z.string().default('workspace'),
});
export type OrganizationSettings = z.infer<typeof OrganizationSettingsSchema>;
export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  onlyAdminsCreateTeams: false,
  allowMemberJoinRequests: true,
  guestsCanJoinTeams: false,
  allowExternalInvitations: true,
  defaultTeamVisibility: 'workspace',
  whoCanCreateTeams: 'owner_admin',
  whoCanCreateProjects: 'any_member',
  allowedEmailDomains: [],
  autoJoinByDomain: false,
  defaultProjectVisibility: 'workspace',
};

export const CreateOrganizationInputSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(80).trim(),
  slug: z.string().min(2).max(80).trim().optional(),
  description: z.string().max(500).default(''),
  logoUrl: z.string().max(500).default(''),
  size: z.string().max(50).optional(),
  industry: z.string().max(50).optional(),
});
export type CreateOrganizationInput = z.infer<typeof CreateOrganizationInputSchema>;

export const UpdateOrganizationInputSchema = z
  .object({
    name: z
      .string()
      .min(2, 'Organization name must be at least 2 characters')
      .max(80)
      .trim()
      .optional(),
    description: z.string().max(500).optional(),
    logoUrl: z.string().max(500).optional(),
    size: z.string().max(50).optional(),
    industry: z.string().max(50).optional(),
    settings: OrganizationSettingsSchema.partial().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'Provide at least one field to update',
  });
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationInputSchema>;

export const OrganizationSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().optional(),
  description: z.string().default(''),
  logoUrl: z.string().default(''),
  ownerId: z.string().optional(),
  size: z.string().optional(),
  industry: z.string().optional(),
  settings: OrganizationSettingsSchema.partial().default({}),
  counters: z
    .object({
      members: z.number().default(1),
      teams: z.number().default(0),
      projects: z.number().default(0),
    })
    .default({ members: 1, teams: 0, projects: 0 }),
  myRole: OrganizationRoleSchema.optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Organization = z.infer<typeof OrganizationSchema>;

export const OrganizationMemberSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  user: z
    .object({
      id: z.string(),
      username: z.string(),
      name: z.string(),
      avatarUrl: z.string().optional(),
      headline: z.string().optional(),
      jobTitle: z.string().optional(),
    })
    .optional(),
  role: OrganizationRoleSchema,
  status: z.enum(['active', 'suspended']).default('active'),
  joinedAt: z.date().optional(),
  teamCount: z.number().optional(),
  projectCount: z.number().optional(),
});
export type OrganizationMember = z.infer<typeof OrganizationMemberSchema>;

export const UpdateOrganizationMemberRoleSchema = z.object({
  role: OrganizationRoleSchema.refine((r) => r !== 'owner', {
    message: 'Transfer ownership instead of assigning it directly',
  }),
});
export type UpdateOrganizationMemberRoleInput = z.infer<typeof UpdateOrganizationMemberRoleSchema>;

export const TransferOrganizationOwnershipSchema = z.object({
  newOwnerId: z.string().min(1, 'Select a new owner'),
});
export type TransferOrganizationOwnershipInput = z.infer<typeof TransferOrganizationOwnershipSchema>;

/** §8 — Organization invitation schema. */
export const CreateOrganizationInvitationInputSchema = z.object({
  emails: z.array(z.string().email()).optional(),
  email: z.string().email().optional(),
  targetUserId: z.string().optional(),
  username: z.string().optional(),
  role: OrganizationRoleSchema.default('member'),
  teamIds: z.array(z.string()).default([]),
  kind: z.enum(['email', 'link', 'user']).default('email'),
  type: z.enum(['DIRECT', 'LINK', 'EMAIL', 'USER']).optional(),
  maxUses: z.number().min(0).max(1000).default(1),
  expiresInDays: z.number().min(1).max(90).default(7),
});
export type CreateOrganizationInvitationInput = z.infer<typeof CreateOrganizationInvitationInputSchema>;

/** §9.2 — Bulk assign members to teams. */
export const BulkAssignTeamsInputSchema = z.object({
  userIds: z.array(z.string()).min(1, 'Select at least one member'),
  teamIds: z.array(z.string()).min(1, 'Select at least one team'),
});
export type BulkAssignTeamsInput = z.infer<typeof BulkAssignTeamsInputSchema>;

// ==========================================
// 3c. Team join system (§§13-26, 43, 49)
// Direct in-app invite + shareable join link + request-to-join.
// ==========================================

/** §24 — link lifetime. Null means "never expires". */
export const TeamJoinLinkExpirySchema = z.enum(['never', '7d', '30d']);
export type TeamJoinLinkExpiry = z.infer<typeof TeamJoinLinkExpirySchema>;

export const CreateTeamJoinLinkSchema = z.object({
  mode: TeamJoinModeSchema.default('DIRECT'),
  role: z.enum(['admin', 'member']).default('member'),
  expiry: TeamJoinLinkExpirySchema.default('never'),
});
export type CreateTeamJoinLinkInput = z.infer<typeof CreateTeamJoinLinkSchema>;

export const TEAM_JOIN_LINK_EXPIRY_MS: Record<Exclude<TeamJoinLinkExpiry, 'never'>, number> = {
  '7d': 7 * 24 * 3600 * 1000,
  '30d': 30 * 24 * 3600 * 1000,
};

export const TeamJoinLinkSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  teamName: z.string().optional(),
  organizationId: z.string().optional(),
  mode: TeamJoinModeSchema,
  role: z.enum(['admin', 'member']).default('member'),
  /** Only ever present in the single response that creates/regenerates it. */
  url: z.string().optional(),
  createdAt: z.date().optional(),
  expiresAt: z.date().nullable().optional(),
  disabledAt: z.date().nullable().optional(),
  isActive: z.boolean().default(true),
});
export type TeamJoinLink = z.infer<typeof TeamJoinLinkSchema>;

// ==========================================
// 3. Workspace Schemas
// ==========================================
export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string().min(2),
  slug: z.string().min(2),
  ownerId: z.string(),
  plan: z.enum(['free', 'pro', 'team']).default('free'),
  kind: AccountTypeSchema.default('team'),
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
  tags: z.array(z.string()).default([]),
  organizationId: z.string().nullable().optional(),
  ownerTeamId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  contributingTeamIds: z.array(z.string()).default([]),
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
// Spec §1-9, §11-13, §30-36, §42, §46, §52-56:
// first-class object, personal/project/shared,
// full status set, owner, collaborators, archive/trash.
// ==========================================
export const TaskStatusSchema = z.enum([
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
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

// Canonical 8 statuses from spec §9 (todo is legacy alias of planned/ready flow)
export const TASK_STATUSES_CANONICAL = [
  'backlog',
  'planned',
  'ready',
  'in_progress',
  'in_review',
  'blocked',
  'done',
  'cancelled',
] as const;

export const TaskPrioritySchema = z.enum(['urgent', 'high', 'medium', 'low', 'none', 'no_priority']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const TaskTypeSchema = z.enum(['task', 'bug', 'feature', 'chore']);
export type TaskType = z.infer<typeof TaskTypeSchema>;

// Spec §12-13: Viewer < Commenter < Editor < Owner
export const TaskAccessRoleSchema = z.enum(['viewer', 'commenter', 'editor', 'owner']);
export type TaskAccessRole = z.infer<typeof TaskAccessRoleSchema>;

// Spec §54: where access came from
export const TaskAccessSourceSchema = z.enum(['OWNER', 'DIRECT_INVITE', 'SHARE_KEY', 'ORGANIZATION', 'PROJECT']);
export type TaskAccessSource = z.infer<typeof TaskAccessSourceSchema>;

export const TaskSharePermissionSchema = z.enum(['view', 'comment', 'edit']);
export type TaskSharePermission = z.infer<typeof TaskSharePermissionSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  // §2, §42: personal tasks have no projectId; project tasks do.
  projectId: z.string().optional().nullable(),
  workspaceId: z.string(),
  number: z.number(),
  key: z.string(), // e.g. KLY-12
  title: z.string().min(1),
  description: z.string().default(''),
  type: TaskTypeSchema.default('task'),
  status: TaskStatusSchema.default('todo'),
  boardOrder: z.string().default('0|hzzzzz:'),
  priority: TaskPrioritySchema.default('medium'),
  // §11: single owner, transferable. reporterId kept for backwards compat.
  ownerId: z.string().optional(),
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
  attachments: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      size: z.number(),
      mimeType: z.string(),
      key: z.string(),
      url: z.string(),
      uploadedBy: z.string().optional(),
      createdAt: z.coerce.date().optional(),
    })
  ).default([]),
  // Optimistic concurrency for §26 conflict handling
  version: z.number().default(1),
  completedAt: z.date().optional(),
  // §64: Active → Archived → Trash → Permanent deletion
  archivedAt: z.date().optional().nullable(),
  trashedAt: z.date().optional().nullable(),
  customFieldValues: z.record(z.string(), z.any()).optional().default({}),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export const TaskAttachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number(),
  mimeType: z.string(),
  key: z.string(),
  url: z.string(),
  uploadedBy: z.string().optional(),
  createdAt: z.coerce.date().optional(),
});
export type TaskAttachment = z.infer<typeof TaskAttachmentSchema>;
export type Task = z.infer<typeof TaskSchema>;

// Spec §54: TaskAccess — one canonical task, many viewers (§74)
export const TaskAccessSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  userId: z.string(),
  role: TaskAccessRoleSchema,
  source: TaskAccessSourceSchema,
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type TaskAccess = z.infer<typeof TaskAccessSchema>;

// Spec §55: TaskShareLink — never store raw token, only hash
export const TaskShareLinkSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  createdBy: z.string(),
  permission: TaskSharePermissionSchema,
  expiresAt: z.date().nullable().optional(),
  maxUses: z.number().default(0), // 0 = unlimited
  useCount: z.number().default(0),
  revokedAt: z.date().nullable().optional(),
  createdAt: z.date().optional(),
});
export type TaskShareLink = z.infer<typeof TaskShareLinkSchema>;

// ==========================================
// 6. Roadmap & Milestone Schemas — Visual Workspace Engine
// Spec §4-18, §56: canvas objects, connections, viewport,
// templates, versions, export.
// ==========================================
export const RoadmapCanvasModeSchema = z.enum(['timeline', 'graph', 'board', 'canvas']);
export type RoadmapCanvasMode = z.infer<typeof RoadmapCanvasModeSchema>;

export const RoadmapObjectTypeSchema = z.enum([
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
]);
export type RoadmapObjectType = z.infer<typeof RoadmapObjectTypeSchema>;

// Backward-compat alias for legacy imports
export const RoadmapItemTypeSchema = RoadmapObjectTypeSchema;
export type RoadmapItemType = RoadmapObjectType;

export const RoadmapViewportSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  zoom: z.number().min(0.1).max(4).default(1),
});
export type RoadmapViewport = z.infer<typeof RoadmapViewportSchema>;

export const RoadmapCanvasSettingsSchema = z.object({
  grid: z.boolean().default(true),
  gridSize: z.number().min(4).max(100).default(20),
  snapToGrid: z.boolean().default(true),
  background: z.string().default('#F8FAFC'),
});
export type RoadmapCanvasSettings = z.infer<typeof RoadmapCanvasSettingsSchema>;

export const RoadmapObjectStyleSchema = z.object({
  fill: z.string().optional(),
  border: z.string().optional(),
  borderWidth: z.number().optional(),
  radius: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
  shadow: z.boolean().optional(),
  font: z.string().optional(),
  fontSize: z.number().optional(),
  fontWeight: z.string().optional(),
  color: z.string().optional(),
  align: z.string().optional(),
}).passthrough();
export type RoadmapObjectStyle = z.infer<typeof RoadmapObjectStyleSchema>;

export const RoadmapObjectContentSchema = z.object({
  text: z.string().optional(),
  font: z.string().optional(),
  size: z.number().optional(),
  weight: z.string().optional(),
  hyperlink: z.string().optional(),
  date: z.string().optional(),
  time: z.string().optional(),
  timezone: z.string().optional(),
  durationMinutes: z.number().optional(),
  reminderMinutesBefore: z.number().optional(),
}).passthrough();
export type RoadmapObjectContent = z.infer<typeof RoadmapObjectContentSchema>;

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

// ==========================================
// 9. Additional Entities & API Inputs
// ==========================================

export const ProjectMemberSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  role: ProjectRoleSchema.default('contributor'),
  title: z.string().optional(),
  capacityHoursPerWeek: z.number().optional(),
  skills: z.array(z.string()).default([]),
  joinedAt: z.date().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
  lastSeenAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type ProjectMember = z.infer<typeof ProjectMemberSchema>;

export const MilestoneStatusSchema = z.enum(['open', 'in_progress', 'completed', 'missed']);
export type MilestoneStatus = z.infer<typeof MilestoneStatusSchema>;

export const MilestoneSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  title: z.string().min(1),
  description: z.string().default(''),
  dueDate: z.date().optional(),
  status: MilestoneStatusSchema.default('open'),
  order: z.number().default(0),
  progress: z.object({
    total: z.number().default(0),
    done: z.number().default(0),
    percent: z.number().default(0),
  }).default({ total: 0, done: 0, percent: 0 }),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Milestone = z.infer<typeof MilestoneSchema>;

export const LabelSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string().min(1).max(50),
  color: z.string().default('#6366f1'),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Label = z.infer<typeof LabelSchema>;

export const CommentSchema = z.object({
  id: z.string(),
  entityType: z.enum(['task', 'roadmapItem', 'roadmap', 'post', 'milestone']),
  entityId: z.string(),
  projectId: z.string().optional(),
  authorId: z.string(),
  body: z.string().min(1),
  mentions: z.array(z.string()).default([]),
  parentId: z.string().optional(),
  editedAt: z.date().optional(),
  deletedAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const InvitationSchema = z.object({
  id: z.string(),
  scope: z.enum(['workspace', 'project', 'organization']),
  workspaceId: z.string().optional(),
  organizationId: z.string().optional(),
  projectId: z.string().optional(),
  email: z.string().email().optional(),
  role: z.string(),
  kind: z.enum(['email', 'link', 'user']),
  isPrimary: z.boolean().default(false),
  maxUses: z.number().default(1),
  usedCount: z.number().default(0),
  expiresAt: z.date(),
  status: z.enum(['pending', 'accepted', 'revoked', 'expired', 'declined']).default('pending'),
  invitedBy: z.string(),
  acceptedBy: z.string().optional(),
  declinedBy: z.string().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Invitation = z.infer<typeof InvitationSchema>;

export const NotificationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  type: z.string(),
  actorId: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  projectId: z.string().optional(),
  workspaceId: z.string().optional(),
  title: z.string(),
  body: z.string().default(''),
  url: z.string().default(''),
  readAt: z.date().nullable().optional(),
  seenAt: z.date().nullable().optional(),
  groupKey: z.string().optional(),
  status: z.enum(['pending', 'accepted', 'declined']).nullable().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const RoadmapSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string().min(1),
  description: z.string().default(''),
  viewDefaults: z.object({
    mode: RoadmapCanvasModeSchema.default('timeline'),
    zoom: z.enum(['week', 'month', 'quarter']).default('month'),
    showDependencies: z.boolean().default(true),
    showIcons: z.boolean().default(true),
    showProgress: z.boolean().default(true),
  }).default({ mode: 'timeline', zoom: 'month', showDependencies: true, showIcons: true, showProgress: true }),
  viewport: RoadmapViewportSchema.default({ x: 0, y: 0, zoom: 1 }),
  settings: RoadmapCanvasSettingsSchema.default({ grid: true, gridSize: 20, snapToGrid: true, background: '#F8FAFC' }),
  lanes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    color: z.string(),
    order: z.number(),
  })).default([]),
  theme: z.string().default('light'),
  shareEnabled: z.boolean().default(false),
  isTemplate: z.boolean().default(false),
  templateKey: z.string().optional(),
  version: z.number().default(1),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Roadmap = z.infer<typeof RoadmapSchema>;

// === API Input Schemas ===

export const CreateWorkspaceInputSchema = z.object({
  name: z.string().min(2, 'Workspace name must be at least 2 characters').max(50).trim(),
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const UpdateWorkspaceInputSchema = z.object({
  name: z.string().min(2).max(50).trim().optional(),
  settings: z.object({
    defaultProjectVisibility: z.enum(['private', 'workspace', 'public']).optional(),
    aiEnabled: z.boolean().optional(),
    allowedEmailDomains: z.array(z.string()).optional(),
  }).optional(),
}).refine(data => Object.keys(data).length > 0, { message: 'At least one field must be provided' });
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceInputSchema>;

export const CreateProjectInputSchema = z.object({
  name: z.string().min(2, 'Project name must be at least 2 characters').max(100).trim(),
  key: z.string().min(2).max(5).toUpperCase().regex(/^[A-Z]{2,5}$/, 'Key must be 2-5 uppercase letters'),
  description: z.string().max(2000).default(''),
  icon: z.string().default('folder'),
  color: z.string().default('#6366f1'),
  visibility: ProjectVisibilitySchema.default('workspace'),
  tags: z.array(z.string()).max(20).default([]),
  startDate: z.string().datetime().optional(),
  targetDate: z.string().datetime().optional(),
  organizationId: z.string().nullable().optional(),
  ownerTeamId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  contributingTeamIds: z.array(z.string()).default([]),
});
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>;

export const UpdateProjectInputSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  description: z.string().max(2000).optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  visibility: ProjectVisibilitySchema.optional(),
  status: ProjectStatusSchema.optional(),
  tags: z.array(z.string()).max(20).optional(),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  organizationId: z.string().nullable().optional(),
  ownerTeamId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  contributingTeamIds: z.array(z.string()).optional(),
});
export type UpdateProjectInput = z.infer<typeof UpdateProjectInputSchema>;

export const UpdateProjectTeamInputSchema = z.object({
  ownerTeamId: z.string().nullable().optional(),
  contributingTeamIds: z.array(z.string()).optional(),
});
export type UpdateProjectTeamInput = z.infer<typeof UpdateProjectTeamInputSchema>;

export const CreateTaskInputSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(500).trim(),
  description: z.string().max(50000).default(''),
  type: TaskTypeSchema.default('task'),
  status: TaskStatusSchema.default('todo'),
  priority: TaskPrioritySchema.default('medium'),
  // §4 Create Task Modal: project optional (personal task), assignee optional
  projectId: z.string().optional(),
  teamId: z.string().nullable().optional(),
  assigneeIds: z.array(z.string()).default([]),
  ownerId: z.string().optional(),
  labelIds: z.array(z.string()).default([]),
  milestoneId: z.string().optional(),
  parentId: z.string().optional(),
  sprintId: z.string().nullable().optional(),
  storyPoints: z.number().min(0).max(100).optional(),
  startDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  estimateHours: z.number().min(0).max(9999).optional(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskInputSchema>;

export const ResearchItemSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(200),
  url: z.string().url('Must be a valid URL').max(2000),
  source: z.string().max(40).default('link'),
  createdAt: z.string().datetime().optional(),
});
export type ResearchItem = z.infer<typeof ResearchItemSchema>;

export const UpdateTaskInputSchema = z.object({
  title: z.string().min(1).max(500).trim().optional(),
  description: z.string().max(50000).optional(),
  type: TaskTypeSchema.optional(),
  status: TaskStatusSchema.optional(),
  priority: TaskPrioritySchema.optional(),
  projectId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  ownerId: z.string().optional(),
  assigneeIds: z.array(z.string()).optional(),
  labelIds: z.array(z.string()).optional(),
  milestoneId: z.string().nullable().optional(),
  sprintId: z.string().nullable().optional(),
  storyPoints: z.number().min(0).max(100).nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  estimateHours: z.number().min(0).max(9999).nullable().optional(),
    checklist: z.array(z.object({
      id: z.string(),
      text: z.string(),
      done: z.boolean(),
    })).optional(),
    researchItems: z.array(ResearchItemSchema).max(50).optional(),
  // §26: client sends expected version; server rejects stale writes
  expectedVersion: z.number().optional(),
});
export type UpdateTaskInput = z.infer<typeof UpdateTaskInputSchema>;

export const MoveTaskInputSchema = z.object({
  status: TaskStatusSchema,
  boardOrder: z.string().optional(),
  expectedVersion: z.number().optional(),
});
export type MoveTaskInput = z.infer<typeof MoveTaskInputSchema>;

// Spec §15-16: create share key/link
export const CreateTaskShareLinkInputSchema = z.object({
  permission: TaskSharePermissionSchema.default('view'),
  expiresInHours: z.number().min(0).max(24 * 90).default(0), // 0 = never
  maxUses: z.number().min(0).max(1000).default(0), // 0 = unlimited
});
export type CreateTaskShareLinkInput = z.infer<typeof CreateTaskShareLinkInputSchema>;

// Spec §17-18: join via KLY-TASK-XXXXXX
export const JoinTaskInputSchema = z.object({
  key: z.string().min(6).max(64).trim().toUpperCase(),
});
export type JoinTaskInput = z.infer<typeof JoinTaskInputSchema>;

export const TransferTaskOwnershipInputSchema = z.object({
  newOwnerId: z.string().min(1),
});
export type TransferTaskOwnershipInput = z.infer<typeof TransferTaskOwnershipInputSchema>;

export const DuplicateTaskInputSchema = z.object({
  includeDescription: z.boolean().default(true),
  includeSubtasks: z.boolean().default(true),
  includeLabels: z.boolean().default(true),
  includeDependencies: z.boolean().default(true),
  includeAssignees: z.boolean().default(false),
});
export type DuplicateTaskInput = z.infer<typeof DuplicateTaskInputSchema>;

// Spec §44-46: filters & My Tasks sections
export const MyTasksFilterSchema = z.enum([
  'mine',
  'shared_with_me',
  'assigned_to_me',
  'created_by_me',
  'joined',
  'completed',
  'archived',
  'all',
]);
export type MyTasksFilter = z.infer<typeof MyTasksFilterSchema>;

// Join Project via key: the project is the unit users join — members then
// see all its tasks and roadmaps. Keys look like KLY-<OWNER>-PROJ-<15 chars>.
export const ProjectJoinRoleSchema = z.enum(['viewer', 'contributor', 'maintainer']);
export type ProjectJoinRole = z.infer<typeof ProjectJoinRoleSchema>;

export const CreateProjectShareLinkInputSchema = z.object({
  role: ProjectJoinRoleSchema.default('contributor'),
  expiresInHours: z.number().min(0).max(24 * 90).default(0), // 0 = never
  maxUses: z.number().min(0).max(1000).default(0), // 0 = unlimited
});
export type CreateProjectShareLinkInput = z.infer<typeof CreateProjectShareLinkInputSchema>;

export const JoinProjectInputSchema = z.object({
  key: z.string().min(6).max(64).trim().toUpperCase(),
});
export type JoinProjectInput = z.infer<typeof JoinProjectInputSchema>;

// Unified Join box accepts either a project key (KLY-PROJ-…) or a task key
// (KLY-TASK-…) and dispatches by prefix.
export const JoinKeyInputSchema = z.object({
  key: z.string().min(6).max(64).trim().toUpperCase(),
});
export type JoinKeyInput = z.infer<typeof JoinKeyInputSchema>;

// Delete one, several, or all projects in a workspace.
export const BulkDeleteProjectsInputSchema = z.object({
  projectIds: z.array(z.string().min(1)).min(1).max(100),
});
export type BulkDeleteProjectsInput = z.infer<typeof BulkDeleteProjectsInputSchema>;

export const CreateMilestoneInputSchema = z.object({
  title: z.string().min(1, 'Milestone title is required').max(200).trim(),
  description: z.string().max(2000).default(''),
  dueDate: z.string().datetime().optional(),
});
export type CreateMilestoneInput = z.infer<typeof CreateMilestoneInputSchema>;

export const CreateLabelInputSchema = z.object({
  name: z.string().min(1, 'Label name is required').max(50).trim(),
  color: z.string().default('#6366f1'),
});
export type CreateLabelInput = z.infer<typeof CreateLabelInputSchema>;

/** JSM-style portal request types attached to a space (project). */
export const RequestTypeIconSchema = z.enum(['help', 'bug', 'feature', 'task', 'access', 'hardware']);
export const CreateRequestTypeInputSchema = z.object({
  name: z.string().min(1, 'Request type name is required').max(80).trim(),
  description: z.string().max(500).default(''),
  icon: RequestTypeIconSchema.default('help'),
  taskType: TaskTypeSchema.default('task'),
  priority: TaskPrioritySchema.default('medium'),
});
export type CreateRequestTypeInput = z.infer<typeof CreateRequestTypeInputSchema>;

export const UpdateRequestTypeInputSchema = CreateRequestTypeInputSchema.partial();
export type UpdateRequestTypeInput = z.infer<typeof UpdateRequestTypeInputSchema>;

export const SubmitRequestInputSchema = z.object({
  requestTypeId: z.string().optional(),
  title: z.string().min(1, 'Please describe what you need').max(500).trim(),
  description: z.string().max(50000).default(''),
  priority: TaskPrioritySchema.optional(),
});
export type SubmitRequestInput = z.infer<typeof SubmitRequestInputSchema>;

export const CreateCommentInputSchema = z.object({
  body: z.string().min(1, 'Comment body is required').max(10000),
  parentId: z.string().optional(),
});
export type CreateCommentInput = z.infer<typeof CreateCommentInputSchema>;

export const CreateInvitationInputSchema = z.object({
  scope: z.enum(['workspace', 'project']),
  email: z.string().email().optional(),
  role: z.string(),
  kind: z.enum(['email', 'link']).default('link'),
  maxUses: z.number().min(1).max(100).default(1),
  expiresInDays: z.number().min(1).max(30).default(7),
});
export type CreateInvitationInput = z.infer<typeof CreateInvitationInputSchema>;

export const UpdateMemberRoleInputSchema = z.object({
  role: z.string(),
});
export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleInputSchema>;

// Cursor pagination params
export const PaginationParamsSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(30),
  cursor: z.string().optional(),
});
export type PaginationParams = z.infer<typeof PaginationParamsSchema>;

export const CreateRoadmapInputSchema = z.object({
  name: z.string().min(1, 'Roadmap name is required').max(100).trim(),
  description: z.string().max(2000).default(''),
  viewDefaults: z.object({
    mode: RoadmapCanvasModeSchema.default('timeline'),
    zoom: z.enum(['week', 'month', 'quarter']).default('month'),
    showDependencies: z.boolean().default(true),
    showIcons: z.boolean().default(true),
    showProgress: z.boolean().default(true),
  }).optional(),
  viewport: RoadmapViewportSchema.optional(),
  settings: RoadmapCanvasSettingsSchema.optional(),
  lanes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    color: z.string().default('#3b82f6'),
    order: z.number().default(0),
  })).optional(),
  templateKey: z.string().optional(),
});
export type CreateRoadmapInput = z.infer<typeof CreateRoadmapInputSchema>;

export const UpdateRoadmapInputSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(2000).optional(),
  viewDefaults: z.object({
    mode: RoadmapCanvasModeSchema.optional(),
    zoom: z.enum(['week', 'month', 'quarter']).optional(),
    showDependencies: z.boolean().optional(),
    showIcons: z.boolean().optional(),
    showProgress: z.boolean().optional(),
  }).optional(),
  viewport: RoadmapViewportSchema.partial().optional(),
  settings: RoadmapCanvasSettingsSchema.partial().optional(),
  lanes: z.array(z.object({
    id: z.string(),
    name: z.string(),
    color: z.string(),
    order: z.number(),
  })).optional(),
  shareEnabled: z.boolean().optional(),
});
export type UpdateRoadmapInput = z.infer<typeof UpdateRoadmapInputSchema>;

export const SHAPE_KINDS = [
  'rectangle',
  'rounded-rectangle',
  'circle',
  'ellipse',
  'triangle',
  'diamond',
  'hexagon',
  'parallelogram',
  'star',
  'cloud',
  'document',
  'database',
  'server',
  'person',
  'folder',
  'process',
  'decision',
  'data',
  'terminator',
] as const;

export const CanvasPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const CreateRoadmapItemInputSchema = z.object({
  type: RoadmapObjectTypeSchema.default('feature'),
  title: z.string().min(1, 'Title is required').max(200).trim(),
  description: z.string().max(5000).default(''),
  laneId: z.string().optional(),
  start: z.string().datetime().or(z.date()),
  end: z.string().datetime().or(z.date()).optional(),
  status: z.enum(['planned', 'in_progress', 'done', 'at_risk', 'blocked']).default('planned'),
  icon: z.string().default('sparkles'),
  color: z.string().default('#2563EB'),
  dependsOn: z.array(z.object({
    itemId: z.string(),
    type: z.enum(['finish_to_start', 'start_to_start']).default('finish_to_start'),
  })).default([]),
  progress: z.number().min(0).max(100).default(0),
  // Canvas object fields (Spec §4, §6-7, §9-10, §13-14)
  shapeKind: z.enum(SHAPE_KINDS).optional(),
  position: CanvasPositionSchema.optional(),
  width: z.number().min(10).max(5000).optional(),
  height: z.number().min(10).max(5000).optional(),
  rotation: z.number().min(-360).max(360).optional(),
  zIndex: z.number().optional(),
  content: RoadmapObjectContentSchema.optional(),
  style: RoadmapObjectStyleSchema.optional(),
  linkedTaskId: z.string().optional(),
  linkedMilestoneId: z.string().optional(),
  frameId: z.string().optional(),
  groupId: z.string().optional(),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
});
export type CreateRoadmapItemInput = z.infer<typeof CreateRoadmapItemInputSchema>;

export const UpdateRoadmapItemInputSchema = z.object({
  type: RoadmapObjectTypeSchema.optional(),
  title: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(5000).optional(),
  laneId: z.string().optional(),
  start: z.string().datetime().or(z.date()).optional(),
  end: z.string().datetime().or(z.date()).nullable().optional(),
  status: z.enum(['planned', 'in_progress', 'done', 'at_risk', 'blocked']).optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  dependsOn: z.array(z.object({
    itemId: z.string(),
    type: z.enum(['finish_to_start', 'start_to_start']).default('finish_to_start'),
  })).optional(),
  progress: z.number().min(0).max(100).optional(),
  shapeKind: z.enum(SHAPE_KINDS).optional(),
  position: CanvasPositionSchema.partial().optional(),
  width: z.number().min(10).max(5000).optional(),
  height: z.number().min(10).max(5000).optional(),
  rotation: z.number().min(-360).max(360).optional(),
  zIndex: z.number().optional(),
  content: RoadmapObjectContentSchema.partial().optional(),
  style: RoadmapObjectStyleSchema.partial().optional(),
  linkedTaskId: z.string().nullable().optional(),
  linkedMilestoneId: z.string().nullable().optional(),
  linkedCalendarEventId: z.string().nullable().optional(),
  frameId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
});
export type UpdateRoadmapItemInput = z.infer<typeof UpdateRoadmapItemInputSchema>;

// Meeting Input Schemas
export const CreateMeetingInputSchema = z.object({
  title: z.string().min(1, 'Meeting title is required').max(200).trim(),
  projectId: z.string().optional(),
  scheduledStart: z.string().datetime().or(z.date()),
  scheduledEnd: z.string().datetime().or(z.date()),
  timezone: z.string().default('UTC'),
  roomName: z.string().optional(),
  notes: z.string().default(''),
  agenda: z.array(z.object({
    id: z.string(),
    text: z.string(),
    done: z.boolean().default(false),
    order: z.number().default(0),
  })).default([]),
  participantIds: z.array(z.string()).default([]),
});
export type CreateMeetingInput = z.infer<typeof CreateMeetingInputSchema>;

export const UpdateMeetingInputSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  projectId: z.string().nullable().optional(),
  scheduledStart: z.string().datetime().or(z.date()).optional(),
  scheduledEnd: z.string().datetime().or(z.date()).optional(),
  timezone: z.string().optional(),
  status: MeetingStatusSchema.optional(),
  roomName: z.string().optional(),
  notes: z.string().optional(),
  agenda: z.array(z.object({
    id: z.string(),
    text: z.string(),
    done: z.boolean(),
    order: z.number(),
  })).optional(),
  actionItems: z.array(z.object({
    id: z.string(),
    text: z.string(),
    assigneeId: z.string().optional(),
    dueDate: z.string().datetime().or(z.date()).optional(),
    taskId: z.string().optional(),
    done: z.boolean().optional(),
  })).optional(),
});
export type UpdateMeetingInput = z.infer<typeof UpdateMeetingInputSchema>;

// ==========================================
// 10. Canvas Connections, Bulk Save, Versions, Templates, Export
// Spec §8, §16, §15, §17, §58, §60
// ==========================================

export const RoadmapConnectionTypeSchema = z.enum(['straight', 'elbow', 'curved', 'orthogonal']);
export type RoadmapConnectionType = z.infer<typeof RoadmapConnectionTypeSchema>;

export const RoadmapArrowStyleSchema = z.enum(['none', 'end', 'both', 'dot']);
export type RoadmapArrowStyle = z.infer<typeof RoadmapArrowStyleSchema>;

export const RoadmapConnectionSchema = z.object({
  id: z.string(),
  roadmapId: z.string(),
  sourceObjectId: z.string(),
  targetObjectId: z.string(),
  connectionType: RoadmapConnectionTypeSchema.default('straight'),
  arrowStyle: RoadmapArrowStyleSchema.default('end'),
  label: z.string().default(''),
  style: z.record(z.string(), z.any()).optional(),
});
export type RoadmapConnection = z.infer<typeof RoadmapConnectionSchema>;

export const CreateRoadmapConnectionInputSchema = z.object({
  sourceObjectId: z.string().min(1),
  targetObjectId: z.string().min(1),
  connectionType: RoadmapConnectionTypeSchema.default('straight'),
  arrowStyle: RoadmapArrowStyleSchema.default('end'),
  label: z.string().max(120).default(''),
  style: z.record(z.string(), z.any()).optional(),
}).refine((d) => d.sourceObjectId !== d.targetObjectId, {
  message: 'Source and target must differ',
});
export type CreateRoadmapConnectionInput = z.infer<typeof CreateRoadmapConnectionInputSchema>;

export const UpdateRoadmapConnectionInputSchema = z.object({
  connectionType: RoadmapConnectionTypeSchema.optional(),
  arrowStyle: RoadmapArrowStyleSchema.optional(),
  label: z.string().max(120).optional(),
  style: z.record(z.string(), z.any()).optional(),
});
export type UpdateRoadmapConnectionInput = z.infer<typeof UpdateRoadmapConnectionInputSchema>;

// Bulk canvas save for debounced autosave (Spec §58)
export const CanvasBulkSaveInputSchema = z.object({
  viewport: RoadmapViewportSchema.partial().optional(),
  settings: RoadmapCanvasSettingsSchema.partial().optional(),
  upsertItems: z.array(z.object({
    id: z.string().optional(),
    type: RoadmapObjectTypeSchema.optional(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(5000).optional(),
    status: RoadmapItemStatusSchema.optional(),
    start: z.string().datetime().or(z.date()).optional(),
    end: z.string().datetime().or(z.date()).nullable().optional(),
    position: CanvasPositionSchema.partial().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    rotation: z.number().optional(),
    zIndex: z.number().optional(),
    content: z.record(z.string(), z.any()).optional(),
    style: z.record(z.string(), z.any()).optional(),
    laneId: z.string().optional(),
    frameId: z.string().nullable().optional(),
    groupId: z.string().nullable().optional(),
    shapeKind: z.string().optional(),
    color: z.string().optional(),
    progress: z.number().min(0).max(100).optional(),
    linkedTaskId: z.string().nullable().optional(),
    linkedMilestoneId: z.string().nullable().optional(),
    linkedCalendarEventId: z.string().nullable().optional(),
    locked: z.boolean().optional(),
    hidden: z.boolean().optional(),
  })).default([]),
  deleteItemIds: z.array(z.string()).default([]),
  upsertConnections: z.array(z.object({
    id: z.string().optional(),
    sourceObjectId: z.string().min(1),
    targetObjectId: z.string().min(1),
    sourceAnchor: z.string().optional(),
    targetAnchor: z.string().optional(),
    connectionType: RoadmapConnectionTypeSchema.default('straight'),
    arrowStyle: RoadmapArrowStyleSchema.default('end'),
    startArrow: z.string().optional(),
    endArrow: z.string().optional(),
    semanticType: z.string().optional(),
    label: z.string().max(120).default(''),
    style: z.record(z.string(), z.any()).optional(),
  })).default([]),
  deleteConnectionIds: z.array(z.string()).default([]),
});
export type CanvasBulkSaveInput = z.infer<typeof CanvasBulkSaveInputSchema>;

export const CreateRoadmapVersionInputSchema = z.object({
  note: z.string().max(280).default(''),
});
export type CreateRoadmapVersionInput = z.infer<typeof CreateRoadmapVersionInputSchema>;

export const ROADMAP_TEMPLATES = [
  { key: 'product-launch', name: 'Product Launch', description: 'Research → Design → Build → Test → Launch' },
  { key: 'software-development', name: 'Software Development', description: 'Plan → Frontend + Backend → QA → Deploy' },
  { key: 'startup', name: 'Startup', description: 'Idea → MVP → Feedback → Iterate → Scale' },
  { key: 'study-plan', name: 'Study Plan', description: 'Syllabus → Learn → Practice → Revise → Exam' },
  { key: 'career-roadmap', name: 'Career Roadmap', description: 'Skills → Projects → Portfolio → Interviews' },
  { key: 'marketing-campaign', name: 'Marketing Campaign', description: 'Audience → Content → Launch → Measure' },
  { key: 'project-timeline', name: 'Project Timeline', description: 'Kickoff → Milestones → Delivery → Retro' },
  { key: 'quarterly-planning', name: 'Quarterly Planning', description: 'Goals → Monthly milestones → Review' },
] as const;
export type RoadmapTemplateKey = (typeof ROADMAP_TEMPLATES)[number]['key'];

export const CreateRoadmapFromTemplateInputSchema = z.object({
  templateKey: z.string().min(1),
  name: z.string().min(1).max(100).trim().optional(),
});
export type CreateRoadmapFromTemplateInput = z.infer<typeof CreateRoadmapFromTemplateInputSchema>;

export const ConvertRoadmapItemToTaskInputSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1).max(500).trim().optional(),
});
export type ConvertRoadmapItemToTaskInput = z.infer<typeof ConvertRoadmapItemToTaskInputSchema>;

export const CreateRoadmapItemFromTaskInputSchema = z.object({
  taskId: z.string().min(1),
  position: CanvasPositionSchema.optional(),
  laneId: z.string().optional(),
  frameId: z.string().optional(),
});
export type CreateRoadmapItemFromTaskInput = z.infer<typeof CreateRoadmapItemFromTaskInputSchema>;

export { z } from 'zod';

/**
 * Validates a redirect URL to prevent Open Redirect attacks (§54).
 * Only internal relative paths (e.g. '/workspace') are allowed.
 */
export function sanitizeRedirectUrl(url?: string | null, fallback = '/workspace'): string {
  if (!url) return fallback;
  const trimmed = url.trim();

  // Must begin with '/' and NOT '//' (which browsers treat as protocol-relative external URLs)
  // Must NOT contain backslashes which can be used to bypass domain checks in certain browsers
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed;
  }

  return fallback;
}

// ==========================================
// API Keys — Public REST API Authentication
// ==========================================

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

export const ApiKeyScopeSchema = z.enum(API_KEY_SCOPES);

export const CreateApiKeyInputSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or less')
    .trim(),
  scopes: z
    .array(ApiKeyScopeSchema)
    .min(1, 'At least one scope is required')
    .max(API_KEY_SCOPES.length, 'Too many scopes'),
  expiresAt: z
    .string()
    .datetime({ message: 'Invalid expiry date format' })
    .nullable()
    .optional(),
});

export type CreateApiKeyInput = z.infer<typeof CreateApiKeyInputSchema>;

/** Safe API key shape returned to the client (never includes keyHash) */
export const ApiKeyResponseSchema = z.object({
  id:             z.string(),
  organizationId: z.string(),
  name:           z.string(),
  prefix:         z.string(),   // e.g. "kly_live_a3f8c2"
  scopes:         z.array(ApiKeyScopeSchema),
  expiresAt:      z.string().datetime().nullable(),
  lastUsedAt:     z.string().datetime().nullable(),
  revokedAt:      z.string().datetime().nullable(),
  createdAt:      z.string().datetime(),
  createdBy:      z.string(),
});

export type ApiKeyResponse = z.infer<typeof ApiKeyResponseSchema>;

/** Extended response returned only at creation — includes the full raw key (shown once) */
export const ApiKeyCreatedResponseSchema = ApiKeyResponseSchema.extend({
  /** Raw key shown ONCE. Never stored server-side after this response. */
  rawKey: z.string(),
});

export type ApiKeyCreatedResponse = z.infer<typeof ApiKeyCreatedResponseSchema>;

/**
 * Auth context injected into public API route handlers when a valid API key is present.
 * Replaces the session-based auth context for programmatic access.
 */
export interface ApiKeyAuthContext {
  keyId:          string;
  organizationId: string;
  createdBy:      string;
  scopes:         ApiKeyScope[];
}

// ==========================================
// Channels & Slack-style Enterprise Chat
// ==========================================

export const ChannelTypeSchema = z.enum(['workspace', 'project', 'team', 'group', 'dm']);
export type ChannelType = z.infer<typeof ChannelTypeSchema>;

export const CreateChannelInputSchema = z.object({
  name: z.string().min(1, 'Channel name is required').max(80).trim(),
  topic: z.string().max(250).optional(),
  description: z.string().max(1000).optional(),
  type: ChannelTypeSchema.default('workspace'),
  workspaceId: z.string().min(1, 'Workspace ID is required'),
  projectId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  isPrivate: z.boolean().default(false),
  memberIds: z.array(z.string()).optional(),
});
export type CreateChannelInput = z.infer<typeof CreateChannelInputSchema>;

export const UpdateChannelInputSchema = z.object({
  name: z.string().min(1).max(80).trim().optional(),
  topic: z.string().max(250).optional(),
  description: z.string().max(1000).optional(),
  isPrivate: z.boolean().optional(),
});
export type UpdateChannelInput = z.infer<typeof UpdateChannelInputSchema>;

export const MessageAttachmentSchema = z.object({
  url: z.string().url(),
  name: z.string().min(1),
  size: z.number().int().nonnegative(),
  type: z.string(),
});
export type MessageAttachment = z.infer<typeof MessageAttachmentSchema>;

export const SendChannelMessageInputSchema = z.object({
  body: z.string().min(1, 'Message cannot be empty').max(5000),
  attachments: z.array(MessageAttachmentSchema).optional(),
  threadRootId: z.string().optional().nullable(),
  mentions: z.array(z.string()).optional(),
  clientId: z.string().optional(),
});
export type SendChannelMessageInput = z.infer<typeof SendChannelMessageInputSchema>;

export const EditChannelMessageInputSchema = z.object({
  body: z.string().min(1, 'Message cannot be empty').max(5000),
});
export type EditChannelMessageInput = z.infer<typeof EditChannelMessageInputSchema>;

export const ToggleReactionInputSchema = z.object({
  emoji: z.string().min(1).max(16),
});
export type ToggleReactionInput = z.infer<typeof ToggleReactionInputSchema>;

export interface ChannelResponse {
  id: string;
  workspaceId: string;
  projectId?: string | null;
  teamId?: string | null;
  name: string;
  slug: string;
  topic?: string;
  description?: string;
  type: ChannelType;
  isPrivate: boolean;
  createdBy: string;
  lastMessageAt?: string | null;
  messageCount?: number;
  unreadCount?: number;
  isMember?: boolean;
  memberCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelMessageResponse {
  id: string;
  channelId: string;
  senderId: string;
  sender?: {
    id: string;
    name: string;
    username: string;
    avatarUrl?: string;
  };
  body: string;
  attachments?: MessageAttachment[];
  threadRootId?: string | null;
  replyCount?: number;
  lastReplyAt?: string | null;
  reactions?: {
    emoji: string;
    userIds: string[];
    count: number;
    hasReacted?: boolean;
  }[];
  mentions?: string[];
  editedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// AI Suite (§12, 05-ai-direction)
// ==========================================

export const AiTaskBreakdownInputSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().max(4000).optional(),
  projectId: z.string().optional(),
});
export type AiTaskBreakdownInput = z.infer<typeof AiTaskBreakdownInputSchema>;

export interface AiSubtaskSuggestion {
  title: string;
  description?: string;
  estimatedHours?: number;
}

export interface AiTaskBreakdownResponse {
  subtasks: AiSubtaskSuggestion[];
  acceptanceCriteria: string[];
  suggestedLabels: string[];
  estimatedStoryPoints: number;
  complexity: 'low' | 'medium' | 'high';
}

export const AiProjectSummaryInputSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
});
export type AiProjectSummaryInput = z.infer<typeof AiProjectSummaryInputSchema>;

export interface AiProjectSummaryResponse {
  summary: string;
  progressPercent: number;
  totalTasks: number;
  completedTasks: number;
  activeTasks: number;
  blockersCount: number;
  highlights: string[];
  nextMilestone?: {
    id: string;
    title: string;
    dueDate?: string;
    remainingTasks: number;
  } | null;
  citations: { id: string; key?: string; title: string; type: string }[];
}

export const AiBlockersInputSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
});
export type AiBlockersInput = z.infer<typeof AiBlockersInputSchema>;

export interface AiBlockerItem {
  taskId: string;
  taskKey?: string;
  title: string;
  priority: string;
  assigneeName?: string;
  reason: string;
  suggestedAction: string;
}

export interface AiBlockersResponse {
  blockers: AiBlockerItem[];
  riskLevel: 'low' | 'medium' | 'high';
  recommendations: string[];
}

export const AiStandupScopeSchema = z.enum(['user', 'team', 'sprint']);
export type AiStandupScope = z.infer<typeof AiStandupScopeSchema>;

export const AiStandupInputSchema = z.object({
  workspaceId: z.string().min(1, 'Workspace ID is required'),
  projectId: z.string().optional(),
  scope: AiStandupScopeSchema.default('user').optional(),
  sprintId: z.string().optional(),
  timeframeDays: z.number().int().min(1).max(30).default(1).optional(),
});
export type AiStandupInput = z.infer<typeof AiStandupInputSchema>;

export interface AiStandupMemberSummary {
  userId: string;
  userName: string;
  avatarUrl?: string;
  yesterday: { taskId: string; key?: string; title: string; points?: number }[];
  today: { taskId: string; key?: string; title: string; points?: number; priority?: string }[];
  blockers: { taskId: string; key?: string; title: string; reason: string }[];
  summary?: string;
}

export interface AiSprintDigestResponse {
  sprintId?: string;
  sprintName?: string;
  status: string;
  progressPercent: number;
  totalPoints: number;
  completedPoints: number;
  remainingPoints: number;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  daysRemaining: number;
  burndownStatus: 'on_track' | 'at_risk' | 'behind';
  completedHighlights: string[];
  rolloverRisks: {
    taskId: string;
    key?: string;
    title: string;
    points?: number;
    assigneeName?: string;
    reason: string;
  }[];
  recentCommitsCount?: number;
  openPrsCount?: number;
  aiSummary: string;
  recommendations: string[];
}

export interface AiStandupResponse {
  scope: 'user' | 'team' | 'sprint';
  yesterday: { taskId: string; key?: string; title: string }[];
  today: { taskId: string; key?: string; title: string }[];
  blockers: { taskId: string; key?: string; title: string; reason: string }[];
  teamMembers?: AiStandupMemberSummary[];
  sprintDigest?: AiSprintDigestResponse;
  summaryText: string;
  citations?: { entityType: string; entityId: string; title: string; url?: string }[];
}

export const AiWritingAssistantInputSchema = z.object({
  text: z.string().min(1).max(5000),
  action: z.enum(['improve', 'summarize', 'shorten', 'make_actionable', 'generate_acceptance_criteria']),
});
export type AiWritingAssistantInput = z.infer<typeof AiWritingAssistantInputSchema>;

export interface AiWritingAssistantResponse {
  result: string;
  action: string;
}

export const AiMeetingTasksInputSchema = z.object({
  meetingId: z.string().min(1, 'Meeting ID is required'),
});
export type AiMeetingTasksInput = z.infer<typeof AiMeetingTasksInputSchema>;

export interface AiDraftTask {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  suggestedAssigneeId?: string;
  suggestedAssigneeName?: string;
}

export interface AiMeetingTasksResponse {
  meetingTitle: string;
  extractedTasks: AiDraftTask[];
  keyDecisions: string[];
}

export interface AiMeetingSummaryResponse {
  meetingId: string;
  meetingTitle: string;
  summary: string;
  keyDecisions: string[];
  actionItems: Array<{
    id?: string;
    text: string;
    suggestedAssigneeName?: string;
    suggestedAssigneeId?: string;
  }>;
  extractedTasks: AiDraftTask[];
}


export const AiReleaseNotesInputSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  milestoneId: z.string().optional(),
  versionTag: z.string().optional(),
});
export type AiReleaseNotesInput = z.infer<typeof AiReleaseNotesInputSchema>;

export interface AiReleaseNotesResponse {
  versionTag: string;
  releaseDate: string;
  features: { key?: string; title: string }[];
  bugFixes: { key?: string; title: string }[];
  improvements: { key?: string; title: string }[];
  markdown: string;
}

// ==========================================
// Enterprise SSO / SAML 2.0 & Identity
// ==========================================

export const IdpProviderTypeSchema = z.enum([
  'okta',
  'azure_ad',
  'google_workspace',
  'generic_saml',
  'oidc',
]);
export type IdpProviderType = z.infer<typeof IdpProviderTypeSchema>;

export const UpdateSsoConfigInputSchema = z.object({
  domain: z
    .string()
    .min(3, 'Domain must be at least 3 characters')
    .max(100)
    .toLowerCase()
    .trim()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Invalid domain format (e.g. acme.corp)'),
  idpType: IdpProviderTypeSchema.default('generic_saml'),
  entryPoint: z.string().url('Invalid IdP SSO endpoint URL'),
  issuer: z.string().min(1, 'IdP Entity ID is required').trim(),
  cert: z.string().min(1, 'X.509 Certificate is required').trim(),
  enforceSso: z.boolean().default(false),
  allowIdpInitiated: z.boolean().default(true),
  jitProvisioning: z.boolean().default(true),
  defaultRole: z.enum(['member', 'guest']).default('member'),
  status: z.enum(['active', 'inactive', 'testing']).default('testing'),
  allowedEmailDomains: z.array(z.string().toLowerCase().trim()).optional().default([]),
  oidcClientId: z.string().optional(),
  oidcClientSecret: z.string().optional(),
  oidcDiscoveryUrl: z.string().url().optional(),
  sessionMaxAgeMinutes: z.number().int().min(15).max(43200).optional(),
});
export type UpdateSsoConfigInput = z.infer<typeof UpdateSsoConfigInputSchema>;

export interface SsoConfigResponse {
  id: string;
  organizationId: string;
  domain: string;
  idpType: IdpProviderType;
  entryPoint: string;
  issuer: string;
  certFingerprint?: string;
  enforceSso: boolean;
  allowIdpInitiated: boolean;
  jitProvisioning: boolean;
  defaultRole: 'member' | 'guest';
  status: 'active' | 'inactive' | 'testing';
  spEntityId: string; // Klyro Service Provider Entity ID
  spAcsUrl: string;   // Klyro Assertion Consumer Service URL
  domainVerified: boolean;
  domainVerificationToken: string;
  verifiedAt?: string | null;
  allowedEmailDomains?: string[];
  oidcClientId?: string;
  oidcDiscoveryUrl?: string;
  sessionMaxAgeMinutes?: number;
  dnsRecordName: string;
  dnsRecordValue: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerifyDomainResponse {
  success: boolean;
  domain: string;
  verified: boolean;
  verificationToken: string;
  message: string;
  dnsRecordName: string;
  dnsRecordValue: string;
}

export interface SsoEnforcementCheckResponse {
  ssoEnforced: boolean;
  domain?: string;
  organizationId?: string;
  organizationName?: string;
  idpType?: IdpProviderType;
  ssoInitiateUrl?: string;
}

export const InitiateSsoInputSchema = z.object({
  emailOrDomain: z.string().min(1, 'Email or domain is required').trim(),
  redirectUrl: z.string().optional(),
});
export type InitiateSsoInput = z.infer<typeof InitiateSsoInputSchema>;

// ==========================================
// Universal Global Search & Command Palette (Cmd+K)
// ==========================================

export const GlobalSearchCategorySchema = z.enum([
  'task',
  'project',
  'channel',
  'person',
  'roadmap',
  'milestone',
  'meeting',
  'file',
  'note',
  'repository',
  'action',
  'navigation',
]);
export type GlobalSearchCategory = z.infer<typeof GlobalSearchCategorySchema>;

export interface GlobalSearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  key?: string; // e.g. "KLY-12"
  url: string;
  category: GlobalSearchCategory;
  icon?: string;
  meta?: Record<string, any>;
  score?: number;
}

export interface GlobalSearchResponse {
  query: string;
  results: Record<GlobalSearchCategory, GlobalSearchResultItem[]>;
  totalCount: number;
  tookMs?: number;
}

// ==========================================
// Bookmarks & Saved Items System (Spec §15)
// ==========================================

export const BookmarkResourceTypeSchema = z.enum([
  'task',
  'project',
  'message',
  'meeting',
  'file',
  'roadmap',
  'milestone',
]);
export type BookmarkResourceType = z.infer<typeof BookmarkResourceTypeSchema>;

export const BookmarkSchema = z.object({
  id: z.string(),
  userId: z.string(),
  workspaceId: z.string(),
  resourceType: BookmarkResourceTypeSchema,
  resourceId: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  url: z.string(),
  meta: z.record(z.any()).optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().optional(),
});
export type Bookmark = z.infer<typeof BookmarkSchema>;

export const ToggleBookmarkInputSchema = z.object({
  workspaceId: z.string(),
  resourceType: BookmarkResourceTypeSchema,
  resourceId: z.string(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  url: z.string().optional(),
  meta: z.record(z.any()).optional(),
});
export type ToggleBookmarkInput = z.infer<typeof ToggleBookmarkInputSchema>;

export const BookmarkListResponseSchema = z.object({
  bookmarks: z.array(BookmarkSchema),
  totalCount: z.number(),
});
export type BookmarkListResponse = z.infer<typeof BookmarkListResponseSchema>;

// ==========================================
// Sprints & Agile Suite
// ==========================================

export const SprintStatusSchema = z.enum(['planned', 'active', 'completed', 'cancelled']);
export type SprintStatus = z.infer<typeof SprintStatusSchema>;

export const CreateSprintInputSchema = z.object({
  name: z.string().min(1, 'Sprint name is required').max(100).trim(),
  goal: z.string().max(2000).default(''),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});
export type CreateSprintInput = z.infer<typeof CreateSprintInputSchema>;

export const UpdateSprintInputSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  goal: z.string().max(2000).optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
  status: SprintStatusSchema.optional(),
});
export type UpdateSprintInput = z.infer<typeof UpdateSprintInputSchema>;

export const AddTasksToSprintInputSchema = z.object({
  taskIds: z.array(z.string()).min(1, 'At least one task ID is required'),
});
export type AddTasksToSprintInput = z.infer<typeof AddTasksToSprintInputSchema>;

export const CompleteSprintInputSchema = z.object({
  moveRemainingTo: z.union([z.literal('backlog'), z.string()]).default('backlog'),
});
export type CompleteSprintInput = z.infer<typeof CompleteSprintInputSchema>;

export interface SprintResponse {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  status: SprintStatus;
  startDate?: string;
  endDate?: string;
  startedAt?: string;
  completedAt?: string;
  totalStoryPoints: number;
  completedStoryPoints: number;
  taskCount: number;
  completedTaskCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SprintBurndownPoint {
  date: string;
  dayNumber: number;
  idealPoints: number;
  actualPoints: number;
}

export interface SprintBurndownResponse {
  sprintId: string;
  sprintName: string;
  startDate: string;
  endDate: string;
  totalPoints: number;
  completedPoints: number;
  remainingPoints: number;
  points: SprintBurndownPoint[];
}

export interface SprintVelocityItem {
  sprintId: string;
  name: string;
  pointsCommitted: number;
  pointsCompleted: number;
  completedAt: string;
}

export interface ProjectVelocityResponse {
  projectId: string;
  averageVelocity: number;
  sprintHistory: SprintVelocityItem[];
}

// ==========================================
// Webhook Engine & Delivery Outbox
// ==========================================

export const WebhookStatusSchema = z.enum(['active', 'inactive', 'failing']);
export type WebhookStatus = z.infer<typeof WebhookStatusSchema>;

export const WebhookDeliveryStatusSchema = z.enum(['pending', 'success', 'failed', 'retrying']);
export type WebhookDeliveryStatus = z.infer<typeof WebhookDeliveryStatusSchema>;

export const CreateWebhookInputSchema = z.object({
  name: z.string().min(1, 'Webhook name is required').max(100).trim(),
  url: z.string().url('A valid URL is required').trim(),
  secret: z.string().min(16, 'Secret must be at least 16 characters').optional(),
  events: z.array(z.string()).min(1, 'At least one event is required'),
  workspaceId: z.string().optional(),
});
export type CreateWebhookInput = z.infer<typeof CreateWebhookInputSchema>;

export const UpdateWebhookInputSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  url: z.string().url().trim().optional(),
  secret: z.string().min(16).optional(),
  events: z.array(z.string()).min(1).optional(),
  status: WebhookStatusSchema.optional(),
});
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookInputSchema>;

export interface WebhookSubscriptionResponse {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  url: string;
  secret: string; // Only returned on creation or to authorized admin
  secretPreview: string; // e.g. "whsec_••••••••4f2b"
  events: string[];
  status: WebhookStatus;
  consecutiveFailures: number;
  lastDeliveredAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryResponse {
  id: string;
  subscriptionId: string;
  organizationId: string;
  event: string;
  payload: any;
  statusCode?: number;
  durationMs?: number;
  attempt: number;
  maxAttempts: number;
  status: WebhookDeliveryStatus;
  responseBody?: string;
  error?: string;
  nextRetryAt?: string;
  createdAt: string;
}

// ==========================================
// Developer VCS Integration (GitHub / GitLab)
// ==========================================

export interface TaskBranchInfo {
  name: string;
  url?: string;
  createdAt: string;
}

export interface TaskPullRequestInfo {
  id: string;
  number: number;
  title: string;
  url: string;
  state: 'open' | 'closed' | 'merged';
  checksStatus: 'pending' | 'success' | 'failure';
  branch: string;
  createdAt: string;
  mergedAt?: string;
}

export interface TaskCommitInfo {
  sha: string;
  message: string;
  author: string;
  url: string;
  timestamp: string;
}

export interface TaskVcsResponse {
  taskId: string;
  taskKey: string;
  taskTitle: string;
  suggestedBranch: string;
  gitCommand: string;
  branches: TaskBranchInfo[];
  pullRequests: TaskPullRequestInfo[];
  commits: TaskCommitInfo[];
  deployments?: TaskDeploymentInfo[];
}

// ==========================================
// Vercel & CI/CD Deployment Integration (§8.1, §8.2)
// ==========================================

export const DeploymentProviderSchema = z.enum(['vercel', 'github_actions', 'custom']);
export type DeploymentProvider = z.infer<typeof DeploymentProviderSchema>;

export const DeploymentEnvironmentSchema = z.enum([
  'production',
  'preview',
  'staging',
  'development',
]);
export type DeploymentEnvironment = z.infer<typeof DeploymentEnvironmentSchema>;

export const DeploymentStatusSchema = z.enum(['building', 'ready', 'error', 'canceled']);
export type DeploymentStatus = z.infer<typeof DeploymentStatusSchema>;

export const DeploymentSchema = z.object({
  id: z.string(),
  organizationId: z.string().optional(),
  workspaceId: z.string(),
  projectId: z.string().optional(),
  repositoryId: z.string().optional(),
  provider: DeploymentProviderSchema,
  externalId: z.string(),
  environment: DeploymentEnvironmentSchema,
  status: DeploymentStatusSchema,
  url: z.string(),
  name: z.string().optional(),
  commitSha: z.string().optional(),
  commitMessage: z.string().optional(),
  branch: z.string().optional(),
  creator: z.string().optional(),
  meta: z.record(z.any()).optional(),
  startedAt: z.coerce.date().optional(),
  finishedAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().optional(),
});
export type Deployment = z.infer<typeof DeploymentSchema>;

export const CreateDeploymentInputSchema = z.object({
  workspaceId: z.string(),
  projectId: z.string().optional(),
  repositoryId: z.string().optional(),
  provider: DeploymentProviderSchema.default('vercel'),
  externalId: z.string(),
  environment: DeploymentEnvironmentSchema.default('preview'),
  status: DeploymentStatusSchema.default('ready'),
  url: z.string(),
  name: z.string().optional(),
  commitSha: z.string().optional(),
  commitMessage: z.string().optional(),
  branch: z.string().optional(),
  creator: z.string().optional(),
  meta: z.record(z.any()).optional(),
});
export type CreateDeploymentInput = z.infer<typeof CreateDeploymentInputSchema>;

export const UpdateDeploymentStatusInputSchema = z.object({
  status: DeploymentStatusSchema,
  url: z.string().optional(),
  error: z.string().optional(),
});
export type UpdateDeploymentStatusInput = z.infer<typeof UpdateDeploymentStatusInputSchema>;

export interface TaskDeploymentInfo {
  id: string;
  provider: DeploymentProvider;
  environment: DeploymentEnvironment;
  status: DeploymentStatus;
  url: string;
  commitSha?: string;
  branch?: string;
  createdAt: string;
  finishedAt?: string;
}

// ==========================================
// Figma Integration Types (§9)
// ==========================================

export const FigmaFileSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().optional(),
  taskId: z.string().optional(),
  name: z.string(),
  fileKey: z.string(),
  nodeId: z.string().optional(),
  url: z.string(),
  embedUrl: z.string(),
  thumbnailUrl: z.string().optional(),
  lastModified: z.coerce.date().optional(),
  createdBy: z.string().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().optional(),
});
export type FigmaFile = z.infer<typeof FigmaFileSchema>;

export const LinkFigmaFileInputSchema = z.object({
  workspaceId: z.string(),
  projectId: z.string().optional(),
  taskId: z.string().optional(),
  url: z.string().url('Must be a valid Figma URL'),
  name: z.string().min(1).optional(),
});
export type LinkFigmaFileInput = z.infer<typeof LinkFigmaFileInputSchema>;

export const FigmaListResponseSchema = z.object({
  files: z.array(FigmaFileSchema),
  totalCount: z.number(),
});
export type FigmaListResponse = z.infer<typeof FigmaListResponseSchema>;

// ==========================================
// Slack Integration System (§10)
// ==========================================

export const SlackIntegrationConfigSchema = z.object({
  id: z.string().optional(),
  workspaceId: z.string(),
  projectId: z.string().optional().nullable(),
  webhookUrl: z.string().url(),
  channel: z.string().default('#general'),
  enabled: z.boolean().default(true),
  notifyOnTaskCreated: z.boolean().default(true),
  notifyOnTaskCompleted: z.boolean().default(true),
  notifyOnMeetingStarted: z.boolean().default(true),
  notifyOnDeploymentFailed: z.boolean().default(true),
  botToken: z.string().optional().nullable(),
  signingSecret: z.string().optional().nullable(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type SlackIntegrationConfig = z.infer<typeof SlackIntegrationConfigSchema>;

export const SaveSlackConfigInputSchema = z.object({
  projectId: z.string().optional().nullable(),
  webhookUrl: z.string().url('A valid Slack Incoming Webhook URL is required (https://hooks.slack.com/...)'),
  channel: z.string().optional().default('#general'),
  enabled: z.boolean().optional().default(true),
  notifyOnTaskCreated: z.boolean().optional().default(true),
  notifyOnTaskCompleted: z.boolean().optional().default(true),
  notifyOnMeetingStarted: z.boolean().optional().default(true),
  notifyOnDeploymentFailed: z.boolean().optional().default(true),
  botToken: z.string().optional().nullable(),
  signingSecret: z.string().optional().nullable(),
});
export type SaveSlackConfigInput = z.infer<typeof SaveSlackConfigInputSchema>;

export const SlackSlashCommandPayloadSchema = z.object({
  command: z.string().optional(),
  text: z.string().optional(),
  user_id: z.string().optional(),
  user_name: z.string().optional(),
  channel_id: z.string().optional(),
  channel_name: z.string().optional(),
  response_url: z.string().optional(),
  trigger_id: z.string().optional(),
});
export type SlackSlashCommandPayload = z.infer<typeof SlackSlashCommandPayloadSchema>;

// ==========================================
// Automation Engine Types (§2)
// ==========================================

export type AutomationTrigger =
  | 'task.created'
  | 'task.updated'
  | 'task.completed'
  | 'task.status_changed'
  | 'task.priority_changed'
  | 'task.assigned'
  | 'task.overdue'
  | 'project.created'
  | 'project.completed'
  | 'github.pr.opened'
  | 'github.pr.merged'
  | 'github.pr.closed'
  | 'meeting.started'
  | 'meeting.action_item_created'
  | 'deployment.started'
  | 'deployment.succeeded'
  | 'deployment.failed';

export interface AutomationCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'in';
  value: any;
}

export type AutomationActionType =
  | 'update_task_status'
  | 'assign_task'
  | 'add_label'
  | 'add_comment'
  | 'send_notification'
  | 'trigger_webhook'
  | 'notify_slack'
  | 'ai_generate_summary'
  | 'ai_breakdown_task'
  | 'ai_summarize_meeting';


export interface AutomationAction {
  type: AutomationActionType;
  params: Record<string, any>;
}

export interface AutomationRule {
  id: string;
  workspaceId: string;
  organizationId?: string;
  projectId?: string;
  name: string;
  description?: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  enabled: boolean;
  runCount: number;
  lastRunAt?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationExecution {
  id: string;
  ruleId: string;
  workspaceId: string;
  projectId?: string;
  ruleName: string;
  trigger: string;
  status: 'success' | 'failed' | 'skipped';
  eventData?: any;
  actionsExecuted?: any[];
  error?: string;
  executedAt: string;
  durationMs: number;
}

export interface CreateAutomationRuleInput {
  name: string;
  description?: string;
  projectId?: string;
  trigger: AutomationTrigger;
  conditions?: AutomationCondition[];
  actions: AutomationAction[];
  enabled?: boolean;
}

export interface UpdateAutomationRuleInput {
  name?: string;
  description?: string;
  projectId?: string | null;
  trigger?: AutomationTrigger;
  conditions?: AutomationCondition[];
  actions?: AutomationAction[];
  enabled?: boolean;
}

// ==========================================
// AI Chat & Conversation Types (Phase 1)
// ==========================================

export const AiAttachmentInputSchema = z.object({
  name: z.string().min(1).max(200),
  mimeType: z.string().max(150).default('application/octet-stream'),
  size: z.number().int().min(0).max(25 * 1024 * 1024),
  text: z.string().max(100_000),
});
export type AiAttachmentInput = z.infer<typeof AiAttachmentInputSchema>;

export interface AiAttachmentMeta {
  name: string;
  mimeType: string;
  size: number;
}

export const AiChatMessageInputSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(2000),
  conversationId: z.string().nullish(), // allows undefined, null, or string
  workspaceId: z.string().nullish(),    // allows undefined, null, or string
  projectId: z.string().nullish(),      // allows undefined, null, or string
  projectAware: z.boolean().nullish(),  // allows toggling project/workspace context awareness
  attachments: z.array(AiAttachmentInputSchema).max(5).nullish(), // files attached to this message (pre-extracted text)
  stream: z.boolean().nullish(),         // requests Server-Sent Events (SSE) streaming
});
export type AiChatMessageInput = z.infer<typeof AiChatMessageInputSchema>;


export interface AiCitationRef {
  kind: 'task' | 'meeting' | 'roadmap' | 'comment' | 'file' | 'project' | 'deployment' | 'vcs';
  id: string;
  label: string;
  key?: string;
}

export interface AiEventDraft {
  title: string;
  scheduledStart: string; // ISO 8601 string
  scheduledEnd: string;   // ISO 8601 string
  timezone?: string;
  notes?: string;
  agenda?: string[];
  projectId?: string;
  projectName?: string;
  conflictWarning?: string;
  participantIds?: string[];
  participantNames?: string[];
}

export interface AiTaskDraft {
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  projectId?: string | null;
  projectName?: string | null;
  dueDate?: string | null;
  suggestedAssignee?: string | null;
  labels?: string[];
}

export interface AiChatResponse {
  conversationId: string;
  messageId: string;
  answer: string;
  intent: string;
  citations: AiCitationRef[];
  eventDraft?: AiEventDraft | null;
  taskDraft?: AiTaskDraft | null;
}

export type AiChatStreamEvent =
  | { type: 'start'; intent?: string }
  | { type: 'chunk'; text: string }
  | {
      type: 'done';
      conversationId: string;
      messageId: string;
      answer: string;
      intent?: string;
      citations?: AiCitationRef[];
      eventDraft?: AiEventDraft | null;
      taskDraft?: AiTaskDraft | null;
      createdAt?: string;
    }
  | { type: 'error'; error: string };

export const AiConversationListInputSchema = z.object({
  workspaceId: z.string().nullish(),
  projectId: z.string().nullish(),
  limit: z.number().int().min(1).max(50).default(20),
});
export type AiConversationListInput = z.infer<typeof AiConversationListInputSchema>;


export interface AiConversationSummary {
  id: string;
  title: string;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  citations?: AiCitationRef[];
  eventDraft?: AiEventDraft | null;
  taskDraft?: AiTaskDraft | null;
  scheduledMeeting?: any | null;
  createdTask?: any | null;
  attachments?: AiAttachmentMeta[];
  createdAt: string;
}

export interface AiConversationDetail {
  conversation: AiConversationSummary;
  messages: AiMessageRecord[];
}


// AI Search
export const AiSearchInputSchema = z.object({
  query: z.string().min(1).max(500),
  workspaceId: z.string().nullish(),
  projectId: z.string().nullish(),
});
export type AiSearchInput = z.infer<typeof AiSearchInputSchema>;

export interface AiSearchResultItem {
  kind: 'task' | 'meeting' | 'project' | 'channel' | 'roadmap' | 'deployment' | 'vcs';
  id: string;
  key?: string;
  title: string;
  snippet?: string;
  relevance: number;
}

export interface AiSearchResponse {
  query: string;
  results: AiSearchResultItem[];
  answer: string;
  citations: AiCitationRef[];
}

// ==========================================
// Personal productivity: Notes (quick-capture inbox) & Goals
// ==========================================
export const NoteSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  ownerId: z.string(),
  title: z.string(),
  body: z.string().default(''),
  color: z.string().default('#FEF3C7'),
  pinned: z.boolean().default(false),
  convertedTaskId: z.string().nullable().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Note = z.infer<typeof NoteSchema>;

export const CreateNoteInputSchema = z.object({
  title: z.string().trim().min(1, 'Write something first').max(200),
  body: z.string().max(5000).optional().default(''),
  color: z.string().max(20).optional().default('#FEF3C7'),
  pinned: z.boolean().optional().default(false),
});
export type CreateNoteInput = z.infer<typeof CreateNoteInputSchema>;

export const UpdateNoteInputSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().max(5000).optional(),
  color: z.string().max(20).optional(),
  pinned: z.boolean().optional(),
});
export type UpdateNoteInput = z.infer<typeof UpdateNoteInputSchema>;

export const GoalStatusSchema = z.enum(['active', 'done', 'archived']);
export type GoalStatus = z.infer<typeof GoalStatusSchema>;

export const GoalSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  ownerId: z.string(),
  title: z.string(),
  detail: z.string().default(''),
  targetDate: z.string().nullable().optional(),
  status: GoalStatusSchema.default('active'),
  linkedProjectIds: z.array(z.string()).default([]),
  completedAt: z.date().nullable().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});
export type Goal = z.infer<typeof GoalSchema>;

export const CreateGoalInputSchema = z.object({
  title: z.string().trim().min(1, 'Give your goal a name').max(200),
  detail: z.string().max(2000).optional().default(''),
  targetDate: z.string().max(30).optional().default(''),
  linkedProjectIds: z.array(z.string()).max(20).optional().default([]),
});
export type CreateGoalInput = z.infer<typeof CreateGoalInputSchema>;

export const UpdateGoalInputSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  detail: z.string().max(2000).optional(),
  targetDate: z.string().max(30).nullable().optional(),
  status: GoalStatusSchema.optional(),
  linkedProjectIds: z.array(z.string()).max(20).optional(),
});
export type UpdateGoalInput = z.infer<typeof UpdateGoalInputSchema>;

// ==========================================
// Custom Fields Schemas & Types
// ==========================================

export const CustomFieldTypeSchema = z.enum([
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
]);
export type CustomFieldType = z.infer<typeof CustomFieldTypeSchema>;

export const CustomFieldSelectOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string().default('blue'),
});
export type CustomFieldSelectOption = z.infer<typeof CustomFieldSelectOptionSchema>;

export const CustomFieldConfigSchema = z.object({
  unit: z.string().optional(), // e.g. '$', '€', '%', 'hrs'
  precision: z.number().min(0).max(4).optional().default(2),
  options: z.array(CustomFieldSelectOptionSchema).optional().default([]),
  maxRating: z.number().min(3).max(10).optional().default(5),
  formula: z.string().optional(), // expression e.g. "{estimateHours} * 120"
  rollupRelation: z.enum(['subtasks']).optional().default('subtasks'),
  rollupTargetKey: z.string().optional(), // field to rollup from subtasks
  rollupAggregation: z.enum(['sum', 'avg', 'min', 'max', 'count']).optional().default('sum'),
}).default({});
export type CustomFieldConfig = z.infer<typeof CustomFieldConfigSchema>;

export const CustomFieldDefinitionSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().nullable().optional(),
  name: z.string().min(1).max(100),
  key: z.string().min(1).max(50),
  description: z.string().optional().default(''),
  type: CustomFieldTypeSchema,
  config: CustomFieldConfigSchema.default({}),
  required: z.boolean().default(false),
  defaultValue: z.any().optional(),
  order: z.number().default(0),
  createdBy: z.string().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type CustomFieldDefinition = z.infer<typeof CustomFieldDefinitionSchema>;

export const CreateCustomFieldDefinitionInputSchema = z.object({
  projectId: z.string().nullable().optional(),
  name: z.string().min(1).max(100),
  key: z.string().min(1).max(50).optional(),
  description: z.string().optional(),
  type: CustomFieldTypeSchema,
  config: CustomFieldConfigSchema.optional(),
  required: z.boolean().optional(),
  defaultValue: z.any().optional(),
  order: z.number().optional(),
});
export type CreateCustomFieldDefinitionInput = z.infer<typeof CreateCustomFieldDefinitionInputSchema>;

export const UpdateCustomFieldDefinitionInputSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  config: CustomFieldConfigSchema.optional(),
  required: z.boolean().optional(),
  defaultValue: z.any().optional(),
  order: z.number().optional(),
});
export type UpdateCustomFieldDefinitionInput = z.infer<typeof UpdateCustomFieldDefinitionInputSchema>;







