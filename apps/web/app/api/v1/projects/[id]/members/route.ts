import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, assertCan, getUserAccountType } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getProjectById, getProjectMembers, addProjectMember, getProjectMembership, getWorkspaceMembership } from '@klyro/core';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    // Members are visible to project members and workspace members.
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const pm = await getProjectMembership(id, session.sub);
    const wm = await getWorkspaceMembership(project.workspaceId, session.sub);
    if (!pm && !wm && project.visibility !== 'public') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const members = await getProjectMembers(id);
    return NextResponse.json({ data: members });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }
    
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // Solo personal accounts can never invite, even from legacy workspaces.
    if ((await getUserAccountType(session.sub)) === 'personal') {
      return NextResponse.json({ error: 'Personal accounts are solo-only and cannot invite others.' }, { status: 403 });
    }
    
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
    
    const body = await req.json();
    const { userId, role = 'contributor' } = body;
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 422 });
    }
    
    const member = await addProjectMember(id, project.workspaceId, userId, role);
    return NextResponse.json({ data: member }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (/solo-only/i.test(err.message || '')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
