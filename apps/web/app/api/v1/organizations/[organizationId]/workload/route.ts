export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrganizationWorkload } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * people.md workload (P1): per-person open tasks, estimates and due dates
 * to spot overload. Visible to org owners/admins and team leads.
 * GET /api/v1/organizations/:organizationId/workload
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const workload = await getOrganizationWorkload(organizationId, session.sub);
    return NextResponse.json({ data: workload });
  } catch (err: any) {
    const msg = err.message || 'Failed to load workload';
    // Never reveal existence of resources the viewer cannot know about.
    const status = /not found/i.test(msg) ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
