export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadTask,
  canUpdateTask,
  getTaskById,
  getTaskFigmaFiles,
  linkFigmaFile,
} from '@klyro/core';
import { LinkFigmaFileInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/tasks/[id]/figma
 * Lists all Figma design files and frames attached to this work item.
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

    const files = await getTaskFigmaFiles(id);
    return NextResponse.json({ data: files });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch task Figma files' }, { status: 500 });
  }
}

/**
 * POST /api/v1/tasks/[id]/figma
 * Attaches a Figma design frame or component to this work item.
 */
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

    if (!(await canUpdateTask(session.sub, task))) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit task' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = LinkFigmaFileInputSchema.safeParse({
      ...body,
      workspaceId: task.workspaceId,
      taskId: id,
      projectId: task.projectId || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const file = await linkFigmaFile(
      task.workspaceId,
      parsed.data,
      session.sub
    );

    return NextResponse.json({ data: file }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to attach Figma file to task' }, { status: 500 });
  }
}
