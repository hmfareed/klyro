import mongoose from 'mongoose';
import { connectDB, AuditLog, type AuditEventType } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

// ─── Privacy Redaction Utilities (§59) ───────────────────────────────────────

/**
 * Partially masks an email address for safe logging (§59).
 * Example: `mohammed@klyro.dev` -> `m***d@klyro.dev`
 */
export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return 'unknown';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

/**
 * Partially masks an IP address to preserve privacy (§59).
 * Example: `192.168.1.45` -> `192.168.***.***`
 */
export function maskIp(ip?: string | null): string {
  if (!ip) return 'unknown';
  const cleanIp = ip.split(',')[0].trim();
  if (cleanIp.includes('.')) {
    const parts = cleanIp.split('.');
    return `${parts[0]}.${parts[1] || '***'}.***.***`;
  }
  if (cleanIp.includes(':')) {
    const parts = cleanIp.split(':');
    return `${parts[0]}:${parts[1] || '***'}:****:****`;
  }
  return 'masked';
}

const REDACTED_KEYS = new Set([
  'password', 'newpassword', 'currentpassword', 'confirmpassword',
  'token', 'rawtoken', 'tokenhash', 'secret', 'jwt', 'cookie',
  'refreshtoken', 'accesstoken', 'encryptionkey', 'authsecret',
  'recoverycode', 'recoverycodes', 'code', 'totp', 'creditcard',
]);

/**
 * Recursively redacts sensitive credentials and secrets from metadata (§59).
 */
export function sanitizeAuditMetadata(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeAuditMetadata);

  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (REDACTED_KEYS.has(normalizedKey)) {
      cleaned[key] = '[REDACTED]';
    } else if (typeof value === 'object') {
      cleaned[key] = sanitizeAuditMetadata(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

// ─── Audit Recording Engine (§58) ────────────────────────────────────────────

export interface AuditRecordInput {
  userId?: string | null;
  workspaceId?: string | null;
  event: AuditEventType;
  actor?: {
    userId?: string;
    email?: string;
    ip?: string;
    userAgent?: string;
  };
  target?: {
    type?: string;
    id?: string;
    name?: string;
  };
  metadata?: Record<string, any>;
  status?: 'success' | 'failure';
}

/**
 * Writes an immutable security audit event to the database (§58, §59).
 * Never blocks the caller; handles errors safely.
 */
export async function recordAuditEvent(input: AuditRecordInput): Promise<void> {
  try {
    const mongoOk = await isMongoAvailable();
    const actorData = {
      userId: input.actor?.userId || input.userId || undefined,
      emailMasked: input.actor?.email ? maskEmail(input.actor.email) : undefined,
      ipMasked: input.actor?.ip ? maskIp(input.actor.ip) : undefined,
      userAgent: input.actor?.userAgent ? input.actor.userAgent.slice(0, 200) : undefined,
    };

    const sanitizedMeta = input.metadata ? sanitizeAuditMetadata(input.metadata) : {};

    if (mongoOk) {
      await connectDB();
      await AuditLog.create({
        userId: input.userId && mongoose.Types.ObjectId.isValid(input.userId) ? new mongoose.Types.ObjectId(input.userId) : null,
        workspaceId: input.workspaceId && mongoose.Types.ObjectId.isValid(input.workspaceId) ? new mongoose.Types.ObjectId(input.workspaceId) : null,
        event: input.event,
        actor: actorData,
        target: input.target || undefined,
        metadata: sanitizedMeta,
        status: input.status || 'success',
      });
      return;
    }

    // In-memory fallback for devStore
    const id = new mongoose.Types.ObjectId().toString();
    const logItem = {
      id,
      _id: id,
      userId: input.userId || null,
      workspaceId: input.workspaceId || null,
      event: input.event,
      actor: actorData,
      target: input.target || null,
      metadata: sanitizedMeta,
      status: input.status || 'success',
      createdAt: new Date(),
    };
    devStore.auditLogs.set(id, logItem);
  } catch (err) {
    // Non-blocking best-effort log
    console.error('[audit] Failed to record audit log event:', input.event, err);
  }
}

/**
 * Fetches recent security activity for a user account (§71).
 */
export async function getUserAuditTrail(userId: string, limit = 20): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(userId)) return [];
    const logs = await AuditLog.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return logs.map(toJSON);
  }

  const logs = Array.from(devStore.auditLogs.values())
    .filter((l) => l.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
  return logs.map(toJSON);
}

/**
 * Fetches recent audit events for a workspace (§58).
 */
export async function getWorkspaceAuditTrail(workspaceId: string, limit = 50): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) return [];
    const logs = await AuditLog.find({ workspaceId: new mongoose.Types.ObjectId(workspaceId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return logs.map(toJSON);
  }

  const logs = Array.from(devStore.auditLogs.values())
    .filter((l) => l.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
  return logs.map(toJSON);
}
