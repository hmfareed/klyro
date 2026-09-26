import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listTeamMembers } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const members = await listTeamMembers(teamId, session.sub);
    return NextResponse.json({ data: members });
  } catch (err: any) {
    const status = /not have access/i.test(err.message || '') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load members' }, { status });
  }
}
