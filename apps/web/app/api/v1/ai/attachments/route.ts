export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { ATTACHMENT_MAX_BYTES, checkRateLimit, extractAttachmentText } from '@klyro/core';
import { getSession } from '@/lib/session';

export const runtime = 'nodejs';

/**
 * POST /api/v1/ai/attachments  (multipart/form-data, field "file")
 * Reads an attached file and returns its text so it can be sent with the next chat message.
 * Returns { data: { name, mimeType, size, text, truncated } }.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:ai.attach:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many uploads. Please wait a moment.' }, { status: 429 });
    }

    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file provided' }, { status: 422 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: 'File is empty' }, { status: 422 });
    }
    if (file.size > ATTACHMENT_MAX_BYTES) {
      return NextResponse.json({ error: 'File is too large (max 10 MB)' }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await extractAttachmentText(buffer, file.name || 'file', file.type || '');
    return NextResponse.json({
      data: {
        name: file.name || 'file',
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        text: result.text,
        truncated: result.truncated,
      },
    });
  } catch (err: any) {
    const status = err.message?.includes('not configured') ? 503 : 422;
    return NextResponse.json({ error: err.message || 'Could not read file' }, { status });
  }
}
