export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CompleteSprintInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  canUpdateProject,
  getProjectById,
  completeSprint,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; sprintId: string }> }
) {
  try {
    const { id, sprintId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (!(await canUpdateProject(session.sub, project))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({ moveRemainingTo: 'backlog' }));
    const parsed = CompleteSprintInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.format() }, { status: 400 });
    }

    const sprint = await completeSprint(sprintId, session.sub, parsed.data);
    return NextResponse.json({ data: sprint });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
