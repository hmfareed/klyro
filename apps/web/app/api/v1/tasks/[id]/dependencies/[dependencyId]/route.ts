export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  removeTaskDependency,
  canUpdateTask,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; dependencyId: string }> }
) {
  try {
    const { id, dependencyId } = await params;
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
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const allowed = await canUpdateTask(session.sub, task);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit this task' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'blocked_by';

    if (type === 'blocks') {
      // id blocks dependencyId -> remove (dependencyId is blockedBy id)
      await removeTaskDependency(dependencyId, id);
    } else {
      // dependencyId blocks id -> remove (id is blockedBy dependencyId)
      await removeTaskDependency(id, dependencyId);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to remove dependency' }, { status: 500 });
  }
}
