export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrganizationProjects, getOrganizationMembershipRow } from '@klyro/core';
import { getSession } from '@/lib/session';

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
    const member = await getOrganizationMembershipRow(organizationId, session.sub);
    if (!member) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const url = new URL(req.url);
    const result = await getOrganizationProjects(organizationId, {
      limit: Number(url.searchParams.get('limit')) || 50,
      cursor: url.searchParams.get('cursor') || undefined,
      status: url.searchParams.get('status') || undefined,
      visibility: url.searchParams.get('visibility') || undefined,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load organization projects' }, { status: 400 });
  }
}
