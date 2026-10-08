export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';

// Customer portal (manage/cancel subscription). Requires server keys.
export async function POST() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) {
      return NextResponse.json({ error: 'Billing is not connected yet.', code: 'BILLING_DISABLED' }, { status: 501 });
    }
    const { default: Stripe } = await import('stripe');
    const stripe = new Stripe(secret);
    // Resolve the Stripe customer through checkout metadata on first use.
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const customers = await stripe.customers.list({ email: session.email || undefined, limit: 1 });
    const customer = customers.data[0];
    if (!customer) {
      return NextResponse.json({ error: 'No billing customer found yet — upgrade first.', code: 'NO_CUSTOMER' }, { status: 404 });
    }
    const portal = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: `${appUrl}/settings`,
    });
    return NextResponse.json({ data: { url: portal.url } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to open billing portal' }, { status: 500 });
  }
}
