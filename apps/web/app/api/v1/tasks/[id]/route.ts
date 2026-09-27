import { NextRequest, NextResponse } from 'next/server';
import { UpdateTaskInputSchema, MoveTaskInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getTaskById, updateTask, deleteTask, moveTask, getProjectMembership, getWorkspaceMembership, resolveTaskAccess, taskRoleCan } from '@klyro/core';

async function canViaTaskOrProject(task: any, userId: string, need: 'view' | 'comment' | 'edit' | 'manage'): Promise<boolean> {
  const access = await resolveTaskAccess(task, userId);
  if (taskRoleCan(access?.role, need)) return true;
  // Project members share the whole project: contributor+ collaborates,
  // viewers read. (Joined via project key → see all tasks & roadmaps.)
  if (task.projectId) {
    const pm = await getProjectMembership(task.projectId?.toString?.() || task.projectId, userId);
    const role = (pm as any)?.role;
    if (role && ['owner', 'maintainer', 'contributor'].includes(role)) return true;
    if (role && need === 'view') return true;
  }
  const wsId = task.workspaceId?.toString?.() || task.workspaceId;
  const wm = await getWorkspaceMembership(wsId, userId);
  if (wm && ['owner', 'admin'].includes(wm.role)) return true;
  return false;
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
    
    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // Spec §52-53: private by default — need explicit access, never just the ID.
    if (!(await canViaTaskOrProject(task, session.sub, 'view'))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    return NextResponse.json({ data: task });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    
    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    // Spec §13, §53: editors+ edit; commenters cannot PATCH properties.
    if (!(await canViaTaskOrProject(task, session.sub, 'edit'))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const body = await req.json();
    const parsed = UpdateTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } }, { status: 422 });
    }
    
    const updated = await updateTask(id, parsed.data, { actorId: session.sub });
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (err.code === 'VERSION_CONFLICT') {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    // Spec §13: only owner deletes (project admins fall back via membership).
    if (!(await canViaTaskOrProject(task, session.sub, 'manage'))) {
      const pm = await getProjectMembership(
        task.projectId?.toString?.() || task.projectId || '',
        session.sub
      ).catch(() => null);
      if (!pm || !['owner'].includes((pm as any)?.role)) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
    }
    
    await deleteTask(id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
