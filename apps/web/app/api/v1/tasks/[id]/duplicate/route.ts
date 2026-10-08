export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { DuplicateTaskInputSchema } from '@klyro/types';
import { resolveTaskAccess, taskRoleCan, duplicateTask, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §62: duplicate — new key, selective includes.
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
    if (!taskRoleCan(access?.role, 'view')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = DuplicateTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const workspaceId = task.workspaceId?.toString?.() || task.workspaceId;
    const copy = await duplicateTask(id, workspaceId, session.sub, parsed.data);
    return NextResponse.json({ data: copy }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
