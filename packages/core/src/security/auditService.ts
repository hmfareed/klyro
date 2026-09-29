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
  organizationId?: string | null;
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
        organizationId: input.organizationId && mongoose.Types.ObjectId.isValid(input.organizationId) ? new mongoose.Types.ObjectId(input.organizationId) : null,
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
      organizationId: input.organizationId || null,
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

// ─── SOC 2 Compliance Audit Query & Export (§SOC2) ───────────────────────────

export interface AuditLogQueryFilters {
  organizationId?: string;
  workspaceId?: string;
  userId?: string;
  event?: string;
  status?: 'success' | 'failure';
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogQueryResult {
  logs: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function queryAuditLogs(filters: AuditLogQueryFilters): Promise<AuditLogQueryResult> {
  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(100, Math.max(1, filters.limit || 50));
  const skip = (page - 1) * limit;

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const query: any = {};

    if (filters.organizationId && mongoose.Types.ObjectId.isValid(filters.organizationId)) {
      query.organizationId = new mongoose.Types.ObjectId(filters.organizationId);
    }
    if (filters.workspaceId && mongoose.Types.ObjectId.isValid(filters.workspaceId)) {
      query.workspaceId = new mongoose.Types.ObjectId(filters.workspaceId);
    }
    if (filters.userId && mongoose.Types.ObjectId.isValid(filters.userId)) {
      query.userId = new mongoose.Types.ObjectId(filters.userId);
    }
    if (filters.event) {
      query.event = filters.event;
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.startDate || filters.endDate) {
      query.createdAt = {};
      if (filters.startDate) query.createdAt.$gte = new Date(filters.startDate);
      if (filters.endDate) query.createdAt.$lte = new Date(filters.endDate);
    }
    if (filters.search) {
      const searchRegex = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { 'target.name': searchRegex },
        { 'actor.emailMasked': searchRegex },
        { event: searchRegex },
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs: logs.map(toJSON),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // devStore in-memory search
  let allLogs = Array.from(devStore.auditLogs.values());

  if (filters.organizationId) {
    allLogs = allLogs.filter((l) => l.organizationId === filters.organizationId);
  }
  if (filters.workspaceId) {
    allLogs = allLogs.filter((l) => l.workspaceId === filters.workspaceId);
  }
  if (filters.userId) {
    allLogs = allLogs.filter((l) => l.userId === filters.userId);
  }
  if (filters.event) {
    allLogs = allLogs.filter((l) => l.event === filters.event);
  }
  if (filters.status) {
    allLogs = allLogs.filter((l) => l.status === filters.status);
  }
  if (filters.startDate) {
    const s = new Date(filters.startDate).getTime();
    allLogs = allLogs.filter((l) => new Date(l.createdAt).getTime() >= s);
  }
  if (filters.endDate) {
    const e = new Date(filters.endDate).getTime();
    allLogs = allLogs.filter((l) => new Date(l.createdAt).getTime() <= e);
  }
  if (filters.search) {
    const s = filters.search.toLowerCase();
    allLogs = allLogs.filter(
      (l) =>
        (l.event && l.event.toLowerCase().includes(s)) ||
        (l.target?.name && l.target.name.toLowerCase().includes(s)) ||
        (l.actor?.emailMasked && l.actor.emailMasked.toLowerCase().includes(s))
    );
  }

  allLogs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const total = allLogs.length;
  const paged = allLogs.slice(skip, skip + limit);

  return {
    logs: paged.map(toJSON),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

function escapeCsvField(val: any): string {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportAuditLogs(
  filters: AuditLogQueryFilters,
  format: 'csv' | 'json' = 'csv'
): Promise<{ data: string; contentType: string; filename: string }> {
  // Query all matching logs up to 10,000 records
  const result = await queryAuditLogs({ ...filters, page: 1, limit: 10000 });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  if (format === 'json') {
    return {
      data: JSON.stringify(result.logs, null, 2),
      contentType: 'application/json',
      filename: `klyro-audit-log-${timestamp}.json`,
    };
  }

  // Generate CSV
  const headers = [
    'ID',
    'Timestamp',
    'Event',
    'Status',
    'Actor_User_ID',
    'Actor_Email',
    'Actor_IP',
    'Actor_UserAgent',
    'Target_Type',
    'Target_ID',
    'Target_Name',
    'Metadata',
  ];

  const rows = [headers.join(',')];

  for (const l of result.logs) {
    const row = [
      escapeCsvField(l.id || l._id),
      escapeCsvField(l.createdAt),
      escapeCsvField(l.event),
      escapeCsvField(l.status),
      escapeCsvField(l.actor?.userId || l.userId),
      escapeCsvField(l.actor?.emailMasked),
      escapeCsvField(l.actor?.ipMasked),
      escapeCsvField(l.actor?.userAgent),
      escapeCsvField(l.target?.type),
      escapeCsvField(l.target?.id),
      escapeCsvField(l.target?.name),
      escapeCsvField(l.metadata),
    ];
    rows.push(row.join(','));
  }

  return {
    data: rows.join('\r\n'),
    contentType: 'text/csv; charset=utf-8',
    filename: `klyro-audit-log-${timestamp}.csv`,
  };
}

