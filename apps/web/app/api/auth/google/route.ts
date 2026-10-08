export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import * as crypto from 'node:crypto';

/**
 * GET /api/auth/google
 *
 * Initiates the Google OAuth 2.0 / OpenID Connect authorization code flow (§12).
 * 1. Checks that Google OAuth credentials are configured.
 * 2. Generates cryptographically secure state and nonce parameters to prevent CSRF and replay attacks.
 * 3. Stores the state in a secure, HttpOnly, short-lived cookie.
 * 4. Redirects the user to Google's consent screen.
 */
export async function GET(req: NextRequest) {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL('/auth/login?error=' + encodeURIComponent('Google sign-in is not configured yet. Please configure AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET.'), req.url)
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  // CSRF protection: state and replay protection: nonce
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    access_type: 'offline',
    prompt: 'select_account',
  });

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  const response = NextResponse.redirect(googleAuthUrl);

  // Store state and nonce in a secure, HttpOnly cookie (valid for 10 minutes)
  response.cookies.set('klyro_oauth_state', `${state}:${nonce}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV !== 'development',
    sameSite: 'lax',
    path: '/',
    maxAge: 10 * 60, // 10 minutes
  });

  return response;
}
