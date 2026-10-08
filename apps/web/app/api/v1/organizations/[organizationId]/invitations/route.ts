export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateOrganizationInvitationInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  createOrganizationInvitation,
  listOrganizationInvitations,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §8 & §13: Organization Invitations.
 * GET /api/v1/organizations/:organizationId/invitations
 * POST /api/v1/organizations/:organizationId/invitations
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const invitations = await listOrganizationInvitations(session.sub, organizationId);
    return NextResponse.json({ data: invitations });
  } catch (err: any) {
    const msg = err.message || 'Failed to list invitations';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const body = await req.json();
    const parsed = CreateOrganizationInvitationInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const invitation = await createOrganizationInvitation(session.sub, organizationId, parsed.data);
    return NextResponse.json({ data: invitation }, { status: 201 });
  } catch (err: any) {
    const msg = err.message || 'Failed to create invitation';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
