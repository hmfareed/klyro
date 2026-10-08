export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { resolveTaskAccess, taskRoleCan, getTaskCollaborators, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §12: collaborators with roles.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'view')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const collaborators = await getTaskCollaborators(id);
    return NextResponse.json({ data: collaborators });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
