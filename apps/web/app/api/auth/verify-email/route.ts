export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  verifyEmailOtp,
  resendEmailVerificationOtp,
  checkRateLimit,
  getUserById,
  getUserByEmail,
  getDevVerificationOtp,
} from '@klyro/core';
import { getSession, issueSessionCookie, setSessionCookie } from '@/lib/session';

const VerifySchema = z.object({
  code: z.string().length(6).regex(/^\d{6}$/, 'Code must be 6 digits'),
  email: z.string().email().optional(),
});

const ResendSchema = z.object({
  resend: z.literal(true),
  email: z.string().email().optional(),
});

/**
 * GET /api/auth/verify-email
 * Returns the current user's email, verification status, and development OTP if applicable.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  const { searchParams } = new URL(req.url);
  const emailParam = searchParams.get('email');

  let user = session?.sub ? await getUserById(session.sub) : null;
  if (!user && emailParam) {
    user = await getUserByEmail(emailParam);
  }

  const email = session?.email || user?.email || emailParam || null;
  const devOtp = (session?.sub || email) ? await getDevVerificationOtp(session?.sub || email!) : null;

  return NextResponse.json({
    authenticated: Boolean(session?.sub),
    email,
    isVerified: Boolean((user as any)?.emailVerifiedAt),
    onboardingCompleted: Boolean((user as any)?.onboardingCompleted),
    devOtp,
  });
}

/**
 * POST /api/auth/verify-email
 *
 * Body: { code: "123456", email?: "user@example.com" }    → verify the OTP
 * Body: { resend: true, email?: "user@example.com" }      → resend a fresh OTP
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

  try {
    const body = await req.json();

    // ── Resend path ──────────────────────────────────────────────────────────
    const resendParsed = ResendSchema.safeParse(body);
    if (resendParsed.success) {
      const target = session?.sub || resendParsed.data.email;
      if (!target) {
        return NextResponse.json(
          { error: 'Please provide your email address to resend the verification code.' },
          { status: 400 }
        );
      }

      const rateKey = `rl:resend-email:${ip}:${target}`;
      const rateCheck = await checkRateLimit(rateKey, 'auth.emailVerify');
      if (!rateCheck.allowed) {
        return NextResponse.json(
          { error: 'Too many requests. Please wait a minute before requesting another code.' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(rateCheck.resetMs / 1000)) } }
        );
      }

      await resendEmailVerificationOtp(target);
      const devOtp = await getDevVerificationOtp(target);
      return NextResponse.json({
        success: true,
        message: 'A new 6-digit verification code has been sent.',
        devOtp,
      });
    }

    // ── Verify path ──────────────────────────────────────────────────────────
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please enter a valid 6-digit verification code.' },
        { status: 422 }
      );
    }

    const target = session?.sub || parsed.data.email;
    if (!target) {
      return NextResponse.json(
        { error: 'Session expired. Please enter your email address to verify your account.' },
        { status: 400 }
      );
    }

    const rateKey = `rl:verify-email:${ip}:${target}`;
    const rateCheck = await checkRateLimit(rateKey, 'auth.emailVerify');
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please wait a few minutes before trying again.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rateCheck.resetMs / 1000)) } }
      );
    }

    const user = await verifyEmailOtp(target, parsed.data.code);

    // If session already exists, re-sign and update cookie
    if (session) {
      await setSessionCookie({
        ...session,
        email: user.email,
        username: user.username,
        name: user.name,
      });
    } else {
      // If user was not logged in, issue a fresh session cookie
      await issueSessionCookie({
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
    }

    const redirectUrl = user.onboardingCompleted ? '/workspace' : '/onboarding';

    return NextResponse.json({
      success: true,
      user,
      redirectUrl,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Email verification failed.' },
      { status: 400 }
    );
  }
}

