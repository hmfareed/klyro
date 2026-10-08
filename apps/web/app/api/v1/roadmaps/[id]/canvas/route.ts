export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CanvasBulkSaveInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  getRoadmapById,
  getRoadmapItems,
  getRoadmapConnections,
  saveRoadmapCanvas,
} from '@klyro/core';
import { getSession } from '@/lib/session';

// GET full canvas payload: roadmap + items + connections (for canvas renderer / autosave bootstrap)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const [roadmap, items, connections] = await Promise.all([
      getRoadmapById(id),
      getRoadmapItems(id),
      getRoadmapConnections(id),
    ]);
    if (!roadmap) return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    return NextResponse.json({ data: { roadmap, items, connections } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch canvas' }, { status: 500 });
  }
}

// PUT debounced autosave payload (Spec §58)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const body = await req.json();
    const parsed = CanvasBulkSaveInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const result = await saveRoadmapCanvas(id, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to save canvas' }, { status: 400 });
  }
}
