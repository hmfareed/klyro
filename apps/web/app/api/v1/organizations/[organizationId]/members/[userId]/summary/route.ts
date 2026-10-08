export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getMemberRemovalSummary } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §9.5: Cascade removal preview summary.
 * GET /api/v1/organizations/:organizationId/members/:userId/summary
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; userId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, userId } = await params;
    const summary = await getMemberRemovalSummary(organizationId, userId);
    return NextResponse.json({ data: summary });
  } catch (err: any) {
    const msg = err.message || 'Failed to load member removal summary';
    const status = /not found/i.test(msg) ? 404 : /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
