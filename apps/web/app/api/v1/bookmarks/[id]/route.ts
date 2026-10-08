export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, removeBookmark } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * DELETE /api/v1/bookmarks/[id]
 * Removes a specific bookmark for the authenticated user.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    if (!id) return NextResponse.json({ error: 'Bookmark id is required' }, { status: 400 });

    const result = await removeBookmark(session.sub, id);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to remove bookmark' }, { status: 500 });
  }
}
