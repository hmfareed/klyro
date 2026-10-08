export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { HideProfileProjectInputSchema } from '@klyro/types';
import { checkRateLimit, hideProfileProject } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = HideProfileProjectInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Project is required' }, { status: 422 });
    }
    await hideProfileProject(session.sub, parsed.data.projectId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to hide project' }, { status: 400 });
  }
}
