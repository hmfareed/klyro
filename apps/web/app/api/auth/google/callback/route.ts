export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { handleGoogleAuth } from '@klyro/core';
import { issueSessionCookie } from '@/lib/session';

/**
 * GET /api/auth/google/callback
 *
 * Handles the OAuth 2.0 redirect from Google (§12, §13):
 * 1. Validates the state parameter against the stored cookie to prevent CSRF.
 * 2. Exchanges the authorization code server-side for access and ID tokens.
 * 3. Fetches and validates verified user claims from Google's OpenID Connect userinfo endpoint.
 * 4. Ensures the user's email was verified by Google.
 * 5. Loads or creates the user in Klyro and links the Google identity safely.
 * 6. Issues a session cookie and redirects the user to their destination.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const loginUrl = (msg: string) => new URL(`/auth/login?error=${encodeURIComponent(msg)}`, req.url);

  // 1. Handle error returned by Google
  if (error) {
    return NextResponse.redirect(loginUrl(`Google sign-in was cancelled or failed: ${error}`));
  }

  if (!code || !state) {
    return NextResponse.redirect(loginUrl('Invalid response from Google sign-in. Missing code or state.'));
  }

  // 2. Validate state cookie
  const stateCookie = req.cookies.get('klyro_oauth_state')?.value;
  if (!stateCookie) {
    return NextResponse.redirect(loginUrl('Google sign-in session expired. Please try again.'));
  }

  const [savedState, savedNonce] = stateCookie.split(':');
  if (!savedState || savedState !== state) {
    return NextResponse.redirect(loginUrl('Security validation failed: state parameter mismatch.'));
  }

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(loginUrl('Google OAuth credentials not configured on the server.'));
  }

  const redirectUri = `${appUrl}/api/auth/google/callback`;

  try {
    // 3. Exchange authorization code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const errBody = await tokenResponse.text();
      console.error('[Google OAuth] Token exchange failed:', errBody);
      return NextResponse.redirect(loginUrl('Failed to exchange authorization code with Google.'));
    }

    const tokens = await tokenResponse.json();
    const accessToken = tokens.access_token;
    if (!accessToken) {
      return NextResponse.redirect(loginUrl('No access token received from Google.'));
    }

    // 4. Fetch verified identity claims from Google OpenID UserInfo
    const userInfoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!userInfoResponse.ok) {
      return NextResponse.redirect(loginUrl('Failed to retrieve verified user information from Google.'));
    }

    const userInfo = await userInfoResponse.json();

    // Enforce that email is verified by Google (§12, §13)
    if (!userInfo.email || userInfo.email_verified !== true) {
      return NextResponse.redirect(
        loginUrl('Your Google account does not have a verified email address.')
      );
    }

    // 5. Link account or create user with verified identity
    const user = await handleGoogleAuth({
      googleId: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name || userInfo.email.split('@')[0],
      avatarUrl: userInfo.picture || '',
    });

    // 6. Issue secure session cookie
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

    const destination = user.onboardingCompleted ? '/workspace' : '/onboarding';
    const response = NextResponse.redirect(new URL(destination, req.url));

    // Clear the state cookie
    response.cookies.delete('klyro_oauth_state');

    return response;
  } catch (err: any) {
    console.error('[Google OAuth] Callback handler error:', err);
    return NextResponse.redirect(loginUrl('An error occurred during Google sign-in.'));
  }
}
