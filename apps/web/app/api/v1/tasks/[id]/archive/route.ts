export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { resolveTaskAccess, taskRoleCan, setTaskArchived, setTaskTrashed, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §64: Active → Archived → Trash. Body: { archived?: boolean; trashed?: boolean }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'edit')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    let updated = task;
    if (typeof body.archived === 'boolean') {
      updated = await setTaskArchived(id, body.archived);
    }
    if (typeof body.trashed === 'boolean') {
      updated = await setTaskTrashed(id, body.trashed);
    }
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
