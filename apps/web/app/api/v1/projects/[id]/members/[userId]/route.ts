export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateMemberRoleInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getProjectById, updateProjectMemberRole, removeProjectMember, getProjectMembership, getWorkspaceMembership } from '@klyro/core';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  try {
    const { id, userId } = await params;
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
    const parsed = UpdateMemberRoleInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } }, { status: 422 });
    }
    
    const updated = await updateProjectMemberRole(id, userId, parsed.data.role);
    if (!updated) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 });
    }
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  try {
    const { id, userId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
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
    
    await removeProjectMember(id, userId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
