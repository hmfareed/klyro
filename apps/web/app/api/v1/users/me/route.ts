export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getSession, clearSessionCookie } from '@/lib/session';
import { deleteUserAccount, checkRateLimit, getProfileByUsername, touchLastActive } from '@klyro/core';

/**
 * GET /api/v1/users/me
 * Returns the authenticated user's profile.
 */
export async function GET(_req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const profile = await getProfileByUsername(session.sub, 'me');
    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Best-effort presence touch for viewer
    void touchLastActive(session.sub);

    return NextResponse.json({ data: profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load profile' }, { status: 500 });
  }
}


/**
 * DELETE /api/v1/users/me
 * Permanently deletes the authenticated user's account and personal data (§39, §70, §73).
 * Requires password re-authentication for password-authenticated accounts (§70).
 * Revokes all active sessions, cleans up memberships, and clears the session cookie.
 */
export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session?.sub) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional if user only signed in via OAuth
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const userAgent = req.headers.get('user-agent') || undefined;

    const result = await deleteUserAccount(session.sub, body?.password, {
      ip,
      userAgent,
    });

    // Clear session cookie upon deletion
    await clearSessionCookie();

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete account.' },
      { status: 400 }
    );
  }
}
