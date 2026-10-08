export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  getProjectById,
  getProjectMembership,
  getWorkspaceMembership,
  regenerateProjectKey,
} from '@klyro/core';

// Regenerate: old project keys die, existing members keep access.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const project = await getProjectById(id);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const projectMembership = await getProjectMembership(id, session.sub);
    const wsMembership = await getWorkspaceMembership(project.workspaceId, session.sub);

    assertCan(
      {
        userId: session.sub,
        workspaceId: project.workspaceId,
        workspaceRole: (wsMembership?.role as any) || 'guest',
        projectRole: (projectMembership?.role as any) || undefined,
        status: session.status,
      },
      'project.invite',
      { projectId: id, workspaceId: project.workspaceId }
    );

    const body = await req.json().catch(() => ({}));
    const link = await regenerateProjectKey(id, project.workspaceId, session.sub, {
      role: body.role || 'contributor',
      expiresInHours: body.expiresInHours || 0,
      maxUses: body.maxUses || 0,
    });
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
