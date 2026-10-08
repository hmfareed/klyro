export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TransferTeamOwnershipSchema } from '@klyro/types';
import {
  checkRateLimit,
  getTeam,
  transferTeamOwnership,
  canTransferTeamOwnership,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * §22 — transfer ownership. Owner only, and re-authentication is required.
 * The previous owner becomes an admin so the team is never left ownerless.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const team = await getTeam(teamId, session.sub);
    if (!team || (team as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!(await canTransferTeamOwnership(session.sub, team))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = TransferTeamOwnershipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    // §22 — re-authentication is mandatory for this operation.
    const { assertAccountPassword } = await import('@klyro/core');
    await assertAccountPassword(session.sub, body?.password || '');

    const result = await transferTeamOwnership(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const msg = err.message || 'Failed to transfer ownership';
    const status = /password/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
