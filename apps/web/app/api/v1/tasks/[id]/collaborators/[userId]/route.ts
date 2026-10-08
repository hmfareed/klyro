export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { resolveTaskAccess, taskRoleCan, removeTaskCollaborator, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §49: Remove collaborator — owner only, with confirmation in UI.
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

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'manage')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    await removeTaskCollaborator(id, userId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: err.status || 400 });
  }
}
