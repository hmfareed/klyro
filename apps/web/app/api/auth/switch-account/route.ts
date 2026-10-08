export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  getUserById,
  loginWithEmailPassword,
  verifySessionJWT,
  isMongoAvailable,
  devStore,
  syncDevStoreFromDisk,
  sanitizeUser,
} from '@klyro/core';
import { User } from '@klyro/db';
import { issueSessionCookie } from '@/lib/session';

/**
 * Dev-only multi-account switcher (quick login as any local user).
 * MUST NOT be reachable in production: unauthenticated user enumeration +
 * passwordless login. Explicit opt-in via ALLOW_ACCOUNT_SWITCHER=true only.
 */
function switcherEnabled(): boolean {
  if (process.env.ALLOW_ACCOUNT_SWITCHER === 'true') return true;
  return process.env.NODE_ENV !== 'production';
}

function switcherDisabled() {
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function GET(req: NextRequest) {
  if (!switcherEnabled()) return switcherDisabled();
  try {
    const mongoOk = await isMongoAvailable();
    let usersList: any[] = [];

    if (mongoOk) {
      const docs = await User.find({ status: 'active' })
        .select('_id id name username email avatarUrl')
        .limit(20)
        .lean();
      usersList = docs.map((d: any) => ({
        id: d._id ? d._id.toString() : d.id,
        name: d.name,
        username: d.username,
        email: d.email,
        avatarUrl: d.avatarUrl,
      }));
    } else {
      syncDevStoreFromDisk();
      for (const u of devStore.users.values()) {
        if (u.status !== 'banned' && u.status !== 'deleted') {
          usersList.push({
            id: u.id || u._id?.toString(),
            name: u.name,
            username: u.username,
            email: u.email,
            avatarUrl: u.avatarUrl,
          });
        }
      }
    }

    return NextResponse.json({ users: usersList });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to list users' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!switcherEnabled()) return switcherDisabled();
  try {
    const body = await req.json().catch(() => ({}));
    const { action, userId, token, email, password } = body;

    // 1. Add account via credentials
    if (action === 'add' || (email && password)) {
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
      }

      const user = await loginWithEmailPassword({ email, password });
      if (user?.requiresTwoFactor) {
        return NextResponse.json({ requiresTwoFactor: true, email: user.email });
      }

      const session = await issueSessionCookie({
        sub: user.id || user._id?.toString(),
        email: user.email,
        username: user.username,
        name: user.name,
        avatarUrl: user.avatarUrl,
        accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
        platformRole: user.platformRole || 'user',
        status: user.status || 'active',
        onboardingCompleted: Boolean(user.onboardingCompleted),
      });

      return NextResponse.json({
        success: true,
        user: sanitizeUser(user),
        token: session.token,
      });
    }

    // 2. Switch to account by token or userId
    let targetUserId = userId;
    if (token) {
      const payload = await verifySessionJWT(token);
      if (payload?.sub) {
        targetUserId = payload.sub;
      }
    }

    if (!targetUserId) {
      return NextResponse.json(
        { error: 'A valid userId or session token is required to switch accounts.' },
        { status: 400 }
      );
    }

    const targetUser = await getUserById(targetUserId);
    if (!targetUser) {
      return NextResponse.json({ error: 'Target account not found.' }, { status: 404 });
    }

    const session = await issueSessionCookie({
      sub: targetUser.id || (targetUser as any)._id?.toString(),
      email: targetUser.email,
      username: targetUser.username,
      name: targetUser.name,
      avatarUrl: targetUser.avatarUrl,
      accountType: (targetUser as any).accountType === 'personal' ? 'personal' : 'team',
      platformRole: targetUser.platformRole || 'user',
      status: targetUser.status || 'active',
      onboardingCompleted: Boolean(targetUser.onboardingCompleted),
    });

    return NextResponse.json({
      success: true,
      user: sanitizeUser(targetUser),
      token: session.token,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to switch account.' },
      { status: 400 }
    );
  }
}
