import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, globalSearch } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/search?workspaceId=...&q=...
 * Universal search endpoint across tasks, projects, channels, people, roadmaps, and commands.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get('workspaceId');
    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId query parameter is required' }, { status: 400 });
    }

    const query = searchParams.get('q') || '';
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 20;

    const data = await globalSearch(session.sub, workspaceId, query, limit);
    return NextResponse.json({ data });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to perform search' }, { status });
  }
}
