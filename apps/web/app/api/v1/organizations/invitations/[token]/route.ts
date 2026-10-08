export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getOrganizationInvitationByToken,
  acceptOrganizationInvitation,
  declineOrganizationInvitation,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §8 & §13: Organization Invitation Preview, Accept, & Decline by token.
 * GET /api/v1/organizations/invitations/:token
 * POST /api/v1/organizations/invitations/:token (body { action: 'accept' | 'decline' })
 * DELETE /api/v1/organizations/invitations/:token (decline)
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const inv = await getOrganizationInvitationByToken(token);
    if (!inv) {
      return NextResponse.json({ error: 'Invitation not found or expired' }, { status: 404 });
    }
    return NextResponse.json({ data: inv });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to inspect invitation' }, { status: 400 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized: please sign in to respond to invitation' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { token } = await params;
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      // no body provided, defaults to accept
    }

    if (body?.action === 'decline' || body?.action === 'reject') {
      const result = await declineOrganizationInvitation(session.sub, token);
      return NextResponse.json({ data: result });
    }

    const result = await acceptOrganizationInvitation(session.sub, token);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const msg = err.message || 'Failed to process invitation';
    const status = /not found|expired/i.test(msg) ? 404 : /already/i.test(msg) ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized: please sign in to decline invitation' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { token } = await params;
    const result = await declineOrganizationInvitation(session.sub, token);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const msg = err.message || 'Failed to decline invitation';
    const status = /not found|expired/i.test(msg) ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
