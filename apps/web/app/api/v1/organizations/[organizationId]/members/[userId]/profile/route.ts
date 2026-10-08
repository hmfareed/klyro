export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrganizationMemberProfile } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * people.md screen 4: org-contextual member profile (role, teams, open
 * tasks, projects, recent activity). Members see the directory; guests only
 * people in shared projects; email hidden from non-admins.
 * GET /api/v1/organizations/:organizationId/members/:userId/profile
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
    const profile = await getOrganizationMemberProfile(organizationId, userId, session.sub);
    return NextResponse.json({ data: profile });
  } catch (err: any) {
    const msg = err.message || 'Failed to load member profile';
    // Never reveal existence of resources the viewer cannot know about.
    const status = /not found/i.test(msg) ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
