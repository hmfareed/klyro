import * as crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB, ApiKey, OrganizationMember } from '@klyro/db';
import type { ApiKeyScope, CreateApiKeyInput, ApiKeyResponse, ApiKeyCreatedResponse } from '@klyro/types';

// ─── Key generation ───────────────────────────────────────────────────────────

/**
 * Generates a new raw API key.
 *
 * Format:  kly_live_<48 hex chars>
 * Entropy: 24 bytes = 192 bits — far exceeds NIST SP 800-132 minimum.
 *
 * The "kly_live_" prefix:
 *  • Makes keys instantly identifiable in logs, code reviews, and secret scanners
 *  • Allows GitHub / truffleHog secret scanning to flag accidental commits
 *  • Distinguishes live keys from test keys (future: kly_test_)
 */
function generateRawApiKey(): string {
  return `kly_live_${crypto.randomBytes(24).toString('hex')}`;
}

/** SHA-256 hash of a raw API key — stored in DB, never the raw key. */
function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

/** First 16 chars of the raw key — displayed in the UI as a fingerprint. Safe to store. */
function extractPrefix(rawKey: string): string {
  // e.g. "kly_live_a3f8c2d1ef56" → "kly_live_a3f8c2d1"
  return rawKey.slice(0, 18);
}

// ─── Serialiser ───────────────────────────────────────────────────────────────

function toSafeKeyResponse(doc: any): ApiKeyResponse {
  return {
    id:             doc._id?.toString() ?? doc.id,
    organizationId: doc.organizationId?.toString(),
    name:           doc.name,
    prefix:         doc.prefix,
    scopes:         doc.scopes ?? [],
    expiresAt:      doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    lastUsedAt:     doc.lastUsedAt ? new Date(doc.lastUsedAt).toISOString() : null,
    revokedAt:      doc.revokedAt ? new Date(doc.revokedAt).toISOString() : null,
    createdAt:      new Date(doc.createdAt).toISOString(),
    createdBy:      doc.createdBy?.toString(),
  };
}

// ─── Authorization helper ─────────────────────────────────────────────────────

/** Asserts that userId is an owner or admin of the org. Throws if not. */
async function assertOrgAdminOrOwner(userId: string, organizationId: string): Promise<void> {
  await connectDB();
  const membership = await OrganizationMember.findOne({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    userId:         new mongoose.Types.ObjectId(userId),
    status:         'active',
    role:           { $in: ['owner', 'admin'] },
  })
    .select('_id role')
    .lean();

  if (!membership) {
    throw new Error('Forbidden: only organization owners and admins can manage API keys.');
  }
}

// ─── CRUD operations ──────────────────────────────────────────────────────────

/**
 * Creates a new API key for an organization.
 *
 * Security guarantees:
 *  - Raw key returned ONCE in response and NEVER stored.
 *  - Only the SHA-256 hash is persisted in MongoDB.
 *  - Caller must be org owner or admin.
 *  - Max 20 active keys per organization to prevent key sprawl.
 */
export async function createApiKey(
  userId: string,
  organizationId: string,
  input: CreateApiKeyInput
): Promise<ApiKeyCreatedResponse> {
  await connectDB();
  await assertOrgAdminOrOwner(userId, organizationId);

  // Enforce a cap on active keys to prevent sprawl
  const activeCount = await ApiKey.countDocuments({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    revokedAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  });

  if (activeCount >= 20) {
    throw new Error(
      'Maximum of 20 active API keys per organization. Revoke unused keys before creating new ones.'
    );
  }

  const rawKey = generateRawApiKey();
  const keyHash = hashApiKey(rawKey);
  const prefix = extractPrefix(rawKey);

  const doc = await ApiKey.create({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    createdBy:      new mongoose.Types.ObjectId(userId),
    name:           input.name.trim(),
    prefix,
    keyHash,
    scopes:         input.scopes,
    expiresAt:      input.expiresAt ? new Date(input.expiresAt) : null,
    lastUsedAt:     null,
    revokedAt:      null,
  });

  return {
    ...toSafeKeyResponse(doc),
    rawKey, // Returned ONCE — never accessible again
  };
}

/**
 * Lists all API keys for an organization (active + revoked).
 * Never returns keyHash.
 */
export async function listApiKeys(
  userId: string,
  organizationId: string
): Promise<ApiKeyResponse[]> {
  await connectDB();
  await assertOrgAdminOrOwner(userId, organizationId);

  const docs = await ApiKey.find({
    organizationId: new mongoose.Types.ObjectId(organizationId),
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return docs.map(toSafeKeyResponse);
}

/**
 * Revokes an API key immediately.
 * Revoked keys are kept in the DB for audit purposes but will fail verification.
 */
export async function revokeApiKey(
  userId: string,
  organizationId: string,
  keyId: string
): Promise<ApiKeyResponse> {
  await connectDB();
  await assertOrgAdminOrOwner(userId, organizationId);

  const doc = await ApiKey.findOneAndUpdate(
    {
      _id:            new mongoose.Types.ObjectId(keyId),
      organizationId: new mongoose.Types.ObjectId(organizationId),
      revokedAt:      null, // Can only revoke an active key
    },
    { $set: { revokedAt: new Date() } },
    { new: true }
  ).lean();

  if (!doc) {
    throw new Error('API key not found or already revoked.');
  }

  return toSafeKeyResponse(doc);
}

/**
 * Returns a single API key's metadata (no hash).
 */
export async function getApiKey(
  userId: string,
  organizationId: string,
  keyId: string
): Promise<ApiKeyResponse> {
  await connectDB();
  await assertOrgAdminOrOwner(userId, organizationId);

  const doc = await ApiKey.findOne({
    _id:            new mongoose.Types.ObjectId(keyId),
    organizationId: new mongoose.Types.ObjectId(organizationId),
  }).lean();

  if (!doc) throw new Error('API key not found.');
  return toSafeKeyResponse(doc);
}

// ─── Key verification (used by public API middleware) ─────────────────────────

export interface VerifiedApiKey {
  keyId:          string;
  organizationId: string;
  createdBy:      string;
  scopes:         ApiKeyScope[];
}

/**
 * Verifies a raw API key presented in an Authorization header.
 *
 * Security:
 *  - Hashes the presented key and does a DB lookup by hash (not by raw key).
 *  - Checks revocation and expiry.
 *  - Updates lastUsedAt asynchronously (fire-and-forget) to avoid adding latency.
 *  - Returns null if invalid (caller must return 401 — never reveal WHY it failed).
 */
export async function verifyApiKey(rawKey: string): Promise<VerifiedApiKey | null> {
  if (!rawKey || !rawKey.startsWith('kly_live_')) return null;

  try {
    await connectDB();
    const keyHash = hashApiKey(rawKey);

    const doc = await ApiKey.findOne({ keyHash })
      .select('organizationId createdBy scopes expiresAt revokedAt')
      .lean();

    if (!doc) return null;

    // Check revocation
    if (doc.revokedAt) return null;

    // Check expiry
    if (doc.expiresAt && new Date(doc.expiresAt) < new Date()) return null;

    // Touch lastUsedAt asynchronously — don't block the request
    void ApiKey.updateOne({ keyHash }, { $set: { lastUsedAt: new Date() } }).catch(() => {
      // Best-effort — never fail a request due to lastUsedAt update failure
    });

    return {
      keyId:          doc._id?.toString(),
      organizationId: doc.organizationId.toString(),
      createdBy:      doc.createdBy.toString(),
      scopes:         doc.scopes as ApiKeyScope[],
    };
  } catch {
    return null;
  }
}

/**
 * Checks if a verified key has a specific scope.
 * Use this in public API route handlers before performing the action.
 */
export function hasScope(ctx: VerifiedApiKey, scope: ApiKeyScope): boolean {
  return ctx.scopes.includes(scope);
}

/**
 * Asserts that a verified key has a required scope.
 * Throws a 403-style error if not, so route handlers can `await assertScope(...)`.
 */
export function assertScope(ctx: VerifiedApiKey, scope: ApiKeyScope): void {
  if (!hasScope(ctx, scope)) {
    throw new Error(`Forbidden: this API key does not have the '${scope}' scope.`);
  }
}
