import { NextRequest, NextResponse } from 'next/server';
import { MoveTaskInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getTaskById, moveTask, getProjectMembership, getWorkspaceMembership } from '@klyro/core';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const projectMembership = await getProjectMembership(task.projectId, session.sub);
    const wsMembership = await getWorkspaceMembership(task.workspaceId, session.sub);
    
    assertCan(
      {
        userId: session.sub,
        workspaceId: task.workspaceId,
        workspaceRole: (wsMembership?.role as any) || 'guest',
        projectRole: (projectMembership?.role as any) || undefined,
        status: session.status,
      },
      'task.update',
      {
        projectId: task.projectId,
        workspaceId: task.workspaceId,
        assigneeIds: task.assigneeIds,
      }
    );
    
    const body = await req.json();
    const parsed = MoveTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } }, { status: 422 });
    }
    
    const moved = await moveTask(id, parsed.data.status, parsed.data.boardOrder);
    return NextResponse.json({ data: moved });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
