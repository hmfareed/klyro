export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canUpdateTask,
  getTaskById,
  unlinkFigmaFile,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * DELETE /api/v1/tasks/[id]/figma/[fileId]
 * Removes an attached Figma file from this work item.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id, fileId } = await params;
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

    if (!(await canUpdateTask(session.sub, task))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const result = await unlinkFigmaFile(fileId, session.sub);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to detach Figma file' }, { status: 500 });
  }
}
