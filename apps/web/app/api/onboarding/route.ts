export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { OnboardingInputSchema } from '@klyro/types';
import { completeOnboarding, getOnboardingState } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

/**
 * GET /api/onboarding — current persisted state for the authenticated user.
 * Powers refresh/navigation survival + resume-to-current-step.
 */
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
    }
    const state = await getOnboardingState(session.sub);
    return NextResponse.json({ success: true, ...state });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to load onboarding state' },
      { status: 400 }
    );
  }
}

/**
 * POST /api/onboarding — legacy full-payload completion.
 * Kept for backward compatibility; the stepwise flow uses
 * PUT /api/onboarding/<step> + POST /api/onboarding/complete.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json(
        { error: 'You must be logged in to complete onboarding.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = OnboardingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid onboarding data' },
        { status: 422 }
      );
    }

    const { user, workspace } = await completeOnboarding(session.sub, parsed.data);

    // Refresh session cookie with completed onboarding and new profile data
    await issueSessionCookie({
      ...session,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      onboardingCompleted: true,
      workspaceId: workspace?.id || workspace?._id?.toString(),
      workspaceRole: 'owner',
    });

    return NextResponse.json({
      success: true,
      user,
      workspace,
      redirectUrl: '/workspace',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to complete onboarding' },
      { status: 400 }
    );
  }
}
