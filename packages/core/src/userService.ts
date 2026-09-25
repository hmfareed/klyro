import mongoose from 'mongoose';
import { connectDB, User, Workspace, WorkspaceMember, Project, IUserDocument } from '@klyro/db';
import {
  RESERVED_USERNAMES,
  USERNAME_REGEX,
  RegisterInput,
  LoginInput,
  OnboardingInput,
  GoogleAuthInput,
  SessionUser,
} from '@klyro/types';
import {
  hashPassword,
  verifyPassword,
  generateCryptoToken,
  hashToken,
  sanitizeUser,
  SessionTokenPayload,
} from './auth';

// -------------------------------------------------------------
// Fallback in-memory store for offline development
// -------------------------------------------------------------
interface DevUserStore {
  _id: string;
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

const globalDevStore = globalThis as unknown as {
  __klyro_memory_users?: Map<string, DevUserStore>;
  __klyro_memory_workspaces?: Map<string, any>;
  __klyro_memory_members?: Map<string, any>;
};

if (!globalDevStore.__klyro_memory_users) {
  globalDevStore.__klyro_memory_users = new Map<string, DevUserStore>();
}
if (!globalDevStore.__klyro_memory_workspaces) {
  globalDevStore.__klyro_memory_workspaces = new Map<string, any>();
}
if (!globalDevStore.__klyro_memory_members) {
  globalDevStore.__klyro_memory_members = new Map<string, any>();
}

const memoryUsers = globalDevStore.__klyro_memory_users;
const memoryWorkspaces = globalDevStore.__klyro_memory_workspaces;
const memoryMembers = globalDevStore.__klyro_memory_members;

async function isMongoAvailable(): Promise<boolean> {
  try {
    const conn = await connectDB();
    return conn.connection.readyState === 1;
  } catch {
    return false;
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Checks whether a proposed username is valid and available.
 */
export async function checkUsernameAvailability(
  username: string,
  excludeUserId?: string
): Promise<{ available: boolean; reason?: string }> {
  const normalized = username.toLowerCase().trim();

  if (normalized.length < 3) {
    return { available: false, reason: 'Username must be at least 3 characters long.' };
  }
  if (normalized.length > 30) {
    return { available: false, reason: 'Username cannot exceed 30 characters.' };
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      available: false,
      reason: 'Username can only contain lowercase letters, numbers, hyphens, and underscores.',
    };
  }
  if (RESERVED_USERNAMES.includes(normalized as any)) {
    return { available: false, reason: 'This username is reserved by the platform.' };
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const query: any = { username: normalized };
    if (excludeUserId && mongoose.Types.ObjectId.isValid(excludeUserId)) {
      query._id = { $ne: new mongoose.Types.ObjectId(excludeUserId) };
    }
    const existing = await User.findOne(query).select('_id').lean();
    if (existing) {
      return { available: false, reason: 'This username is already taken.' };
    }
  } else {
    for (const u of memoryUsers.values()) {
      if (u.username === normalized && u._id !== excludeUserId) {
        return { available: false, reason: 'This username is already taken.' };
      }
    }
  }

  return { available: true };
}

/**
 * Registers a new user with email and password.
 */
export async function registerWithEmailPassword(input: RegisterInput): Promise<any> {
  const email = input.email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();

  // Check existing email
  if (mongoOk) {
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new Error('An account with this email address already exists.');
    }
  } else {
    for (const u of memoryUsers.values()) {
      if (u.email === email) {
        throw new Error('An account with this email address already exists.');
      }
    }
  }

  const pHash = await hashPassword(input.password);
  // Generate a draft unique username from email prefix
  const rawPrefix = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const draftUsername = `${rawPrefix || 'user'}_${randomSuffix}`;

  if (mongoOk) {
    const newUser = await User.create({
      email,
      passwordHash: pHash,
      name: input.name.trim(),
      username: draftUsername,
      onboardingCompleted: false,
      platformRole: 'user',
      status: 'active',
      skills: [],
      interests: [],
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
    });
    return sanitizeUser(newUser);
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    const devUser: DevUserStore = {
      _id: id,
      email,
      passwordHash: pHash,
      name: input.name.trim(),
      username: draftUsername,
      skills: [],
      interests: [],
      onboardingCompleted: false,
      platformRole: 'user',
      status: 'active',
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryUsers.set(id, devUser);
    return sanitizeUser(devUser);
  }
}

/**
 * Authenticates user credentials and returns session user payload.
 */
export async function loginWithEmailPassword(input: LoginInput): Promise<any> {
  const email = input.email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({ email });
  } else {
    for (const u of memoryUsers.values()) {
      if (u.email === email) {
        user = u;
        break;
      }
    }
  }

  if (!user || !user.passwordHash) {
    throw new Error('Invalid email or password.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new Error('Invalid email or password.');
  }

  // Update last active
  if (mongoOk && user.save) {
    user.lastActiveAt = new Date();
    await user.save();
  } else if (user) {
    user.lastActiveAt = new Date();
  }

  return sanitizeUser(user);
}

/**
 * Initiates a password reset flow, generating a single-use token with SHA-256 hash at rest.
 * Valid for 30 minutes.
 */
export async function requestPasswordReset(
  email: string
): Promise<{ success: boolean; testResetToken?: string; testResetLink?: string }> {
  const normalizedEmail = email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({ email: normalizedEmail });
  } else {
    for (const u of memoryUsers.values()) {
      if (u.email === normalizedEmail) {
        user = u;
        break;
      }
    }
  }

  // Always return success to protect against email harvesting (Doc 14)
  if (!user) {
    return { success: true };
  }

  const rawToken = generateCryptoToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes (Doc 11)

  if (mongoOk && user.save) {
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
    await user.save();
  } else {
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const testResetLink = `${appUrl}/auth/reset-password?token=${rawToken}`;

  // Log in dev environment for easy developer verification
  console.log(`[AUTH] Password Reset requested for ${email}: ${testResetLink}`);

  return {
    success: true,
    testResetToken: rawToken,
    testResetLink,
  };
}

/**
 * Completes a password reset with a valid single-use token and new password.
 */
export async function resetPasswordWithToken(token: string, newPassword: string): Promise<any> {
  const tokenHash = hashToken(token);
  const mongoOk = await isMongoAvailable();
  const now = new Date();

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
    });
  } else {
    for (const u of memoryUsers.values()) {
      if (
        u.passwordResetTokenHash === tokenHash &&
        u.passwordResetExpiresAt &&
        u.passwordResetExpiresAt > now
      ) {
        user = u;
        break;
      }
    }
  }

  if (!user) {
    throw new Error('This password reset link is invalid or has expired.');
  }

  const newHash = await hashPassword(newPassword);

  if (mongoOk && user.save) {
    user.passwordHash = newHash;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();
  } else {
    user.passwordHash = newHash;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
  }

  return sanitizeUser(user);
}

/**
 * Handles Google OAuth Sign-in or Account Creation.
 */
export async function handleGoogleAuth(input: GoogleAuthInput): Promise<any> {
  const email = input.email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({
      $or: [{ googleId: input.googleId }, { email }],
    });
  } else {
    for (const u of memoryUsers.values()) {
      if (u.googleId === input.googleId || u.email === email) {
        user = u;
        break;
      }
    }
  }

  if (user) {
    if (!user.googleId) user.googleId = input.googleId;
    if (!user.avatarUrl && input.avatarUrl) user.avatarUrl = input.avatarUrl;
    if (!user.emailVerifiedAt) user.emailVerifiedAt = new Date();
    user.lastActiveAt = new Date();

    if (mongoOk && user.save) {
      await user.save();
    }
    return sanitizeUser(user);
  }

  // Create new user via Google
  const rawPrefix = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const draftUsername = `${rawPrefix || 'user'}_${randomSuffix}`;

  if (mongoOk) {
    const newUser = await User.create({
      email,
      googleId: input.googleId,
      name: input.name,
      username: draftUsername,
      avatarUrl: input.avatarUrl || '',
      emailVerifiedAt: new Date(),
      onboardingCompleted: false,
      platformRole: 'user',
      status: 'active',
      skills: [],
      interests: [],
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
    });
    return sanitizeUser(newUser);
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    const devUser: DevUserStore = {
      _id: id,
      email,
      googleId: input.googleId,
      name: input.name,
      username: draftUsername,
      avatarUrl: input.avatarUrl || '',
      emailVerifiedAt: new Date(),
      skills: [],
      interests: [],
      onboardingCompleted: false,
      platformRole: 'user',
      status: 'active',
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryUsers.set(id, devUser);
    return sanitizeUser(devUser);
  }
}

/**
 * Completes the onboarding wizard for a user:
 * Sets username, display name, skills, interests, headline, bio, and creates initial workspace/project.
 */
export async function completeOnboarding(
  userId: string,
  input: OnboardingInput
): Promise<{ user: any; workspace?: any }> {
  const availability = await checkUsernameAvailability(input.username, userId);
  if (!availability.available) {
    throw new Error(availability.reason || 'Username is not available');
  }

  const mongoOk = await isMongoAvailable();
  let user: any = null;

  if (mongoOk) {
    user = await User.findById(userId);
  } else {
    user = memoryUsers.get(userId);
  }

  if (!user) {
    throw new Error('User not found.');
  }

  user.username = input.username.toLowerCase().trim();
  user.name = input.name.trim();
  user.skills = input.skills;
  user.interests = input.interests;
  user.headline = input.headline || '';
  user.bio = input.bio || '';
  const defaultSystemAvatar = `/avatars/system-${Math.floor(1 + Math.random() * 10)}.png`;
  user.avatarUrl = input.avatarUrl || user.avatarUrl || defaultSystemAvatar;
  user.location = input.location || '';
  user.website = input.website || '';
  user.onboardingCompleted = true;

  if (mongoOk && user.save) {
    await user.save();
  }

  // Create Workspace if provided
  let createdWorkspace: any = null;
  const workspaceTitle = (input.workspaceName && input.workspaceName.trim()) || `${user.name}'s Workspace`;
  const baseSlug = slugify(workspaceTitle) || 'workspace';
  const workspaceSlug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;

  if (mongoOk) {
    createdWorkspace = await Workspace.create({
      name: workspaceTitle,
      slug: workspaceSlug,
      ownerId: user._id,
      plan: 'free',
      counters: { members: 1, projects: input.createDefaultProject ? 1 : 0, storageBytes: 0 },
    });

    await WorkspaceMember.create({
      workspaceId: createdWorkspace._id,
      userId: user._id,
      role: 'owner',
      status: 'active',
    });

    if (input.createDefaultProject) {
      await Project.create({
        workspaceId: createdWorkspace._id,
        ownerId: user._id,
        name: 'Starter Project',
        slug: 'starter-project',
        key: 'KLY',
        description: 'Welcome to your first Klyro project. Explore tasks, roadmaps, and collaboration.',
        color: '#2563EB',
        icon: 'folder',
        visibility: 'workspace',
        status: 'active',
      });
    }
  } else {
    const wsId = new mongoose.Types.ObjectId().toString();
    createdWorkspace = {
      id: wsId,
      name: workspaceTitle,
      slug: workspaceSlug,
      ownerId: userId,
      plan: 'free',
    };
    memoryWorkspaces.set(wsId, createdWorkspace);
  }

  return {
    user: sanitizeUser(user),
    workspace: createdWorkspace,
  };
}

/**
 * Retrieves a user by their ID.
 */
export async function getUserById(userId: string): Promise<any> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const user = await User.findById(userId);
    return user ? sanitizeUser(user) : null;
  }
  const u = memoryUsers.get(userId);
  return u ? sanitizeUser(u) : null;
}
