export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkSiteSlugAvailable, checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/organizations/check-slug?slug=xxx
 * Live availability for `slug.klyro.site` during team-site onboarding.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const slug = req.nextUrl.searchParams.get('slug') || '';
    const result = await checkSiteSlugAvailable(slug);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to check site URL' },
      { status: 400 }
    );
  }
}
