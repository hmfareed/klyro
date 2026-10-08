export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listWorkspacePeople } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const url = new URL(req.url);
    const res = await listWorkspacePeople(session.sub, id, {
      q: url.searchParams.get('q') || undefined,
      role: url.searchParams.get('role') || undefined,
      teamId: url.searchParams.get('teamId') || undefined,
      skill: url.searchParams.get('skill') || undefined,
      location: url.searchParams.get('location') || undefined,
      limit: Number(url.searchParams.get('limit') || '30'),
      cursor: url.searchParams.get('cursor') || undefined,
    });
    return NextResponse.json(res);
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load people' }, { status });
  }
}
