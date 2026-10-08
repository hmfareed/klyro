export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  getTaskDependencies,
  addTaskDependency,
  canReadTask,
  canUpdateTask,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    if (!(await canReadTask(session.sub, task))) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const deps = await getTaskDependencies(id);
    return NextResponse.json({ data: deps });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const allowed = await canUpdateTask(session.sub, task);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit this task' }, { status: 403 });
    }

    const body = await req.json();
    const { targetTaskId, type } = body;
    if (!targetTaskId) {
      return NextResponse.json({ error: 'Missing targetTaskId' }, { status: 400 });
    }

    const relationType = type === 'blocks' ? 'blocks' : 'blocked_by';

    if (relationType === 'blocked_by') {
      // targetTaskId blocks id
      await addTaskDependency(id, targetTaskId);
    } else {
      // id blocks targetTaskId
      await addTaskDependency(targetTaskId, id);
    }

    const updatedDeps = await getTaskDependencies(id);
    return NextResponse.json({ data: updatedDeps }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to add dependency' }, { status: 400 });
  }
}
