export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadTask,
  getTaskById,
  getTaskDeployments,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/tasks/[id]/deployments
 * Lists all deployments linked to a specific work item/task.
 */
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
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const deployments = await getTaskDeployments(id);
    return NextResponse.json({ data: deployments });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch task deployments' }, { status: 500 });
  }
}
