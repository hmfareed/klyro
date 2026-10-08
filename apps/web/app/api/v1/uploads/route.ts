import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import {
  checkRateLimit,
  validateUploadBuffer,
  generateStorageKey,
  saveFileToStorage,
  signDownloadUrl,
  canReadWorkspace,
  canUpdateTask,
  getTaskById,
  isCloudinaryConfigured,
  getCloudinaryUrl,
} from '@klyro/core';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/uploads
 *
 * Secure upload endpoint (§28, §29, §30):
 * 1. Requires active authenticated session.
 * 2. Rate-limited to prevent storage exhaustion attacks.
 * 3. Enforces authorization on target workspace / task.
 * 4. Verifies magic bytes, size limits, and blocks executable scripts / SVG (XSS vectors).
 * 5. Saves with cryptographically random unguessable key.
 * 6. Returns secure signed download URL.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.upload:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded: Too many uploads.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const category = (formData.get('category') as string) || 'attachment';
    const workspaceId = formData.get('workspaceId') as string | null;
    const taskId = formData.get('taskId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file was provided.' }, { status: 400 });
    }

    // 1. Authorization checks for target resources (§15)
    if (workspaceId) {
      const allowed = await canReadWorkspace(session.sub, workspaceId);
      if (!allowed) {
        return NextResponse.json({ error: 'Access denied to target workspace.' }, { status: 403 });
      }
    }

    if (taskId) {
      const task = await getTaskById(taskId);
      if (!task || !(await canUpdateTask(session.sub, task))) {
        return NextResponse.json({ error: 'Access denied: Cannot attach files to this task.' }, { status: 403 });
      }
    }

    // 2. Read array buffer and validate magic bytes (§29, §30)
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validated = validateUploadBuffer(
      buffer,
      category === 'avatar' ? 'avatar' : 'attachment',
      file.type
    );

    // 3. Generate secure, isolated storage key
    const storageKey = generateStorageKey({
      category: category === 'avatar' ? 'avatar' : 'attachment',
      userId: session.sub,
      workspaceId: workspaceId || undefined,
      taskId: taskId || undefined,
      ext: validated.ext,
    });

    // 4. Save to storage
    const storageResult = await saveFileToStorage(storageKey, validated.buffer);

    // 5. Generate download URL (Direct CDN for avatars if Cloudinary active, signed proxy for workspace files)
    const signedUrl = signDownloadUrl(storageKey, 7 * 24 * 3600); // 7 days valid
    const finalUrl =
      isCloudinaryConfigured() && category === 'avatar' && storageResult.startsWith('http')
        ? storageResult
        : isCloudinaryConfigured() && category === 'avatar'
        ? getCloudinaryUrl(storageKey) || signedUrl
        : signedUrl;

    return NextResponse.json({
      success: true,
      data: {
        key: storageKey,
        url: finalUrl,
        mime: validated.mime,
        size: validated.size,
        isImage: validated.isSafeImage,
      },
    });
  } catch (err: any) {
    console.error('[uploads] Upload processing error:', err.message);
    return NextResponse.json({ error: err.message || 'File upload failed.' }, { status: 400 });
  }
}
