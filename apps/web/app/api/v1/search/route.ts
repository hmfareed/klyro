export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, globalSearch } from '@klyro/core';
import type { GlobalSearchCategory } from '@klyro/types';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/search?workspaceId=...&q=...&limit=20&categories=task,project
 * Universal enterprise search endpoint across tasks, projects, channels, people,
 * roadmaps, milestones, meetings, files, notes, repositories, and actions.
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
    const limit = searchParams.get('limit') ? Math.min(parseInt(searchParams.get('limit')!, 10) || 20, 100) : 20;

    const categoriesParam = searchParams.get('categories') || searchParams.get('category');
    const categories = categoriesParam
      ? (categoriesParam
          .split(',')
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean) as GlobalSearchCategory[])
      : undefined;

    const data = await globalSearch(session.sub, workspaceId, query, { limit, categories });
    return NextResponse.json({ data });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to perform search' }, { status });
  }
}
