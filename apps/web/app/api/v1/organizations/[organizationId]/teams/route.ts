export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateTeamInputSchema, ListTeamsQuerySchema } from '@klyro/types';
import {
  checkRateLimit,
  createTeam,
  listTeams,
  getOrganizationMembership,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * §46 — the canonical team directory for an organization.
 * Organization membership is the top-level access boundary (§47).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    if (!(await getOrganizationMembership(organizationId, session.sub))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const sp = req.nextUrl.searchParams;
    const parsed = ListTeamsQuerySchema.safeParse({
      organizationId,
      q: sp.get('q') ?? undefined,
      filter: sp.get('filter') ?? undefined,
      limit: sp.get('limit') ?? undefined,
      cursor: sp.get('cursor') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await listTeams(session.sub, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load teams' }, { status });
  }
}

/** §60 — create a team inside the organization. Creator becomes Team Owner. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    if (!(await getOrganizationMembership(organizationId, session.sub))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = CreateTeamInputSchema.safeParse({ ...body, organizationId });
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    // workspaceId is optional for organization teams: createTeam resolves the
    // creator's personal workspace so legacy consumers keep working.
    const team = await createTeam(session.sub, { ...parsed.data, organizationId });
    return NextResponse.json({ data: team }, { status: 201 });
  } catch (err: any) {
    const status = /only organization admins/i.test(err.message || '')
      ? 403
      : /not a member/i.test(err.message || '')
        ? 404
        : 400;
    return NextResponse.json({ error: err.message || 'Failed to create team' }, { status });
  }
}
