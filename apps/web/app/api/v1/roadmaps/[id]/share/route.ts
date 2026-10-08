export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { generateRoadmapShareToken, revokeRoadmapShareToken } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const roadmap = await generateRoadmapShareToken(id);
    if (!roadmap) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    return NextResponse.json({ data: roadmap });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to generate share link' },
      { status: 500 }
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
    const roadmap = await revokeRoadmapShareToken(id);
    if (!roadmap) {
      return NextResponse.json({ error: 'Roadmap not found' }, { status: 404 });
    }

    return NextResponse.json({ data: roadmap });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to revoke share link' },
      { status: 500 }
    );
  }
}
