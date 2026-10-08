export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canUpdateProject,
  getProjectById,
  unlinkFigmaFile,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * DELETE /api/v1/projects/[id]/figma/[fileId]
 * Unlinks a Figma file from the space.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id, fileId } = await params;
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

    const result = await unlinkFigmaFile(fileId, session.sub);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to unlink Figma file' }, { status: 500 });
  }
}
