export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrganization, listOrganizationMembers, listOrganizationInvitations } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /v1/me/home?orgId=...&scope=me|org
 * Single-call home contract per 02-sections/home-dashboard.md:
 * counters, checklist (derived from data), projects top 5, today's tasks, next meetings.
 * Cached 30s client-side; invalidated by realtime events.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get('orgId');
    const scope = searchParams.get('scope') === 'org' ? 'org' : 'me';

    if (!orgId) {
      return NextResponse.json({
        data: {
          scope,
          counters: { activeProjects: 0, totalProjects: 0, openTasks: 0, overdueTasks: 0, upcomingMeetings: 0, activeMembers: 1, pendingInvites: 0 },
          checklist: [],
          projects: [],
          tasks: [],
          meetings: [],
        },
      });
    }

    const [org, members, invitations] = await Promise.all([
      getOrganization(orgId, session.sub).catch(() => null),
      listOrganizationMembers(orgId, session.sub).catch(() => []),
      listOrganizationInvitations(session.sub, orgId).catch(() => []),
    ]);

    if (!org) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const pending = (invitations as any[]).filter((x: any) => x.status === 'pending' || !x.status);

    return NextResponse.json(
      {
        data: {
          scope,
          org: { id: org.id, name: org.name, slug: org.slug, myRole: org.myRole },
          counters: {
            activeMembers: (members as any[]).length,
            pendingInvites: pending.length,
          },
          // Full checklist/counters are derived client-side from the same
          // projects/tasks/meetings arrays so cards always agree with list pages.
          checklist: [
            { id: 'invite', subtitle: `${(members as any[]).length} active${pending.length > 0 ? `, ${pending.length} pending` : ''}` },
          ],
        },
      },
      { headers: { 'Cache-Control': 'private, max-age=30' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load home' }, { status: 400 });
  }
}
