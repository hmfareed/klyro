export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateRoadmapInputSchema } from '@klyro/types';
import { checkRateLimit, getRoadmapById, updateRoadmap, deleteRoadmap, canReadRoadmap, canUpdateRoadmap, canDeleteRoadmap } from '@klyro/core';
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

    const { id } = await params;
    const roadmap = await getRoadmapById(id);
    if (!roadmap) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    // Check authorization via centralized service (§15, §17)
    if (!(await canReadRoadmap(session.sub, roadmap))) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    return NextResponse.json({ data: roadmap });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch roadmap' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    const roadmap = await getRoadmapById(id);
    if (!roadmap) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    // Check authorization via centralized service (§15, §17)
    if (!(await canUpdateRoadmap(session.sub, roadmap))) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateRoadmapInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const updated = await updateRoadmap(id, parsed.data, { actorId: session.sub });
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to update roadmap' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const roadmap = await getRoadmapById(id);
    if (!roadmap) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    // Check authorization via centralized service (§15, §17)
    if (!(await canDeleteRoadmap(session.sub, roadmap))) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    await deleteRoadmap(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete roadmap' },
      { status: 500 }
    );
  }
}

