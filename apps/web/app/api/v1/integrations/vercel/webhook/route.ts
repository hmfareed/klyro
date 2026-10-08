export const dynamic = 'force-dynamic';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleVercelWebhook } from '@klyro/core';

/**
 * POST /api/v1/integrations/vercel/webhook
 * Receives Vercel deployment webhooks (§8.1, §8.2).
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-vercel-signature');
    const secret = process.env.VERCEL_WEBHOOK_SECRET;

    // Verify signature if secret configured
    if (secret && signature) {
      const hmac = crypto.createHmac('sha1', secret);
      const digest = hmac.update(rawBody).digest('hex');
      if (signature !== digest) {
        return NextResponse.json({ error: 'Invalid Vercel signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody || '{}');
    const result = await handleVercelWebhook(payload);

    if (!result.processed) {
      return NextResponse.json({ received: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      received: true,
      deploymentId: result.deploymentId,
    });
  } catch (err: any) {
    console.error('[vercel-webhook] Error processing deployment event:', err);
    return NextResponse.json({ error: err.message || 'Webhook processing failed' }, { status: 500 });
  }
}
