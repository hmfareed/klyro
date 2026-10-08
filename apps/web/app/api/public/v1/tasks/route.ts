export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getProjectTasks } from '@klyro/core';
import { resolveApiKeyWithScope, publicApiSuccess, publicApiError, rateLimitHeaders } from '@/lib/public-api';

/**
 * GET /api/public/v1/tasks
 *
 * Public REST API endpoint — authenticated via API key (not session cookie).
 *
 * Query parameters:
 *   projectId  (required) — the project to fetch tasks from
 *   status     (optional) — filter by status
 *   limit      (optional) — max results, default 50, max 200
 *   cursor     (optional) — cursor for pagination (task ID)
 *
 * Required scope: tasks:read
 *
 * Example:
 *   curl -H "Authorization: Bearer kly_live_..." \
 *        "https://klyro.com/api/public/v1/tasks?projectId=..."
 */
export async function GET(req: NextRequest) {
  // 1. Authenticate + authorize scope
  const auth = await resolveApiKeyWithScope(req, 'tasks:read');
  if (auth instanceof NextResponse) return auth;

  // 2. Rate limit by key ID (separate from the pre-auth limit on prefix)
  const rl = await checkRateLimit(`rl:publicApi.read:${auth.keyId}`, 'publicApi.read');
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { message: 'Rate limit exceeded', code: 'RATE_LIMIT_EXCEEDED', status: 429 } },
      { status: 429, headers: rateLimitHeaders(0, 500, rl.resetMs) }
    );
  }

  // 3. Parse query params
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const status    = searchParams.get('status') ?? undefined;
  const limitStr  = searchParams.get('limit');
  const limit     = Math.min(200, Math.max(1, parseInt(limitStr ?? '50', 10) || 50));

  if (!projectId) {
    return publicApiError('projectId query parameter is required', 400, 'MISSING_PARAM');
  }

  // 4. Fetch data — verify project exists and belongs to the API key's organization
  try {
    const { getProjectById } = await import('@klyro/core');
    const project = await getProjectById(projectId);
    if (!project || (project.organizationId && project.organizationId.toString() !== auth.organizationId)) {
      return publicApiError('Project not found or access denied', 404);
    }

    const result = await getProjectTasks(projectId, { status, limit });
    return publicApiSuccess(result.data, {
      count:      result.data.length,
      nextCursor: result.nextCursor,
      limit,
      rateLimit: {
        remaining: rl.remaining,
        limit:     rl.limit,
      },
    });
  } catch (err: any) {
    if (err.message?.includes('not found') || err.message?.includes('forbidden')) {
      return publicApiError('Project not found or access denied', 404);
    }
    return publicApiError('Failed to fetch tasks', 500, 'INTERNAL_ERROR');
  }
}
