export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { BulkDeleteProjectsInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan, ForbiddenError } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  getProjectById,
  deleteProject,
  getProjectMembership,
  getWorkspaceMembership,
} from '@klyro/core';

// Delete one, several, or all projects. Each project is authorized
// individually (project owner or workspace owner/admin); failures are
// reported per project without aborting the rest.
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

    const body = await req.json();
    const parsed = BulkDeleteProjectsInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const deleted: string[] = [];
    const failed: { id: string; error: string }[] = [];

    for (const projectId of parsed.data.projectIds) {
      try {
        const project = await getProjectById(projectId);
        if (!project) throw new Error('Project not found.');
        const wsId = project.workspaceId?.toString?.() || project.workspaceId;
        if (wsId !== id) throw new Error('Project is not in this workspace.');

        const pm = await getProjectMembership(projectId, session.sub);
        assertCan(
          {
            userId: session.sub,
            workspaceId: id,
            workspaceRole: (membership?.role as any) || 'guest',
            projectRole: (pm?.role as any) || undefined,
            status: session.status,
          },
          'project.delete',
          { projectId, workspaceId: id }
        );

        await deleteProject(projectId, id);
        deleted.push(projectId);
      } catch (err: any) {
        if (err instanceof ForbiddenError || err?.name === 'ForbiddenError') {
          failed.push({ id: projectId, error: 'You do not have permission to delete this project.' });
        } else {
          failed.push({ id: projectId, error: err.message || 'Delete failed.' });
        }
      }
    }

    return NextResponse.json({ data: { deleted, failed } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Bulk delete failed' }, { status: 400 });
  }
}
