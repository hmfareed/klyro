import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// Protected routes that strictly require an active authenticated session (§14)
const PROTECTED_PREFIXES = [
  '/workspace',
  '/dashboard',
  '/projects',
  '/tasks',
  '/roadmaps',
  '/meetings',
  '/chat',
  '/settings',
  '/onboarding',
];

// Guest-only routes where authenticated users should be redirected away
const GUEST_ONLY_PREFIXES = ['/auth/login', '/auth/register', '/auth/forgot-password'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── 1. CSRF & Origin verification for state-changing API requests (§23) ────
  if (pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');

    if (origin && host) {
      try {
        const originUrl = new URL(origin);
        // Compare origin host to request host header
        if (originUrl.host !== host) {
          return NextResponse.json({ error: 'Forbidden: Cross-site request rejected.' }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ error: 'Invalid origin header.' }, { status: 400 });
      }
    }
  }

  // ── 2. Session verification ───────────────────────────────────────────────
  const token = req.cookies.get('klyro_session')?.value;
  let isAuthenticated = false;
  let tokenPayload: any = null;

  if (token && process.env.AUTH_SECRET) {
    try {
      const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
      const { payload } = await jwtVerify(token, secret);
      if (payload?.sub) {
        isAuthenticated = true;
        tokenPayload = payload;
      }
    } catch {
      // Invalid or expired token
      isAuthenticated = false;
    }
  }

  // ── 3. Route Access Control (§14) ─────────────────────────────────────────
  const isProtectedRoute = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isGuestOnlyRoute = GUEST_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (isProtectedRoute && !isAuthenticated) {
    const loginUrl = new URL('/auth/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(loginUrl);
    // If an invalid token was present, clear it
    if (token) {
      response.cookies.delete('klyro_session');
    }
    return applySecurityHeaders(response);
  }

  if (isGuestOnlyRoute && isAuthenticated) {
    // If the user explicitly wants to switch accounts or force login, allow access
    if (req.nextUrl.searchParams.get('switch') === 'true' || req.nextUrl.searchParams.get('force') === 'true') {
      const response = NextResponse.next();
      return applySecurityHeaders(response);
    }
    const destination = tokenPayload?.onboardingCompleted ? '/workspace' : '/onboarding';
    const response = NextResponse.redirect(new URL(destination, req.url));
    return applySecurityHeaders(response);
  }

  // Proceed with request
  const response = NextResponse.next();
  return applySecurityHeaders(response);
}

// ─── Security Headers Configuration (§25, §26, §27) ─────────────────────────
function applySecurityHeaders(response: NextResponse): NextResponse {
  // Prevent clickjacking by restricting framing (§26)
  response.headers.set('X-Frame-Options', 'DENY');

  // Prevent MIME-type sniffing (§25)
  response.headers.set('X-Content-Type-Options', 'nosniff');

  // Restrict referrer data sent on outbound navigation (§25)
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Restrict browser features and sensors (§25)
  response.headers.set(
    'Permissions-Policy',
    'camera=(self), microphone=(self), geolocation=(), interest-cohort=()'
  );

  // Enforce HTTPS in production with HSTS (§27)
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, logo files, public images
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
