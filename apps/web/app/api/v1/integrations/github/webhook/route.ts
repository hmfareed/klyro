export const dynamic = 'force-dynamic';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleGitHubWebhook } from '@klyro/core';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const event = req.headers.get('x-github-event') || 'unknown';
    const signature = req.headers.get('x-hub-signature-256');

    // Optional verification if secret is configured in env
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
    if (webhookSecret && signature) {
      const hmac = crypto.createHmac('sha256', webhookSecret);
      const digest = `sha256=${hmac.update(rawBody).digest('hex')}`;
      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest))) {
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody || '{}');
    const result = await handleGitHubWebhook(event, payload);

    return NextResponse.json({
      received: true,
      event,
      processedTasks: result.processedTasks,
    });
  } catch (err: any) {
    console.error('[github-webhook] Error processing event:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
