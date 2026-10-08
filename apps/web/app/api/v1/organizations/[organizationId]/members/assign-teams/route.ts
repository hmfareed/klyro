export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { BulkAssignTeamsInputSchema } from '@klyro/types';
import { checkRateLimit, bulkAssignMembersToTeams } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §9.2 & §13: Bulk assign organization members to team(s).
 * POST /api/v1/organizations/:organizationId/members/assign-teams
 */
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
    const body = await req.json();
    const parsed = BulkAssignTeamsInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await bulkAssignMembersToTeams(session.sub, organizationId, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const msg = err.message || 'Failed to bulk assign members to teams';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
