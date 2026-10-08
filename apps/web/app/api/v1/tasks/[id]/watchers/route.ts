export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  canReadTask,
  canUpdateTask,
  watchTask,
  unwatchTask,
  isWatchingTask,
  listTaskWatchers,
} from '@klyro/core';
import { getSession } from '@/lib/session';

async function gate(taskId: string, userId: string) {
  const task = await getTaskById(taskId);
  if (!task) return { error: 'Not found' as const, status: 404 };
  if (!(await canReadTask(userId, task))) return { error: 'Not found' as const, status: 404 };
  return { task };
}

/** GET /api/v1/tasks/:id/watchers — watcher list + viewer's own state. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    const g = await gate(id, session.sub);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const [watchers, watching] = await Promise.all([
      listTaskWatchers(id),
      isWatchingTask(id, session.sub),
    ]);
    return NextResponse.json({ data: { watchers, watching, count: watchers.length } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load watchers' }, { status: 500 });
  }
}

/** POST /api/v1/tasks/:id/watchers — start watching (current user or target user). */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    const g = await gate(id, session.sub);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const body = await _req.json().catch(() => ({}));
    const targetUserId = body?.userId ? String(body.userId) : session.sub;
    if (targetUserId !== session.sub && !(await canUpdateTask(session.sub, g.task))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    await watchTask(id, targetUserId);
    const watchers = await listTaskWatchers(id);
    const watching = await isWatchingTask(id, session.sub);
    return NextResponse.json({ data: { watching, count: watchers.length, watchers } }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not watch' }, { status: 400 });
  }
}

/** DELETE /api/v1/tasks/:id/watchers — stop watching. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    const g = await gate(id, session.sub);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    await unwatchTask(id, session.sub);
    const watchers = await listTaskWatchers(id);
    return NextResponse.json({ data: { watching: false, count: watchers.length } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not unwatch' }, { status: 400 });
  }
}
