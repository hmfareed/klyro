import mongoose from 'mongoose';
import { connectDB, User, UserSession } from '@klyro/db';
import { DEFAULT_NOTIFICATION_SETTINGS, NOTIFICATION_EVENT_KEYS } from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { hashPassword, verifyPassword, generateCryptoToken } from '../auth';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/** Merge stored notification prefs over platform defaults (§47). */
export async function getNotificationSettings(userId: string) {
  const mongoOk = await isMongoAvailable();
  let stored: any = null;
  if (mongoOk) {
    await connectDB();
    const u = await User.findById(userId).select('notificationSettings').lean();
    stored = (u as any)?.notificationSettings || null;
  } else {
    stored = devStore.users.get(userId)?.notificationSettings || null;
  }
  return {
    events: { ...DEFAULT_NOTIFICATION_SETTINGS.events, ...(stored?.events || {}) },
    channels: { ...DEFAULT_NOTIFICATION_SETTINGS.channels, ...(stored?.channels || {}) },
  };
}

export async function updateNotificationSettings(
  userId: string,
  patch: { events?: Record<string, boolean>; channels?: Record<string, boolean> }
) {
  const events: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(patch.events || {})) {
    if ((NOTIFICATION_EVENT_KEYS as readonly string[]).includes(k) && typeof v === 'boolean') {
      events[k] = v;
    }
  }
  const channels: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(patch.channels || {})) {
    if (['inApp', 'email', 'push'].includes(k) && typeof v === 'boolean') {
      channels[k] = v;
    }
  }
  if (Object.keys(events).length === 0 && Object.keys(channels).length === 0) {
    throw new Error('Nothing to update.');
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const setDoc: Record<string, any> = {};
    for (const [k, v] of Object.entries(events)) setDoc[`notificationSettings.events.${k}`] = v;
    for (const [k, v] of Object.entries(channels)) setDoc[`notificationSettings.channels.${k}`] = v;
    await User.updateOne({ _id: oid(userId) }, { $set: setDoc });
  } else {
    const u = devStore.users.get(userId);
    if (!u) throw new Error('User not found.');
    u.notificationSettings = u.notificationSettings || { events: {}, channels: {} };
    Object.assign(u.notificationSettings.events, events);
    Object.assign(u.notificationSettings.channels, channels);
    devStore.users.set(userId, u);
  }
  return getNotificationSettings(userId);
}

/** Current token version (bumped by password change / sign-out-others). */
export async function getTokenVersion(userId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(userId)) return 0;
    const u = await User.findById(userId).select('tokenVersion').lean();
    return (u as any)?.tokenVersion ?? 0;
  }
  return devStore.users.get(userId)?.tokenVersion ?? 0;
}

export async function createSessionRecord(
  userId: string,
  opts: { jti: string; userAgent?: string; ip?: string }
) {
  const doc = {
    userId,
    jti: opts.jti,
    userAgent: (opts.userAgent || '').slice(0, 300),
    ip: (opts.ip || '').slice(0, 60),
    lastSeenAt: new Date(),
  };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await UserSession.updateOne(
      { jti: opts.jti },
      { $set: { ...doc, userId: oid(userId) } },
      { upsert: true }
    );
    return;
  }
  devStore.userSessions.set(opts.jti, {
    _id: opts.jti,
    id: opts.jti,
    ...doc,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

/** Throttled presence touch for the Active Sessions list. */
export async function touchSession(jti: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  const FIVE_MIN = 5 * 60 * 1000;
  if (mongoOk) {
    await connectDB();
    await UserSession.updateOne(
      { jti, userId: oid(userId), $or: [{ lastSeenAt: null }, { lastSeenAt: { $lt: new Date(Date.now() - FIVE_MIN) } }] },
      { $set: { lastSeenAt: new Date() } }
    );
    return;
  }
  const row = devStore.userSessions.get(jti);
  if (row && toId(row.userId) === userId) {
    if (!row.lastSeenAt || new Date(row.lastSeenAt).getTime() < Date.now() - FIVE_MIN) {
      row.lastSeenAt = new Date();
      devStore.userSessions.set(jti, row);
    }
  }
}

export async function listSessions(userId: string) {
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await UserSession.find({ userId: oid(userId) }).sort({ createdAt: -1 }).limit(20).lean();
  } else {
    rows = Array.from(devStore.userSessions.values())
      .filter((r) => toId(r.userId) === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);
  }
  return rows.map((r) => ({
    id: toId(r._id || r.id),
    jti: r.jti,
    userAgent: r.userAgent || '',
    ip: r.ip || '',
    revoked: Boolean(r.revokedAt),
    lastSeenAt: r.lastSeenAt || r.createdAt,
    createdAt: r.createdAt,
  }));
}

/**
 * Sign out all other sessions (§48): bump the version so every older
 * token dies at verification, and mark their rows revoked for display.
 * Returns the new version for the surviving cookie.
 */
export async function revokeOtherSessions(userId: string, currentJti: string): Promise<{ tokenVersion: number }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await User.findByIdAndUpdate(
      userId,
      { $inc: { tokenVersion: 1 } },
      { new: true }
    )
      .select('tokenVersion')
      .lean();
    const version = (updated as any)?.tokenVersion ?? 1;
    await UserSession.updateMany(
      { userId: oid(userId), jti: { $ne: currentJti }, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return { tokenVersion: version };
  }
  const u = devStore.users.get(userId);
  if (!u) throw new Error('User not found.');
  u.tokenVersion = (u.tokenVersion ?? 0) + 1;
  devStore.users.set(userId, u);
  for (const row of devStore.userSessions.values()) {
    if (toId(row.userId) === userId && row.jti !== currentJti && !row.revokedAt) {
      row.revokedAt = new Date();
      devStore.userSessions.set(row.jti, row);
    }
  }
  return { tokenVersion: u.tokenVersion };
}

/**
 * Change password (§48): verifies the current password, stores the new
 * hash, kills every other session, and keeps the current device signed
 * in with a fresh token version.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  currentJti: string
): Promise<{ tokenVersion: number }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findById(userId).select('passwordHash').lean();
    if (!user || !(user as any).passwordHash) {
      throw new Error('Password sign-in is not enabled for this account.');
    }
    const ok = await verifyPassword(currentPassword, (user as any).passwordHash);
    if (!ok) throw new Error('Current password is incorrect.');
    const newHash = await hashPassword(newPassword);
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { passwordHash: newHash }, $inc: { tokenVersion: 1 } },
      { new: true }
    )
      .select('tokenVersion')
      .lean();
    const version = (updated as any)?.tokenVersion ?? 1;
    await UserSession.updateMany(
      { userId: oid(userId), jti: { $ne: currentJti }, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return { tokenVersion: version };
  }
  const u = devStore.users.get(userId);
  if (!u || !u.passwordHash) {
    throw new Error('Password sign-in is not enabled for this account.');
  }
  const ok = await verifyPassword(currentPassword, u.passwordHash);
  if (!ok) throw new Error('Current password is incorrect.');
  u.passwordHash = await hashPassword(newPassword);
  u.tokenVersion = (u.tokenVersion ?? 0) + 1;
  devStore.users.set(userId, u);
  for (const row of devStore.userSessions.values()) {
    if (toId(row.userId) === userId && row.jti !== currentJti && !row.revokedAt) {
      row.revokedAt = new Date();
      devStore.userSessions.set(row.jti, row);
    }
  }
  return { tokenVersion: u.tokenVersion };
}

/**
 * Set the first password for a passwordless account (e.g. Google-created).
 * The caller is already authenticated, which authorizes the write — there is
 * no current password to check. Refuses when a password already exists so it
 * can never bypass the current-password check of changePassword.
 */
export async function setInitialPassword(
  userId: string,
  newPassword: string,
  currentJti: string
): Promise<{ tokenVersion: number }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findById(userId).select('passwordHash').lean();
    if (!user) throw new Error('User not found.');
    if ((user as any).passwordHash) {
      throw new Error('This account already has a password. Use change password instead.');
    }
    const newHash = await hashPassword(newPassword);
    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: { passwordHash: newHash }, $inc: { tokenVersion: 1 } },
      { new: true }
    )
      .select('tokenVersion')
      .lean();
    const version = (updated as any)?.tokenVersion ?? 1;
    await UserSession.updateMany(
      { userId: oid(userId), jti: { $ne: currentJti }, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return { tokenVersion: version };
  }
  const u = devStore.users.get(userId);
  if (!u) throw new Error('User not found.');
  if (u.passwordHash) {
    throw new Error('This account already has a password. Use change password instead.');
  }
  u.passwordHash = await hashPassword(newPassword);
  u.tokenVersion = (u.tokenVersion ?? 0) + 1;
  devStore.users.set(userId, u);
  for (const row of devStore.userSessions.values()) {
    if (toId(row.userId) === userId && row.jti !== currentJti && !row.revokedAt) {
      row.revokedAt = new Date();
      devStore.userSessions.set(row.jti, row);
    }
  }
  return { tokenVersion: u.tokenVersion };
}

/** Whether password sign-in is enabled (used to show set-vs-change UI). */
export async function hasPasswordSignIn(userId: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findById(userId).select('passwordHash').lean();
    return Boolean((user as any)?.passwordHash);
  }
  return Boolean(devStore.users.get(userId)?.passwordHash);
}

/**
 * Re-authentication for sensitive actions (team deletion §44, ownership
 * transfer §22). Reads the hash directly — `getUserById` returns a sanitized
 * user without it, which would silently skip the check.
 *
 * Throws when the account has no password (e.g. Google-only sign-in), so a
 * caller can never fall through to "no verification required".
 */
export async function assertAccountPassword(userId: string, password: string): Promise<boolean> {
  if (!userId || !password) {
    throw new Error('Password confirmation is required.');
  }
  const mongoOk = await isMongoAvailable();
  let hash: string | undefined;
  if (mongoOk) {
    await connectDB();
    const user = await User.findById(userId).select('passwordHash').lean();
    hash = (user as any)?.passwordHash || undefined;
  } else {
    hash = devStore.users.get(userId)?.passwordHash || undefined;
  }
  if (!hash) {
    // No password on file: re-authentication is impossible, so refuse.
    throw new Error('This account has no password set. Re-authentication is not available.');
  }
  const ok = await verifyPassword(password, hash);
  if (!ok) throw new Error('Incorrect password.');
  return true;
}

export function newSessionId(): string {
  return generateCryptoToken(16);
}
