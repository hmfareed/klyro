export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';

const PLANS = {
  pro: { priceEnv: 'STRIPE_PRO_PRICE_ID', name: 'Pro' },
  team: { priceEnv: 'STRIPE_TEAM_PRICE_ID', name: 'Team' },
} as const;

// Creates a Stripe Checkout session for a plan upgrade. Requires server keys;
// without them the client shows setup guidance instead of a dead button.
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) {
      return NextResponse.json(
        { error: 'Billing is not connected yet. Set STRIPE_SECRET_KEY (and price IDs) to enable checkout.', code: 'BILLING_DISABLED' },
        { status: 501 }
      );
    }
    const body = await req.json().catch(() => ({}));
    const plan = body?.plan === 'team' ? 'team' : 'pro';
    const price = process.env[PLANS[plan].priceEnv];
    if (!price) {
      return NextResponse.json(
        { error: `No price configured for ${PLANS[plan].name}. Set ${PLANS[plan].priceEnv}.`, code: 'BILLING_DISABLED' },
        { status: 501 }
      );
    }
    const { default: Stripe } = await import('stripe');
    const stripe = new Stripe(secret);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: session.email || undefined,
      client_reference_id: session.sub,
      line_items: [{ price, quantity: 1 }],
      metadata: { userId: session.sub, plan },
      subscription_data: { metadata: { userId: session.sub, plan } },
      success_url: `${appUrl}/settings?billing=success`,
      cancel_url: `${appUrl}/settings?billing=cancelled`,
    });
    return NextResponse.json({ data: { url: checkout.url } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to start checkout' }, { status: 500 });
  }
}
