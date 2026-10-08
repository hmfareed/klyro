export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getPublicRoadmapByToken } from '@klyro/core';

// GET /api/v1/public/roadmaps/[token]
// Public unauthenticated route for viewing shared roadmaps
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    if (!token) {
      return NextResponse.json({ error: 'Share token is required' }, { status: 400 });
    }

    const data = await getPublicRoadmapByToken(token);
    if (!data) {
      return NextResponse.json(
        { error: 'Public roadmap not found or link has expired' },
        { status: 404 }
      );
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to retrieve public roadmap' },
      { status: 500 }
    );
  }
}
