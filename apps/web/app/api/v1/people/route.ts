export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listPeople } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const url = new URL(req.url);
    const res = await listPeople(session.sub, {
      q: url.searchParams.get('q') || undefined,
      role: url.searchParams.get('role') || undefined,
      teamId: url.searchParams.get('teamId') || undefined,
      jobTitle: url.searchParams.get('jobTitle') || undefined,
      department: url.searchParams.get('department') || undefined,
      location: url.searchParams.get('location') || undefined,
      organizationId: url.searchParams.get('organizationId') || undefined,
      workspaceId: url.searchParams.get('workspaceId') || undefined,
      limit: Number(url.searchParams.get('limit') || '30'),
      cursor: url.searchParams.get('cursor') || undefined,
    });
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load people' }, { status: 500 });
  }
}
