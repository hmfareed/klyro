import { NextRequest, NextResponse } from 'next/server';
import { PasswordResetRequestSchema } from '@klyro/types';
import { requestPasswordReset, checkRateLimit } from '@klyro/core';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const body = await req.json();
    const email = body?.email?.toLowerCase?.()?.trim?.() || 'unknown';

    const rateCheck = await checkRateLimit(`rl:reset:${ip}:${email}`, 'auth.passwordReset');
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many password reset requests. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil(rateCheck.resetMs / 1000)),
          },
        }
      );
    }

    const parsed = PasswordResetRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please enter a valid email address' },
        { status: 422 }
      );
    }

    const result = await requestPasswordReset(parsed.data.email);

    return NextResponse.json({
      success: true,
      message: 'If an account exists with this email, instructions to reset your password have been generated.',
      // In development or test, include the link so manual testing is immediately accessible
      testResetLink: result.testResetLink,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to process password reset request' },
      { status: 500 }
    );
  }
}
