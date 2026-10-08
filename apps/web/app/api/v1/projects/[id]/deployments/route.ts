export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadProject,
  canUpdateProject,
  getProjectById,
  getDeployments,
  createOrUpdateDeployment,
} from '@klyro/core';
import { CreateDeploymentInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/projects/[id]/deployments
 * Lists deployments for a specific project/space.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const project = await getProjectById(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (!(await canReadProject(session.sub, project))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const environment = searchParams.get('environment') || undefined;
    const status = searchParams.get('status') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;
    const skip = searchParams.get('skip') ? parseInt(searchParams.get('skip')!, 10) : 0;

    const data = await getDeployments({
      workspaceId: project.workspaceId,
      projectId,
      environment,
      status,
      limit,
      skip,
    });

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch deployments' }, { status: 500 });
  }
}

/**
 * POST /api/v1/projects/[id]/deployments
 * Creates or manually registers a deployment for this project/space.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const project = await getProjectById(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (!(await canUpdateProject(session.sub, project))) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit project' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = CreateDeploymentInputSchema.safeParse({
      ...body,
      workspaceId: project.workspaceId,
      projectId,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const deployment = await createOrUpdateDeployment(
      project.workspaceId,
      parsed.data,
      session.sub
    );

    return NextResponse.json({ data: deployment }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create deployment' }, { status: 500 });
  }
}
