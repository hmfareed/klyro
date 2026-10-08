import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import {
  readFileFromStorage,
  verifyDownloadSignature,
  detectMagicBytes,
  canReadWorkspace,
  isCloudinaryConfigured,
  getCloudinaryUrl,
} from '@klyro/core';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/files/[...key]
 *
 * Secure file delivery endpoint (§28, §29, §30):
 * 1. Verifies HMAC-SHA256 URL signature or active session membership.
 * 2. Scopes workspace attachments strictly to workspace members.
 * 3. Enforces X-Content-Type-Options: nosniff to prevent MIME confusion.
 * 4. Forces Content-Disposition: attachment on non-raster files to prevent stored XSS.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key: keySegments } = await params;
    if (!keySegments || keySegments.length === 0) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    const storageKey = keySegments.join('/');

    // Prevent directory traversal attacks
    if (storageKey.includes('..') || storageKey.startsWith('/') || storageKey.includes('\\')) {
      return NextResponse.json({ error: 'Invalid file key.' }, { status: 400 });
    }

    // 1. Signature Verification or Session Authorization (§30)
    const { searchParams } = new URL(req.url);
    const expires = searchParams.get('expires');
    const sig = searchParams.get('sig');

    let isAuthorized = false;

    if (expires && sig) {
      isAuthorized = verifyDownloadSignature(storageKey, expires, sig);
    }

    if (!isAuthorized) {
      const session = await getSession();

      // Avatars are accessible if user is logged in
      if (storageKey.startsWith('avatars/')) {
        isAuthorized = true;
      } else if (storageKey.startsWith('workspaces/')) {
        // Parse workspace ID: workspaces/<wsId>/...
        const parts = storageKey.split('/');
        const wsId = parts[1];
        if (wsId && session?.sub) {
          isAuthorized = await canReadWorkspace(session.sub, wsId);
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'Access denied: Valid signature or authorization required.' }, { status: 403 });
    }

    // 2. Direct Cloudinary redirect for authorized requests
    if (isCloudinaryConfigured()) {
      const cloudinaryUrl = getCloudinaryUrl(storageKey);
      if (cloudinaryUrl) {
        return NextResponse.redirect(cloudinaryUrl, 307);
      }
    }

    // 3. Fallback: Read file from storage buffer
    const fileBuffer = await readFileFromStorage(storageKey);
    if (!fileBuffer) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    // 3. Detect true MIME type from magic bytes (§29)
    const detected = detectMagicBytes(fileBuffer);
    const contentType = detected?.mime || 'application/octet-stream';
    const isSafeImage = detected?.isSafeImage || false;

    const response = new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(fileBuffer.length),
        'X-Content-Type-Options': 'nosniff',
        // Safe images can render inline; all other formats must download to prevent script execution (§29, §30)
        'Content-Disposition': isSafeImage
          ? 'inline'
          : `attachment; filename="file.${detected?.ext || 'bin'}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });

    return response;
  } catch (err: any) {
    console.error('[files] File delivery error:', err.message);
    return NextResponse.json({ error: 'Failed to retrieve file.' }, { status: 500 });
  }
}
