export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadProject,
  canUpdateProject,
  getProjectById,
  getProjectFigmaFiles,
  linkFigmaFile,
} from '@klyro/core';
import { LinkFigmaFileInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/projects/[id]/figma
 * Lists all Figma design files attached to this space.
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

    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (!(await canReadProject(session.sub, project))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const files = await getProjectFigmaFiles(id);
    return NextResponse.json({ data: files });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch Figma files' }, { status: 500 });
  }
}

/**
 * POST /api/v1/projects/[id]/figma
 * Links a Figma file or component to this space.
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

    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (!(await canUpdateProject(session.sub, project))) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit project' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = LinkFigmaFileInputSchema.safeParse({
      ...body,
      workspaceId: project.workspaceId,
      projectId: id,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const file = await linkFigmaFile(
      project.workspaceId,
      parsed.data,
      session.sub
    );

    return NextResponse.json({ data: file }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to link Figma file' }, { status: 500 });
  }
}
