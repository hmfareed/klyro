import mongoose from 'mongoose';
import { connectDB, User, UsernameHistory } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { OnlineStatus, UpdateProfileInput } from '@klyro/types';

export const DEFAULT_PRIVACY_SECTIONS = {
  projects: true,
  teams: true,
  achievements: true,
  activity: true,
  skills: true,
  socialLinks: true,
  followers: true,
  following: true,
};
export type PrivacySectionKey = keyof typeof DEFAULT_PRIVACY_SECTIONS;

/** Merged privacy posture for enforcement (§44). Never throws. */
export async function getProfilePrivacy(userId: string) {
  try {
    const mongoOk = await isMongoAvailable();
    let doc: any = null;
    if (mongoOk) {
      await connectDB();
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      doc = await User.findById(userId)
        .select('profileVisibility privacySections activityVisibility showAchievements messagePermission')
        .lean();
    } else {
      doc = devStore.users.get(userId) || null;
    }
    if (!doc) return null;
    return {
      profileVisibility: doc.profileVisibility || 'workspace',
      sections: { ...DEFAULT_PRIVACY_SECTIONS, ...(doc.privacySections || {}) },
      activityVisibility: doc.activityVisibility || 'workspace',
      showAchievements: doc.showAchievements !== false,
      messagePermission: doc.messagePermission || 'workspace',
    };
  } catch {
    return null;
  }
}

/** Section gate (§44): self always passes; others need the toggle on. */
export async function canViewerSeeSection(
  targetId: string,
  viewerId: string,
  section: PrivacySectionKey
): Promise<boolean> {
  if (targetId === viewerId) return true;
  const privacy = await getProfilePrivacy(targetId);
  if (!privacy) return false;
  return privacy.sections[section] !== false;
}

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
    if (user) return user;
    // Old profile URLs keep resolving (§43) — current holder always wins above.
    const historicId = await resolveUsernameHistory(normalized);
    if (!historicId || !mongoose.Types.ObjectId.isValid(historicId)) return null;
    return await User.findById(historicId).lean();
  }
  for (const u of devStore.users.values()) {
    if ((u.username || '').toLowerCase() === normalized) return u;
  }
  const historicId = await resolveUsernameHistory(normalized);
  if (!historicId) return null;
  return devStore.users.get(historicId) || null;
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
        profileVisibility: json.profileVisibility || 'workspace',
        privacySections: { ...DEFAULT_PRIVACY_SECTIONS, ...(json.privacySections || {}) },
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
    'profileVisibility',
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

  // Granular section toggles merge over stored values (§44).
  let mergedSections: Record<string, boolean> | undefined;
  if ((input as any).privacySections && typeof (input as any).privacySections === 'object') {
    const current = await getProfilePrivacy(userId);
    const merged: Record<string, boolean> = { ...(current?.sections || DEFAULT_PRIVACY_SECTIONS) };
    for (const [k, v] of Object.entries((input as any).privacySections)) {
      if (k in DEFAULT_PRIVACY_SECTIONS && typeof v === 'boolean') {
        merged[k] = v;
      }
    }
    mergedSections = merged;
  }

  if (mongoOk) {
    await connectDB();
    const setDoc: Record<string, any> = { ...allowed, lastActiveAt: new Date() };
    if (mergedSections) setDoc.privacySections = mergedSections;
    const updated = await User.findByIdAndUpdate(userId, { $set: setDoc }, { new: true }).lean();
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
  if (mergedSections) existing.privacySections = mergedSections;
  devStore.users.set(userId, existing);
  if (legacySkills !== undefined) {
    const { syncLegacySkills } = await import('./skillService');
    await syncLegacySkills(userId, legacySkills);
  }
  return toPublicProfile(existing, userId);
}

/**
 * Username change (§43): format + reserved + availability enforced,
 * old name recorded so existing /u/ links keep resolving.
 */
export async function changeUsername(userId: string, username: string) {
  const normalized = username.toLowerCase().trim();
  const { checkUsernameAvailability } = await import('../userService');
  const availability = await checkUsernameAvailability(normalized, userId);
  if (!availability.available) {
    throw new Error(availability.reason || 'Username is not available.');
  }

  const mongoOk = await isMongoAvailable();
  let previous: string | null = null;
  if (mongoOk) {
    await connectDB();
    const current = await User.findById(userId).select('username').lean();
    if (!current) throw new Error('User not found.');
    previous = ((current as any).username || '').toLowerCase();
    if (previous === normalized) return toPublicProfile({ ...(current as any), username: normalized }, userId);
    await User.updateOne({ _id: new mongoose.Types.ObjectId(userId) }, { $set: { username: normalized } });
    if (previous) {
      await UsernameHistory.updateOne(
        { userId: new mongoose.Types.ObjectId(userId), oldUsername: previous },
        { $set: { changedAt: new Date() } },
        { upsert: true }
      );
      // Keep only the 5 most recent names.
      const rows = await UsernameHistory.find({ userId: new mongoose.Types.ObjectId(userId) })
        .sort({ changedAt: -1 })
        .select('_id')
        .lean();
      if (rows.length > 5) {
        await UsernameHistory.deleteMany({ _id: { $in: rows.slice(5).map((r) => r._id) } });
      }
    }
    const updated = await User.findById(userId).lean();
    return toPublicProfile(updated, userId);
  }

  const existing = devStore.users.get(userId);
  if (!existing) throw new Error('User not found.');
  previous = (existing.username || '').toLowerCase();
  if (previous === normalized) return toPublicProfile(existing, userId);
  existing.username = normalized;
  existing.updatedAt = new Date();
  devStore.users.set(userId, existing);
  if (previous) {
    const id = `${userId}:${previous}`;
    devStore.usernameHistory.set(id, {
      _id: id, id, userId, oldUsername: previous, changedAt: new Date(),
      createdAt: new Date(), updatedAt: new Date(),
    });
    const mine = Array.from(devStore.usernameHistory.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());
    for (const stale of mine.slice(5)) devStore.usernameHistory.delete(stale._id || stale.id);
  }
  return toPublicProfile(existing, userId);
}

/** Resolve an old username to its current holder (§43). */
export async function resolveUsernameHistory(oldUsername: string): Promise<string | null> {
  const normalized = oldUsername.toLowerCase().trim().replace(/^@/, '');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const row = await UsernameHistory.findOne({ oldUsername: normalized }).sort({ changedAt: -1 }).lean();
    return row ? (row as any).userId.toString() : null;
  }
  let best: any = null;
  for (const r of devStore.usernameHistory.values()) {
    if (r.oldUsername === normalized && (!best || new Date(r.changedAt) > new Date(best.changedAt))) {
      best = r;
    }
  }
  return best ? String(best.userId) : null;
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
