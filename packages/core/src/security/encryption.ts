import * as crypto from 'node:crypto';

/**
 * AES-256-GCM Authenticated Application-Level Encryption (§31, §32).
 *
 * Encrypts sensitive fields (PII, OAuth tokens, MFA secrets) before storing them at rest.
 * Uses 12-byte random IVs, 16-byte authentication tags, and version tagging for key rotation (§33).
 *
 * Payload format: `v1:<hex-iv>:<hex-auth-tag>:<hex-ciphertext>`
 */

const KEY_VERSION = 'v1';

function getKey(): Buffer {
  const rawKey = process.env.ENCRYPTION_KEY;
  if (!rawKey) {
    throw new Error(
      '[security/encryption] ENCRYPTION_KEY is required in environment variables. ' +
        'Generate a 32-byte key with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"'
    );
  }

  // Handle base64 encoded 32-byte key or 32-char utf8
  if (rawKey.length === 44 && rawKey.endsWith('=')) {
    return Buffer.from(rawKey, 'base64');
  }

  // Fallback: derive 32 bytes using SHA-256
  return crypto.createHash('sha256').update(rawKey).digest();
}

/**
 * Encrypts a plaintext string using AES-256-GCM.
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) return '';

  const key = getKey();
  const iv = crypto.randomBytes(12); // Standard 96-bit nonce for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
  ciphertext += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return `${KEY_VERSION}:${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext}`;
}

/**
 * Decrypts an encrypted payload using AES-256-GCM and verifies authenticity.
 * Throws if the payload was tampered with, truncated, or encrypted with a different key.
 */
export function decrypt(payload: string): string {
  if (!payload) return '';

  const parts = payload.split(':');
  if (parts.length !== 4) {
    throw new Error('[security/encryption] Invalid ciphertext format.');
  }

  const [version, ivHex, tagHex, ciphertextHex] = parts;

  if (version !== KEY_VERSION) {
    throw new Error(`[security/encryption] Unsupported encryption key version: ${version}`);
  }

  const key = getKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
