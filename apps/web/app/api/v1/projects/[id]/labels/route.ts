export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateLabelInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan, createLabel, getProjectLabels, getProjectById, getProjectMembership, getWorkspaceMembership } from '@klyro/core';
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

    const labels = await getProjectLabels(id);
    return NextResponse.json({ data: labels });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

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

    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const projectMembership = await getProjectMembership(id, session.sub);
    const wsMembership = await getWorkspaceMembership(project.workspaceId, session.sub);

    assertCan(
      {
        userId: session.sub,
        workspaceId: project.workspaceId,
        workspaceRole: (wsMembership?.role as any) || 'guest',
        projectRole: (projectMembership?.role as any) || undefined,
        status: session.status,
      },
      'project.update',
      { projectId: id, workspaceId: project.workspaceId }
    );

    const body = await req.json();
    const parsed = CreateLabelInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const label = await createLabel(id, parsed.data);
    return NextResponse.json({ data: label }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
