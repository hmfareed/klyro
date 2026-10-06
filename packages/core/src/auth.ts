import bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { SessionUser, User } from '@klyro/types';

import fs from 'node:fs';
import path from 'node:path';

// ─── Environment validation ──────────────────────────────────────────────────
// Automatically look for root .env if not loaded into process.env
let _rawSecret = process.env.AUTH_SECRET;
if (!_rawSecret || _rawSecret.length < 32) {
  try {
    let curr = process.cwd();
    for (let i = 0; i < 5; i++) {
      const candidate = path.join(curr, '.env');
      if (fs.existsSync(candidate) && typeof (process as any).loadEnvFile === 'function') {
        (process as any).loadEnvFile(candidate);
        _rawSecret = process.env.AUTH_SECRET;
        if (_rawSecret && _rawSecret.length >= 32) break;
      }
      const parent = path.dirname(curr);
      if (parent === curr) break;
      curr = parent;
    }
  } catch {
    // Ignore environment file loading errors
  }
}

if (!_rawSecret || _rawSecret.length < 32) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      '[klyro/core] AUTH_SECRET is required and must be at least 32 characters. ' +
      'Set it in your environment before starting the application.'
    );
  } else {
    console.warn(
      '[klyro/core] ⚠️  AUTH_SECRET is missing or under 32 characters.\n' +
      '  Using a local development-only placeholder — this placeholder has ZERO security value.\n' +
      '  Generate a real secret: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"\n' +
      '  Set AUTH_SECRET in your .env file before deploying to staging or production.'
    );
    // This value is intentionally meaningless and recognisable as a dev placeholder.
    // It MUST NOT be used in any environment beyond local development.
    _rawSecret = '__DEV_ONLY_PLACEHOLDER__NOT_A_SECRET__REPLACE_BEFORE_DEPLOY__00000000';
  }
}
const secretKey = new TextEncoder().encode(_rawSecret);

export const SESSION_COOKIE_NAME = 'klyro_session';

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  // Always require Secure in non-development environments
  secure: process.env.NODE_ENV !== 'development',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
};

/**
 * Hashes a plaintext password using bcrypt with cost factor 12.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  return bcrypt.compare(password, hash);
}

/**
 * Generates a cryptographically secure random token (hex string).
 */
export function generateCryptoToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

/**
 * Creates a deterministic SHA-256 hash of a token.
 * Tokens (password reset, email verification, invites) should never be stored raw at rest.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface SessionTokenPayload {
  sub: string; // userId
  email: string;
  username: string;
  name: string;
  avatarUrl?: string;
  accountType?: 'personal' | 'team';
  platformRole: 'user' | 'moderator' | 'admin' | 'super_admin';
  status: 'active' | 'suspended' | 'banned' | 'deleted';
  onboardingCompleted: boolean;
  workspaceId?: string;
  workspaceRole?: 'owner' | 'admin' | 'member' | 'guest';
  /** Session id — one row per login in the session registry (§48). */
  jti?: string;
  /** Bumped on password change / sign-out-others; stale tokens die (§48). */
  tokenVersion?: number;
}

/**
 * Signs a JWT session token for authenticated user cookies.
 */
export async function signSessionJWT(payload: SessionTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey);
}

/**
 * Verifies a JWT session token and returns the decoded payload.
 */
export async function verifySessionJWT(token: string): Promise<SessionTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as SessionTokenPayload;
  } catch {
    return null;
  }
}

/**
 * Strips sensitive fields (hashes, secrets) from user objects before returning to clients.
 */
export function sanitizeUser(user: any): Partial<User> & { id: string } {
  const doc = user.toObject ? user.toObject() : user;
  const {
    _id,
    passwordHash,
    passwordResetTokenHash,
    passwordResetExpiresAt,
    emailVerificationTokenHash,
    emailVerificationExpiresAt,
    twoFactor,
    __v,
    ...rest
  } = doc;

  // Never leak payment provider identifiers to clients.
  if ((rest as any).subscription) {
    const { stripeCustomerId, stripeSubscriptionId, ...pub } = (rest as any).subscription;
    (rest as any).subscription = { plan: 'free', status: 'active', ...pub };
  }

  return {
    id: _id ? _id.toString() : doc.id,
    ...rest,
  };
}
