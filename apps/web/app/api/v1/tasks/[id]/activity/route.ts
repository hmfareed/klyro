export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, canReadTask, getTaskById, listTaskHistory } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/tasks/:id/activity — immutable per-task history stream
 * (status/priority/assignee/title/date/label/parent changes, comments,
 * subtasks, files). Newest first.
 */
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
    if (!(await canReadTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const limit = Number(new URL(req.url).searchParams.get('limit') || '100');
    const history = await listTaskHistory(id, limit);
    return NextResponse.json({ data: history });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load history' }, { status: 500 });
  }
}
