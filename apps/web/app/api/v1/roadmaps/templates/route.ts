export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listRoadmapTemplates } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ data: listRoadmapTemplates() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch templates' }, { status: 500 });
  }
}
