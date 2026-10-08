export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateRoadmapItemInputSchema } from '@klyro/types';
import { checkRateLimit, getRoadmapItems, createRoadmapItem, getRoadmapById } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: roadmapId } = await params;
    const items = await getRoadmapItems(roadmapId);
    return NextResponse.json({ data: items });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch roadmap items' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: roadmapId } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    const body = await req.json();
    const parsed = CreateRoadmapItemInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const roadmap = await getRoadmapById(roadmapId);
    const projectId = body.projectId || roadmap?.projectId || 'default-proj';

    const item = await createRoadmapItem(roadmapId, projectId, parsed.data);
    return NextResponse.json({ data: item }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to create roadmap item' },
      { status: 400 }
    );
  }
}
