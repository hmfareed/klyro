export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, createConfirmedMeetingTasks } from '@klyro/core';
import { getSession } from '@/lib/session';
import { z } from 'zod';

const ConfirmMeetingTasksInputSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  tasks: z.array(
    z.object({
      title: z.string().min(1, 'Task title is required'),
      description: z.string().optional(),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
      assigneeId: z.string().optional(),
    })
  ).min(1, 'At least one task must be selected'),
});

/**
 * POST /api/v1/meetings/:id/ai/tasks
 * Confirms and batch-creates AI-drafted tasks in the specified project.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = ConfirmMeetingTasksInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const result = await createConfirmedMeetingTasks(
      session.sub,
      id,
      parsed.data.projectId,
      parsed.data.tasks
    );

    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status =
      err.message?.startsWith('Forbidden') ? 403 :
      err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to create tasks from meeting' }, { status });
  }
}
