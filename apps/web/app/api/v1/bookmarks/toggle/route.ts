export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toggleBookmark, canReadWorkspace } from '@klyro/core';
import { ToggleBookmarkInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/bookmarks/toggle
 * Toggles bookmark status for a resource. Adds if absent, removes if present.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = ToggleBookmarkInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { workspaceId } = parsed.data;
    const hasAccess = await canReadWorkspace(session.sub, workspaceId);
    if (!hasAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const result = await toggleBookmark(session.sub, workspaceId, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to toggle bookmark' }, { status: 500 });
  }
}
