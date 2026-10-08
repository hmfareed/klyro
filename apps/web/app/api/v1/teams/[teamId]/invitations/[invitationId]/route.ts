export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, cancelTeamInvitation } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string; invitationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { invitationId } = await params;
    await cancelTeamInvitation(session.sub, invitationId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    const msg = err.message || 'Failed to cancel invitation';
    const status = /Only the inviter/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
