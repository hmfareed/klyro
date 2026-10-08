export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  getProjectById,
  getProjectMembership,
  getWorkspaceMembership,
  getPrimaryProjectLink,
  regeneratePrimaryProjectKey,
} from '@klyro/core';

// The permanent project key (KLY-<OWNER>-PROJ-<15>). Auto-created with the
// project; this endpoint generates it for older projects or rotates it.
// Members keep access across rotation.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const project = await getProjectById(id);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const pm = await getProjectMembership(id, session.sub);
    const wm = await getWorkspaceMembership(project.workspaceId, session.sub);
    if (!pm && !wm) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const primary = await getPrimaryProjectLink(id);
    return NextResponse.json({ data: primary });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const link = await regeneratePrimaryProjectKey(id, project.workspaceId, session.sub);
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
