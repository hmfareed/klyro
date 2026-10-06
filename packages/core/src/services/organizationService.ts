import mongoose from 'mongoose';
import {
  connectDB,
  Organization,
  OrganizationMember,
  Team,
  User,
  TeamMember,
  Invitation,
  Project,
  ProjectMember,
  Task,
  ActivityEvent,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
  UpdateOrganizationMemberRoleInput,
  TransferOrganizationOwnershipInput,
  OrganizationRole,
  CreateOrganizationInvitationInput,
  BulkAssignTeamsInput,
} from '@klyro/types';
import { recordAuditEvent } from '../security/auditService';
import { orgPermissions } from '../security/orgPermissions';
import { generateCryptoToken, hashToken } from '../auth';
import { emitActivity } from './activityService';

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

/**
 * Solo personal accounts are locked out of all organization flows.
 * Works against both Mongo and the dev-store fallback.
 */
export async function assertTeamAccount(userId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();
  let accountType: string | undefined;
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) return;
    const u = await User.findById(userId).select('accountType').lean();
    accountType = (u as any)?.accountType;
  } else {
    accountType = (devStore.users.get(userId) as any)?.accountType;
  }
  if (accountType === 'personal') {
    throw new Error('Personal accounts are solo-only and cannot create organizations.');
  }
}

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
    // Multi-tenancy + RBAC: the UI hides/disables controls from this object.
    // Mutations always re-check server-side.
    permissions: orgPermissions(myRole, (org as any).settings ?? null),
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
  // Solo personal accounts can never create organizations (Jira-style separation).
  await assertTeamAccount(userId);
  const name = normalizeName(input.name);
  if (name.length < 2) throw new Error('Organization name must be at least 2 characters.');
  const slug = input.slug ? slugify(input.slug) : await buildUniqueSlug(name);
  if (input.slug) await assertSlugAvailable(slug);

  const settings = { ...DEFAULT_ORG_SETTINGS };
  const description = (input.description || '').trim().slice(0, 500);
  const logoUrl = (input.logoUrl || '').trim().slice(0, 500);
  const size = (input.size || '').trim().slice(0, 50);
  const industry = (input.industry || '').trim().slice(0, 50);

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
        size,
        industry,
        createdBy: oid(userId),
        ownerId: oid(userId),
        settings,
        counters: { members: 1, teams: 0, projects: 0 },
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
    size,
    industry,
    createdBy: userId,
    ownerId: userId,
    settings,
    counters: { members: 1, teams: 0, projects: 0 },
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

/** All active organization memberships for a user (downgrade guard, admin views). */
export async function getOrganizationMembershipsForUser(userId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) return [];
    const rows = await OrganizationMember.find({ userId: oid(userId), status: 'active' })
      .select('organizationId role status')
      .lean();
    return rows.map(toJSON);
  }
  const out: any[] = [];
  for (const m of devStore.organizationMembers.values()) {
    if (toId(m.userId) === userId && m.status === 'active') out.push(m);
  }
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
  if (input.size !== undefined) set.size = input.size.trim().slice(0, 50);
  if (input.industry !== undefined) set.industry = input.industry.trim().slice(0, 50);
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
export interface RemoveMemberOptions {
  /** Active org member who receives open tasks / owned projects. Required when the target owns projects. */
  reassignToUserId?: string;
  /** Reassign open tasks to reassignToUserId. When false (or no reassignee), tasks are left unassigned. Default true when a reassignee is given. */
  reassignTasks?: boolean;
}

/**
 * people.md offboarding + cross-section Flow 4 (member leaves):
 * prompt to reassign open tasks and owned projects > tasks reassigned >
 * counters update > seat freed > audit entry. Past comments stay attributed
 * (comments are never rewritten).
 */
export async function removeOrganizationMember(
  actorId: string,
  organizationId: string,
  targetUserId: string,
  opts: RemoveMemberOptions = {}
) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage this organization.');
  }
  if (targetUserId === actorId) throw new Error('You cannot remove yourself from the organization.');
  const target = await getOrganizationMembership(organizationId, targetUserId);
  if (!target) throw new Error('That person is not a member of this organization.');
  if (target.role === 'owner') throw new Error('Transfer ownership before removing the owner.');

  const reassignTo = opts.reassignToUserId && opts.reassignToUserId !== targetUserId ? opts.reassignToUserId : undefined;
  if (reassignTo) {
    const next = await getOrganizationMembership(organizationId, reassignTo);
    if (!next) throw new Error('The reassignee must be an active member of this organization.');
  }
  const reassignTasks = reassignTo ? opts.reassignTasks !== false : false;

  const mongoOk = await isMongoAvailable();
  let reassignedTasks = 0;
  let transferredProjects: { id: string; name: string; key: string }[] = [];

  if (mongoOk) {
    await connectDB();
    const orgProjIds = await Project.find({ organizationId: oid(organizationId) }).distinct('_id');

    // Owned projects must keep an owner — require an explicit reassignee.
    const owned = await Project.find({ organizationId: oid(organizationId), ownerId: oid(targetUserId) })
      .select('_id name key')
      .lean();
    if (owned.length > 0 && !reassignTo) {
      throw new Error(
        `This person owns ${owned.length} project${owned.length === 1 ? '' : 's'} (${owned
          .slice(0, 3)
          .map((p: any) => p.name)
          .join(', ')}${owned.length > 3 ? ', …' : ''}). Choose who takes ownership before removing them.`
      );
    }
    if (owned.length > 0 && reassignTo) {
      await Project.updateMany(
        { organizationId: oid(organizationId), ownerId: oid(targetUserId) },
        { $set: { ownerId: oid(reassignTo) } }
      );
      transferredProjects = owned.map((p: any) => ({ id: toId(p._id), name: p.name, key: p.key }));
    }

    // Open tasks: reassign, or leave unassigned (target pulled from assignees).
    const openTaskDocs = await Task.find({
      projectId: { $in: orgProjIds },
      assigneeIds: oid(targetUserId),
      status: { $nin: OPEN_TASK_STATUSES_NIN },
      archivedAt: null,
      trashedAt: null,
    })
      .select('_id assigneeIds')
      .lean();
    if (openTaskDocs.length > 0) {
      const ops = openTaskDocs.map((t: any) => {
        const ids = ((t.assigneeIds || []) as any[]).map(toId).filter((id) => id !== targetUserId);
        if (reassignTasks && reassignTo && !ids.includes(reassignTo)) ids.push(reassignTo);
        return {
          updateOne: {
            filter: { _id: t._id },
            update: { $set: { assigneeIds: ids.map((id) => oid(id)), updatedAt: new Date() } },
          },
        };
      });
      await Task.bulkWrite(ops);
      reassignedTasks = reassignTasks ? openTaskDocs.length : 0;
    }

    await OrganizationMember.deleteOne({ organizationId: oid(organizationId), userId: oid(targetUserId) });
    // Drop team memberships that only existed via this organization.
    const teamIds = await Team.find({ organizationId: oid(organizationId) }).distinct('_id');
    await TeamMember.deleteMany({ userId: oid(targetUserId), teamId: { $in: teamIds } });
  } else {
    const orgProjIds = new Set<string>();
    for (const p of devStore.projects.values()) {
      if (toId(p.organizationId) === organizationId) orgProjIds.add(toId(p._id || p.id));
    }
    const owned = Array.from(devStore.projects.values()).filter(
      (p) => toId(p.organizationId) === organizationId && toId(p.ownerId) === targetUserId
    );
    if (owned.length > 0 && !reassignTo) {
      throw new Error(
        `This person owns ${owned.length} project${owned.length === 1 ? '' : 's'} (${owned
          .slice(0, 3)
          .map((p) => p.name)
          .join(', ')}${owned.length > 3 ? ', …' : ''}). Choose who takes ownership before removing them.`
      );
    }
    for (const p of owned) {
      if (reassignTo) {
        p.ownerId = reassignTo;
        p.updatedAt = new Date();
        devStore.projects.set(toId(p._id || p.id), p);
        transferredProjects.push({ id: toId(p._id || p.id), name: p.name, key: p.key });
      }
    }
    for (const t of devStore.tasks.values()) {
      if (!t.projectId || !orgProjIds.has(toId(t.projectId))) continue;
      const ids: string[] = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
      if (!ids.includes(targetUserId)) continue;
      if (OPEN_TASK_STATUSES_NIN.includes(t.status) || t.archivedAt || t.trashedAt) continue;
      const next = ids.filter((id) => id !== targetUserId);
      if (reassignTasks && reassignTo && !next.includes(reassignTo)) next.push(reassignTo);
      t.assigneeIds = next;
      t.updatedAt = new Date();
      devStore.tasks.set(toId(t._id || t.id), t);
      if (reassignTasks) reassignedTasks++;
    }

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
    metadata: { targetUserId, role: target.role, reassignToUserId: reassignTo || null, reassignedTasks, transferredProjects: transferredProjects.length },
  });
  return { success: true, reassignedTasks, transferredProjects };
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

/** §9.2 — Bulk assign members to teams (pull from Members page). */
export async function bulkAssignMembersToTeams(
  actorId: string,
  organizationId: string,
  input: BulkAssignTeamsInput
) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage this organization.');
  }

  const mongoOk = await isMongoAvailable();
  let assignedCount = 0;

  for (const userId of input.userIds) {
    const isOrgMember = await getOrganizationMembership(organizationId, userId);
    if (!isOrgMember) continue;

    for (const teamId of input.teamIds) {
      if (mongoOk) {
        await connectDB();
        const team = await Team.findOne({ _id: oid(teamId), organizationId: oid(organizationId), deletedAt: null }).lean();
        if (!team) continue;

        const exists = await TeamMember.findOne({ teamId: oid(teamId), userId: oid(userId) }).lean();
        if (exists) continue;

        await TeamMember.create({
          teamId: oid(teamId),
          organizationId: oid(organizationId),
          userId: oid(userId),
          role: 'member',
          joinedAt: new Date(),
        });
        await Team.updateOne({ _id: oid(teamId) }, { $inc: { 'counters.members': 1 } });
        assignedCount++;

        if ((team as any).autoAddMembersToProjects) {
          const teamProjects = await Project.find({
            $or: [{ ownerTeamId: oid(teamId) }, { teamId: oid(teamId) }],
            status: { $ne: 'archived' },
          }).select('_id workspaceId').lean();
          for (const tp of teamProjects as any[]) {
            const pExists = await ProjectMember.findOne({ projectId: tp._id, userId: oid(userId) }).lean();
            if (!pExists) {
              await ProjectMember.create({
                projectId: tp._id,
                workspaceId: tp.workspaceId,
                userId: oid(userId),
                role: 'contributor',
                status: 'active',
              });
              await Project.updateOne({ _id: tp._id }, { $inc: { 'counters.members': 1 } });
            }
          }
        }
      } else {
        const team = devStore.teams.get(teamId);
        if (!team || team.deletedAt || toId(team.organizationId) !== organizationId) continue;

        const key = `${teamId}:${userId}`;
        if (devStore.teamMembers.has(key)) continue;

        devStore.teamMembers.set(key, {
          _id: key,
          id: key,
          teamId,
          organizationId,
          userId,
          role: 'member',
          joinedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        team.counters = team.counters || { members: 0, projects: 0 };
        team.counters.members = (team.counters.members || 0) + 1;
        devStore.teams.set(teamId, team);
        assignedCount++;

        if (team.autoAddMembersToProjects) {
          for (const p of devStore.projects.values()) {
            if ((toId(p.ownerTeamId) === teamId || toId(p.teamId) === teamId) && p.status !== 'archived') {
              const pmKey = `${toId(p._id || p.id)}:${userId}`;
              if (!devStore.projectMembers.has(pmKey)) {
                devStore.projectMembers.set(pmKey, {
                  _id: pmKey,
                  id: pmKey,
                  projectId: toId(p._id || p.id),
                  workspaceId: toId(p.workspaceId),
                  userId,
                  role: 'contributor',
                  status: 'active',
                  joinedAt: new Date(),
                });
                p.counters = p.counters || { members: 1, stars: 0, bookmarks: 0 };
                p.counters.members = (p.counters.members || 0) + 1;
                devStore.projects.set(toId(p._id || p.id), p);
              }
            }
          }
        }
      }
    }
  }

  await recordAuditEvent({
    userId: actorId,
    event: 'ORGANIZATION_UPDATED',
    target: { type: 'organization', id: organizationId },
    metadata: { action: 'bulk_assign_teams', userCount: input.userIds.length, teamCount: input.teamIds.length, assignedCount },
  });

  return { success: true, assignedCount };
}

/** §8 — Create an organization invitation (email or link). */
export async function createOrganizationInvitation(
  actorId: string,
  organizationId: string,
  input: CreateOrganizationInvitationInput
) {
  await assertTeamAccount(actorId);
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to invite people to this organization.');
  }
  const org = await loadOrganization(organizationId);
  if (!org) throw new Error('Organization not found.');

  const mongoOk = await isMongoAvailable();
  const rawToken = generateCryptoToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + (input.expiresInDays || 7) * 86400000);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  // Resolve inviter display name
  let inviterName = 'A team member';
  if (mongoOk) {
    await connectDB();
    const u = await User.findById(actorId).select('name username').lean();
    if (u) inviterName = (u as any).name || (u as any).username || inviterName;
  } else {
    const u = devStore.users.get(actorId);
    if (u) inviterName = u.name || u.username || inviterName;
  }

  // Resolve team names for friendly messaging
  const teamIds = (input.teamIds || []).map(toId);
  const teamNames: string[] = [];
  for (const tid of teamIds) {
    if (mongoOk) {
      const t = await Team.findById(tid).select('name').lean();
      if (t) teamNames.push((t as any).name);
    } else {
      const t = devStore.teams.get(tid);
      if (t) teamNames.push(t.name);
    }
  }

  // 1. Link invitations
  if (input.kind === 'link' || input.type === 'LINK') {
    if (mongoOk) {
      await connectDB();
      const inv = await Invitation.create({
        scope: 'organization',
        organizationId: oid(organizationId),
        role: input.role || 'member',
        teamIds: (input.teamIds || []).filter(isOid).map((i) => oid(i)),
        kind: 'link',
        tokenHash,
        maxUses: input.maxUses ?? 0,
        usedCount: 0,
        expiresAt,
        status: 'pending',
        invitedBy: oid(actorId),
      });
      return { token: rawToken, rawToken, ...toJSON(inv.toObject()) };
    }
    const id = new mongoose.Types.ObjectId().toString();
    const inv = {
      _id: id,
      id,
      scope: 'organization',
      organizationId,
      role: input.role || 'member',
      teamIds: input.teamIds || [],
      kind: 'link',
      tokenHash,
      maxUses: input.maxUses ?? 0,
      usedCount: 0,
      expiresAt,
      status: 'pending',
      invitedBy: actorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.invitations.set(id, inv);
    return { token: rawToken, rawToken, ...inv };
  }

  // 2. User (Direct in-app) invitations
  if (input.kind === 'user' || input.targetUserId || input.username || (input.type === 'DIRECT' && input.targetUserId)) {
    let targetUser: any = null;
    if (input.targetUserId) {
      if (mongoOk) {
        await connectDB();
        targetUser = await User.findById(input.targetUserId).select('name username email status').lean();
      } else {
        targetUser = devStore.users.get(input.targetUserId);
      }
    } else if (input.username) {
      const uname = input.username.trim().replace(/^@/, '').toLowerCase();
      if (mongoOk) {
        await connectDB();
        targetUser = await User.findOne({ username: uname, status: 'active' }).select('name username email status').lean();
      } else {
        for (const u of devStore.users.values()) {
          if ((u.username || '').toLowerCase() === uname) {
            targetUser = u;
            break;
          }
        }
      }
    }

    if (!targetUser) throw new Error('User not found.');
    const targetUserId = toId(targetUser._id || targetUser.id);

    // Verify not already member
    const existing = await getOrganizationMembership(organizationId, targetUserId);
    if (existing) throw new Error('This user is already a member of this organization.');

    const inviteRaw = generateCryptoToken(24);
    const inviteHash = hashToken(inviteRaw);
    let invRecord: any = null;

    if (mongoOk) {
      await connectDB();
      const inv = await Invitation.create({
        scope: 'organization',
        organizationId: oid(organizationId),
        userId: oid(targetUserId),
        email: targetUser.email || undefined,
        role: input.role || 'member',
        teamIds: (input.teamIds || []).filter(isOid).map((i) => oid(i)),
        kind: 'user',
        tokenHash: inviteHash,
        maxUses: 1,
        usedCount: 0,
        expiresAt,
        status: 'pending',
        invitedBy: oid(actorId),
      });
      invRecord = { id: toId(inv._id), token: inviteRaw, targetUserId, email: targetUser.email };
    } else {
      const id = new mongoose.Types.ObjectId().toString();
      const inv = {
        _id: id,
        id,
        scope: 'organization',
        organizationId,
        userId: targetUserId,
        email: targetUser.email || undefined,
        role: input.role || 'member',
        teamIds: input.teamIds || [],
        kind: 'user',
        tokenHash: inviteHash,
        maxUses: 1,
        usedCount: 0,
        expiresAt,
        status: 'pending',
        invitedBy: actorId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devStore.invitations.set(id, inv);
      invRecord = { id, token: inviteRaw, targetUserId, email: targetUser.email };
    }

    // Trigger In-App Notification (§8, §13, NotificationCenter auto-join)
    const { notifyOrganizationInvite } = await import('./notificationService');
    await notifyOrganizationInvite(
      targetUserId,
      actorId,
      org.name,
      organizationId,
      inviteRaw,
      input.role || 'member',
      teamNames
    );

    // Also send companion email if recipient has an email address
    if (targetUser.email) {
      const { sendOrganizationInvitationEmail } = await import('./emailService');
      try {
        await sendOrganizationInvitationEmail({
          to: targetUser.email,
          inviterName,
          orgName: org.name,
          role: input.role || 'member',
          inviteUrl: `${appUrl}/invite/${inviteRaw}`,
          teamNames,
        });
      } catch (err: any) {
        console.error('[organizationService] Companion email notification failed:', err);
      }
    }

    return { invitation: invRecord, success: true };
  }

  // 3. Email invitations: create one per email and send actual invite email to inbox
  const rawEmails = input.emails || (input.email ? [input.email] : []);
  const emails = rawEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (emails.length === 0) throw new Error('Provide at least one email address.');

  const createdInvites: any[] = [];
  const { sendOrganizationInvitationEmail } = await import('./emailService');

  for (const email of emails) {
    const inviteRaw = generateCryptoToken(24);
    const inviteHash = hashToken(inviteRaw);
    let invId = '';

    if (mongoOk) {
      await connectDB();
      const inv = await Invitation.create({
        scope: 'organization',
        organizationId: oid(organizationId),
        email,
        role: input.role || 'member',
        teamIds: (input.teamIds || []).filter(isOid).map((i) => oid(i)),
        kind: 'email',
        tokenHash: inviteHash,
        maxUses: 1,
        usedCount: 0,
        expiresAt,
        status: 'pending',
        invitedBy: oid(actorId),
      });
      invId = toId(inv._id);
    } else {
      invId = new mongoose.Types.ObjectId().toString();
      const inv = {
        _id: invId,
        id: invId,
        scope: 'organization',
        organizationId,
        email,
        role: input.role || 'member',
        teamIds: input.teamIds || [],
        kind: 'email',
        tokenHash: inviteHash,
        maxUses: 1,
        usedCount: 0,
        expiresAt,
        status: 'pending',
        invitedBy: actorId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devStore.invitations.set(invId, inv);
    }

    createdInvites.push({ email, token: inviteRaw, id: invId });

    // Send actual invitation email to the recipient's inbox!
    const inviteUrl = `${appUrl}/invite/${inviteRaw}`;
    try {
      await sendOrganizationInvitationEmail({
        to: email,
        inviterName,
        orgName: org.name,
        role: input.role || 'member',
        inviteUrl,
        teamNames,
      });
    } catch (err: any) {
      console.error(`[organizationService] Failed to send invitation email to ${email}:`, err);
    }
  }

  return { invitations: createdInvites, count: createdInvites.length };
}

/** §8 — List pending invitations for an organization. */
export async function listOrganizationInvitations(actorId: string, organizationId: string) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to view invitations.');
  }

  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await Invitation.find({
      scope: 'organization',
      organizationId: oid(organizationId),
      status: 'pending',
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .lean();
  } else {
    rows = Array.from(devStore.invitations.values())
      .filter(
        (i) =>
          i.scope === 'organization' &&
          toId(i.organizationId) === organizationId &&
          i.status === 'pending' &&
          new Date(i.expiresAt).getTime() > Date.now()
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  return rows.map((r) => ({
    id: toId(r._id || r.id),
    email: r.email,
    role: r.role,
    kind: r.kind,
    teamIds: (r.teamIds || []).map(toId),
    maxUses: r.maxUses,
    usedCount: r.usedCount,
    expiresAt: r.expiresAt,
    createdAt: r.createdAt,
  }));
}

/** §8 — Revoke an invitation. */
export async function revokeOrganizationInvitation(actorId: string, organizationId: string, invitationId: string) {
  const actor = await getOrganizationMembership(organizationId, actorId);
  if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
    throw new Error('You do not have permission to manage invitations.');
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(invitationId)) throw new Error('Invitation not found.');
    await Invitation.updateOne(
      { _id: oid(invitationId), organizationId: oid(organizationId) },
      { $set: { status: 'revoked' } }
    );
  } else {
    const inv = devStore.invitations.get(invitationId);
    if (inv && toId(inv.organizationId) === organizationId) {
      inv.status = 'revoked';
      devStore.invitations.set(invitationId, inv);
    }
  }
  return { success: true };
}

/** §8 — Preview invitation by raw token. */
export async function getOrganizationInvitationByToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const mongoOk = await isMongoAvailable();
  let inv: any = null;
  if (mongoOk) {
    await connectDB();
    inv = await Invitation.findOne({ tokenHash }).lean();
  } else {
    for (const i of devStore.invitations.values()) {
      if (i.tokenHash === tokenHash) {
        inv = i;
        break;
      }
    }
  }

  if (!inv) throw new Error('This invitation link is invalid or has expired.');
  if (inv.status === 'revoked') {
    throw new Error('This invitation has been revoked.');
  }
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new Error('This invitation has expired.');
  }

  const orgId = toId(inv.organizationId);
  const org = await loadOrganization(orgId);
  if (!org) throw new Error('Organization not found.');

  // Resolve preselected teams
  const teamIds = (inv.teamIds || []).map(toId);
  const teams: any[] = [];
  for (const tid of teamIds) {
    if (mongoOk) {
      const t = await Team.findById(tid).select('name icon color').lean();
      if (t) teams.push(toJSON(t));
    } else {
      const t = devStore.teams.get(tid);
      if (t) teams.push({ id: tid, name: t.name, icon: t.icon, color: t.color });
    }
  }

  // Resolve inviter info
  let inviter: any = null;
  if (inv.invitedBy) {
    const inviterId = toId(inv.invitedBy);
    if (mongoOk) {
      const u = await User.findById(inviterId).select('name username avatarUrl').lean();
      if (u) inviter = toJSON(u);
    } else {
      const u = devStore.users.get(inviterId);
      if (u) inviter = { id: inviterId, name: u.name, username: u.username, avatarUrl: u.avatarUrl };
    }
  }

  return {
    status: inv.status || 'pending',
    organization: {
      id: orgId,
      name: org.name,
      slug: org.slug,
      logoUrl: org.logoUrl,
      counters: org.counters,
    },
    role: inv.role,
    kind: inv.kind,
    teams,
    invitedBy: inviter,
  };
}

/** §8.3 — Accept organization invitation (single transaction: org member + team members + counters). */
export async function acceptOrganizationInvitation(userId: string, rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const mongoOk = await isMongoAvailable();
  let inv: any = null;
  if (mongoOk) {
    await connectDB();
    inv = await Invitation.findOne({ tokenHash, status: 'pending' }).lean();
  } else {
    for (const i of devStore.invitations.values()) {
      if (i.tokenHash === tokenHash && i.status === 'pending') {
        inv = i;
        break;
      }
    }
  }

  if (!inv) throw new Error('This invitation is invalid or has expired.');
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new Error('This invitation has expired.');
  }

  const orgId = toId(inv.organizationId);
  const org = await loadOrganization(orgId);
  if (!org) throw new Error('Organization not found.');

  // 1. Add to organization if not already member
  const existingOrgMem = await getOrganizationMembership(orgId, userId);
  let newlyAddedToOrg = false;
  if (!existingOrgMem) {
    if (mongoOk) {
      await connectDB();
      try {
        await OrganizationMember.create({
          organizationId: oid(orgId),
          userId: oid(userId),
          role: inv.role || 'member',
          status: 'active',
          joinedAt: new Date(),
        });
        newlyAddedToOrg = true;
      } catch (err: any) {
        if (err?.code !== 11000) throw err;
      }
    } else {
      const key = `${orgId}:${userId}`;
      devStore.organizationMembers.set(key, {
        _id: key,
        id: key,
        organizationId: orgId,
        userId,
        role: inv.role || 'member',
        status: 'active',
        joinedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      newlyAddedToOrg = true;
    }
    if (newlyAddedToOrg) {
      await adjustCounter(orgId, 'members', 1);
    }
  }

  // 1b. If the invitation is scoped to a Space (Project), add to Space
  if (inv.projectId) {
    const pid = toId(inv.projectId);
    if (mongoOk) {
      await connectDB();
      const { ProjectMember, Project } = await import('@klyro/db');
      const pmExists = await ProjectMember.findOne({ projectId: oid(pid), userId: oid(userId) }).lean();
      if (!pmExists) {
        const proj = await Project.findById(pid).lean();
        if (proj) {
          await ProjectMember.create({
            projectId: oid(pid),
            workspaceId: proj.workspaceId,
            userId: oid(userId),
            role: 'contributor',
            status: 'active',
          });
          await Project.updateOne({ _id: oid(pid) }, { $inc: { 'counters.members': 1 } });
        }
      }
    } else {
      const pmKey = `${pid}:${userId}`;
      if (!devStore.projectMembers.has(pmKey)) {
        const proj = devStore.projects.get(pid);
        if (proj) {
          devStore.projectMembers.set(pmKey, {
            _id: pmKey,
            id: pmKey,
            projectId: pid,
            workspaceId: toId(proj.workspaceId),
            userId,
            role: 'contributor',
            status: 'active',
            joinedAt: new Date(),
          });
          proj.counters = proj.counters || { members: 0, stars: 0, bookmarks: 0 };
          proj.counters.members = (proj.counters.members || 0) + 1;
          devStore.projects.set(pid, proj);
        }
      }
    }
  }

  // 2. Add to pre-selected teams
  const teamIds = (inv.teamIds || []).map(toId);
  for (const tid of teamIds) {
    if (mongoOk) {
      await connectDB();
      const team = await Team.findOne({ _id: oid(tid), deletedAt: null }).lean();
      if (!team) continue;
      const memExists = await TeamMember.findOne({ teamId: oid(tid), userId: oid(userId) }).lean();
      if (!memExists) {
        await TeamMember.create({
          teamId: oid(tid),
          organizationId: oid(orgId),
          userId: oid(userId),
          role: 'member',
          joinedAt: new Date(),
        });
        await Team.updateOne({ _id: oid(tid) }, { $inc: { 'counters.members': 1 } });

        // Auto-add to team projects if autoAddMembersToProjects is enabled
        if ((team as any).autoAddMembersToProjects) {
          const teamProjects = await Project.find({
            $or: [{ ownerTeamId: oid(tid) }, { teamId: oid(tid) }],
            status: { $ne: 'archived' },
          }).select('_id workspaceId').lean();
          for (const tp of teamProjects as any[]) {
            const pExists = await ProjectMember.findOne({ projectId: tp._id, userId: oid(userId) }).lean();
            if (!pExists) {
              await ProjectMember.create({
                projectId: tp._id,
                workspaceId: tp.workspaceId,
                userId: oid(userId),
                role: 'contributor',
                status: 'active',
              });
              await Project.updateOne({ _id: tp._id }, { $inc: { 'counters.members': 1 } });
            }
          }
        }
      }
    } else {
      const team = devStore.teams.get(tid);
      if (!team || team.deletedAt) continue;
      const key = `${tid}:${userId}`;
      if (!devStore.teamMembers.has(key)) {
        devStore.teamMembers.set(key, {
          _id: key,
          id: key,
          teamId: tid,
          organizationId: orgId,
          userId,
          role: 'member',
          joinedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        team.counters = team.counters || { members: 0, projects: 0 };
        team.counters.members = (team.counters.members || 0) + 1;
        devStore.teams.set(tid, team);

        if (team.autoAddMembersToProjects) {
          for (const p of devStore.projects.values()) {
            if ((toId(p.ownerTeamId) === tid || toId(p.teamId) === tid) && p.status !== 'archived') {
              const pmKey = `${toId(p._id || p.id)}:${userId}`;
              if (!devStore.projectMembers.has(pmKey)) {
                devStore.projectMembers.set(pmKey, {
                  _id: pmKey,
                  id: pmKey,
                  projectId: toId(p._id || p.id),
                  workspaceId: toId(p.workspaceId),
                  userId,
                  role: 'contributor',
                  status: 'active',
                  joinedAt: new Date(),
                });
                p.counters = p.counters || { members: 1, stars: 0, bookmarks: 0 };
                p.counters.members = (p.counters.members || 0) + 1;
                devStore.projects.set(toId(p._id || p.id), p);
              }
            }
          }
        }
      }
    }
  }

  // 3. Update invitation usedCount
  if (mongoOk) {
    await connectDB();
    const newUsedCount = (inv.usedCount || 0) + 1;
    const isExhausted = inv.maxUses > 0 && newUsedCount >= inv.maxUses;
    await Invitation.updateOne(
      { _id: oid(toId(inv._id)) },
      {
        $inc: { usedCount: 1 },
        $set: {
          acceptedBy: oid(userId),
          status: isExhausted ? 'accepted' : 'pending',
        },
      }
    );
  } else {
    const stored = devStore.invitations.get(toId(inv._id || inv.id));
    if (stored) {
      stored.usedCount = (stored.usedCount || 0) + 1;
      stored.acceptedBy = userId;
      if (stored.maxUses > 0 && stored.usedCount >= stored.maxUses) {
        stored.status = 'accepted';
      }
      devStore.invitations.set(toId(inv._id || inv.id), stored);
    }
  }

  // Update in-app notification status for this token to accepted and notify the inviter
  try {
    const { updateNotificationStatusByInviteToken, notifyOrganizationAccepted } = await import('./notificationService');
    await updateNotificationStatusByInviteToken(rawToken, 'accepted', `You accepted the invitation to join ${org.name}.`);
    if (inv.invitedBy) {
      await notifyOrganizationAccepted(toId(inv.invitedBy), userId, org.name, orgId);
    }
  } catch (err: any) {
    console.error('[acceptOrganizationInvitation] notification dispatch error:', err);
  }

  await recordAuditEvent({
    userId,
    event: 'ORGANIZATION_MEMBER_ADDED',
    target: { type: 'organization', id: orgId, name: org.name },
    metadata: { invitationId: toId(inv._id || inv.id), role: inv.role, teamCount: teamIds.length },
  });

  return { success: true, organizationId: orgId, teamIds };
}

/** §8.4 — Decline organization invitation and notify inviter. */
export async function declineOrganizationInvitation(userId: string, rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const mongoOk = await isMongoAvailable();
  let inv: any = null;
  if (mongoOk) {
    await connectDB();
    inv = await Invitation.findOne({ tokenHash }).lean();
  } else {
    for (const i of devStore.invitations.values()) {
      if (i.tokenHash === tokenHash) {
        inv = i;
        break;
      }
    }
  }

  if (!inv) throw new Error('This invitation link is invalid or has expired.');
  if (inv.status === 'revoked') {
    throw new Error('This invitation has been revoked.');
  }
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new Error('This invitation has expired.');
  }
  if (inv.status === 'declined') {
    return { success: true, alreadyDeclined: true };
  }

  const orgId = toId(inv.organizationId);
  const org = await loadOrganization(orgId);
  const orgName = org?.name || 'Organization';

  // Mark invitation as declined
  if (mongoOk) {
    await connectDB();
    await Invitation.updateOne(
      { _id: oid(toId(inv._id)) },
      {
        $set: {
          status: 'declined',
          declinedBy: oid(userId),
        },
      }
    );
  } else {
    const stored = devStore.invitations.get(toId(inv._id || inv.id));
    if (stored) {
      stored.status = 'declined';
      stored.declinedBy = userId;
      devStore.invitations.set(toId(inv._id || inv.id), stored);
    }
  }

  // Update in-app notification status for this token to declined and notify inviter
  try {
    const { updateNotificationStatusByInviteToken, notifyOrganizationDeclined } = await import('./notificationService');
    await updateNotificationStatusByInviteToken(rawToken, 'declined', `You declined the invitation to join ${orgName}.`);
    if (inv.invitedBy) {
      await notifyOrganizationDeclined(toId(inv.invitedBy), userId, orgName, orgId);
    }
  } catch (err: any) {
    console.error('[declineOrganizationInvitation] notification dispatch error:', err);
  }

  await recordAuditEvent({
    userId,
    event: 'ORGANIZATION_INVITATION_DECLINED',
    target: { type: 'organization', id: orgId, name: orgName },
    metadata: { invitationId: toId(inv._id || inv.id) },
  });

  return { success: true, organizationId: orgId, organizationName: orgName };
}

/** §9.5 — Member removal summary for cascading deletion dialog. */
const OPEN_TASK_STATUSES_NIN = ['done', 'canceled', 'cancelled'] as const;

const PROFILE_TASK_LIMIT = 10;
const PROFILE_ACTIVITY_LIMIT = 10;
const WORKLOAD_ITEMS_PER_MEMBER = 30;

/** people.md offboarding: everything affected when a member is removed. */
export async function getMemberRemovalSummary(organizationId: string, targetUserId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const orgTeams = await Team.find({ organizationId: oid(organizationId), deletedAt: null }).select('_id name').lean();
    const teamIds = orgTeams.map((t) => t._id);
    const userTeamMems = await TeamMember.find({ userId: oid(targetUserId), teamId: { $in: teamIds } }).lean();
    const userTeamIds = userTeamMems.map((m) => toId(m.teamId));
    const teamNames = orgTeams.filter((t) => userTeamIds.includes(toId(t._id))).map((t) => t.name);

    const orgProjects = await Project.find({ organizationId: oid(organizationId) }).select('_id name key status ownerId').lean();
    const projIds = orgProjects.map((p) => p._id);
    const projById = new Map(orgProjects.map((p) => [toId(p._id), p]));
    const userProjCount = await ProjectMember.countDocuments({ userId: oid(targetUserId), projectId: { $in: projIds } });

    // Open tasks assigned to the member inside this org (Flow 4: prompt to reassign).
    const openTasks = projIds.length
      ? await Task.find({
          projectId: { $in: projIds },
          assigneeIds: oid(targetUserId),
          status: { $nin: OPEN_TASK_STATUSES_NIN },
          archivedAt: null,
          trashedAt: null,
        })
          .select('_id key title status projectId')
          .limit(50)
          .lean()
      : [];
    const ownedProjects = orgProjects
      .filter((p) => toId((p as any).ownerId) === targetUserId)
      .map((p) => ({ id: toId((p as any)._id), name: (p as any).name, key: (p as any).key, status: (p as any).status }));

    return {
      teamsCount: userTeamIds.length,
      projectsCount: userProjCount,
      teamNames,
      // Legacy aliases used by older UI copy.
      affectedTeamsCount: userTeamIds.length,
      affectedProjectsCount: userProjCount,
      openTasksCount: openTasks.length,
      openTasksPreview: openTasks.slice(0, 8).map((t: any) => ({
        id: toId(t._id),
        key: t.key,
        title: t.title,
        status: t.status,
        projectName: projById.get(toId(t.projectId))?.name || '',
      })),
      ownedProjects,
    };
  }

  const teamNames: string[] = [];
  for (const t of devStore.teams.values()) {
    if (toId(t.organizationId) === organizationId && !t.deletedAt) {
      const key = `${toId(t._id || t.id)}:${targetUserId}`;
      if (devStore.teamMembers.has(key)) {
        teamNames.push(t.name);
      }
    }
  }

  let projectsCount = 0;
  const orgProjIds = new Set<string>();
  const projById = new Map<string, any>();
  const ownedProjects: { id: string; name: string; key: string; status: string }[] = [];
  for (const p of devStore.projects.values()) {
    if (toId(p.organizationId) === organizationId) {
      const pid = toId(p._id || p.id);
      orgProjIds.add(pid);
      projById.set(pid, p);
      if (p.status !== 'archived') {
        const pmKey = `${pid}:${targetUserId}`;
        if (devStore.projectMembers.has(pmKey)) {
          projectsCount++;
        }
      }
      if (toId(p.ownerId) === targetUserId) {
        ownedProjects.push({ id: pid, name: p.name, key: p.key, status: p.status });
      }
    }
  }

  const openTasksPreview: { id: string; key: string; title: string; status: string; projectName: string }[] = [];
  let openTasksCount = 0;
  for (const t of devStore.tasks.values()) {
    const pid = toId(t.projectId);
    if (!pid || !orgProjIds.has(pid)) continue;
    const assignees: string[] = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
    if (!assignees.includes(targetUserId)) continue;
    if (OPEN_TASK_STATUSES_NIN.includes(t.status)) continue;
    if (t.archivedAt || t.trashedAt) continue;
    openTasksCount++;
    if (openTasksPreview.length < 8) {
      openTasksPreview.push({
        id: toId(t._id || t.id),
        key: t.key,
        title: t.title,
        status: t.status,
        projectName: projById.get(pid)?.name || '',
      });
    }
  }

  return {
    teamsCount: teamNames.length,
    projectsCount,
    teamNames,
    affectedTeamsCount: teamNames.length,
    affectedProjectsCount: projectsCount,
    openTasksCount,
    openTasksPreview,
    ownedProjects,
  };
}

/**
 * people.md screen 4 — member profile (org-contextual): identity, org role,
 * teams, timezone, open tasks, projects, recent org activity.
 * Permissions: members see the directory; guests see only people in shared
 * projects; email is hidden from non-admins (and non-self).
 */
export async function getOrganizationMemberProfile(
  organizationId: string,
  targetUserId: string,
  viewerId: string
) {
  const viewer = await getOrganizationMembership(organizationId, viewerId);
  if (!viewer) throw new Error('Not found');
  const target = await getOrganizationMembership(organizationId, targetUserId);
  if (!target) throw new Error('Not found');

  const viewerRole = (viewer as any).role;
  const isSelf = viewerId === targetUserId;
  const isPrivileged = viewerRole === 'owner' || viewerRole === 'admin';

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId) || !isOid(targetUserId)) throw new Error('Not found');
    const u = await User.findById(oid(targetUserId))
      .select('name username email avatarUrl headline jobTitle timezone lastActiveAt createdAt')
      .lean();
    if (!u) throw new Error('Not found');

    // Guests see only people in shared projects.
    if (viewerRole === 'guest' && !isSelf) {
      const viewerProjIds = await ProjectMember.find({ userId: oid(viewerId) }).distinct('projectId');
      const shared = await ProjectMember.countDocuments({
        userId: oid(targetUserId),
        projectId: { $in: viewerProjIds },
      });
      const targetOwned = await Project.countDocuments({
        organizationId: oid(organizationId),
        ownerId: oid(targetUserId),
        _id: { $in: viewerProjIds },
      });
      if (shared === 0 && targetOwned === 0) throw new Error('Not found');
    }

    const orgTeams = await Team.find({ organizationId: oid(organizationId), deletedAt: null })
      .select('_id name color')
      .lean();
    const orgTeamIds = orgTeams.map((t) => t._id);
    const myTeamMems = await TeamMember.find({ userId: oid(targetUserId), teamId: { $in: orgTeamIds } })
      .select('teamId role')
      .lean();
    const teamById = new Map(orgTeams.map((t) => [toId(t._id), t]));
    const teams = myTeamMems.map((m: any) => ({
      id: toId(m.teamId),
      name: teamById.get(toId(m.teamId))?.name || 'Team',
      color: teamById.get(toId(m.teamId))?.color || '#2563EB',
      role: m.role || 'member',
    }));

    const orgProjects = await Project.find({ organizationId: oid(organizationId) })
      .select('_id name key status ownerId')
      .lean();
    const projIds = orgProjects.map((p) => p._id);
    const projById = new Map(orgProjects.map((p) => [toId(p._id), p]));

    const pmRows = await ProjectMember.find({ userId: oid(targetUserId), projectId: { $in: projIds } })
      .select('projectId role')
      .lean();
    const projects = pmRows.map((r: any) => {
      const p = projById.get(toId(r.projectId));
      return {
        id: toId(r.projectId),
        name: p?.name || 'Project',
        key: p?.key || '',
        status: p?.status || '',
        role: r.role || 'contributor',
        owned: p ? toId((p as any).ownerId) === targetUserId : false,
      };
    });

    const openTaskDocs = await Task.find({
      projectId: { $in: projIds },
      assigneeIds: oid(targetUserId),
      status: { $nin: OPEN_TASK_STATUSES_NIN },
      archivedAt: null,
      trashedAt: null,
    })
      .select('_id key title status priority dueDate projectId')
      .sort({ updatedAt: -1 })
      .limit(PROFILE_TASK_LIMIT)
      .lean();
    const openTasksCount = await Task.countDocuments({
      projectId: { $in: projIds },
      assigneeIds: oid(targetUserId),
      status: { $nin: OPEN_TASK_STATUSES_NIN },
      archivedAt: null,
      trashedAt: null,
    });

    const events = await ActivityEvent.find({ 'actor.id': oid(targetUserId), projectId: { $in: projIds } })
      .select('verb entityTitle createdAt')
      .sort({ _id: -1 })
      .limit(PROFILE_ACTIVITY_LIMIT)
      .lean();

    return {
      membership: {
        role: (target as any).role,
        status: (target as any).status || 'active',
        joinedAt: (target as any).createdAt || (target as any).joinedAt || null,
      },
      user: {
        id: targetUserId,
        name: (u as any).name || 'User',
        username: (u as any).username || '',
        email: isPrivileged || isSelf ? (u as any).email || '' : '',
        avatarUrl: (u as any).avatarUrl || '',
        headline: (u as any).headline || '',
        jobTitle: (u as any).jobTitle || '',
        timezone: (u as any).timezone || '',
        lastActiveAt: (u as any).lastActiveAt || null,
      },
      teams,
      openTasks: {
        count: openTasksCount,
        items: openTaskDocs.map((t: any) => ({
          id: toId(t._id),
          key: t.key,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate || null,
          projectName: projById.get(toId(t.projectId))?.name || '',
        })),
      },
      projects,
      activity: events.map((e: any) => ({
        id: toId(e._id),
        verb: e.verb,
        entityTitle: e.entityTitle,
        createdAt: e.createdAt,
      })),
    };
  }

  // Dev-store fallback.
  const u = devStore.users.get(targetUserId);
  if (!u) throw new Error('Not found');
  const teams: { id: string; name: string; color: string; role: string }[] = [];
  for (const tm of devStore.teamMembers.values()) {
    if (toId(tm.userId) !== targetUserId) continue;
    const t = devStore.teams.get(toId(tm.teamId));
    if (!t || toId(t.organizationId) !== organizationId || t.deletedAt) continue;
    teams.push({ id: toId(t._id || t.id), name: t.name, color: t.color || '#2563EB', role: tm.role || 'member' });
  }
  const orgProjs = Array.from(devStore.projects.values()).filter((p) => toId(p.organizationId) === organizationId);
  const orgProjIds = new Set(orgProjs.map((p) => toId(p._id || p.id)));
  const projById = new Map(orgProjs.map((p) => [toId(p._id || p.id), p]));
  const projects: { id: string; name: string; key: string; status: string; role: string; owned: boolean }[] = [];
  for (const [k, pm] of devStore.projectMembers.entries()) {
    if (toId((pm as any).userId) !== targetUserId) continue;
    const pid = toId((pm as any).projectId);
    if (!orgProjIds.has(pid)) continue;
    const p = projById.get(pid);
    if (!p) continue;
    projects.push({
      id: pid,
      name: p.name,
      key: p.key || '',
      status: p.status || '',
      role: (pm as any).role || 'contributor',
      owned: toId(p.ownerId) === targetUserId,
    });
  }
  const openItems: { id: string; key: string; title: string; status: string; priority: string; dueDate: any; projectName: string }[] = [];
  let openTasksCount = 0;
  const sortedTasks = Array.from(devStore.tasks.values()).sort(
    (a, b) => +new Date(b.updatedAt || 0) - +new Date(a.updatedAt || 0)
  );
  for (const t of sortedTasks) {
    if (!t.projectId || !orgProjIds.has(toId(t.projectId))) continue;
    const ids: string[] = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
    if (!ids.includes(targetUserId)) continue;
    if (OPEN_TASK_STATUSES_NIN.includes(t.status as any) || t.archivedAt || t.trashedAt) continue;
    openTasksCount++;
    if (openItems.length < PROFILE_TASK_LIMIT) {
      openItems.push({
        id: toId(t._id || t.id),
        key: t.key,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate || null,
        projectName: projById.get(toId(t.projectId))?.name || '',
      });
    }
  }
  const activity = devStore.activityEvents
    .filter((e) => toId(e.actor?.id) === targetUserId && e.projectId && orgProjIds.has(toId(e.projectId)))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, PROFILE_ACTIVITY_LIMIT)
    .map((e) => ({ id: toId(e._id || e.id), verb: e.verb, entityTitle: e.entityTitle, createdAt: e.createdAt }));

  return {
    membership: {
      role: (target as any).role,
      status: (target as any).status || 'active',
      joinedAt: (target as any).createdAt || null,
    },
    user: {
      id: targetUserId,
      name: u.name || 'User',
      username: u.username || '',
      email: isPrivileged || isSelf ? u.email || '' : '',
      avatarUrl: u.avatarUrl || '',
      headline: u.headline || '',
      jobTitle: u.jobTitle || '',
      timezone: u.timezone || '',
      lastActiveAt: u.lastActiveAt || null,
    },
    teams,
    openTasks: { count: openTasksCount, items: openItems },
    projects,
    activity,
  };
}

export interface OrgWorkloadMember {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string;
  role: string;
  teams: { id: string; name: string }[];
  openCount: number;
  estHours: number;
  overdue: number;
  dueThisWeek: number;
  load: 'overloaded' | 'busy' | 'ok';
  items: {
    id: string;
    key: string;
    title: string;
    status: string;
    priority: string;
    dueDate: any;
    estimateHours: number;
    projectName: string;
  }[];
}

/** Load signal thresholds (estimates + due pressure). */
function workloadSignal(openCount: number, estHours: number, overdue: number, dueThisWeek: number): OrgWorkloadMember['load'] {
  if (overdue >= 3 || openCount >= 10 || estHours >= 32) return 'overloaded';
  if (overdue > 0 || dueThisWeek >= 3 || openCount >= 5) return 'busy';
  return 'ok';
}

/**
 * people.md workload (P1): per-person open tasks, estimates and due dates on
 * a timeline to spot overload. Visible to org owners/admins and team leads.
 */
export async function getOrganizationWorkload(organizationId: string, viewerId: string) {
  const viewer = await getOrganizationMembership(organizationId, viewerId);
  if (!viewer) throw new Error('Not found');
  const viewerRole = (viewer as any).role;
  const isPrivileged = viewerRole === 'owner' || viewerRole === 'admin';
  const now = Date.now();

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isPrivileged) {
      const leads = await Team.countDocuments({
        organizationId: oid(organizationId),
        deletedAt: null,
        leadIds: oid(viewerId),
      });
      if (leads === 0) throw new Error('Not found');
    }

    const memberships = await OrganizationMember.find({ organizationId: oid(organizationId), status: 'active' }).lean();
    const userIds = memberships.map((m: any) => toId(m.userId));
    const users = await User.find({ _id: { $in: userIds.map(oid) } })
      .select('_id name username avatarUrl')
      .lean();
    const userById = new Map(users.map((u: any) => [toId(u._id), u]));
    const roleById = new Map(memberships.map((m: any) => [toId(m.userId), m.role]));

    const orgTeams = await Team.find({ organizationId: oid(organizationId), deletedAt: null })
      .select('_id name')
      .lean();
    const teamById = new Map(orgTeams.map((t) => [toId(t._id), t]));
    const teamMems = await TeamMember.find({ teamId: { $in: orgTeams.map((t) => t._id) } })
      .select('teamId userId')
      .lean();
    const teamsByUser = new Map<string, { id: string; name: string }[]>();
    for (const tm of teamMems) {
      const uid = toId((tm as any).userId);
      const t = teamById.get(toId((tm as any).teamId));
      if (!t) continue;
      if (!teamsByUser.has(uid)) teamsByUser.set(uid, []);
      teamsByUser.get(uid)!.push({ id: toId((t as any)._id), name: (t as any).name });
    }

    const orgProjects = await Project.find({ organizationId: oid(organizationId) }).select('_id name').lean();
    const projIds = orgProjects.map((p) => p._id);
    const projById = new Map(orgProjects.map((p) => [toId(p._id), p]));

    const openTasks = projIds.length
      ? await Task.find({
          projectId: { $in: projIds },
          status: { $nin: OPEN_TASK_STATUSES_NIN },
          archivedAt: null,
          trashedAt: null,
        })
          .select('_id key title status priority dueDate estimateHours assigneeIds projectId')
          .lean()
      : [];

    const byUser = new Map<string, any[]>();
    let unassignedOpen = 0;
    for (const t of openTasks) {
      const ids: string[] = (((t as any).assigneeIds || []) as any[]).map(toId);
      if (ids.length === 0) {
        unassignedOpen++;
        continue;
      }
      for (const uid of ids) {
        if (!userById.has(uid)) continue;
        if (!byUser.has(uid)) byUser.set(uid, []);
        byUser.get(uid)!.push(t);
      }
    }

    const members: OrgWorkloadMember[] = memberships.map((m: any) => {
      const uid = toId(m.userId);
      const u: any = userById.get(uid) || {};
      const items = (byUser.get(uid) || []).map((t: any) => ({
        id: toId(t._id),
        key: t.key,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate || null,
        estimateHours: t.estimateHours || 0,
        projectName: projById.get(toId(t.projectId))?.name || '',
      }));
      const est = items.reduce((s, i) => s + (i.estimateHours || 0), 0);
      const overdue = items.filter((i) => i.dueDate && +new Date(i.dueDate) < now).length;
      const dueWeek = items.filter((i) => {
        if (!i.dueDate) return false;
        const d = +new Date(i.dueDate) - now;
        return d >= 0 && d < 7 * 86400000;
      }).length;
      return {
        userId: uid,
        name: u.name || 'User',
        username: u.username || '',
        avatarUrl: u.avatarUrl || '',
        role: roleById.get(uid) || 'member',
        teams: teamsByUser.get(uid) || [],
        openCount: items.length,
        estHours: Math.round(est * 10) / 10,
        overdue,
        dueThisWeek: dueWeek,
        load: workloadSignal(items.length, est, overdue, dueWeek),
        items: items.slice(0, WORKLOAD_ITEMS_PER_MEMBER),
      };
    });
    members.sort((a, b) => b.openCount - a.openCount || b.estHours - a.estHours);

    return { members, unassignedOpen, totalOpen: openTasks.length };
  }

  // Dev-store fallback.
  const memberships = Array.from(devStore.organizationMembers.values()).filter(
    (m) => toId(m.organizationId) === organizationId && m.status === 'active'
  );
  if (!isPrivileged) {
    const leads = Array.from(devStore.teams.values()).filter(
      (t) =>
        toId(t.organizationId) === organizationId &&
        !t.deletedAt &&
        Array.isArray((t as any).leadIds) &&
        (t as any).leadIds.map(toId).includes(viewerId)
    );
    if (leads.length === 0) throw new Error('Not found');
  }
  const orgProjs = Array.from(devStore.projects.values()).filter((p) => toId(p.organizationId) === organizationId);
  const orgProjIds = new Set(orgProjs.map((p) => toId(p._id || p.id)));
  const projById = new Map(orgProjs.map((p) => [toId(p._id || p.id), p]));
  const byUser = new Map<string, any[]>();
  let unassignedOpen = 0;
  let totalOpen = 0;
  for (const t of devStore.tasks.values()) {
    if (!t.projectId || !orgProjIds.has(toId(t.projectId))) continue;
    if (OPEN_TASK_STATUSES_NIN.includes(t.status as any) || t.archivedAt || t.trashedAt) continue;
    totalOpen++;
    const ids: string[] = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
    if (ids.length === 0) {
      unassignedOpen++;
      continue;
    }
    for (const uid of ids) {
      if (!byUser.has(uid)) byUser.set(uid, []);
      byUser.get(uid)!.push(t);
    }
  }
  const members: OrgWorkloadMember[] = memberships.map((m) => {
    const uid = toId(m.userId);
    const u = devStore.users.get(uid) || ({} as any);
    const teams: { id: string; name: string }[] = [];
    for (const tm of devStore.teamMembers.values()) {
      if (toId(tm.userId) !== uid) continue;
      const t = devStore.teams.get(toId(tm.teamId));
      if (!t || toId(t.organizationId) !== organizationId || t.deletedAt) continue;
      teams.push({ id: toId(t._id || t.id), name: t.name });
    }
    const items = (byUser.get(uid) || []).map((t: any) => ({
      id: toId(t._id || t.id),
      key: t.key,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate || null,
      estimateHours: t.estimateHours || 0,
      projectName: projById.get(toId(t.projectId))?.name || '',
    }));
    const est = items.reduce((s, i) => s + (i.estimateHours || 0), 0);
    const overdue = items.filter((i) => i.dueDate && +new Date(i.dueDate) < now).length;
    const dueWeek = items.filter((i) => {
      if (!i.dueDate) return false;
      const d = +new Date(i.dueDate) - now;
      return d >= 0 && d < 7 * 86400000;
    }).length;
    return {
      userId: uid,
      name: u.name || 'User',
      username: u.username || '',
      avatarUrl: u.avatarUrl || '',
      role: (m as any).role || 'member',
      teams,
      openCount: items.length,
      estHours: Math.round(est * 10) / 10,
      overdue,
      dueThisWeek: dueWeek,
      load: workloadSignal(items.length, est, overdue, dueWeek),
      items: items.slice(0, WORKLOAD_ITEMS_PER_MEMBER),
    };
  });
  members.sort((a, b) => b.openCount - a.openCount || b.estHours - a.estHours);
  return { members, unassignedOpen, totalOpen };
}

// ==========================================
// Admin Panel Dashboard & User Suspension (§3)
// ==========================================

export async function getOrganizationAdminDashboard(organizationId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const orgOid = oid(organizationId);
    const [membersCount, teamsCount, projectsCount, recentAuditLogs] = await Promise.all([
      OrganizationMember.countDocuments({ organizationId: orgOid }),
      Team.countDocuments({ organizationId: orgOid, deletedAt: null }),
      Project.countDocuments({ organizationId: orgOid, status: { $ne: 'archived' } }),
      mongoose.models.AuditLog
        ? mongoose.models.AuditLog.find({ organizationId: orgOid })
            .sort({ createdAt: -1 })
            .limit(6)
            .lean()
        : [],
    ]);

    // Integrations: count connected repositories or webhooks
    const reposCount = mongoose.models.Repository
      ? await mongoose.models.Repository.countDocuments({ organizationId: orgOid })
      : 0;
    const webhooksCount = mongoose.models.WebhookSubscription
      ? await mongoose.models.WebhookSubscription.countDocuments({ organizationId: orgOid })
      : 0;

    // Automation executions
    const automationRunsCount = mongoose.models.AutomationExecution
      ? await mongoose.models.AutomationExecution.countDocuments({})
      : 0;

    return {
      stats: {
        membersCount,
        teamsCount,
        projectsCount,
        storageBytes: (membersCount + projectsCount) * 1024 * 1024 * 45, // 45 MB baseline per active project/member
        activeSessionsCount: Math.max(1, Math.round(membersCount * 0.7)),
        recentSecurityEventsCount: 0,
        connectedIntegrationsCount: reposCount + webhooksCount,
        automationRunsCount,
      },
      recentAuditLogs: recentAuditLogs.map(toJSON),
    };
  }

  // devStore
  let membersCount = 0;
  for (const m of devStore.organizationMembers.values()) {
    if (toId(m.organizationId) === organizationId) membersCount++;
  }

  let teamsCount = 0;
  for (const t of devStore.teams.values()) {
    if (toId(t.organizationId) === organizationId && !t.deletedAt) teamsCount++;
  }

  let projectsCount = 0;
  for (const p of devStore.projects.values()) {
    if (toId(p.organizationId) === organizationId && p.status !== 'archived') projectsCount++;
  }

  let reposCount = 0;
  for (const r of devStore.repositories.values()) {
    if (toId(r.organizationId) === organizationId) reposCount++;
  }

  let webhooksCount = 0;
  for (const w of devStore.webhooks.values()) {
    if (toId(w.organizationId) === organizationId) webhooksCount++;
  }

  const recentLogs: any[] = [];
  for (const l of devStore.auditLogs.values()) {
    if (toId(l.organizationId) === organizationId) recentLogs.push(l);
  }
  recentLogs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    stats: {
      membersCount,
      teamsCount,
      projectsCount,
      storageBytes: (membersCount + projectsCount) * 1024 * 1024 * 45,
      activeSessionsCount: Math.max(1, Math.round(membersCount * 0.7)),
      recentSecurityEventsCount: 0,
      connectedIntegrationsCount: reposCount + webhooksCount,
      automationRunsCount: devStore.automationExecutions.size,
    },
    recentAuditLogs: recentLogs.slice(0, 6).map(toJSON),
  };
}

export async function suspendOrganizationMember(
  actorId: string,
  organizationId: string,
  targetUserId: string,
  suspend: boolean
) {
  const mongoOk = await isMongoAvailable();
  const nextStatus = suspend ? 'suspended' : 'active';

  if (mongoOk) {
    await connectDB();
    const membership = await OrganizationMember.findOne({
      organizationId: oid(organizationId),
      userId: oid(targetUserId),
    });
    if (!membership) throw new Error('Member not found');
    if (membership.role === 'owner') throw new Error('Cannot suspend organization owner');

    membership.status = nextStatus;
    await membership.save();

    await recordAuditEvent({
      event: suspend ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_REACTIVATED',
      status: 'success',
      actor: { userId: actorId },
      target: { type: 'user', id: targetUserId },
      organizationId,
    }).catch(() => {});

    return toJSON(membership);
  }

  const key = `${organizationId}:${targetUserId}`;
  const m = devStore.organizationMembers.get(key);
  if (!m) throw new Error('Member not found');
  if (m.role === 'owner') throw new Error('Cannot suspend organization owner');

  m.status = nextStatus;
  m.updatedAt = new Date();

  await recordAuditEvent({
    event: suspend ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_REACTIVATED',
    status: 'success',
    actor: { userId: actorId },
    target: { type: 'user', id: targetUserId },
    organizationId,
  }).catch(() => {});

  return toJSON(m);
}

