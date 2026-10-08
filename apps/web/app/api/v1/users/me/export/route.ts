export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { exportUserData, checkRateLimit } from '@klyro/core';

/**
 * GET /api/v1/users/me/export
 * Generates and downloads a complete GDPR Article 20 / CCPA data export bundle (§41).
 * Excludes all sensitive authentication hashes, recovery secrets, and internal keys.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.sub) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Rate limit: 2 export requests per hour per user
  const rl = await checkRateLimit(`rl:export:${session.sub}`, 'api.write');
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'You have recently generated a data export. Please wait before requesting another.' },
      { status: 429 }
    );
  }

  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const userAgent = req.headers.get('user-agent') || undefined;

    const exportBundle = await exportUserData(session.sub, { ip, userAgent });

    const filename = `klyro-data-export-${new Date().toISOString().split('T')[0]}.json`;

    return new NextResponse(JSON.stringify(exportBundle, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'Pragma': 'no-cache',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to generate data export bundle.' },
      { status: 500 }
    );
  }
}
