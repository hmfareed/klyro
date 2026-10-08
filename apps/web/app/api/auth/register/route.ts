export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { RegisterInputSchema } from '@klyro/types';
import { registerWithEmailPassword, checkRateLimit, checkDomainSsoEnforcement } from '@klyro/core';
import { issueSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
    const rateCheck = await checkRateLimit(`rl:signup:${ip}`, 'auth.signup');
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many signup attempts. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil(rateCheck.resetMs / 1000)),
          },
        }
      );
    }

    const body = await req.json();
    const parsed = RegisterInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input data' },
        { status: 422 }
      );
    }

    // Enterprise Domain Capture: block open registration if SSO is enforced
    const ssoCheck = await checkDomainSsoEnforcement(parsed.data.email);
    if (ssoCheck.ssoEnforced) {
      return NextResponse.json(
        {
          error: `Direct registration is disabled for your domain by ${ssoCheck.organizationName || 'your organization'}. Please log in with Single Sign-On.`,
          ssoRequired: true,
          ssoUrl: ssoCheck.ssoInitiateUrl,
        },
        { status: 403 }
      );
    }

    const user = await registerWithEmailPassword(parsed.data);

    // Set session cookie + registry row
    await issueSessionCookie({
      sub: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      platformRole: user.platformRole,
      status: user.status,
      onboardingCompleted: false,
    });

    return NextResponse.json(
      {
        user,
        redirectUrl: '/onboarding',
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Registration failed' },
      { status: err.message?.includes('already exists') ? 409 : 500 }
    );
  }
}
