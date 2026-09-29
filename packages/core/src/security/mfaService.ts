import * as crypto from 'node:crypto';
import { encrypt, decrypt } from './encryption';
import { hashToken } from '../auth';

// ─── Base32 Encoding / Decoding for TOTP (RFC 4648 / RFC 6238) ───────────────
const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += B32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = B32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

// ─── TOTP Calculation (RFC 6238) ─────────────────────────────────────────────

function generateHOTP(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = (code % 1000000).toString().padStart(6, '0');
  return otp;
}

/**
 * Verifies a 6-digit TOTP code against a base32 secret.
 * Allows a 1-step window (±30 seconds) to account for client clock drift.
 */
export function verifyTOTP(token: string, secret: string): boolean {
  if (!token || !secret || token.length !== 6) return false;

  const epoch = Math.floor(Date.now() / 1000);
  const currentStep = Math.floor(epoch / 30);

  // Check current window, -1 window, and +1 window
  for (let window = -1; window <= 1; window++) {
    const expected = generateHOTP(secret, currentStep + window);
    if (crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
      return true;
    }
  }

  return false;
}

// ─── MFA Registration & Recovery Codes ───────────────────────────────────────

export interface MFASetupResult {
  secret: string; // Plaintext base32 secret shown once to user (for QR code/authenticator app)
  secretEncrypted: string; // AES-256-GCM encrypted for database storage (§69)
  otpauthUri: string; // otpauth:// scheme for QR code generation
  recoveryCodes: string[]; // Plaintext recovery codes to display to the user once
  recoveryCodeHashes: string[]; // SHA-256 hashes of recovery codes for database storage (§69)
}

/**
 * Initiates MFA setup for a user:
 * Generates a 20-byte base32 secret, 8 single-use recovery codes, and returns both
 * plaintext (for immediate user enrollment) and encrypted/hashed forms for storage.
 */
export function generateMFASetup(email: string): MFASetupResult {
  // 160 bits (20 bytes) recommended for TOTP
  const secretBytes = crypto.randomBytes(20);
  const secret = base32Encode(secretBytes);
  const secretEncrypted = encrypt(secret);

  const issuer = 'Klyro';
  const label = encodeURIComponent(`${issuer}:${email}`);
  const otpauthUri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

  // Generate 8 random recovery codes (formatted e.g. "a1b2-c3d4")
  const recoveryCodes: string[] = [];
  const recoveryCodeHashes: string[] = [];

  for (let i = 0; i < 8; i++) {
    const raw = crypto.randomBytes(4).toString('hex');
    const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`.toUpperCase();
    recoveryCodes.push(code);
    recoveryCodeHashes.push(hashToken(code));
  }

  return {
    secret,
    secretEncrypted,
    otpauthUri,
    recoveryCodes,
    recoveryCodeHashes,
  };
}

/**
 * Verifies a TOTP token against the user's encrypted secret stored in the database.
 */
export function verifyEncryptedTOTP(token: string, secretEncrypted: string): boolean {
  try {
    const plainSecret = decrypt(secretEncrypted);
    return verifyTOTP(token, plainSecret);
  } catch {
    return false;
  }
}

/**
 * Verifies and consumes a single-use recovery code.
 * Returns the index of the consumed code if valid, or -1 if invalid.
 */
export function verifyAndConsumeRecoveryCode(
  inputCode: string,
  storedHashes: string[]
): { valid: boolean; remainingHashes: string[] } {
  const normalized = inputCode.trim().toUpperCase();
  const inputHash = hashToken(normalized);

  const index = storedHashes.indexOf(inputHash);
  if (index === -1) {
    return { valid: false, remainingHashes: storedHashes };
  }

  // Consume: return hashes without the used one
  const remainingHashes = storedHashes.filter((_, i) => i !== index);
  return { valid: true, remainingHashes };
}
