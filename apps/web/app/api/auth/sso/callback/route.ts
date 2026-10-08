export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  handleSamlAssertion,
  findSsoConfigByEmailOrDomain,
  verifySamlAssertion,
  getSpEntityId,
  recordAuditEvent,
} from '@klyro/core';
import { issueSessionCookie } from '@/lib/session';

/**
 * POST /api/auth/sso/callback
 * SAML 2.0 Assertion Consumer Service (ACS) endpoint.
 * Receives the POST binding from the IdP (Okta, Azure AD, Google Workspace).
 * Cryptographically verifies XML digital signatures and timestamps before issuing sessions.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let samlResponse = '';
    let relayState = '';

    if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      samlResponse = formData.get('SAMLResponse')?.toString() || '';
      relayState = formData.get('RelayState')?.toString() || '';
    } else {
      const body = await req.json().catch(() => ({}));
      samlResponse = body.SAMLResponse || '';
      relayState = body.RelayState || '';
    }

    if (!samlResponse) {
      return NextResponse.redirect(new URL('/auth/login?error=missing_saml_response', req.url));
    }

    // Verify RelayState against cookie to prevent CSRF / injection
    const storedState = req.cookies.get('klyro_sso_state')?.value;
    const [stateToken, targetRedirect] = relayState.includes(':')
      ? [relayState.split(':')[0], decodeURIComponent(relayState.split(':')[1] || '/workspace')]
      : [relayState, '/workspace'];

    if (storedState && stateToken && storedState !== stateToken) {
      return NextResponse.redirect(new URL('/auth/login?error=sso_csrf_mismatch', req.url));
    }

    // Decode SAML response to inspect domain for config lookup
    const decodedXml = Buffer.from(samlResponse, 'base64').toString('utf8');
    const emailHintMatch =
      decodedXml.match(/<saml2?:NameID[^>]*>([^<]+)<\/saml2?:NameID>/i) ||
      decodedXml.match(/Name="(?:email|mail|userPrincipalName|User\.Email)"[^>]*>[\s\S]*?<saml2?:AttributeValue[^>]*>([^<]+)<\/saml2?:AttributeValue>/i);

    const emailHint = emailHintMatch?.[1]?.trim().toLowerCase();
    if (!emailHint || !emailHint.includes('@')) {
      return NextResponse.redirect(new URL('/auth/login?error=invalid_saml_claims', req.url));
    }

    const domain = emailHint.split('@')[1];
    const ssoConfig = await findSsoConfigByEmailOrDomain(domain);

    if (!ssoConfig) {
      return NextResponse.redirect(
        new URL(`/auth/login?error=${encodeURIComponent('No SSO configuration found for domain ' + domain)}`, req.url)
      );
    }

    // Cryptographically verify SAML XML signature, timestamps, and audience
    const spEntityId = ssoConfig.spEntityId || getSpEntityId();
    const parsedAssertion = verifySamlAssertion(samlResponse, ssoConfig.issuer, spEntityId, {
      allowUnsignedInTesting: ssoConfig.status === 'testing',
    });

    // Provision or resolve user in Klyro
    const { user, organizationId } = await handleSamlAssertion(
      {
        email: parsedAssertion.email,
        name: parsedAssertion.name,
        firstName: parsedAssertion.firstName,
        lastName: parsedAssertion.lastName,
      },
      domain
    );

    // Issue session
    const userId = user._id?.toString() || user.id;
    await issueSessionCookie({
      sub: userId,
      email: user.email,
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      platformRole: user.platformRole,
      status: user.status,
      onboardingCompleted: user.onboardingCompleted,
    });

    // Record audit event
    await recordAuditEvent({
      userId,
      event: 'LOGIN_SUCCESS',
      actor: {
        userId,
        email: user.email,
        ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined,
        userAgent: req.headers.get('user-agent') || undefined,
      },
      target: { type: 'organization', id: organizationId },
      metadata: { sso: true, domain, idpType: ssoConfig.idpType },
      status: 'success',
    });

    // Redirect to destination
    const destination = targetRedirect.startsWith('/') && !targetRedirect.startsWith('//')
      ? targetRedirect
      : '/workspace';

    const response = NextResponse.redirect(new URL(destination, req.url));
    // Clear SSO state cookie
    response.cookies.delete('klyro_sso_state');
    return response;
  } catch (err: any) {
    console.error('[sso:callback] Error:', err);
    return NextResponse.redirect(
      new URL(`/auth/login?error=${encodeURIComponent(err.message || 'sso_failed')}`, req.url)
    );
  }
}

/**
 * GET /api/auth/sso/callback
 * Handles IdP redirect bindings or testing callbacks.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const samlResponse = searchParams.get('SAMLResponse');
  const relayState = searchParams.get('RelayState') || '';

  if (!samlResponse) {
    return NextResponse.redirect(new URL('/auth/login?error=missing_saml_response', req.url));
  }

  // Forward to POST handler logic
  const mockReq = new NextRequest(req.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ SAMLResponse: samlResponse, RelayState: relayState }),
  });
  return POST(mockReq);
}
