export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateRoadmapInputSchema } from '@klyro/types';
import { checkRateLimit, getProjectRoadmaps, createRoadmap, getProjectById, getProjectMembership, getWorkspaceMembership } from '@klyro/core';
import { getSession } from '@/lib/session';

async function getReadAccess(projectId: string, userId: string) {
  const project = await getProjectById(projectId);
  if (!project) return { project: null, pm: null, wm: null };
  const pm = await getProjectMembership(projectId, userId);
  const wm = await getWorkspaceMembership(project.workspaceId?.toString?.() || project.workspaceId, userId);
  return { project, pm, wm };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: projectId } = await params;
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    // Joined project members (even outside the workspace) can view roadmaps.
    const { project, pm, wm } = await getReadAccess(projectId, session.sub);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!pm && !wm && project.visibility !== 'public') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const roadmaps = await getProjectRoadmaps(projectId);
    return NextResponse.json({ data: roadmaps });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch roadmaps' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: projectId } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    const body = await req.json();
    const parsed = CreateRoadmapInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    // Viewers can look but not create; contributors+ and workspace editors can.
    const { project, pm, wm } = await getReadAccess(projectId, session.sub);
    if (!project) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const canCreate =
      (pm && ['owner', 'maintainer', 'contributor'].includes((pm as any).role)) ||
      (wm && ['owner', 'admin', 'member'].includes((wm as any).role));
    if (!canCreate) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const roadmap = await createRoadmap(projectId, parsed.data, { ownerId: session.sub });
    return NextResponse.json({ data: roadmap }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to create roadmap' },
      { status: 400 }
    );
  }
}
