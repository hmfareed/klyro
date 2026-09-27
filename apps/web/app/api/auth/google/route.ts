import { NextRequest, NextResponse } from 'next/server';
import { GoogleAuthInputSchema } from '@klyro/types';
import { handleGoogleAuth } from '@klyro/core';
import { issueSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Default fallback mock data if user clicked "Continue with Google" in local development
    const payload = {
      email: body?.email || 'google.user@example.com',
      name: body?.name || 'Google Developer',
      googleId: body?.googleId || `g_${Date.now()}`,
      avatarUrl: body?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    };

    const parsed = GoogleAuthInputSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid Google authentication payload' },
        { status: 422 }
      );
    }

    const user = await handleGoogleAuth(parsed.data);

    // Set session cookie + registry row
    await issueSessionCookie({
      sub: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      platformRole: user.platformRole,
      status: user.status,
      onboardingCompleted: Boolean(user.onboardingCompleted),
    });

    const redirectUrl = user.onboardingCompleted ? '/workspace' : '/onboarding';

    return NextResponse.json({
      user,
      redirectUrl,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Google authentication failed' },
      { status: 500 }
    );
  }
}
