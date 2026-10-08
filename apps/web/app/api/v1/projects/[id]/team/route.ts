export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AssignTeamProjectInputSchema, UpdateProjectTeamInputSchema } from '@klyro/types';
import { checkRateLimit, assignTeamToProject, updateProjectTeam } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §32/§33 — link the project to a team (primary team and/or a participant). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const body = await req.json();
    const parsed = AssignTeamProjectInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await assignTeamToProject(session.sub, id, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    // §74 — do not reveal whether an out-of-scope team or project exists.
    const msg = err.message || 'Failed to link team to project';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: status === 403 ? 'Not found' : msg }, { status });
  }
}

/** Doc 23 §13 — update project owning team and contributing teams */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateProjectTeamInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const updated = await updateProjectTeam(session.sub, id, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    const msg = err.message || 'Failed to update project team';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

