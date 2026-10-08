export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getProjectById, acceptProjectInvite, declineProjectInvite } from '@klyro/core';
import { getSession } from '@/lib/session';

async function guard(id: string, userId: string) {
  const project = await getProjectById(id);
  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return null;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const denied = await guard(id, session.sub);
    if (denied) return denied;
    const member = await acceptProjectInvite(id, session.sub);
    return NextResponse.json({ data: member });
  } catch (err: any) {
    if (err.status === 403 || /up to 2 people/i.test(err.message || '')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Failed to accept invitation' }, { status: 400 });
  }
}
