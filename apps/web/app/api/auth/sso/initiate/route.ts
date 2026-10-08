export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { InitiateSsoInputSchema, sanitizeRedirectUrl } from '@klyro/types';
import { checkRateLimit, initiateSsoRedirect } from '@klyro/core';

/**
 * POST /api/auth/sso/initiate
 * Initiates enterprise SSO authentication flow by email or domain.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rl = await checkRateLimit(`rl:auth.login:${ip}`, 'auth.login');
    if (!rl.allowed) return NextResponse.json({ error: 'Too many login attempts. Please wait.' }, { status: 429 });

    const body = await req.json();
    const parsed = InitiateSsoInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 422 }
      );
    }

    const safeRedirect = sanitizeRedirectUrl(parsed.data.redirectUrl, '/workspace');
    const result = await initiateSsoRedirect(parsed.data.emailOrDomain, safeRedirect);

    const response = NextResponse.json({
      data: {
        redirectUrl: result.redirectUrl,
        idpType: result.config.idpType,
      },
    });

    // Store state in a secure HttpOnly cookie for CSRF validation during callback
    response.cookies.set('klyro_sso_state', result.state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 15, // 15 minutes
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to initiate SSO' }, { status: 400 });
  }
}
