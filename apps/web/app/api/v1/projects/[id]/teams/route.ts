export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listSpaceTeams, createSpaceTeam } from '@klyro/core';
import { CreateSpaceTeamInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const teams = await listSpaceTeams(session.sub, id);
    return NextResponse.json({ data: teams });
  } catch (err: any) {
    const status = /not found/i.test(err.message)
      ? 404
      : /access|permission/i.test(err.message)
      ? 403
      : 400;
    return NextResponse.json({ error: err.message || 'Failed to list space teams' }, { status });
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

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = CreateSpaceTeamInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid input',
            details: parsed.error.issues,
          },
        },
        { status: 422 }
      );
    }

    const team = await createSpaceTeam(session.sub, id, parsed.data);
    return NextResponse.json({ data: team }, { status: 201 });
  } catch (err: any) {
    const status = /not found/i.test(err.message)
      ? 404
      : /permission|access/i.test(err.message)
      ? 403
      : 400;
    return NextResponse.json({ error: err.message || 'Failed to create sub-team' }, { status });
  }
}
