export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, batchCheckBookmarks } from '@klyro/core';
import type { BookmarkResourceType } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/bookmarks/check?resourceType=task&resourceIds=id1,id2,id3
 * Batch checks bookmark states for multiple resources for fast O(1) icon rendering.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { searchParams } = new URL(req.url);
    const resourceType = searchParams.get('resourceType') as BookmarkResourceType | null;
    const resourceIdsParam = searchParams.get('resourceIds');

    if (!resourceType || !resourceIdsParam) {
      return NextResponse.json(
        { error: 'resourceType and resourceIds query parameters are required' },
        { status: 400 }
      );
    }

    const resourceIds = resourceIdsParam
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    const data = await batchCheckBookmarks(session.sub, resourceType, resourceIds);
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to check bookmarks' }, { status: 500 });
  }
}
