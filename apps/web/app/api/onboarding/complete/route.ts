export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { completeOnboardingFlow } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

/**
 * POST /api/onboarding/complete — finalize onboarding.
 * Sets user_onboarding.completed = true + completedAt, flips the legacy
 * onboardingCompleted flag, ensures a default workspace exists, refreshes
 * the session cookie so the app stops gating on onboarding.
 * Accepts optional { accountType: 'personal' | 'team' } to lock the
 * Jira-style account separation chosen at registration.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
    }
    let accountType: 'personal' | 'team' | undefined;
    try {
      const body = await req.json();
      if (body?.accountType === 'personal' || body?.accountType === 'team') accountType = body.accountType;
    } catch {
      /* no body — legacy callers post without one */
    }
    const { user, onboarding, workspace } = await completeOnboardingFlow(session.sub, accountType);

    await issueSessionCookie({
      ...session,
      username: (user as any).username,
      name: (user as any).name,
      avatarUrl: (user as any).avatarUrl,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      onboardingCompleted: true,
      workspaceId:
        (workspace as any)?.id || (workspace as any)?._id?.toString() || session.workspaceId,
      workspaceRole: session.workspaceRole || 'owner',
    });

    return NextResponse.json({
      success: true,
      user,
      onboarding,
      workspace,
      redirectUrl: '/workspace',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Unable to complete onboarding. Please try again.' },
      { status: 400 }
    );
  }
}
