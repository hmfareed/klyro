export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  getProjectById,
  getProjectMembership,
  getWorkspaceMembership,
  revokeProjectShareLink,
} from '@klyro/core';

// Revoke one project key. Existing members keep their membership.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; linkId: string }> }
) {
  try {
    const { id, linkId } = await params;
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

    const revoked = await revokeProjectShareLink(linkId);
    if (!revoked) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ data: revoked });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
