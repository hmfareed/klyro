export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateRoadmapVersionInputSchema } from '@klyro/types';
import { checkRateLimit, listRoadmapVersions, createRoadmapVersion } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const versions = await listRoadmapVersions(id);
    return NextResponse.json({ data: versions });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch versions' }, { status: 500 });
  }
}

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
    const parsed = CreateRoadmapVersionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const snap = await createRoadmapVersion(id, session.sub, parsed.data.note);
    return NextResponse.json({ data: snap }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create version' }, { status: 400 });
  }
}
