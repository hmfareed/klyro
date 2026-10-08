export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateTaskInputSchema } from '@klyro/types';
import { checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  createTask,
  getWorkspaceTasks,
  getWorkspaceMembership,
  getProjectMembership,
} from '@klyro/core';

// Spec §3-5, §46: workspace-level tasks — personal tasks (no project)
// plus My Tasks sections (mine | shared_with_me | assigned_to_me |
// created_by_me | joined | completed | archived | all).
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

    const membership = await getWorkspaceMembership(id, session.sub);
    if (!membership) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const url = new URL(req.url);
    const result = await getWorkspaceTasks(id, session.sub, {
      filter: url.searchParams.get('filter') || 'all',
      limit: Number(url.searchParams.get('limit')) || 50,
      status: url.searchParams.get('status') || undefined,
      priority: url.searchParams.get('priority') || undefined,
      sortBy: url.searchParams.get('sortBy') || undefined,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch tasks' }, { status: 500 });
  }
}

// Spec §4 Create Task Modal: title + description + optional project +
// status + priority + assignee + due date. Project optional → personal task.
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

    const membership = await getWorkspaceMembership(id, session.sub);
    if (!membership) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (membership.role === 'guest') {
      return NextResponse.json({ error: 'Guests cannot create tasks' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = CreateTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message,
            details: parsed.error.issues,
          },
        },
        { status: 422 }
      );
    }

    // If a project is selected, verify membership there too.
    if (parsed.data.projectId) {
      const pm = await getProjectMembership(parsed.data.projectId, session.sub);
      if (!pm && membership.role !== 'owner' && membership.role !== 'admin') {
        return NextResponse.json({ error: 'Not a project member' }, { status: 403 });
      }
    }

    const task = await createTask(parsed.data.projectId || null, id, session.sub, parsed.data);
    return NextResponse.json({ data: task }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create task' }, { status: 400 });
  }
}
