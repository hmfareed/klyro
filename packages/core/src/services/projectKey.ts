import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB, Invitation, Project, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

// Project key primitives. Every project owns ONE permanent primary key:
//   KLY-<OWNER>-PROJ-<15 mixed letters/digits>
// e.g. KLY-FAREED-PROJ-9X4K7Q2M8P3A6B5
// It is auto-generated at project creation, guaranteed unique, stored as a
// hash only, and doubles as the permanent join key (role: contributor).
// Additional temporary keys (custom role/expiry/uses) are share links.

export const TOKEN_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PROJECT_KEY_RANDOM_LEN = 15;
export const OWNER_SEGMENT_MAX = 20;
const NEVER_EXPIRES_YEARS = 100;

export function randomSuffix(len: number): string {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return out;
}

export function sanitizeOwnerSegment(name: string | undefined | null): string {
  const clean = (name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, OWNER_SEGMENT_MAX);
  return clean || 'KLY';
}

export function generateProjectKey(ownerUsername?: string): string {
  return `KLY-${sanitizeOwnerSegment(ownerUsername)}-PROJ-${randomSuffix(PROJECT_KEY_RANDOM_LEN)}`;
}

export function hashProjectKey(raw: string): string {
  return crypto.createHash('sha256').update(raw.toUpperCase().trim()).digest('hex');
}

export function projectKeyExpiryFar(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() + NEVER_EXPIRES_YEARS);
  return d;
}

export function isJoinProjectKey(key: string): boolean {
  const k = key.toUpperCase().trim();
  // Current: KLY-<OWNER>-PROJ-<RAND>; legacy short keys (KLY-PROJ-<RAND>) still work.
  return /^KLY-(?:[A-Z0-9]{1,20}-)?PROJ-[A-Z0-9]{4,}$/.test(k);
}

export async function isProjectTokenHashTaken(tokenHash: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const existing = await Invitation.findOne({ tokenHash }).select('_id').lean();
    return !!existing;
  }
  if (devStore.invitations.has(`hash:${tokenHash}`)) return true;
  for (const l of devStore.invitations.values()) {
    if (l.tokenHash === tokenHash) return true;
  }
  return false;
}

// Generate a key whose hash collides with nothing stored. With ~31^15
// combinations the loop is a backstop; the unique index is the guarantee.
export async function generateUniqueProjectKey(ownerSegment: string): Promise<{ rawKey: string; tokenHash: string }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const rawKey = `KLY-${ownerSegment}-PROJ-${randomSuffix(PROJECT_KEY_RANDOM_LEN)}`;
    const tokenHash = hashProjectKey(rawKey);
    if (!(await isProjectTokenHashTaken(tokenHash))) return { rawKey, tokenHash };
    if (attempt === 4) throw new Error('Could not generate a unique project key. Try again.');
  }
  throw new Error('Could not generate a unique project key. Try again.');
}

// Namespace for a key: the project owner's username. Falls back to the
// given user, then 'KLY'.
export async function resolveOwnerSegment(projectId: string, fallbackUserId: string): Promise<string> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    try {
      await connectDB();
      const project: any = await Project.findById(projectId).select('ownerId').lean();
      const ownerId = project?.ownerId?.toString?.();
      const user: any = ownerId ? await User.findById(ownerId).select('username').lean() : null;
      if (user?.username) return sanitizeOwnerSegment(user.username);
      const creator: any = await User.findById(fallbackUserId).select('username').lean();
      if (creator?.username) return sanitizeOwnerSegment(creator.username);
    } catch {
      // fall through to devStore
    }
  }
  const p = devStore.projects.get(projectId);
  const u = (p?.ownerId && devStore.users.get(p.ownerId)) || devStore.users.get(fallbackUserId);
  return sanitizeOwnerSegment(u?.username);
}

export async function resolveUsername(userId: string): Promise<string> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    try {
      await connectDB();
      const user: any = await User.findById(userId).select('username').lean();
      if (user?.username) return sanitizeOwnerSegment(user.username);
    } catch {
      // fall through
    }
  }
  return sanitizeOwnerSegment(devStore.users.get(userId)?.username);
}

function stripHash(link: any) {
  const { tokenHash, ...rest } = link;
  return toJSON(rest);
}

// Mint the permanent primary key for a project (creation time, or lazily
// for older projects). Never expires, unlimited uses, contributor role.
export async function createPrimaryProjectLink(
  projectId: string,
  workspaceId: string,
  ownerId: string,
  ownerUsername: string,
  session?: any
) {
  const { rawKey, tokenHash } = await generateUniqueProjectKey(sanitizeOwnerSegment(ownerUsername));
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const link = await Invitation.create(
      [
        {
          scope: 'project',
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          projectId: new mongoose.Types.ObjectId(projectId),
          role: 'contributor',
          tokenHash,
          kind: 'link',
          isPrimary: true,
          maxUses: 0,
          usedCount: 0,
          expiresAt: projectKeyExpiryFar(),
          status: 'pending',
          invitedBy: new mongoose.Types.ObjectId(ownerId),
        },
      ],
      session ? { session } : undefined
    );
    const created: any = Array.isArray(link) ? link[0] : link;
    const json: any = stripHash(created.toObject ? created.toObject() : created);
    return { ...json, key: rawKey, inviteUrl: `/join/project/${rawKey}` };
  }

  const id = `pinv-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
  const link = {
    _id: id,
    id,
    scope: 'project',
    workspaceId,
    projectId,
    role: 'contributor',
    tokenHash,
    kind: 'link',
    isPrimary: true,
    maxUses: 0,
    usedCount: 0,
    expiresAt: projectKeyExpiryFar(),
    status: 'pending',
    invitedBy: ownerId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.invitations.set(id, link);
  devStore.invitations.set(`hash:${tokenHash}`, link);
  return { ...stripHash(link), key: rawKey, inviteUrl: `/join/project/${rawKey}` };
}

// Rotate the permanent key: old primary dies, members keep access.
export async function regeneratePrimaryProjectKey(projectId: string, workspaceId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Invitation.updateMany(
      { scope: 'project', projectId: new mongoose.Types.ObjectId(projectId), kind: 'link', isPrimary: true, status: 'pending' },
      { $set: { status: 'revoked' } }
    );
  } else {
    for (const l of devStore.invitations.values()) {
      if (l.scope === 'project' && l.projectId === projectId && l.kind === 'link' && l.isPrimary && l.status === 'pending') {
        l.status = 'revoked';
        l.updatedAt = new Date();
      }
    }
  }
  const ownerSegment = await resolveOwnerSegment(projectId, userId);
  return createPrimaryProjectLink(projectId, workspaceId, userId, ownerSegment);
}

export async function getPrimaryProjectLink(projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const link: any = await Invitation.findOne({
      scope: 'project',
      projectId: new mongoose.Types.ObjectId(projectId),
      kind: 'link',
      isPrimary: true,
      status: 'pending',
    }).lean();
    return link ? stripHash(link) : null;
  }
  for (const l of devStore.invitations.values()) {
    if (l.scope === 'project' && l.projectId === projectId && l.kind === 'link' && l.isPrimary && l.status === 'pending') {
      return stripHash(l);
    }
  }
  return null;
}
