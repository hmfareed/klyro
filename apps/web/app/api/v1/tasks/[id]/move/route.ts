export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { MoveTaskInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getTaskById, moveTask, getProjectMembership, getWorkspaceMembership, resolveTaskAccess, taskRoleCan } from '@klyro/core';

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

    // Editors+ move; viewers/commenters cannot change status (§13).
    const access = await resolveTaskAccess(task, session.sub);
    let allowed = taskRoleCan(access?.role, 'edit');
    if (!allowed && task.projectId) {
      const pm = await getProjectMembership(
        task.projectId?.toString?.() || task.projectId,
        session.sub
      ).catch(() => null);
      allowed = !!pm && ['owner', 'maintainer', 'contributor'].includes((pm as any)?.role);
    }
    if (!allowed) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const body = await req.json();
    const parsed = MoveTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } }, { status: 422 });
    }
    
    const moved = await moveTask(id, parsed.data.status, parsed.data.boardOrder, { actorId: session.sub });
    return NextResponse.json({ data: moved });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
