export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTaskById, canUpdateTask, removeTaskWatcher } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * DELETE /api/v1/tasks/:id/watchers/:userId — remove another watcher.
 * Requires task management permission; users remove themselves via
 * DELETE /api/v1/tasks/:id/watchers.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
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
    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!(await canUpdateTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    await removeTaskWatcher(id, userId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not remove watcher' }, { status: 400 });
  }
}
