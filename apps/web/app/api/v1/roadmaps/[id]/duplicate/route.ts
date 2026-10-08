export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, duplicateRoadmap } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const body = await req.json().catch(() => ({}));
    const copy = await duplicateRoadmap(id, body?.name);
    return NextResponse.json({ data: copy }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to duplicate roadmap' }, { status: 400 });
  }
}
