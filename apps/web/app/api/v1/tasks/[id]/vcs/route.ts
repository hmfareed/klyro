import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadTask,
  getTaskById,
  getTaskVcsInfo,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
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
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const vcsInfo = await getTaskVcsInfo(id);
    return NextResponse.json({ data: vcsInfo });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
