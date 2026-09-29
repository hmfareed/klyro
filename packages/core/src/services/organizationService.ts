import mongoose from 'mongoose';
import {
  connectDB,
  Organization,
  OrganizationMember,
  Team,
  User,
  TeamMember,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
  UpdateOrganizationMemberRoleInput,
  TransferOrganizationOwnershipInput,
  OrganizationRole,
} from '@klyro/types';
import { recordAuditEvent } from '../security/auditService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v ?? '');
}
function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}
function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}
function normalizeName(name: string): string {
  return String(name || '').trim().replace(/\s+/g, ' ');
}
function slugify(name: string): string {
  const base = normalizeName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'organization';
}

export const DEFAULT_ORG_SETTINGS = {
  onlyAdminsCreateTeams: false,
  allowMemberJoinRequests: true,
  guestsCanJoinTeams: false,
  allowExternalInvitations: true,
  defaultTeamVisibility: 'workspace' as 'workspace' | 'private',
};

function memberShape(u: any) {
  const j = toJSON(u);
  return {
    id: j.id,
    username: j.username || '',
    name: j.name || 'User',
    avatarUrl: j.avatarUrl || '',
    headline: j.headline || '',
    jobTitle: j.jobTitle || '',
  };
}

export async function getOrganizationMembershipRow(
  organizationId: string,
  userId: string
): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId) || !isOid(userId)) return null;
    const m = await OrganizationMember.findOne({
      organizationId: oid(organizationId),
      userId: oid(userId),
      status: 'active',
    }).lean();
    return m ? toJSON(m) : null;
  }
  for (const m of devStore.organizationMembers.values()) {
    if (toId(m.organizationId) === organizationId && toId(m.userId) === userId && m.status === 'active') {
      return m;
    }
  }
  const org = devStore.organizations.get(organizationId);
  if (org && toId(org.createdBy) === userId) {
    return { organizationId, userId, role: 'owner', status: 'active' };
  }
  return null;
}

// Re-exported from authorization.ts, which is the single owner of this
// predicate so the team and organization paths cannot drift apart.
import { getOrganizationMembership } from '../security/authorization';
export { getOrganizationMembership };

/** Raw loader. Soft-deleted organizations are invisible to every read path. */
export async function loadOrganization(organizationId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return null;
    const org = await Organization.findOne({ _id: oid(organizationId), deletedAt: null }).lean();
    return org ? toJSON(org) : null;
  }
  const o = devStore.organizations.get(organizationId);
  if (!o || o.deletedAt) return null;
  return o;
}

async function assertSlugAvailable(slug: string, excludeId?: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const clash = await Organization.findOne({
      slug,
      ...(excludeId ? { _id: { $ne: oid(excludeId) } } : {}),
    })
      .select('_id name')
      .lean();
    if (clash) throw new Error(`The URL "${slug}" is already taken.`);
    return;
  }
  for (const o of devStore.organizations.values()) {
    if (o.deletedAt) continue;
    if (excludeId && toId(o._id || o.id) === excludeId) continue;
    if (String(o.slug || '') === slug) throw new Error(`The URL "${slug}" is already taken.`);
  }
}

async function buildUniqueSlug(name: string, excludeId?: string): Promise<string> {
  const base = slugify(name);
  const taken = new Set<string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await Organization.find({
      ...(excludeId ? { _id: { $ne: oid(excludeId) } } : {}),
    })
      .select('slug')
      .lean();
    for (const r of rows as any[]) taken.add(r.slug);
  } else {
    for (const o of devStore.organizations.values()) {
      if (o.deletedAt) continue;
      if (excludeId && toId(o._id || o.id) === excludeId) continue;
      taken.add(String(o.slug || ''));
    }
  }
  if (!taken.has(base)) return base;
  for (let n = 2; n < 500; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

async function adjustCounter(organizationId: string, field: 'members' | 'teams', delta: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return;
    await Organization.updateOne({ _id: oid(organizationId) }, { $inc: { [`counters.${field}`]: delta } });
    await Organization.updateOne(
      { _id: oid(organizationId), [`counters.${field}`]: { $lt: 0 } },
      { $set: { [`counters.${field}`]: 0 } }
    );
    return;
  }
  const o = devStore.organizations.get(organizationId);
  if (!o) return;
  o.counters = o.counters || { members: 0, teams: 0 };
  o.counters[field] = Math.max(0, (o.counters[field] || 0) + delta);
  devStore.organizations.set(organizationId, o);
}

async function shapeOrganization(org: any, myRole: OrganizationRole | null | undefined) {
  const oidv = toId(org._id || org.id);
  return {
    ...toJSON(org),
    id: oidv,
    myRole: myRole ?? null,
    counters: {
      members: org.counters?.members ?? 0,
      teams: await countOrgTeams(oidv),
      projects: org.counters?.projects ?? 0,
    },
  };
}

async function countOrgTeams(organizationId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return 0;
    return await Team.countDocuments({ organizationId: oid(organizationId), deletedAt: null });
  }
  let n = 0;
  for (const t of devStore.teams.values()) {
    if (!t.deletedAt && toId(t.organizationId) === organizationId) n++;
  }
  return n;
}

/** §2/§60 — create an organization. The creator becomes its owner. */
export async function createOrganization(userId: string, input: CreateOrganizationInput) {
  const name = normalizeName(input.name);
  if (name.length < 2) throw new Error('Organization name must be at least 2 characters.');
  const slug = await buildUniqueSlug(name);

  const settings = { ...DEFAULT_ORG_SETTINGS };
  const description = (input.description || '').trim().slice(0, 500);
  const logoUrl = (input.logoUrl || '').trim().slice(0, 500);

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    let org: any;
    try {
      org = await Organization.create({
        name,
        slug,
        description,
        logoUrl,
        createdBy: oid(userId),
        settings,
        counters: { members: 1, teams: 0 },
      });
    } catch (err: any) {
      if (err?.code === 11000) throw new Error(`The URL "${slug}" is already taken.`);
      throw err;
    }
    try {
      await OrganizationMember.create({
        organizationId: org._id,
        userId: oid(userId),
        role: 'owner',
        status: 'active',
        joinedAt: new Date(),
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }
    const orgId = toId(org._id);
    await recordAuditEvent({
      userId,
      event: 'ORGANIZATION_CREATED',
      target: { type: 'organization', id: orgId, name },
    });
    return shapeOrganization(toJSON(org.toObject()), 'owner');
  }

  const id = new mongoose.Types.ObjectId().toString();
  const org = {
    _id: id,
    id,
    name,
    slug,
    description,
    logoUrl,
    createdBy: userId,
    settings,
    counters: { members: 1, teams: 0 },
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.organizations.set(id, org);
  const key = `${id}:${userId}`;
  devStore.organizationMembers.set(key, {
    _id: key,
    id: key,
    organizationId: id,
    userId,
    role: 'owner',
    status: 'active',
    joinedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await recordAuditEvent({
    userId,
    event: 'ORGANIZATION_CREATED',
    target: { type: 'organization', id, name },
  });
  return shapeOrganization(org, 'owner');
}

/** §62 — organizations the viewer belongs to, for the switcher. */
export async function listMyOrganizations(userId: string) {
  const mongoOk = await isMongoAvailable();
  const memberships: any[] = [];
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) return [];
    const rows = await OrganizationMember.find({ userId: oid(userId), status: 'active' }).lean();
    for (const r of rows as any[]) memberships.push(toJSON(r));
  } else {
    for (const m of devStore.organizationMembers.values()) {
      if (toId(m.userId) === userId && m.status === 'active') memberships.push(m);
    }
  }

  const out: any[] = [];
  for (const m of memberships) {
    const orgId = toId(m.organizationId);
    const org = await loadOrganization(orgId);
    if (!org) continue;
    out.push(await shapeOrganization(org, m.role));
  }
  out.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return out;
}

/** Organization profile. Membership is required (§50). */
export async function getOrganization(organizationId: string, viewerId: string) {
  const membership = await getOrganizationMembership(organizationId, viewerId);
  if (!membership) return { forbidden: true as const };
  const org = await loadOrganization(organizationId);
  if (!org) return null;
  return shapeOrganization(org, membership.role);
}

/** §59 — organization profile + inherited policies. */
export async function updateOrganization(
  userId: string,
  organizationId: string,
  input: UpdateOrganizationInput
) {
  const membership = await getOrganizationMembership(organizationId, userId);
  if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
    throw new Error('You do not have permission to update this organization.');
  }
  const org = await loadOrganization(organizationId);
  if (!org) throw new Error('Organization not found.');

  const set: Record<string, any> = {};
  if (input.name !== undefined) {
    const name = normalizeName(input.name);
    if (name.length < 2) throw new Error('Organization name must be at least 2 characters.');
    set.name = name;
    set.slug = await buildUniqueSlug(name, organizationId);
  }
  if (input.description !== undefined) set.description = input.description.trim().slice(0, 500);
  if (input.logoUrl !== undefined) set.logoUrl = input.logoUrl.trim().slice(0, 500);
  if (input.settings) {
    set.settings = { ...(org.settings || DEFAULT_ORG_SETTINGS), ...input.settings };
  }
  if (Object.keys(set).length === 0) throw new Error('Provide at least one field to update.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      await Organization.updateOne({ _id: oid(organizationId), deletedAt: null }, { $set: set });
    } catch (err: any) {
      if (err?.code === 11000) throw new Error(`The URL "${set.slug}" is already taken.`);
      throw err;
    }
  } else {
    const stored = devStore.organizations.get(organizationId);
    if (!stored) throw new Error('Organization not found.');
    Object.assign(stored, set, { updatedAt: new Date() });
    devStore.organizations.set(organizationId, stored);
  }

  await recordAuditEvent({
    userId,
    event: 'ORGANIZATION_UPDATED',
    target: { type: 'organization', id: organizationId, name: set.name || org.name },
    metadata: { changed: Object.keys(set) },
  });

  const updated = await loadOrganization(organizationId);
  return shapeOrganization(updated || { ...org, ...set }, membership.role);
}

/** §39/§45 — delete. Teams and their memberships go; people do not. */
export async function deleteOrganization(userId: string, organizationId: string) {
  const membership = await getOrganizationMembership(organizationId, userId);
  if (!membership || membership.role !== 'owner') {
    throw new Error('Only the organization owner can delete it.');
  }
  const org = await loadOrganization(organizationId);
  if (!org) throw new Error('Organization not found.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const now = new Date();
    await Organization.updateOne({ _id: oid(organizationId), deletedAt: null }, { $set: { deletedAt: now } });
    await OrganizationMember.deleteMany({ organizationId: oid(organizationId) });
    // Teams are team-soft-deleted here rather than through teamService so the
    // cascade stays one-directional and cannot loop back into the org row.
    await Team.updateMany({ organizationId: oid(organizationId) }, { $set: { deletedAt: now } });
    await TeamMember.deleteMany({ teamId: { $in: await Team.find({ organizationId: oid(organizationId) }).distinct('_id') } });
  } else {
    for (const [k, m] of Array.from(devStore.organizationMembers.entries())) {
      if (toId(m.organizationId) === organizationId) devStore.organizationMembers.delete(k);
    }
    for (const t of devStore.teams.values()) {
      if (toId(t.organizationId) !== organizationId || t.deletedAt) continue;
      t.deletedAt = new Date();
      devStore.teams.set(toId(t._id || t.id), t);
      for (const [k, m] of Array.from(devStore.teamMembers.entries())) {
        if (toId(m.teamId) === toId(t._id || t.id)) devStore.teamMembers.delete(k);
      }
    }
    const stored = devStore.organizations.get(organizationId);
    if (stored) {
      stored.deletedAt = new Date();
      devStore.organizations.set(organizationId, stored);
    }
  }

  await recordAuditEvent({
    userId,
    event: 'ORGANIZATION_DELETED',
    target: { type: 'organization', id: organizationId, name: org.name },
  });
  return { success: true };
}

// ─── Organization members (§3) ───────────────────────────────────────────────

export async function listOrganizationMembers(organizationId: string, viewerId: string) {
  const viewer = await getOrganizationMembership(organizationId, viewerId);
  if (!viewer) throw new Error('You do not have access to this organization.');

  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await OrganizationMember.find({ organizationId: oid(organizationId) })
      .sort({ joinedAt: 1 })
      .lean();
  } else {
    rows = Array.from(devStore.organizationMembers.values())
      .filter((m) => toId(m.organizationId) === organizationId)
      .sort((a, b) => new Date(a.joinedAt || 0).getTime() - new Date(b.joinedAt || 0).getTime());
  }

  const userIds = rows.map((m) => toId(m.userId));
  const users = new Map<string, any>();
  if (mongoOk) {
    await connectDB();
    const us = await User.find({ _id: { $in: userIds.filter(isOid).map((i) => oid(i)) } })
      .select('username name avatarUrl headline jobTitle')
      .lean();
    for (const u of us as any[]) users.set(toId(u._id), memberShape(u));
  } else {
    for (const id of userIds) {
      const u = devStore.users.get(id);
      if (u) users.set(id, memberShape(u));
    }
  }

  const rank: Record<string, number> = { owner: 0, admin: 1, member: 2, guest: 3 };
  return rows
    .map((m) => ({
      id: toId(m._id || m.id),
      organizationId,
      user: users.get(toId(m.userId)) || null,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
    }))
    .sort((a, b) => (rank[a.role] ?? 9) - (rank[b.role] ?? 9));
}

/** §3/§26 — add an existing Klyro user to the organization. */
export async function addOrganizationMember(actorId: string, organizationId: string, userId: string, role: OrganizationRole = 'member') {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage this organization.');
  }
  const org = await loadOrganization(organizationId);
  if (!org) throw new Error('Organization not found.');

  const existing = await getOrganizationMembership(organizationId, userId);
  if (existing) {
    if (existing.role === 'owner') throw new Error('That person already owns this organization.');
    return { added: false, role: existing.role, reason: 'Already an organization member.' };
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) throw new Error('User not found.');
    const u = await User.findById(userId).select('_id').lean();
    if (!u) throw new Error('User not found.');
    try {
      await OrganizationMember.create({
        organizationId: oid(organizationId),
        userId: oid(userId),
        role,
        status: 'active',
        joinedAt: new Date(),
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }
  } else {
    if (!devStore.users.get(userId)) throw new Error('User not found.');
    const key = `${organizationId}:${userId}`;
    devStore.organizationMembers.set(key, {
      _id: key,
      id: key,
      organizationId,
      userId,
      role,
      status: 'active',
      joinedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  await adjustCounter(organizationId, 'members', 1);
  await recordAuditEvent({
    userId: actorId,
    event: 'ORGANIZATION_MEMBER_ADDED',
    target: { type: 'organization', id: organizationId, name: org.name },
    metadata: { targetUserId: userId, role },
  });
  return { added: true, role };
}

/** §3 — change a member's organization role. Owner is not assignable here. */
export async function updateOrganizationMemberRole(
  actorId: string,
  organizationId: string,
  targetUserId: string,
  input: UpdateOrganizationMemberRoleInput
) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage this organization.');
  }
  const target = await getOrganizationMembership(organizationId, targetUserId);
  if (!target) throw new Error('That person is not a member of this organization.');
  if (target.role === 'owner') throw new Error('Transfer ownership instead of changing the owner’s role.');
  if (actor.role === 'admin' && target.role === 'admin' && targetUserId !== actorId) {
    throw new Error('Only the organization owner can change another admin’s role.');
  }
  if (target.role === input.role) return { success: true, unchanged: true, role: target.role };

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await OrganizationMember.updateOne(
      { organizationId: oid(organizationId), userId: oid(targetUserId) },
      { $set: { role: input.role } }
    );
  } else {
    for (const [k, m] of Array.from(devStore.organizationMembers.entries())) {
      if (toId(m.organizationId) === organizationId && toId(m.userId) === targetUserId) {
        m.role = input.role;
        m.updatedAt = new Date();
        devStore.organizationMembers.set(k, m);
        break;
      }
    }
  }
  await recordAuditEvent({
    userId: actorId,
    event: 'ORGANIZATION_MEMBER_ROLE_CHANGED',
    target: { type: 'organization', id: organizationId },
    metadata: { targetUserId, from: target.role, to: input.role },
  });
  return { success: true, role: input.role };
}

/**
 * §3/§36 — remove a member. The user and their personal workspace are
 * untouched. Their team memberships inside this organization are removed
 * because they can no longer reach the organization.
 */
export async function removeOrganizationMember(actorId: string, organizationId: string, targetUserId: string) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage this organization.');
  }
  if (targetUserId === actorId) throw new Error('You cannot remove yourself from the organization.');
  const target = await getOrganizationMembership(organizationId, targetUserId);
  if (!target) throw new Error('That person is not a member of this organization.');
  if (target.role === 'owner') throw new Error('Transfer ownership before removing the owner.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await OrganizationMember.deleteOne({ organizationId: oid(organizationId), userId: oid(targetUserId) });
    // Drop team memberships that only existed via this organization.
    const teamIds = await Team.find({ organizationId: oid(organizationId) }).distinct('_id');
    await TeamMember.deleteMany({ userId: oid(targetUserId), teamId: { $in: teamIds } });
  } else {
    for (const [k, m] of Array.from(devStore.organizationMembers.entries())) {
      if (toId(m.organizationId) === organizationId && toId(m.userId) === targetUserId) {
        devStore.organizationMembers.delete(k);
      }
    }
    const orgTeamIds = new Set(
      Array.from(devStore.teams.values())
        .filter((t) => toId(t.organizationId) === organizationId)
        .map((t) => toId(t._id || t.id))
    );
    for (const [k, m] of Array.from(devStore.teamMembers.entries())) {
      if (toId(m.userId) === targetUserId && orgTeamIds.has(toId(m.teamId))) {
        devStore.teamMembers.delete(k);
      }
    }
  }
  await adjustCounter(organizationId, 'members', -1);
  await recordAuditEvent({
    userId: actorId,
    event: 'ORGANIZATION_MEMBER_REMOVED',
    target: { type: 'organization', id: organizationId },
    metadata: { targetUserId, role: target.role },
  });
  return { success: true };
}

/** §3 — owner transfer. The previous owner becomes an admin. */
export async function transferOrganizationOwnership(
  actorId: string,
  organizationId: string,
  input: TransferOrganizationOwnershipInput
) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || actor.role !== 'owner') {
    throw new Error('Only the organization owner can transfer ownership.');
  }
  if (input.newOwnerId === actorId) throw new Error('You already own this organization.');
  const target = await getOrganizationMembership(organizationId, input.newOwnerId);
  if (!target) throw new Error('The new owner must already be a member of this organization.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await OrganizationMember.updateOne(
      { organizationId: oid(organizationId), userId: oid(input.newOwnerId) },
      { $set: { role: 'owner' } }
    );
    await OrganizationMember.updateOne(
      { organizationId: oid(organizationId), userId: oid(actorId) },
      { $set: { role: 'admin' } }
    );
  } else {
    for (const [k, m] of Array.from(devStore.organizationMembers.entries())) {
      if (toId(m.organizationId) !== organizationId) continue;
      if (toId(m.userId) === input.newOwnerId) m.role = 'owner';
      if (toId(m.userId) === actorId) m.role = 'admin';
      m.updatedAt = new Date();
      devStore.organizationMembers.set(k, m);
    }
  }
  await recordAuditEvent({
    userId: actorId,
    event: 'ORGANIZATION_OWNERSHIP_TRANSFERRED',
    target: { type: 'organization', id: organizationId },
    metadata: { newOwnerId: input.newOwnerId, previousOwnerId: actorId },
  });
  return { success: true, ownerId: input.newOwnerId };
}

/** §59 — read a single inherited policy. */
export async function organizationPolicy(
  organizationId: string,
  key: keyof typeof DEFAULT_ORG_SETTINGS
) {
  const org = await loadOrganization(organizationId);
  if (!org) return DEFAULT_ORG_SETTINGS[key];
  return (org.settings || DEFAULT_ORG_SETTINGS)[key] ?? DEFAULT_ORG_SETTINGS[key];
}
