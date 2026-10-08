export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getAiSettings, updateAiSettings } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get('workspaceId') || 'default';

    const settings = getAiSettings(workspaceId);
    return NextResponse.json({ data: settings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch AI settings' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const workspaceId = body.workspaceId || 'default';

    const settings = updateAiSettings(workspaceId, {
      enabled: body.enabled,
      dailyTokenLimit: body.dailyTokenLimit ? Number(body.dailyTokenLimit) : undefined,
    });

    return NextResponse.json({ data: settings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update AI settings' }, { status: 400 });
  }
}
