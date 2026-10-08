export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateRequestTypeInputSchema } from '@klyro/types';
import { checkRateLimit, getProjectRequestTypes, createProjectRequestType } from '@klyro/core';
import { getSession } from '@/lib/session';

/** List the space's portal request types (anyone who can read the project). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const types = await getProjectRequestTypes(id, session.sub);
    return NextResponse.json({ data: types });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load request types' }, { status });
  }
}

/** Create a request type (project maintainers and workspace admins). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const body = await req.json();
    const parsed = CreateRequestTypeInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }
    const rt = await createProjectRequestType(session.sub, id, parsed.data as any);
    return NextResponse.json({ data: rt }, { status: 201 });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to create request type' }, { status });
  }
}
