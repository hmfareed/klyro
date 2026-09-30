import { cookies, headers } from 'next/headers';
import {
  verifySessionJWT,
  signSessionJWT,
  generateCryptoToken,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  getUserById,
  SessionTokenPayload,
  devStore,
  saveDevStore,
  sanitizeUser,
} from '@klyro/core';

// Short-lived version cache: revocation (password change / sign-out
// others) takes effect within this window without a DB read per request.
const VERSION_TTL_MS = 60 * 1000;
const versionCache = new Map<string, { version: number; ts: number }>();

async function currentTokenVersion(userId: string): Promise<number> {
  const now = Date.now();
  const cached = versionCache.get(userId);
  if (cached && now - cached.ts < VERSION_TTL_MS) return cached.version;
  const user = await getUserById(userId);
  const version = (user as any)?.tokenVersion ?? 0;
  versionCache.set(userId, { version, ts: now });
  return version;
}

export function dropVersionCache(userId: string) {
  versionCache.delete(userId);
}

/**
 * Reads and verifies the current session from incoming request cookies.
 * Tokens issued before the latest password change / sign-out-others
 * (tokenVersion bump) are rejected here (§48).
 * Sessions explicitly revoked via logout are also rejected (§9).
 */
export async function getSession(): Promise<SessionTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifySessionJWT(token);
    if (!payload?.sub) return null;

    // Check token version (rejects tokens issued before password change / sign-out-others)
    const tokenVersion = payload.tokenVersion ?? 0;
    const current = await currentTokenVersion(payload.sub);
    if (current > tokenVersion) return null;

    // Check session revocation (rejects explicitly logged-out sessions)
    if (payload.jti) {
      const { isMongoAvailable, devStore } = await import('@klyro/core');
      const { UserSession } = await import('@klyro/db');
      const mongoOk = await isMongoAvailable();
      if (mongoOk) {
        const row = await UserSession.findOne({ jti: payload.jti }).select('revokedAt').lean();
        if (row && (row as any).revokedAt) return null;
      } else {
        const row = devStore.userSessions.get(payload.jti);
        if (row?.revokedAt) return null;
      }
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * Issues a fresh session: assigns a session id, records the device in
 * the session registry, and sets the cookie.
 */
export async function issueSessionCookie(
  base: Omit<SessionTokenPayload, 'jti' | 'tokenVersion'>
): Promise<{ jti: string; tokenVersion: number; token: string }> {
  const { getTokenVersion, createSessionRecord } = await import('@klyro/core');
  const jti = generateCryptoToken(16);
  const tokenVersion = await getTokenVersion(base.sub);
  let userAgent = '';
  let ip = '';
  try {
    const h = await headers();
    userAgent = (h.get('user-agent') || '').slice(0, 300);
    ip = (h.get('x-forwarded-for')?.split(',')[0]?.trim() || '').slice(0, 60);
  } catch {
    // headers unavailable (tests) — record without metadata
  }
  await createSessionRecord(base.sub, { jti, userAgent, ip });
  const token = await setSessionCookie({ ...base, jti, tokenVersion });
  return { jti, tokenVersion, token };
}

/**
 * Sets the authenticated session cookie on the response.
 */
export async function setSessionCookie(payload: SessionTokenPayload): Promise<string> {
  const token = await signSessionJWT(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
  return token;
}

/**
 * Removes the session cookie.
 */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Retrieves the full user record for the active session, or null if unauthenticated.
 * When running with local fallback, if the user record is not yet in devStore.users
 * but the session token is cryptographically verified, reconstructs the user record from
 * the verified session JWT and persists it to the store.
 */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session?.sub) return null;

  let user = await getUserById(session.sub);
  if (!user && session.sub) {
    const draftUser = {
      _id: session.sub,
      id: session.sub,
      email: session.email || '',
      username: session.username || (session.name ? session.name.toLowerCase().replace(/\s+/g, '') : 'user'),
      name: session.name || 'User',
      avatarUrl: session.avatarUrl || '',
      platformRole: session.platformRole || 'user',
      status: session.status || 'active',
      onboardingCompleted: session.onboardingCompleted ?? true,
      skills: [],
      interests: [],
      counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.users.set(session.sub, draftUser);
    saveDevStore();
    return sanitizeUser(draftUser);
  }
  return user;
}

