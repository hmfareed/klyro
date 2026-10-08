export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkDomainSsoEnforcement } from '@klyro/core';

/**
 * GET /api/auth/sso/check?email=...
 * Public discovery endpoint that determines if an entered email address
 * is bound to an organization that enforces Enterprise Single Sign-On.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get('email') || searchParams.get('domain') || '';

    if (!email) {
      return NextResponse.json({ ssoEnforced: false });
    }

    const result = await checkDomainSsoEnforcement(email);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to check SSO enforcement' },
      { status: 500 }
    );
  }
}
