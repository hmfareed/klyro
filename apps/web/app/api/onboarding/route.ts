import { NextRequest, NextResponse } from 'next/server';
import { OnboardingInputSchema } from '@klyro/types';
import { completeOnboarding } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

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
