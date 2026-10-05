import { NextRequest, NextResponse } from 'next/server';
import { CreateProjectShareLinkInputSchema } from '@klyro/types';
import { checkRateLimit, assertCan, getUserAccountType, isPersonalWorkspace } from '@klyro/core';
import { getSession } from '@/lib/session';
import {
  getProjectById,
  getProjectMembership,
  getWorkspaceMembership,
  createProjectShareLink,
  listProjectShareLinks,
} from '@klyro/core';

// Project share keys (KLY-<OWNER>-PROJ-<15 chars>): members join the project and see
// all its tasks and roadmaps.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const project = await getProjectById(id);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const pm = await getProjectMembership(id, session.sub);
    const wm = await getWorkspaceMembership(project.workspaceId, session.sub);
    if (!pm && !wm) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const links = await listProjectShareLinks(id);
    return NextResponse.json({ data: links });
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
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Solo personal workspaces can never be shared.
    if ((await getUserAccountType(session.sub)) === 'personal' || (await isPersonalWorkspace(project.workspaceId))) {
      return NextResponse.json({ error: 'Personal workspaces are solo-only and cannot be shared.' }, { status: 403 });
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
      'project.invite',
      { projectId: id, workspaceId: project.workspaceId }
    );

    const body = await req.json().catch(() => ({}));
    const parsed = CreateProjectShareLinkInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const link = await createProjectShareLink(id, project.workspaceId, session.sub, parsed.data);
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    if (err.name === 'ForbiddenError') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (/solo-only/i.test(err.message || '')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
