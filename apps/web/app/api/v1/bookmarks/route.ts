export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getUserBookmarks, canReadWorkspace } from '@klyro/core';
import type { BookmarkResourceType } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/bookmarks?workspaceId=...&resourceType=...&q=...&limit=50&skip=0
 * Retrieves personal bookmarks for the authenticated user within a workspace.
 *
 * GET /api/v1/bookmarks?scope=all&limit=100
 * Same list aggregated across every workspace the user belongs to. Backs the
 * sidebar's Starred section, which is global and has no single active workspace.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { searchParams } = new URL(req.url);
    const scopeAll = searchParams.get('scope') === 'all';
    const workspaceId = searchParams.get('workspaceId');

    if (!scopeAll && !workspaceId) {
      return NextResponse.json({ error: 'workspaceId parameter is required' }, { status: 400 });
    }

    // The unscoped read is still user-scoped, so it needs no workspace check.
    if (!scopeAll) {
      const hasAccess = await canReadWorkspace(session.sub, workspaceId!);
      if (!hasAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const resourceType = searchParams.get('resourceType') as BookmarkResourceType | null;
    const query = searchParams.get('q') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;
    const skip = searchParams.get('skip') ? parseInt(searchParams.get('skip')!, 10) : 0;

    const data = await getUserBookmarks(session.sub, scopeAll ? null : workspaceId, {
      resourceType: resourceType || undefined,
      query,
      limit,
      skip,
    });

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch bookmarks' }, { status: 500 });
  }
}
