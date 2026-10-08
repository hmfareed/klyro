export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { NotificationSettingsSchema } from '@klyro/types';
import { checkRateLimit, getNotificationSettings, updateNotificationSettings } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const settings = await getNotificationSettings(session.sub);
    return NextResponse.json({ data: settings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load notification settings' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = NotificationSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }
    const settings = await updateNotificationSettings(session.sub, parsed.data);
    return NextResponse.json({ data: settings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update notification settings' }, { status: 400 });
  }
}
