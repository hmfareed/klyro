export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getConnectedAccounts } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const accounts = await getConnectedAccounts(session.sub);
    return NextResponse.json({ data: accounts });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load connected accounts' }, { status: 500 });
  }
}
