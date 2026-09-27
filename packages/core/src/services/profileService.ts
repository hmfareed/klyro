import mongoose from 'mongoose';
import { connectDB, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { OnlineStatus, UpdateProfileInput } from '@klyro/types';

const ONLINE_MS = 5 * 60 * 1000; // online if active within 5 min
const AWAY_MS = 30 * 60 * 1000; // away if active within 30 min

export function getOnlineStatus(lastActiveAt?: Date | string | null): OnlineStatus {
  if (!lastActiveAt) return 'offline';
  const t = new Date(lastActiveAt).getTime();
  if (Number.isNaN(t)) return 'offline';
  const age = Date.now() - t;
  if (age <= ONLINE_MS) return 'online';
  if (age <= AWAY_MS) return 'away';
  return 'offline';
}

export function getInitials(name?: string): string {
  if (!name) return 'U';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

async function findUserByUsername(username: string): Promise<any | null> {
  const normalized = username.toLowerCase().trim().replace(/^@/, '');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findOne({ username: normalized }).lean();
    return user || null;
  }
  for (const u of devStore.users.values()) {
    if ((u.username || '').toLowerCase() === normalized) return u;
  }
  return null;
}

async function findUserById(userId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const user = await User.findById(userId).lean();
    return user || null;
  }
  return devStore.users.get(userId) || null;
}

function toPublicProfile(doc: any, viewerId?: string) {
  const json = toJSON(doc);
  const id = json.id as string;
  return {
    id,
    username: json.username || '',
    name: json.name || 'User',
    headline: json.headline || '',
    bio: json.bio || '',
    avatarUrl: json.avatarUrl || '',
    coverImageUrl: json.coverImageUrl || '',
    jobTitle: json.jobTitle || '',
    company: json.company || '',
    location: json.location || '',
    timezone: json.timezone || '',
    website: json.website || '',
    phone: viewerId && viewerId === id ? json.phone || '' : undefined,
    email: viewerId && viewerId === id ? json.email || '' : undefined,
    skills: Array.isArray(json.skills) ? json.skills : [],
    interests: Array.isArray(json.interests) ? json.interests : [],
    isVerified: Boolean(json.isVerified),
    onlineStatus: getOnlineStatus(json.lastActiveAt),
    lastActiveAt: json.lastActiveAt || undefined,
    memberSince: json.createdAt || undefined,
    joinedAt: json.createdAt || undefined,
    createdAt: json.createdAt || undefined,
    isSelf: Boolean(viewerId && viewerId === id),
    counters: json.counters || { followers: 0, following: 0, posts: 0, publicProjects: 0 },
    onboardingCompleted: Boolean(json.onboardingCompleted),
    ...(viewerId && viewerId === id
      ? {
        activityVisibility: json.activityVisibility || 'workspace',
        showAchievements: json.showAchievements !== false,
        messagePermission: json.messagePermission || 'workspace',
      }
      : {}),
  };
}

/**
 * Step 1 (§§1-7): resolve a profile by username (or "me").
 * Returns null when not found. Enforces basic private-profile rule:
 * private profiles are only visible to themselves (later steps add
 * workspace/follow visibility).
 */
export async function getProfileByUsername(viewerId: string, username: string) {
  let target: any = null;
  const normalized = username.trim().replace(/^@/, '');
  if (normalized.toLowerCase() === 'me') {
    target = await findUserById(viewerId);
  } else {
    target = await findUserByUsername(normalized);
  }
  if (!target) return null;

  const json = toJSON(target);
  const isSelf = json.id === viewerId;
  const visibility = json.profileVisibility || 'workspace';
  if (visibility === 'private' && !isSelf) {
    return { forbidden: true as const, isSelf: false };
  }
  return { ...toPublicProfile(target, viewerId), forbidden: false as const };
}

/**
 * Step 1 (§§1,5): self profile management — edit core identity fields.
 * Fresh-data rule: empty strings are stored as empty, never seeded.
 */
export async function updateMyProfile(userId: string, input: UpdateProfileInput) {
  const mongoOk = await isMongoAvailable();
  const allowed: Record<string, any> = {};
  for (const key of [
    'name',
    'headline',
    'bio',
    'avatarUrl',
    'coverImageUrl',
    'jobTitle',
    'company',
    'location',
    'timezone',
    'website',
    'phone',
    'activityVisibility',
    'showAchievements',
    'messagePermission',
  ] as const) {
    if (input[key] !== undefined) allowed[key] = input[key];
  }
  if (typeof allowed.name === 'string') allowed.name = allowed.name.trim();

  // Legacy string[] writes sync into the Skill manager (§34 bridge).
  let legacySkills: string[] | undefined;
  if (Array.isArray((input as any).skills)) {
    legacySkills = (input as any).skills
      .map((s: string) => String(s).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 30);
  }

  if (mongoOk) {
    await connectDB();
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { ...allowed, lastActiveAt: new Date() } },
      { new: true }
    ).lean();
    if (!updated) throw new Error('User not found.');
    if (legacySkills !== undefined) {
      const { syncLegacySkills } = await import('./skillService');
      await syncLegacySkills(userId, legacySkills);
    }
    return toPublicProfile(updated, userId);
  }

  const existing = devStore.users.get(userId);
  if (!existing) throw new Error('User not found.');
  Object.assign(existing, allowed, { lastActiveAt: new Date(), updatedAt: new Date() });
  devStore.users.set(userId, existing);
  if (legacySkills !== undefined) {
    const { syncLegacySkills } = await import('./skillService');
    await syncLegacySkills(userId, legacySkills);
  }
  return toPublicProfile(existing, userId);
}

/** Touch last-active for online presence (§7). */
export async function touchLastActive(userId: string) {
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      await User.updateOne(
        { _id: new mongoose.Types.ObjectId(userId) },
        { $set: { lastActiveAt: new Date() } }
      );
      return;
    }
    const u = devStore.users.get(userId);
    if (u) {
      u.lastActiveAt = new Date();
      devStore.users.set(userId, u);
    }
  } catch {
    // presence is best-effort
  }
}
