import { NextResponse } from 'next/server';
import { completeOnboardingFlow } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

/**
 * POST /api/onboarding/complete — finalize onboarding.
 * Sets user_onboarding.completed = true + completedAt, flips the legacy
 * onboardingCompleted flag, ensures a default workspace exists, refreshes
 * the session cookie so the app stops gating on onboarding.
 */
export async function POST() {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
    }
    const { user, onboarding, workspace } = await completeOnboardingFlow(session.sub);

    await issueSessionCookie({
      ...session,
      username: (user as any).username,
      name: (user as any).name,
      avatarUrl: (user as any).avatarUrl,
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
