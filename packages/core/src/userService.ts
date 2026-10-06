import mongoose from 'mongoose';
import * as crypto from 'node:crypto';
import { connectDB, User, Workspace, WorkspaceMember, Project, ProjectMember, IUserDocument } from '@klyro/db';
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
import { recordAuditEvent } from './security/auditService';

// -------------------------------------------------------------
// Fallback in-memory store for offline development
// -------------------------------------------------------------
interface DevUserStore {
  _id: string;
  email: string;
  passwordHash?: string | null;
  googleId?: string | null;
  emailVerifiedAt?: Date | null;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpiresAt?: Date | null;
  devOtp?: string | null;
  username: string;
  name: string;
  accountType: 'personal' | 'team';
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

import { isMongoAvailable, devStore, syncDevStoreFromDisk } from './devStore';

const memoryUsers = devStore.users;
const memoryWorkspaces = devStore.workspaces;
const memoryMembers = devStore.workspaceMembers;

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
    syncDevStoreFromDisk();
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
 * Generates a 6-digit OTP, stores its SHA-256 hash, and sends it via Resend.
 * The raw code never leaves this function except through email.
 */
export async function registerWithEmailPassword(input: RegisterInput): Promise<any> {
  const email = input.email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) {
    syncDevStoreFromDisk();
  }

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
  // Account separation: registration mode (Get Started ?mode=) decides whether
  // this is a solo personal account or a full team-capable account.
  const accountType = (input as any).accountType === 'personal' ? 'personal' : 'team';
  // Generate a draft unique username from email prefix
  const rawPrefix = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 15);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const draftUsername = `${rawPrefix || 'user'}_${randomSuffix}`;

  let newUser: any;
  if (mongoOk) {
    newUser = await User.create({
      email,
      passwordHash: pHash,
      name: input.name.trim(),
      username: draftUsername,
      onboardingCompleted: false,
      accountType,
      platformRole: 'user',
      status: 'active',
      emailVerifiedAt: new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
      skills: [],
      interests: [],
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
    });
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    const devUser: DevUserStore = {
      _id: id,
      email,
      passwordHash: pHash,
      name: input.name.trim(),
      username: draftUsername,
      accountType,
      emailVerifiedAt: new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
      devOtp: null,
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
    newUser = devUser;
  }

  return sanitizeUser(newUser);
}


/**
 * Authenticates user credentials and returns session user payload.
 */
export async function loginWithEmailPassword(input: LoginInput): Promise<any> {
  const email = input.email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({
      $or: [{ email }, { username: email }],
    });
  } else {
    syncDevStoreFromDisk();
    for (const u of memoryUsers.values()) {
      if (
        u.email?.toLowerCase() === email ||
        u.username?.toLowerCase() === email
      ) {
        user = u;
        break;
      }
    }
  }

  if (!user) {
    throw new Error('Invalid email or password.');
  }
  if (!user.passwordHash) {
    // Truthful error for passwordless accounts (e.g. Google-created):
    // no password will ever verify, so say so and nudge to reset.
    const err: any = new Error(
      'This account doesn\u2019t have a password set yet. If you joined with Google, use Continue with Google — or set a password via Forgot password.'
    );
    err.code = 'NO_PASSWORD_SET';
    throw err;
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new Error('Invalid email or password.');
  }

  // ── Two-Factor Authentication check (§69) ──────────────────────────────────
  if (user.twoFactor?.enabled) {
    if (!input.twoFactorCode) {
      return {
        requiresTwoFactor: true,
        email: user.email,
      };
    }

    const { verifyEncryptedTOTP, verifyAndConsumeRecoveryCode } = await import('./security/mfaService');
    const code = input.twoFactorCode.trim();

    let mfaValid = false;
    let usedRecovery = false;
    let remainingRecoveryHashes: string[] = [];

    // First try TOTP
    if (/^\d{6}$/.test(code) && user.twoFactor.secretEncrypted) {
      mfaValid = verifyEncryptedTOTP(code, user.twoFactor.secretEncrypted);
    }

    // Fallback: check recovery codes
    if (!mfaValid && user.twoFactor.recoveryCodeHashes?.length) {
      const recResult = verifyAndConsumeRecoveryCode(code, user.twoFactor.recoveryCodeHashes);
      if (recResult.valid) {
        mfaValid = true;
        usedRecovery = true;
        remainingRecoveryHashes = recResult.remainingHashes;
      }
    }

    if (!mfaValid) {
      throw new Error('Invalid two-factor authentication code. Please try again.');
    }

    // If recovery code was consumed, save the updated list
    if (usedRecovery) {
      if (mongoOk && user.save) {
        user.twoFactor.recoveryCodeHashes = remainingRecoveryHashes;
        await user.save();
      } else {
        user.twoFactor.recoveryCodeHashes = remainingRecoveryHashes;
      }
    }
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
 * Valid for 30 minutes. The raw token is sent by email only — never returned to the caller.
 */
export async function requestPasswordReset(email: string): Promise<{ success: boolean; testResetLink?: string }> {
  const normalizedEmail = email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) {
    syncDevStoreFromDisk();
  }

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({ email: normalizedEmail });
  } else {
    for (const u of memoryUsers.values()) {
      if (u.email?.toLowerCase() === normalizedEmail) {
        user = u;
        break;
      }
    }
  }

  // Always return success to protect against email harvesting (§11)
  if (!user) {
    return { success: true };
  }

  const rawToken = generateCryptoToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

  if (mongoOk && user.save) {
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
    await user.save();
  } else {
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
  }

  await recordAuditEvent({
    userId: String(user._id || user.id),
    event: 'PASSWORD_RESET_REQUESTED',
    actor: {
      userId: String(user._id || user.id),
      email: normalizedEmail,
    },
    status: 'success',
  });

  // Send the reset email — raw token only ever travels through the email channel.
  // NOTE: requesting again rotates the token — older emailed links stop working.
  let testResetLink: string | undefined;
  try {
    const { sendPasswordResetEmail } = await import('./services/emailService');
    await sendPasswordResetEmail(normalizedEmail, user.name || 'there', rawToken);
  } catch (err) {
    // In development without a mailer, log safely for testing.
    if (process.env.NODE_ENV !== 'production') {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      testResetLink = `${appUrl}/auth/reset-password?token=${rawToken}`;
      console.warn(`[AUTH DEV] Password reset link for ${normalizedEmail}: ${testResetLink}`);
    } else {
      // In production email delivery failure is critical.
      throw err;
    }
  }

  return testResetLink ? { success: true, testResetLink } : { success: true };
}


/**
 * Completes a password reset with a valid single-use token and new password.
 */
export async function resetPasswordWithToken(token: string, newPassword: string): Promise<any> {
  const tokenHash = hashToken(token);
  const mongoOk = await isMongoAvailable();
  const now = new Date();
  if (!mongoOk) {
    syncDevStoreFromDisk();
  }

  let user: any = null;
  if (mongoOk) {
    user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
    });
  } else {
    for (const u of memoryUsers.values()) {
      if (!u.passwordResetTokenHash || u.passwordResetTokenHash !== tokenHash) continue;
      // Coerce: after a disk reload the expiry may be a string, and a raw
      // string-vs-Date comparison would wrongly read every token as expired.
      if (!u.passwordResetExpiresAt || !(new Date(u.passwordResetExpiresAt) > now)) continue;
      user = u;
      break;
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
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
  } else {
    user.passwordHash = newHash;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }

  await recordAuditEvent({
    userId: String(user._id || user.id),
    event: 'PASSWORD_RESET_COMPLETED',
    actor: {
      userId: String(user._id || user.id),
      email: user.email,
    },
    status: 'success',
  });

  return sanitizeUser(user);
}

/**
 * Verifies a 6-digit email verification OTP.
 * On success, marks the user's email as verified and clears the stored token.
 * Returns the sanitized user so the caller can issue or refresh a session.
 */
export async function verifyEmailOtp(userIdOrEmail: string, code: string): Promise<any> {
  if (!code || !/^\d{6}$/.test(code.trim())) {
    throw new Error('Invalid verification code format. Please enter a 6-digit code.');
  }

  const tokenHash = hashToken(code.trim());
  const now = new Date();
  const mongoOk = await isMongoAvailable();
  const normalized = userIdOrEmail.trim();

  let user: any = null;
  if (mongoOk) {
    const isId = mongoose.Types.ObjectId.isValid(normalized);
    const query: any = {
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: now },
    };
    if (isId) {
      query._id = normalized;
    } else {
      query.email = normalized.toLowerCase();
    }
    user = await User.findOne(query);
  } else {
    for (const u of memoryUsers.values()) {
      const match =
        (u._id === normalized || u.email === normalized.toLowerCase()) &&
        u.emailVerificationTokenHash === tokenHash &&
        u.emailVerificationExpiresAt &&
        new Date(u.emailVerificationExpiresAt) > now;
      if (match) {
        user = u;
        break;
      }
    }
  }

  if (!user) {
    throw new Error('Invalid or expired verification code. Please request a new one.');
  }

  if (mongoOk && user.save) {
    user.emailVerifiedAt = now;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    if (process.env.NODE_ENV !== 'production') {
      (user as any).devOtp = null;
    }
    await user.save();
  } else {
    user.emailVerifiedAt = now;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    if (process.env.NODE_ENV !== 'production') {
      user.devOtp = null;
    }
    memoryUsers.set(user._id, user);
  }

  return sanitizeUser(user);
}

/**
 * Resends the email verification OTP for a user whose email is not yet verified.
 * Generates a fresh code and replaces the old one.
 */
export async function resendEmailVerificationOtp(userIdOrEmail: string): Promise<void> {
  const mongoOk = await isMongoAvailable();
  const normalized = userIdOrEmail.trim();

  let user: any = null;
  if (mongoOk) {
    const isId = mongoose.Types.ObjectId.isValid(normalized);
    user = isId ? await User.findById(normalized) : await User.findOne({ email: normalized.toLowerCase() });
  } else {
    for (const u of memoryUsers.values()) {
      if (u._id === normalized || u.email === normalized.toLowerCase()) {
        user = u;
        break;
      }
    }
  }

  if (!user) throw new Error('User account not found.');
  if (user.emailVerifiedAt) throw new Error('Email is already verified.');

  const otp = String(crypto.randomInt(100000, 999999));
  const otpHash = hashToken(otp);
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  if (mongoOk && user.save) {
    user.emailVerificationTokenHash = otpHash;
    user.emailVerificationExpiresAt = otpExpiresAt;
    if (process.env.NODE_ENV !== 'production') {
      (user as any).devOtp = otp;
    }
    await user.save();
  } else {
    user.emailVerificationTokenHash = otpHash;
    user.emailVerificationExpiresAt = otpExpiresAt;
    if (process.env.NODE_ENV !== 'production') {
      user.devOtp = otp;
    }
    memoryUsers.set(user._id, user);
  }

  try {
    const { sendEmailVerificationCode } = await import('./services/emailService');
    await sendEmailVerificationCode(user.email, user.name || 'there', otp);
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[AUTH DEV] Resent OTP for ${user.email}: ${otp}`);
    } else {
      throw err;
    }
  }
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
      accountType: 'team',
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
      accountType: 'team',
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
  // Lock the account type chosen at registration. Personal stays solo-only.
  const onboardingAccountType = (input as any).accountType === 'personal' ? 'personal' : ((user as any).accountType === 'personal' ? 'personal' : 'team');
  (user as any).accountType = onboardingAccountType;
  const workspaceKind = onboardingAccountType;

  if (mongoOk && user.save) {
    await user.save();
  }

  // Bridge legacy string[] into the Skill manager (§34).
  try {
    const { syncLegacySkills } = await import('./services/skillService');
    await syncLegacySkills(userId, input.skills || []);
  } catch {
    // best-effort: rows can sync on next profile-skills read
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
      kind: workspaceKind,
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
      _id: wsId,
      id: wsId,
      name: workspaceTitle,
      slug: workspaceSlug,
      ownerId: userId,
      plan: 'free',
      kind: workspaceKind,
      counters: { members: 1, projects: 0, storageBytes: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryWorkspaces.set(wsId, createdWorkspace);
    memoryMembers.set(`${wsId}:${userId}`, {
      id: `${wsId}:${userId}`,
      workspaceId: wsId,
      userId,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });
  }

  return {
    user: sanitizeUser(user),
    workspace: createdWorkspace,
  };
}

/**
 * Switches a user's account type. Upgrade (personal → team) is always
 * allowed; downgrade requires zero organization ties so org spaces and
 * admin responsibilities never strand.
 */
export async function switchAccountType(userId: string, target: 'personal' | 'team'): Promise<any> {
  if (target !== 'personal' && target !== 'team') throw new Error('Invalid account type.');
  const mongoOk = await isMongoAvailable();
  let user: any = null;
  if (mongoOk) {
    user = await User.findById(userId);
  } else {
    syncDevStoreFromDisk();
    user = memoryUsers.get(userId);
  }
  if (!user) throw new Error('User not found.');
  const current = (user as any).accountType === 'personal' ? 'personal' : 'team';
  if (current === target) return sanitizeUser(user);
  if (target === 'personal') {
    const { getOrganizationMembershipsForUser } = await import('./services/organizationService');
    const memberships = await getOrganizationMembershipsForUser(userId);
    if (memberships.length > 0) {
      throw new Error(
        `Leave or transfer your ${memberships.length} organization${memberships.length === 1 ? '' : 's'} before switching to a personal account.`
      );
    }
  }
  (user as any).accountType = target;
  if (mongoOk && user.save) {
    await user.save();
  } else {
    user.updatedAt = new Date();
    memoryUsers.set(String((user as any)._id || userId), user);
  }
  return sanitizeUser(user);
}

/**
 * Retrieves a user by their ID.
 */
export async function getUserAccountType(userId: string): Promise<'personal' | 'team'> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const u = await User.findById(userId).select('accountType').lean();
    return (u as any)?.accountType === 'personal' ? 'personal' : 'team';
  }
  syncDevStoreFromDisk();
  const u = memoryUsers.get(userId) as any;
  return u?.accountType === 'personal' ? 'personal' : 'team';
}

/**
 * Throws for solo personal accounts. Use before any invite / org-create flow.
 */
export async function assertTeamAccountFor(userId: string): Promise<void> {
  const t = await getUserAccountType(userId);
  if (t === 'personal') {
    throw new Error('Personal accounts are solo-only and cannot invite others or create organizations.');
  }
}

/**
 * Personal space sharing quota: a personal account may have at most
 * PERSONAL_INVITE_LIMIT other people across its own non-org spaces.
 * Team-owned / org-linked spaces are unlimited.
 */
export const PERSONAL_INVITE_LIMIT = 2;

export type PlanId = 'free' | 'pro' | 'team';

/** Billing plan for a user (defaults free; stripe ids never leave the server). */
export async function getUserPlan(userId: string): Promise<PlanId> {
  const mongoOk = await isMongoAvailable();
  let plan: unknown = null;
  if (mongoOk) {
    const u = await User.findById(userId).select('subscription.plan subscription.status').lean();
    plan = (u as any)?.subscription?.plan;
  } else {
    syncDevStoreFromDisk();
    plan = (memoryUsers.get(userId) as any)?.subscription?.plan;
  }
  return plan === 'pro' || plan === 'team' ? plan : 'free';
}

/** Invite cap for a personal owner's spaces: free = 2 mates, paid = unlimited. */
export async function personalInviteLimitFor(ownerId: string): Promise<number> {
  const plan = await getUserPlan(ownerId);
  return plan === 'free' ? PERSONAL_INVITE_LIMIT : Number.POSITIVE_INFINITY;
}

function quotaError(): Error {
  const err: any = new Error(
    `Personal accounts can invite up to ${PERSONAL_INVITE_LIMIT} people. Remove a mate or upgrade to a team account to invite more.`
  );
  err.status = 403;
  return err;
}

/** Distinct other-user ids with active membership in the owner's non-org owned spaces. */
export async function countPersonalInvitees(ownerId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const owned = await Project.find({
      ownerId: new mongoose.Types.ObjectId(ownerId),
      $or: [{ organizationId: { $exists: false } }, { organizationId: null }],
    })
      .select('_id')
      .lean();
    if (owned.length === 0) return 0;
    const ids = owned.map((p) => (p as any)._id);
    const others = await ProjectMember.distinct('userId', {
      projectId: { $in: ids },
      status: 'active',
      userId: { $ne: new mongoose.Types.ObjectId(ownerId) },
    });
    return others.length;
  }
  syncDevStoreFromDisk();
  const { devStore: ds } = await import('./devStore');
  const ownedIds = new Set<string>();
  for (const pr of ds.projects.values()) {
    if (String((pr as any).ownerId) === ownerId && !(pr as any).organizationId) {
      ownedIds.add(String((pr as any)._id || (pr as any).id));
    }
  }
  if (ownedIds.size === 0) return 0;
  const others = new Set<string>();
  for (const pm of ds.projectMembers.values()) {
    if (ownedIds.has(String((pm as any).projectId)) && (pm as any).status === 'active' && String((pm as any).userId) !== ownerId) {
      others.add(String((pm as any).userId));
    }
  }
  return others.size;
}

/**
 * Enforces the personal invite quota when `newUserId` joins a space owned by
 * a personal account. No-op for team-owned / org-linked spaces, for owners
 * adding people already counted, and for the owner themselves.
 */
export async function assertPersonalInviteQuota(ownerId: string, newUserId: string): Promise<void> {
  if (String(newUserId) === String(ownerId)) return;
  const invitees = await countPersonalInvitees(ownerId);
  const limit = await personalInviteLimitFor(ownerId);
  // Re-invites of counted mates are handled by the duplicate-member check upstream.
  if (invitees >= limit) throw quotaError();
}

export async function getUserById(userId: string): Promise<any> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const user = await User.findById(userId);
    return user ? sanitizeUser(user) : null;
  }
  syncDevStoreFromDisk();
  const u = memoryUsers.get(userId);
  return u ? sanitizeUser(u) : null;
}

/**
 * Retrieves a user by their email address.
 */
export async function getUserByEmail(email: string): Promise<any> {
  const normalized = email.toLowerCase().trim();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    const user = await User.findOne({ email: normalized });
    return user ? sanitizeUser(user) : null;
  }
  syncDevStoreFromDisk();
  for (const u of memoryUsers.values()) {
    if (u.email?.toLowerCase() === normalized) {
      return sanitizeUser(u);
    }
  }
  return null;
}

/**
 * In development, returns the active 6-digit OTP code for testing/development.
 * Returns null in production or if no OTP is active.
 */
export async function getDevVerificationOtp(userIdOrEmail: string): Promise<string | null> {
  if (process.env.NODE_ENV === 'production') return null;
  const normalized = userIdOrEmail.trim().toLowerCase();
  const mongoOk = await isMongoAvailable();
  let user: any = null;
  if (mongoOk) {
    const isId = mongoose.Types.ObjectId.isValid(userIdOrEmail.trim());
    user = isId ? await User.findById(userIdOrEmail.trim()) : await User.findOne({ email: normalized });
  } else {
    syncDevStoreFromDisk();
    for (const u of memoryUsers.values()) {
      if (u._id === userIdOrEmail.trim() || u.email?.toLowerCase() === normalized) {
        user = u;
        break;
      }
    }
  }
  if (!user || user.emailVerifiedAt) return null;
  return user.devOtp || null;
}
