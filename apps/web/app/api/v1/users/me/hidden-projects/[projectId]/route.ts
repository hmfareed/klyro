export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, unhideProfileProject } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { projectId } = await params;
    await unhideProfileProject(session.sub, decodeURIComponent(projectId));
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to unhide project' }, { status: 400 });
  }
}
