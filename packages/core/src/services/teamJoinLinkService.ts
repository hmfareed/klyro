import mongoose from 'mongoose';
import { connectDB, Team, TeamMember, TeamJoinLink, TeamInvitation, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type {
  CreateTeamJoinLinkInput,
  TeamJoinLinkExpiry,
  TeamJoinMode,
  OrganizationRole,
} from '@klyro/types';
import { generateCryptoToken, hashToken } from '../auth';
import { recordAuditEvent } from '../security/auditService';
import { emitActivity } from './activityService';
import { getOrganizationMembership } from './organizationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v ?? '');
}
function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}
function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

/** §24 — "never" means no expiry; otherwise a fixed window. */
function expiryFromPreset(preset: TeamJoinLinkExpiry): Date | null {
  if (preset === 'never') return null;
  const ms = preset === '7d' ? 7 * 24 * 3600 * 1000 : 30 * 24 * 3600 * 1000;
  return new Date(Date.now() + ms);
}

async function loadTeam(teamId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId)) return null;
    const t = await Team.findOne({ _id: oid(teamId), deletedAt: null }).lean();
    return t ? toJSON(t) : null;
  }
  const t = devStore.teams.get(teamId);
  if (!t || t.deletedAt) return null;
  return t;
}

async function loadTeamMember(teamId: string, userId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId) || !isOid(userId)) return null;
    const m = await TeamMember.findOne({ teamId: oid(teamId), userId: oid(userId) }).lean();
    return m ? toJSON(m) : null;
  }
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.teamId) === teamId && toId(m.userId) === userId) return m;
  }
  return null;
}

async function addTeamMemberRow(teamId: string, userId: string, role: 'admin' | 'member') {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      await TeamMember.create({ teamId: oid(teamId), userId: oid(userId), role, joinedAt: new Date() });
      return true;
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
      return false;
    }
  }
  const key = `${teamId}:${userId}`;
  if (devStore.teamMembers.has(key)) return false;
  devStore.teamMembers.set(key, {
    _id: key,
    id: key,
    teamId,
    userId,
    role,
    joinedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return true;
}

async function bumpTeamMemberCount(teamId: string, delta: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId)) return;
    await Team.updateOne({ _id: oid(teamId) }, { $inc: { 'counters.members': delta } });
    await Team.updateOne(
      { _id: oid(teamId), 'counters.members': { $lt: 0 } },
      { $set: { 'counters.members': 0 } }
    );
    return;
  }
  const t = devStore.teams.get(teamId);
  if (!t) return;
  t.counters = t.counters || { members: 0 };
  t.counters.members = Math.max(0, (t.counters.members || 0) + delta);
  devStore.teams.set(teamId, t);
}

function linkShape(link: any, teamName?: string, url?: string) {
  const j = toJSON(link);
  const disabled = Boolean(j.disabledAt);
  const expired = Boolean(j.expiresAt && new Date(j.expiresAt).getTime() < Date.now());
  return {
    id: j.id,
    teamId: toId(j.teamId),
    teamName: teamName ?? undefined,
    organizationId: j.organizationId ? toId(j.organizationId) : undefined,
    mode: j.mode,
    role: j.role,
    ...(url ? { url } : {}),
    createdAt: j.createdAt,
    expiresAt: j.expiresAt ?? null,
    disabledAt: j.disabledAt ?? null,
    isActive: !disabled && !expired,
    useCount: j.useCount ?? 0,
    lastUsedAt: j.lastUsedAt ?? null,
  };
}

/**
 * §20/§43/§49 — create a shareable join link.
 *
 * The raw token is returned exactly once, in this response. Only its
 * SHA-256 hash is persisted, so a database leak cannot be replayed and
 * the token never has to be logged or stored elsewhere.
 */
export async function createTeamJoinLink(
  actorId: string,
  teamId: string,
  input: CreateTeamJoinLinkInput
) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);

  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can create join links.');
  }
  // §59 — an org may require elevated roles for this.
  const orgId = toId(team.organizationId);
  if (orgId) {
    const role = await getOrganizationMembership(orgId, actorId);
    if (!role) throw new Error('Team not found.');
  }

  const rawToken = generateCryptoToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = expiryFromPreset(input.expiry || 'never');

  const doc = {
    teamId: tid,
    organizationId: orgId || null,
    tokenHash,
    mode: (input.mode || 'DIRECT') as TeamJoinMode,
    role: (input.role || 'member') as 'admin' | 'member',
    expiresAt,
    createdBy: actorId,
    useCount: 0,
  };

  const mongoOk = await isMongoAvailable();
  let record: any;
  if (mongoOk) {
    await connectDB();
    const created = await TeamJoinLink.create({
      teamId: oid(tid),
      organizationId: orgId && isOid(orgId) ? oid(orgId) : null,
      tokenHash,
      mode: doc.mode,
      role: doc.role,
      expiresAt: doc.expiresAt,
      createdBy: oid(actorId),
      useCount: 0,
    });
    record = created.toObject();
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    record = {
      _id: id,
      id,
      ...doc,
      disabledAt: null,
      lastUsedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.teamJoinLinks.set(id, record);
  }

  await recordAuditEvent({
    userId: actorId,
    event: 'TEAM_JOIN_LINK_CREATED',
    target: { type: 'team', id: tid, name: team.name },
    metadata: { mode: doc.mode, expiresAt: doc.expiresAt || 'never' },
  });
  await emitActivity({
    workspaceId: toId(team.workspaceId) || undefined,
    actorId,
    verb: 'team.updated',
    entityType: 'team',
    entityId: tid,
    entityTitle: team.name || 'a team',
    meta: { change: 'join_link_created', mode: doc.mode },
  });

  return linkShape(record, team.name, `/join/team/${rawToken}`);
}

/** §24 — list a team's links. The token itself is never retrievable. */
export async function listTeamJoinLinks(actorId: string, teamId: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can view join links.');
  }

  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await TeamJoinLink.find({ teamId: oid(tid) }).sort({ createdAt: -1 }).lean();
  } else {
    rows = Array.from(devStore.teamJoinLinks.values())
      .filter((l) => toId(l.teamId) === tid)
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }
  return rows.map((l) => linkShape(l, team.name));
}

/** §24 — regenerate invalidates the previous link (§24). */
export async function regenerateTeamJoinLink(actorId: string, teamId: string, linkId: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can regenerate join links.');
  }

  const existing = await findLinkById(linkId);
  if (!existing || toId(existing.teamId) !== tid) throw new Error('Join link not found.');

  const rawToken = generateCryptoToken(24);
  const tokenHash = hashToken(rawToken);
  const set = {
    tokenHash,
    // §24 — a regenerated link resets its lifetime.
    expiresAt: existing.expiresAt
      ? new Date(Date.now() + Math.max(86400000, new Date(existing.expiresAt).getTime() - Date.now()))
      : null,
    disabledAt: null,
  };

  const mongoOk = await isMongoAvailable();
  let record: any;
  if (mongoOk) {
    await connectDB();
    const updated = await TeamJoinLink.findByIdAndUpdate(
      new mongoose.Types.ObjectId(toId(existing._id || existing.id)),
      { $set: set },
      { new: true }
    ).lean();
    record = updated || { ...existing, ...set };
  } else {
    const key = toId(existing._id || existing.id);
    const stored = devStore.teamJoinLinks.get(key);
    if (!stored) throw new Error('Join link not found.');
    Object.assign(stored, set, { updatedAt: new Date() });
    devStore.teamJoinLinks.set(key, stored);
    record = stored;
  }

  await recordAuditEvent({
    userId: actorId,
    event: 'TEAM_JOIN_LINK_REGENERATED',
    target: { type: 'team', id: tid, name: team.name },
    metadata: { linkId: toId(existing._id || existing.id) },
  });
  return linkShape(record, team.name, `/join/team/${rawToken}`);
}

/** §20/§24 — disable a link without deleting its history. */
export async function disableTeamJoinLink(actorId: string, teamId: string, linkId: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can disable join links.');
  }
  const existing = await findLinkById(linkId);
  if (!existing || toId(existing.teamId) !== tid) throw new Error('Join link not found.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamJoinLink.updateOne(
      { _id: new mongoose.Types.ObjectId(toId(existing._id || existing.id)) },
      { $set: { disabledAt: new Date() } }
    );
  } else {
    const key = toId(existing._id || existing.id);
    const stored = devStore.teamJoinLinks.get(key);
    if (stored) {
      stored.disabledAt = new Date();
      stored.updatedAt = new Date();
      devStore.teamJoinLinks.set(key, stored);
    }
  }

  await recordAuditEvent({
    userId: actorId,
    event: 'TEAM_JOIN_LINK_DISABLED',
    target: { type: 'team', id: tid, name: team.name },
    metadata: { linkId: toId(existing._id || existing.id) },
  });
  return { success: true };
}

async function findLinkById(linkId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(linkId)) return null;
    return await TeamJoinLink.findById(linkId).lean();
  }
  return devStore.teamJoinLinks.get(linkId) || null;
}

async function findLinkByToken(rawToken: string): Promise<any | null> {
  const tokenHash = hashToken(rawToken);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await TeamJoinLink.findOne({ tokenHash }).lean();
  }
  for (const l of devStore.teamJoinLinks.values()) {
    if (l.tokenHash === tokenHash) return l;
  }
  return null;
}

export class JoinLinkError extends Error {
  reason: 'not_found' | 'disabled' | 'expired';
  constructor(reason: 'not_found' | 'disabled' | 'expired', message: string) {
    super(message);
    this.name = 'JoinLinkError';
    this.reason = reason;
  }
}

/** §49 — every join attempt must resolve a usable link first. */
async function resolveUsableLink(rawToken: string): Promise<{ link: any; team: any }> {
  const link = await findLinkByToken(rawToken);
  if (!link) throw new JoinLinkError('not_found', 'This join link is invalid.');
  if (link.disabledAt) throw new JoinLinkError('disabled', 'This join link has been disabled.');
  if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
    throw new JoinLinkError('expired', 'This join link has expired.');
  }
  const team = await loadTeam(toId(link.teamId));
  if (!team) throw new JoinLinkError('not_found', 'This team is no longer available.');
  return { link: toJSON(link), team };
}

/**
 * §21 — preview a join link before joining. Never exposes anything the
 * viewer could not already see; private teams stay hidden.
 */
export async function previewTeamJoinLink(rawToken: string, viewerId: string) {
  const { link, team } = await resolveUsableLink(rawToken);
  const tid = toId(team._id || team.id);
  const alreadyMember = await loadTeamMember(tid, viewerId);

  let organizationName = '';
  const orgId = toId(team.organizationId);
  if (orgId) {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const { Organization } = await import('@klyro/db');
      const org = await Organization.findById(orgId).select('name').lean();
      organizationName = (org as any)?.name || '';
    } else {
      organizationName = devStore.organizations.get(orgId)?.name || '';
    }
  }

  // §9 — a private team must not be advertised to a non-member.
  if (team.visibility === 'private' && !alreadyMember) {
    return {
      available: false as const,
      reason: 'This team is private. Ask a team admin for an invitation.',
    };
  }
  return {
    available: true as const,
    mode: link.mode,
    role: link.role,
    team: { id: tid, name: team.name, description: team.description || '', icon: team.icon, color: team.color },
    organizationId: orgId || null,
    organizationName,
    memberCount: team.counters?.members ?? 0,
    alreadyMember: Boolean(alreadyMember),
  };
}

/**
 * §21/§23 — join via a DIRECT link. Membership is created immediately.
 * Organization membership is a prerequisite (§47), so a non-member is
 * rejected rather than silently enrolled in the company.
 */
export async function joinViaTeamLink(rawToken: string, userId: string) {
  const { link, team } = await resolveUsableLink(rawToken);
  if (link.mode !== 'DIRECT') {
    throw new Error('This link requires approval. Send a join request instead.');
  }
  const tid = toId(team._id || team.id);
  const teamName = team.name || 'this team';

  // §47 — organization membership is the top-level boundary.
  const orgId = toId(team.organizationId);
  if (orgId) {
    const orgMem = await getOrganizationMembership(orgId, userId);
    if (!orgMem) {
      throw new Error('Join this organization before joining one of its teams.');
    }
    // §59 — guests may be excluded.
    const { organizationPolicy } = await import('./organizationService');
    if (orgMem.role === 'guest' && !(await organizationPolicy(orgId, 'guestsCanJoinTeams'))) {
      throw new Error('Guests cannot join teams in this organization.');
    }
  }

  const existing = await loadTeamMember(tid, userId);
  if (existing) return { success: true, alreadyMember: true, teamId: tid, role: existing.role };

  const created = await addTeamMemberRow(tid, userId, link.role || 'member');
  if (created) await bumpTeamMemberCount(tid, 1);

  await touchLink(toId(link._id || link.id));
  await emitActivity({
    workspaceId: toId(team.workspaceId) || undefined,
    actorId: userId,
    verb: 'team.joined',
    entityType: 'team',
    entityId: tid,
    entityTitle: teamName,
    meta: { via: 'join_link' },
  });
  return { success: true, alreadyMember: false, teamId: tid, role: link.role || 'member' };
}

async function touchLink(linkId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(linkId)) return;
    await TeamJoinLink.updateOne(
      { _id: oid(linkId) },
      { $inc: { useCount: 1 }, $set: { lastUsedAt: new Date() } }
    );
    return;
  }
  const stored = devStore.teamJoinLinks.get(linkId);
  if (stored) {
    stored.useCount = (stored.useCount || 0) + 1;
    stored.lastUsedAt = new Date();
    devStore.teamJoinLinks.set(linkId, stored);
  }
}

/**
 * §23/§52 — request-to-join. Creates a pending REQUEST invitation that a
 * team admin approves or rejects.
 */
export async function requestToJoinViaTeamLink(rawToken: string, userId: string) {
  const { link, team } = await resolveUsableLink(rawToken);
  const tid = toId(team._id || team.id);
  const teamName = team.name || 'this team';

  const orgId = toId(team.organizationId);
  if (orgId) {
    const orgMem = await getOrganizationMembership(orgId, userId);
    if (!orgMem) {
      throw new Error('Join this organization before requesting to join one of its teams.');
    }
    const { organizationPolicy } = await import('./organizationService');
    if (!(await organizationPolicy(orgId, 'allowMemberJoinRequests'))) {
      throw new Error('This organization does not accept team join requests.');
    }
  }

  const existing = await loadTeamMember(tid, userId);
  if (existing) return { success: true, alreadyMember: true, teamId: tid };

  // Never stack duplicate requests.
  const pending = await findPendingRequest(tid, userId);
  if (pending) {
    return { success: true, alreadyPending: true, teamId: tid, requestId: toId(pending._id || pending.id) };
  }

  const doc = {
    teamId: tid,
    organizationId: orgId || null,
    invitedUserId: userId,
    type: 'REQUEST' as const,
    invitedByUserId: userId,
    role: (link.role || 'member') as 'admin' | 'member',
    message: '',
    status: 'pending' as const,
    expiresAt: null,
  };

  const mongoOk = await isMongoAvailable();
  let record: any;
  if (mongoOk) {
    await connectDB();
    const created = await TeamInvitation.create({
      teamId: oid(tid),
      organizationId: orgId && isOid(orgId) ? oid(orgId) : null,
      invitedUserId: oid(userId),
      type: 'REQUEST',
      invitedByUserId: oid(userId),
      role: doc.role,
      message: '',
      status: 'pending',
    });
    record = created.toObject();
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    record = { _id: id, id, ...doc, createdAt: new Date(), updatedAt: new Date() };
    devStore.teamInvitations.set(id, record);
  }

  await touchLink(toId(link._id || link.id));
  await recordAuditEvent({
    userId,
    event: 'TEAM_JOIN_REQUEST_CREATED',
    target: { type: 'team', id: tid, name: teamName },
    metadata: { requestId: toId(record._id || record.id) },
  });
  await notifyTeamAdmins(tid, teamName, userId);
  return {
    success: true,
    alreadyPending: false,
    teamId: tid,
    requestId: toId(record._id || record.id),
  };
}

/**
 * Direct request to join a team (from team overview / detail page).
 * Emits notification to team owner and admins to accept.
 */
export async function requestToJoinTeam(teamId: string, userId: string, message?: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const teamName = team.name || 'this team';
  const orgId = toId(team.organizationId);

  if (orgId) {
    const orgMem = await getOrganizationMembership(orgId, userId);
    if (!orgMem) {
      throw new Error('You must be a member of this organization to request to join its teams.');
    }
  }

  const existing = await loadTeamMember(tid, userId);
  if (existing) return { success: true, alreadyMember: true, teamId: tid };

  const pending = await findPendingRequest(tid, userId);
  if (pending) {
    return { success: true, alreadyPending: true, teamId: tid, requestId: toId(pending._id || pending.id) };
  }

  const doc = {
    teamId: tid,
    organizationId: orgId || null,
    invitedUserId: userId,
    type: 'REQUEST' as const,
    invitedByUserId: userId,
    role: 'member' as const,
    message: message || '',
    status: 'pending' as const,
    expiresAt: null,
  };

  const mongoOk = await isMongoAvailable();
  let record: any;
  if (mongoOk) {
    await connectDB();
    const created = await TeamInvitation.create({
      teamId: oid(tid),
      organizationId: orgId && isOid(orgId) ? oid(orgId) : null,
      invitedUserId: oid(userId),
      type: 'REQUEST',
      invitedByUserId: oid(userId),
      role: doc.role,
      message: doc.message,
      status: 'pending',
    });
    record = created.toObject();
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    record = { _id: id, id, ...doc, createdAt: new Date(), updatedAt: new Date() };
    devStore.teamInvitations.set(id, record);
  }

  await recordAuditEvent({
    userId,
    event: 'TEAM_JOIN_REQUEST_CREATED',
    target: { type: 'team', id: tid, name: teamName },
    metadata: { requestId: toId(record._id || record.id) },
  });
  await notifyTeamAdmins(tid, teamName, userId);
  return {
    success: true,
    alreadyPending: false,
    teamId: tid,
    requestId: toId(record._id || record.id),
  };
}

/**
 * Checks current join request status for a specific user.
 */
export async function getUserTeamJoinRequestStatus(teamId: string, userId: string) {
  const existing = await loadTeamMember(teamId, userId);
  if (existing) return { isMember: true, isPending: false, role: existing.role };
  const pending = await findPendingRequest(teamId, userId);
  return {
    isMember: false,
    isPending: Boolean(pending),
    requestId: pending ? toId(pending._id || pending.id) : null,
  };
}

async function findPendingRequest(teamId: string, userId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId) || !isOid(userId)) return null;
    return await TeamInvitation.findOne({
      teamId: oid(teamId),
      invitedUserId: oid(userId),
      type: 'REQUEST',
      status: 'pending',
    }).lean();
  }
  for (const i of devStore.teamInvitations.values()) {
    if (toId(i.teamId) === teamId && toId(i.invitedUserId) === userId && i.type === 'REQUEST' && i.status === 'pending') {
      return i;
    }
  }
  return null;
}

async function notifyTeamAdmins(teamId: string, teamName: string, requesterId: string) {
  const mongoOk = await isMongoAvailable();
  const adminIds: string[] = [];
  if (mongoOk) {
    await connectDB();
    const rows = await TeamMember.find({ teamId: oid(teamId), role: { $in: ['owner', 'admin'] } })
      .select('userId')
      .lean();
    for (const r of rows as any[]) adminIds.push(toId(r.userId));
  } else {
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.teamId) === teamId && (m.role === 'owner' || m.role === 'admin')) adminIds.push(toId(m.userId));
    }
  }
  if (adminIds.length === 0) return;
  const { notifyTeamJoinRequest } = await import('./notificationService');
  for (const adminId of adminIds) {
    await notifyTeamJoinRequest(adminId, requesterId, teamName);
  }
  void mongoOk;
}

/** §52 — pending join requests, for the team admin UI. */
export async function listTeamJoinRequests(actorId: string, teamId: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can view join requests.');
  }

  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await TeamInvitation.find({ teamId: oid(tid), type: 'REQUEST', status: 'pending' })
      .sort({ createdAt: -1 })
      .lean();
  } else {
    rows = Array.from(devStore.teamInvitations.values())
      .filter((i) => toId(i.teamId) === tid && i.type === 'REQUEST' && i.status === 'pending')
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }

  const ids = rows.map((r) => toId(r.invitedUserId)).filter(isOid);
  const users = new Map<string, any>();
  if (mongoOk && ids.length > 0) {
    await connectDB();
    const us = await User.find({ _id: { $in: ids.map((i) => oid(i)) } })
      .select('username name avatarUrl headline jobTitle')
      .lean();
    for (const u of us as any[]) {
      users.set(toId(u._id), {
        id: toId(u._id),
        username: u.username,
        name: u.name,
        avatarUrl: u.avatarUrl,
        headline: u.headline || '',
        jobTitle: u.jobTitle || '',
      });
    }
  } else {
    for (const id of ids) {
      const u = devStore.users.get(id);
      if (u) {
        users.set(id, {
          id,
          username: u.username,
          name: u.name,
          avatarUrl: u.avatarUrl,
          headline: u.headline || '',
          jobTitle: u.jobTitle || '',
        });
      }
    }
  }

  return rows.map((r) => ({
    id: toId(r._id || r.id),
    teamId: tid,
    user: users.get(toId(r.invitedUserId)) || null,
    role: r.role,
    status: r.status,
    createdAt: r.createdAt,
  }));
}

/** §52 — approve a request: TeamMember is created here and nowhere else. */
export async function approveTeamJoinRequest(actorId: string, teamId: string, requestId: string) {
  const { team, request } = await requireManageableRequest(actorId, teamId, requestId);
  const tid = toId(team._id || team.id);
  const userId = toId(request.invitedUserId);

  const existing = await loadTeamMember(tid, userId);
  if (!existing) {
    const created = await addTeamMemberRow(tid, userId, (request.role || 'member') as 'admin' | 'member');
    if (created) await bumpTeamMemberCount(tid, 1);
  }
  await markRequest(requestId, 'accepted');

  const { notifyTeamJoinRequestResolved } = await import('./notificationService');
  await notifyTeamJoinRequestResolved(userId, actorId, team.name || 'a team', true);
  await recordAuditEvent({
    userId: actorId,
    event: 'TEAM_JOIN_REQUEST_APPROVED',
    target: { type: 'team', id: tid, name: team.name },
    metadata: { requestId, targetUserId: userId },
  });
  await emitActivity({
    workspaceId: toId(team.workspaceId) || undefined,
    actorId,
    verb: 'team.member_added',
    entityType: 'team',
    entityId: tid,
    entityTitle: team.name || 'a team',
    meta: { via: 'join_request', targetUserId: userId },
  });
  return { success: true, userId };
}

/** §52 — reject a request. Nothing is created. */
export async function rejectTeamJoinRequest(actorId: string, teamId: string, requestId: string) {
  const { team, request } = await requireManageableRequest(actorId, teamId, requestId);
  const tid = toId(team._id || team.id);
  await markRequest(requestId, 'declined');

  const { notifyTeamJoinRequestResolved } = await import('./notificationService');
  await notifyTeamJoinRequestResolved(toId(request.invitedUserId), actorId, team.name || 'a team', false);
  await recordAuditEvent({
    userId: actorId,
    event: 'TEAM_JOIN_REQUEST_REJECTED',
    target: { type: 'team', id: tid, name: team.name },
    metadata: { requestId, targetUserId: toId(request.invitedUserId) },
  });
  return { success: true };
}

async function requireManageableRequest(actorId: string, teamId: string, requestId: string) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const mem = await loadTeamMember(tid, actorId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can review join requests.');
  }

  const mongoOk = await isMongoAvailable();
  let request: any = null;
  if (mongoOk) {
    await connectDB();
    if (!isOid(requestId)) throw new Error('Join request not found.');
    request = await TeamInvitation.findOne({
      _id: oid(requestId),
      teamId: oid(tid),
      type: 'REQUEST',
    }).lean();
  } else {
    request = devStore.teamInvitations.get(requestId) || null;
    if (request && toId(request.teamId) !== tid) request = null;
  }
  if (!request || request.status !== 'pending') throw new Error('This join request is no longer pending.');
  return { team, request: toJSON(request) };
}

async function markRequest(requestId: string, status: 'accepted' | 'declined') {
  const now = new Date();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(requestId)) return;
    await TeamInvitation.updateOne(
      { _id: oid(requestId) },
      { $set: { status, respondedAt: now, ...(status === 'accepted' ? { acceptedAt: now } : { declinedAt: now }) } }
    );
    return;
  }
  const stored = devStore.teamInvitations.get(requestId);
  if (!stored) return;
  stored.status = status;
  stored.respondedAt = now;
  if (status === 'accepted') stored.acceptedAt = now;
  else stored.declinedAt = now;
  devStore.teamInvitations.set(requestId, stored);
}

export type { OrganizationRole };
