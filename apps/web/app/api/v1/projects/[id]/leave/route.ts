export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { leaveProject, getProjectById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Leave a project. The last owner must transfer ownership first.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const project = await getProjectById(id);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await leaveProject(id, session.sub);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: err.status || 400 });
  }
}
