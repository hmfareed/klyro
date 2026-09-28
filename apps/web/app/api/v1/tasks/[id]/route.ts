import { NextRequest, NextResponse } from 'next/server';
import { UpdateTaskInputSchema } from '@klyro/types';
import { checkRateLimit, canReadTask, canUpdateTask, canDeleteTask, getTaskById, updateTask, deleteTask } from '@klyro/core';
import { getSession } from '@/lib/session';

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

    // Spec §15, §52-53: private by default — centralized authorization check
    if (!(await canReadTask(session.sub, task))) {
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

    // Spec §15, §17: Centralized task update authorization
    if (!(await canUpdateTask(session.sub, task))) {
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
    if (err.name === 'ForbiddenError' || err.name === 'AuthorizationError') {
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

    // Spec §15, §17: Centralized task delete authorization
    if (!(await canDeleteTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    await deleteTask(id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    if (err.name === 'ForbiddenError' || err.name === 'AuthorizationError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

