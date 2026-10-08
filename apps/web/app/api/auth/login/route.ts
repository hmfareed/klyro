export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { LoginInputSchema } from '@klyro/types';
import { loginWithEmailPassword, checkRateLimit, recordAuditEvent, checkDomainSsoEnforcement } from '@klyro/core';
import { issueSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const body = await req.json();
    const email = body?.email?.toLowerCase?.()?.trim?.() || 'unknown';

    const rateCheck = await checkRateLimit(`rl:login:${ip}:${email}`, 'auth.login');
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many failed login attempts. Please wait a few minutes before trying again.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil(rateCheck.resetMs / 1000)),
          },
        }
      );
    }

    const parsed = LoginInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input data' },
        { status: 422 }
      );
    }

    // Enterprise SSO Enforcement: block password authentication if SSO is enforced
    const ssoCheck = await checkDomainSsoEnforcement(parsed.data.email);
    if (ssoCheck.ssoEnforced) {
      return NextResponse.json(
        {
          error: `Single Sign-On (SSO) is required for your domain by ${ssoCheck.organizationName || 'your organization'}.`,
          ssoRequired: true,
          ssoUrl: ssoCheck.ssoInitiateUrl,
          organizationName: ssoCheck.organizationName,
        },
        { status: 403 }
      );
    }

    const result = await loginWithEmailPassword(parsed.data);

    // If 2FA is required, do NOT issue session cookie yet (§69)
    if (result.requiresTwoFactor) {
      return NextResponse.json({
        requiresTwoFactor: true,
        email: result.email,
      });
    }

    const user = result;

    // Set session cookie + registry row
    const session = await issueSessionCookie({
      sub: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      platformRole: user.platformRole,
      status: user.status,
      onboardingCompleted: Boolean(user.onboardingCompleted),
    });

    // Record successful login audit event (§58)
    void recordAuditEvent({
      userId: user.id,
      event: 'LOGIN_SUCCESS',
      actor: { userId: user.id, email: user.email, ip, userAgent: req.headers.get('user-agent') || undefined },
      status: 'success',
    });

    const redirectUrl = user.onboardingCompleted ? '/workspace' : '/onboarding';

    return NextResponse.json({
      user,
      token: session.token,
      redirectUrl,
    });
  } catch (err: any) {
    // Record failed login attempt (§58)
    void recordAuditEvent({
      event: 'LOGIN_FAILED',
      actor: { ip: req.headers.get('x-forwarded-for') || undefined, userAgent: req.headers.get('user-agent') || undefined },
      status: 'failure',
      metadata: { reason: err.message },
    });

    // NO_PASSWORD_SET is intentionally specific: it only fires for an
    // existing account with no password hash, with a recovery nudge.
    // Unknown emails still get the generic message (no enumeration).
    return NextResponse.json(
      { error: err.message || 'Login failed', code: err.code || undefined },
      { status: 401 }
    );
  }
}
