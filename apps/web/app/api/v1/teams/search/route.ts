export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TeamSearchQuerySchema } from '@klyro/types';
import { checkRateLimit, searchTeams } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * §6/§58 — server-side teams+members search. Search results are permission
 * filtered; private teams the viewer cannot see are never returned.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const sp = req.nextUrl.searchParams;
    const parsed = TeamSearchQuerySchema.safeParse({
      organizationId: sp.get('organizationId') ?? undefined,
      workspaceId: sp.get('workspaceId') ?? undefined,
      q: sp.get('q') ?? undefined,
      limit: sp.get('limit') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await searchTeams(
      session.sub,
      parsed.data.workspaceId,
      parsed.data.q,
      parsed.data.limit,
      parsed.data.organizationId
    );
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Search failed' }, { status: 400 });
  }
}
