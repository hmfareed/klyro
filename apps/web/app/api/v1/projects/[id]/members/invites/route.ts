export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getProjectById, getProjectInvitees, getProjectMembership, getWorkspaceMembership } from '@klyro/core';
import { getSession } from '@/lib/session';

// Pending space invites (owner/admin rescind view).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const project = await getProjectById(id);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const pm = await getProjectMembership(id, session.sub);
    const wm = await getWorkspaceMembership(project.workspaceId, session.sub);
    if (!pm && !wm) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const invites = await getProjectInvitees(id);
    return NextResponse.json({ data: invites });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load invitations' }, { status: 500 });
  }
}
