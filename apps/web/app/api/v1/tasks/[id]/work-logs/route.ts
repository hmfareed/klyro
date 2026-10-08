export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  canReadTask,
  canUpdateTask,
  listWorkLogs,
  totalLoggedSeconds,
  logWork,
  deleteWorkLog,
} from '@klyro/core';
import { getSession } from '@/lib/session';

async function gate(taskId: string, userId: string, write: boolean) {
  const task = await getTaskById(taskId);
  if (!task) return { error: 'Not found' as const, status: 404 };
  const ok = write ? await canUpdateTask(userId, task) : await canReadTask(userId, task);
  if (!ok) return { error: 'Not found' as const, status: 404 };
  return { task };
}

/** GET /api/v1/tasks/:id/work-logs — entries + total. */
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
    const g = await gate(id, session.sub, false);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const limit = Number(new URL(req.url).searchParams.get('limit') || '100');
    const [logs, totalSeconds] = await Promise.all([
      listWorkLogs(id, limit),
      totalLoggedSeconds(id),
    ]);
    return NextResponse.json({ data: { logs, totalSeconds } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load work logs' }, { status: 500 });
  }
}

/** POST /api/v1/tasks/:id/work-logs — log time ("2h 30m"). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    const g = await gate(id, session.sub, true);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const body = await req.json();
    const result = await logWork(id, session.sub, {
      duration: body.duration,
      startedAt: body.startedAt,
      description: body.description,
    });
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not log time' }, { status: 400 });
  }
}

/** DELETE /api/v1/tasks/:id/work-logs?logId= — remove an entry (owner or task editor). */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    const g = await gate(id, session.sub, true);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const logId = new URL(req.url).searchParams.get('logId');
    if (!logId) {
      return NextResponse.json({ error: 'logId is required' }, { status: 422 });
    }
    await deleteWorkLog(logId, id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not delete entry' }, { status: 400 });
  }
}
