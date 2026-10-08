export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateMessageRequestInputSchema } from '@klyro/types';
import { checkRateLimit, createMessageRequest, listIncomingMessageRequests } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const requests = await listIncomingMessageRequests(session.sub);
    return NextResponse.json({ data: requests });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load message requests' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = CreateMessageRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const request = await createMessageRequest(session.sub, parsed.data.username, parsed.data.body);
    return NextResponse.json({ data: request }, { status: 201 });
  } catch (err: any) {
    if ((err as any).code === 'DIRECT_AVAILABLE') {
      return NextResponse.json({ error: err.message, directAvailable: true }, { status: 409 });
    }
    return NextResponse.json({ error: err.message || 'Failed to send message request' }, { status: 400 });
  }
}
