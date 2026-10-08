export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, inviteToSpaceTeam } from '@klyro/core';
import { InviteToSpaceTeamInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const { teamId } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = InviteToSpaceTeamInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid input',
            details: parsed.error.issues,
          },
        },
        { status: 422 }
      );
    }

    const results = await inviteToSpaceTeam(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: results });
  } catch (err: any) {
    const status = /not found/i.test(err.message)
      ? 404
      : /permission|access/i.test(err.message)
      ? 403
      : 400;
    return NextResponse.json({ error: err.message || 'Failed to send invitations' }, { status });
  }
}
