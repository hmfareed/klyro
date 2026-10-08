export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getBillingState } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const state = await getBillingState(session.sub);
    return NextResponse.json({
      data: {
        ...state,
        billingConnected: Boolean(process.env.STRIPE_SECRET_KEY),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load billing state' }, { status: 500 });
  }
}
