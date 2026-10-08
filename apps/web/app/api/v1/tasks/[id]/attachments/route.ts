export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  getTaskAttachments,
  addTaskAttachment,
  validateUploadBuffer,
  generateStorageKey,
  saveFileToStorage,
  signDownloadUrl,
  canUpdateTask,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const attachments = await getTaskAttachments(id);
    return NextResponse.json({ data: attachments });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Permission check: user must be able to update this task
    const allowed = await canUpdateTask(session.sub, task);
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden: Cannot attach files to this task.' }, { status: 403 });
    }

    const contentType = req.headers.get('content-type') || '';

    // Case A: Multipart form upload directly to task
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const validated = validateUploadBuffer(buffer, 'attachment', file.type);
      const storageKey = generateStorageKey({
        category: 'attachment',
        userId: session.sub,
        workspaceId: task.workspaceId ? String(task.workspaceId) : undefined,
        taskId: id,
        ext: validated.ext,
      });

      await saveFileToStorage(storageKey, validated.buffer);
      const signedUrl = signDownloadUrl(storageKey, 7 * 24 * 3600);

      const attachment = await addTaskAttachment(
        id,
        {
          name: file.name || `attachment.${validated.ext}`,
          size: validated.size,
          mimeType: validated.mime,
          key: storageKey,
          url: signedUrl,
        },
        session.sub
      );

      return NextResponse.json({ data: attachment }, { status: 201 });
    }

    // Case B: JSON metadata for already uploaded file
    const body = await req.json();
    if (!body.name || !body.key || !body.url) {
      return NextResponse.json({ error: 'Missing attachment parameters (name, key, url).' }, { status: 400 });
    }

    const attachment = await addTaskAttachment(
      id,
      {
        name: String(body.name),
        size: Number(body.size) || 0,
        mimeType: String(body.mimeType || 'application/octet-stream'),
        key: String(body.key),
        url: String(body.url),
      },
      session.sub
    );

    return NextResponse.json({ data: attachment }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to attach file.' }, { status: 400 });
  }
}
