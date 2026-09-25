import { NextRequest, NextResponse } from 'next/server';
import { getPublicRoadmapByToken } from '@klyro/core';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> }
) {
  try {
    const { shareToken } = await params;
    const data = await getPublicRoadmapByToken(shareToken);
    if (!data) {
      return NextResponse.json({ error: 'Public roadmap not found or sharing disabled' }, { status: 404 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch public roadmap' },
      { status: 500 }
    );
  }
}
