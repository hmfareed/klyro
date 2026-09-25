import { cookies } from 'next/headers';
import {
  verifySessionJWT,
  signSessionJWT,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  getUserById,
  SessionTokenPayload,
  devStore,
  saveDevStore,
  sanitizeUser,
} from '@klyro/core';

/**
 * Reads and verifies the current session from incoming request cookies.
 */
export async function getSession(): Promise<SessionTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifySessionJWT(token);
  } catch {
    return null;
  }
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

