export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { applySubscriptionPayment, getBillingState, getUserByStripeCustomerId } from '@klyro/core';

// Stripe webhook — the ONLY writer of provider-verified plans.
// Configure STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET, then point the
// Stripe dashboard at /api/billing/webhook (checkout.session.completed,
// customer.subscription.updated/deleted).
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !webhookSecret) {
    return NextResponse.json({ error: 'Billing webhooks not configured' }, { status: 501 });
  }
  let event: any;
  try {
    const { default: Stripe } = await import('stripe');
    const stripe = new Stripe(secret);
    const raw = await req.text();
    const sig = req.headers.get('stripe-signature') || '';
    event = stripe.webhooks.constructEvent(raw, sig, webhookSecret);
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook verification failed: ${err.message}` }, { status: 400 });
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const s = event.data.object;
      const userId: string | undefined =
        s.metadata?.userId || s.client_reference_id || s.subscription_details?.metadata?.userId;
      const plan = s.metadata?.plan === 'team' ? 'team' : 'pro';
      if (userId) {
        await applySubscriptionPayment(userId, {
          plan,
          status: 'active',
          stripeCustomerId: typeof s.customer === 'string' ? s.customer : s.customer?.id || null,
          stripeSubscriptionId: typeof s.subscription === 'string' ? s.subscription : s.subscription?.id || null,
          currentPeriodEnd: null,
        });
      }
    } else if (event.type === 'customer.subscription.updated') {
      const sub = event.data.object;
      const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      const user = customerId ? await getUserByStripeCustomerId(customerId) : null;
      const uid = (user as any)?.id;
      if (uid) {
        const plan = sub.metadata?.plan === 'team' ? 'team' : sub.metadata?.plan === 'pro' ? 'pro' : undefined;
        const current = (await getBillingState(uid)).plan;
        await applySubscriptionPayment(uid, {
          plan: (plan || current || 'pro') as 'pro' | 'team',
          status: sub.status === 'active' || sub.status === 'trialing' ? 'active' : sub.status === 'past_due' ? 'past_due' : 'canceled',
          stripeCustomerId: customerId || null,
          stripeSubscriptionId: String(sub.id),
          currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
        });
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      const user = customerId ? await getUserByStripeCustomerId(customerId) : null;
      const uid = (user as any)?.id;
      if (uid) {
        await applySubscriptionPayment(uid, {
          plan: 'free',
          status: 'canceled',
          stripeCustomerId: customerId || null,
          stripeSubscriptionId: null,
          currentPeriodEnd: null,
        });
      }
    }
    return NextResponse.json({ received: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Webhook handling failed' }, { status: 500 });
  }
}
