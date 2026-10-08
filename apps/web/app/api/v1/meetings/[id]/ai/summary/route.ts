export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, generateMeetingSummary } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/meetings/:id/ai/summary
 * Fetches the meeting's AI summary & extracted intelligence.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const result = await generateMeetingSummary(session.sub, id, false);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status =
      err.message?.startsWith('Forbidden') ? 403 :
      err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to get meeting summary' }, { status });
  }
}

/**
 * POST /api/v1/meetings/:id/ai/summary
 * Generates or forces a refresh of the AI summary and action items.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'AI generation rate limit exceeded' }, { status: 429 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const forceRefresh = Boolean(body.forceRefresh);

    const result = await generateMeetingSummary(session.sub, id, forceRefresh);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status =
      err.message?.startsWith('Forbidden') ? 403 :
      err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to generate meeting summary' }, { status });
  }
}
