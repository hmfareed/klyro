export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateTaskInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getProjectById, getProjectMembership, getWorkspaceMembership, createTask, getProjectTasks } from '@klyro/core';

async function canReadProject(project: any, userId: string): Promise<boolean> {
  const pm = await getProjectMembership(project.id || project._id?.toString?.(), userId);
  if (pm) return true;
  const wm = await getWorkspaceMembership(project.workspaceId?.toString?.() || project.workspaceId, userId);
  if (wm) return true;
  return project.visibility === 'public';
}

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

    // Joined project members (even outside the workspace) can list tasks.
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!(await canReadProject(project, session.sub))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const url = new URL(req.url);
    const result = await getProjectTasks(id, {
      limit: Number(url.searchParams.get('limit')) || 30,
      cursor: url.searchParams.get('cursor') || undefined,
      status: url.searchParams.get('status') || undefined,
      priority: url.searchParams.get('priority') || undefined,
      assigneeId: url.searchParams.get('assigneeId') || undefined,
      milestoneId: url.searchParams.get('milestoneId') || undefined,
      parentId: url.searchParams.get('parentId') === 'null' ? null : url.searchParams.get('parentId') || undefined,
      sortBy: url.searchParams.get('sortBy') || undefined,
      includeArchived: url.searchParams.get('includeArchived') === 'true',
    });
    
    return NextResponse.json(result);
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
      'task.create',
      { projectId: id, workspaceId: project.workspaceId }
    );
    
    const body = await req.json();
    const parsed = CreateTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } }, { status: 422 });
    }
    
    const task = await createTask(id, project.workspaceId, session.sub, parsed.data);
    return NextResponse.json({ data: task }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
