export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, removeTeamFromProject } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §45 — unlinking a team never deletes the project. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id, teamId } = await params;
    await removeTeamFromProject(session.sub, id, teamId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    const msg = err.message || 'Failed to unlink team from project';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: status === 403 ? 'Not found' : msg }, { status });
  }
}
