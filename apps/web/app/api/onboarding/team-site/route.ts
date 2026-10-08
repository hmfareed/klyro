export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TeamSiteOnboardingInputSchema } from '@klyro/types';
import { completeTeamSiteOnboarding } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

/**
 * POST /api/onboarding/team-site — Jira-style team site provisioning.
 * Creates Site (= Organization) + starter team + first project + seed tasks,
 * marks onboarding complete, and returns the deep link the UI auto-launches.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = TeamSiteOnboardingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid team site data' },
        { status: 422 }
      );
    }

    const result = await completeTeamSiteOnboarding(session.sub, parsed.data);
    const siteId = (result.site as any)?.id || (result.site as any)?._id?.toString();
    const projectId =
      (result.project as any)?.id || (result.project as any)?._id?.toString();

    await issueSessionCookie({
      ...session,
      username: (result.user as any)?.username || session.username,
      name: (result.user as any)?.name || session.name,
      avatarUrl: (result.user as any)?.avatarUrl || session.avatarUrl,
      accountType: (result.user as any)?.accountType === 'personal' ? 'personal' : 'team',
      onboardingCompleted: true,
      workspaceId:
        (result.workspace as any)?.id ||
        (result.workspace as any)?._id?.toString() ||
        session.workspaceId,
      workspaceRole: session.workspaceRole || 'owner',
    });

    const params = new URLSearchParams();
    if (siteId) params.set('org', siteId);
    params.set('view', 'Spaces');
    if (projectId) params.set('project', projectId);

    return NextResponse.json({
      success: true,
      ...result,
      redirectUrl: `/workspace?${params.toString()}`,
    });
  } catch (err: any) {
    const msg = err.message || 'Failed to create your team site';
    // Solo personal accounts are blocked by createOrganization — surface as 403.
    if (/solo-only/i.test(msg)) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
