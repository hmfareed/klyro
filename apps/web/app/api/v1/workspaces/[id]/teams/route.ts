export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listWorkspaceTeams } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const teams = await listWorkspaceTeams(session.sub, id);
    return NextResponse.json({ data: teams });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load teams' }, { status });
  }
}
