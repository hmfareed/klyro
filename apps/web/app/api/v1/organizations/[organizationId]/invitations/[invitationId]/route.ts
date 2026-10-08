export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, revokeOrganizationInvitation } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §8 & §13: Revoke organization invitation.
 * DELETE /api/v1/organizations/:organizationId/invitations/:invitationId
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; invitationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, invitationId } = await params;
    const result = await revokeOrganizationInvitation(session.sub, organizationId, invitationId);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const msg = err.message || 'Failed to revoke invitation';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
