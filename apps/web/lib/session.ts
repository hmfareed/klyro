import { cookies } from 'next/headers';
import {
  verifySessionJWT,
  signSessionJWT,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  getUserById,
  SessionTokenPayload,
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
 */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session?.sub) return null;
  return await getUserById(session.sub);
}
