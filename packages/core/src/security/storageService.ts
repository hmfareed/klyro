import * as crypto from 'node:crypto';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';

// ─── Magic Byte Definitions (§29, §30) ───────────────────────────────────────

export type AllowedUploadCategory = 'avatar' | 'attachment';

interface DetectedFileType {
  mime: string;
  ext: string;
  isSafeImage: boolean;
}

/**
 * Sniffs the real MIME type from file header magic bytes.
 * Never trusts client-declared extensions or Content-Type headers (§29).
 */
export function detectMagicBytes(buffer: Buffer): DetectedFileType | null {
  if (!buffer || buffer.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png', isSafeImage: true };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg', isSafeImage: true };
  }

  // GIF: 47 49 46 38 (GIF87a or GIF89a)
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return { mime: 'image/gif', ext: 'gif', isSafeImage: true };
  }

  // WEBP: RIFF .... WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp', isSafeImage: true };
  }

  // PDF: %PDF (25 50 44 46)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return { mime: 'application/pdf', ext: 'pdf', isSafeImage: false };
  }

  return null;
}

// ─── Upload Validation (§29, §30) ────────────────────────────────────────────

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024; // 25 MB

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'ps1', 'msi', 'vbs', 'scr', 'pif',
  'html', 'htm', 'xhtml', 'svg', 'xml', 'js', 'mjs', 'cjs', 'ts', 'php', 'py', 'rb'
]);

export interface ValidatedUpload {
  buffer: Buffer;
  mime: string;
  ext: string;
  isSafeImage: boolean;
  size: number;
}

export function validateUploadBuffer(
  buffer: Buffer,
  category: AllowedUploadCategory,
  clientDeclaredMime?: string
): ValidatedUpload {
  const size = buffer.length;

  // 1. Size Limit Check
  const maxSize = category === 'avatar' ? MAX_AVATAR_SIZE : MAX_ATTACHMENT_SIZE;
  if (size > maxSize) {
    throw new Error(`File size (${Math.round(size / 1024 / 1024)}MB) exceeds maximum limit of ${maxSize / 1024 / 1024}MB.`);
  }

  if (size === 0) {
    throw new Error('Empty file upload is not permitted.');
  }

  // 2. Magic Byte Check
  const detected = detectMagicBytes(buffer);
  if (!detected) {
    throw new Error('Unsupported or unrecognized file format. Only verified PNG, JPEG, WEBP, and PDF files are permitted.');
  }

  // 3. Category Constraints
  if (category === 'avatar' && !detected.isSafeImage) {
    throw new Error('Avatars must be a valid PNG, JPEG, or WEBP image.');
  }

  // 4. Block SVG and Dangerous Types (§29: SVG can carry stored XSS)
  if (DANGEROUS_EXTENSIONS.has(detected.ext)) {
    throw new Error(`File extension .${detected.ext} is not allowed for security reasons.`);
  }

  return {
    buffer,
    mime: detected.mime,
    ext: detected.ext,
    isSafeImage: detected.isSafeImage,
    size,
  };
}

// ─── Storage Key Scoping & Generation (§30) ───────────────────────────────────

export function generateStorageKey(options: {
  category: AllowedUploadCategory;
  userId: string;
  workspaceId?: string;
  taskId?: string;
  ext: string;
}): string {
  const random = crypto.randomBytes(16).toString('hex');

  if (options.category === 'avatar') {
    return `avatars/${options.userId}/${random}.${options.ext}`;
  }

  const ws = options.workspaceId || 'common';
  if (options.taskId) {
    return `workspaces/${ws}/tasks/${options.taskId}/${random}.${options.ext}`;
  }

  return `workspaces/${ws}/attachments/${random}.${options.ext}`;
}

// ─── Signed URL Generation & Verification (§30) ───────────────────────────────

function getStorageSecret(): string {
  return process.env.ENCRYPTION_KEY || process.env.AUTH_SECRET || 'klyro_storage_secret_key_32_bytes_min';
}

/**
 * Mints an HMAC-SHA256 signed download URL with an expiration timestamp.
 */
export function signDownloadUrl(storageKey: string, expiresInSeconds = 3600): string {
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const secret = getStorageSecret();
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${storageKey}:${expires}`)
    .digest('hex');

  return `/api/v1/files/${storageKey}?expires=${expires}&sig=${signature}`;
}

/**
 * Verifies the validity and expiration of a signed download URL.
 */
export function verifyDownloadSignature(storageKey: string, expiresStr: string, sig: string): boolean {
  const expires = parseInt(expiresStr, 10);
  if (isNaN(expires)) return false;

  // Check expiration
  if (Math.floor(Date.now() / 1000) > expires) return false;

  const secret = getStorageSecret();
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${storageKey}:${expires}`)
    .digest('hex');

  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

// ─── Storage Driver (Cloudinary + Local Filesystem Fallback) ────────────────

import { v2 as cloudinary } from 'cloudinary';

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_URL ||
    (process.env.CLOUDINARY_CLOUD_NAME &&
     process.env.CLOUDINARY_API_KEY &&
     process.env.CLOUDINARY_API_SECRET)
  );
}

let cloudinaryInitialized = false;
function initCloudinary(): void {
  if (cloudinaryInitialized) return;
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config({
      cloudinary_url: process.env.CLOUDINARY_URL,
      secure: true,
    });
    cloudinaryInitialized = true;
  } else if (process.env.CLOUDINARY_CLOUD_NAME) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    cloudinaryInitialized = true;
  }
}

export function getCloudinaryPublicId(storageKey: string): string {
  const clean = storageKey.replace(/^[/\\]+/, '').replace(/\.[^.]+$/, '');
  return `klyro/${clean}`;
}

export function getCloudinaryUrl(storageKey: string): string | null {
  if (!isCloudinaryConfigured()) return null;
  initCloudinary();
  const publicId = getCloudinaryPublicId(storageKey);
  const isRaw = storageKey.endsWith('.pdf');
  const ext = storageKey.split('.').pop() || '';
  return cloudinary.url(publicId, {
    resource_type: isRaw ? 'raw' : 'image',
    format: ext || undefined,
    secure: true,
  });
}

const STORAGE_ROOT = path.join(process.cwd(), '.klyro-storage');

export async function saveFileToStorage(storageKey: string, buffer: Buffer): Promise<string> {
  if (isCloudinaryConfigured()) {
    initCloudinary();
    const publicId = getCloudinaryPublicId(storageKey);
    const isRaw = storageKey.endsWith('.pdf');
    const ext = storageKey.split('.').pop() || '';

    const uploadedUrl = await new Promise<string>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: isRaw ? 'raw' : 'image',
          format: ext || undefined,
          overwrite: true,
          use_filename: false,
          unique_filename: false,
        },
        (error, result) => {
          if (error) {
            console.error('[storageService] Cloudinary upload error:', error);
            reject(error);
          } else {
            resolve(result?.secure_url || result?.url || '');
          }
        }
      );
      uploadStream.end(buffer);
    });

    // Best-effort write to local disk cache
    try {
      const fullPath = path.join(STORAGE_ROOT, storageKey);
      const resolved = path.resolve(fullPath);
      if (resolved.startsWith(path.resolve(STORAGE_ROOT))) {
        await fs.mkdir(path.dirname(resolved), { recursive: true });
        await fs.writeFile(resolved, buffer);
      }
    } catch {
      // Non-fatal if local disk is read-only
    }

    return uploadedUrl || storageKey;
  }

  // Fallback to local disk
  const fullPath = path.join(STORAGE_ROOT, storageKey);
  const resolved = path.resolve(fullPath);
  if (!resolved.startsWith(path.resolve(STORAGE_ROOT))) {
    throw new Error('Security error: Path traversal detected in storage key.');
  }

  await fs.mkdir(path.dirname(resolved), { recursive: true });
  await fs.writeFile(resolved, buffer);
  return resolved;
}

export async function readFileFromStorage(storageKey: string): Promise<Buffer | null> {
  // 1. Try local disk cache
  const fullPath = path.join(STORAGE_ROOT, storageKey);
  const resolved = path.resolve(fullPath);
  if (resolved.startsWith(path.resolve(STORAGE_ROOT))) {
    try {
      const buf = await fs.readFile(resolved);
      if (buf && buf.length > 0) return buf;
    } catch {
      // Continue to cloud storage
    }
  }

  // 2. Try Cloudinary if configured
  if (isCloudinaryConfigured()) {
    try {
      const url = getCloudinaryUrl(storageKey);
      if (url) {
        const res = await fetch(url);
        if (res.ok) {
          const arrayBuffer = await res.arrayBuffer();
          const buf = Buffer.from(arrayBuffer);
          try {
            if (resolved.startsWith(path.resolve(STORAGE_ROOT))) {
              await fs.mkdir(path.dirname(resolved), { recursive: true });
              await fs.writeFile(resolved, buf);
            }
          } catch {
            // Non-fatal
          }
          return buf;
        }
      }
    } catch (err: any) {
      console.error('[storageService] Failed to read from Cloudinary:', err.message);
    }
  }

  return null;
}
