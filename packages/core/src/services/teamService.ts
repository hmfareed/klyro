import mongoose from 'mongoose';
import { connectDB, Team, TeamMember, TeamInvitation, Workspace, WorkspaceMember, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { CreateTeamInput, InviteToTeamInput } from '@klyro/types';
import { resolveUserId } from './followService';
import { notifyTeamInvite, notifyTeamAccepted, notifyTeamDeclined } from './notificationService';

const INVITE_TTL_MS = 7 * 24 * 3600 * 1000; // 7 days (§15)

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function isExpired(inv: any): boolean {
  return Boolean(inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now());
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
    isVerified: Boolean(j.isVerified),
  };
}

async function batchUserMap(ids: string[]): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  const uniq = [...new Set(ids)];
  if (uniq.length === 0) return map;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const users = await User.find({ _id: { $in: uniq.map((i) => new mongoose.Types.ObjectId(i)) } })
      .select('username name avatarUrl headline jobTitle isVerified')
      .lean();
    for (const u of users) map.set(toId((u as any)._id), memberShape(u));
    return map;
  }
  for (const id of uniq) {
    const u = devStore.users.get(id);
    if (u) map.set(id, memberShape(u));
  }
  return map;
}

async function workspaceName(workspaceId: string): Promise<string> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) return '';
    const ws = await Workspace.findById(workspaceId).select('name').lean();
    return (ws as any)?.name || '';
  }
  return devStore.workspaces.get(workspaceId)?.name || '';
}

/** Active workspace membership, or null. */
async function workspaceMembership(userId: string, workspaceId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) return null;
    return await WorkspaceMember.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.workspaceId) === workspaceId && toId(m.userId) === userId && m.status === 'active') {
      return m;
    }
  }
  // Owner without explicit membership row (devStore fallback creates rows, but be safe)
  const ws = devStore.workspaces.get(workspaceId);
  if (ws && toId(ws.ownerId) === userId) return { role: 'owner', status: 'active' };
  return null;
}

/** Active team membership, or null. */
async function teamMembership(teamId: string, userId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(teamId)) return null;
    return await TeamMember.findOne({
      teamId: new mongoose.Types.ObjectId(teamId),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
  }
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.teamId) === teamId && toId(m.userId) === userId) return m;
  }
  return null;
}

async function adjustMemberCount(teamId: string, delta: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Team.updateOne(
      { _id: new mongoose.Types.ObjectId(teamId) },
      { $inc: { 'counters.members': delta } }
    );
    await Team.updateOne(
      { _id: new mongoose.Types.ObjectId(teamId), 'counters.members': { $lt: 0 } },
      { $set: { 'counters.members': 0 } }
    );
    return;
  }
  const t = devStore.teams.get(teamId);
  if (t) {
    t.counters = t.counters || { members: 0 };
    t.counters.members = Math.max(0, (t.counters.members || 0) + delta);
    devStore.teams.set(teamId, t);
  }
}

async function expireIfNeeded(inv: any): Promise<any> {
  if (inv.status !== 'pending' || !isExpired(inv)) return inv;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamInvitation.updateOne(
      { _id: inv._id },
      { $set: { status: 'expired', respondedAt: new Date() } }
    );
  } else {
    for (const [k, r] of devStore.teamInvitations.entries()) {
      if (toId(r._id || r.id) === toId(inv._id || inv.id)) {
        r.status = 'expired';
        r.respondedAt = new Date();
        devStore.teamInvitations.set(k, r);
        break;
      }
    }
  }
  return { ...inv, status: 'expired' as const };
}

function invitationShape(inv: any, team: any, teamWsName: string, byUser: any, forUser: any) {
  const j = toJSON(inv);
  return {
    id: j.id,
    teamId: toId(inv.teamId),
    team: team
      ? { id: toId(team._id || team.id), name: team.name, color: team.color || '#2563EB', workspaceName: teamWsName }
      : undefined,
    invitedUserId: toId(inv.invitedUserId),
    invitedUser: forUser || undefined,
    invitedByUserId: toId(inv.invitedByUserId),
    invitedByUser: byUser || undefined,
    role: inv.role,
    message: inv.message || '',
    status: j.status,
    expiresAt: inv.expiresAt || null,
    respondedAt: inv.respondedAt || null,
    createdAt: inv.createdAt,
  };
}

/** Create a team inside a workspace the creator belongs to. Creator becomes owner. */
export async function createTeam(userId: string, input: CreateTeamInput) {
  const membership = await workspaceMembership(userId, input.workspaceId);
  if (!membership) throw new Error('You are not a member of this workspace.');

  const mongoOk = await isMongoAvailable();
  const wsName = await workspaceName(input.workspaceId);
  if (mongoOk) {
    await connectDB();
    const team = await Team.create({
      workspaceId: new mongoose.Types.ObjectId(input.workspaceId),
      name: input.name.trim(),
      description: (input.description || '').trim().slice(0, 500),
      color: input.color || '#2563EB',
      createdBy: new mongoose.Types.ObjectId(userId),
      counters: { members: 1 },
    });
    await TeamMember.create({
      teamId: team._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'owner',
      joinedAt: new Date(),
    });
    return { ...toJSON(team.toObject()), workspaceId: input.workspaceId, workspaceName: wsName, myRole: 'owner' as const };
  }

  const id = new mongoose.Types.ObjectId().toString();
  const team = {
    _id: id,
    id,
    workspaceId: input.workspaceId,
    name: input.name.trim(),
    description: (input.description || '').trim().slice(0, 500),
    color: input.color || '#2563EB',
    avatarUrl: '',
    createdBy: userId,
    counters: { members: 1 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.teams.set(id, team);
  const mid = new mongoose.Types.ObjectId().toString();
  devStore.teamMembers.set(`${id}:${userId}`, {
    _id: mid,
    id: mid,
    teamId: id,
    userId,
    role: 'owner',
    joinedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return { ...toJSON(team), workspaceName: wsName, myRole: 'owner' as const };
}

/** Team details if viewer may see it (member or workspace member). */
export async function getTeam(teamId: string, viewerId: string) {
  const mongoOk = await isMongoAvailable();
  let team: any = null;
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(teamId)) return null;
    team = await Team.findById(teamId).lean();
  } else {
    team = devStore.teams.get(teamId) || null;
  }
  if (!team) return null;

  const mem = await teamMembership(toId(team._id || team.id), viewerId);
  if (!mem) {
    const wsMem = await workspaceMembership(viewerId, toId(team.workspaceId));
    if (!wsMem) return { forbidden: true as const };
  }
  const wsName = await workspaceName(toId(team.workspaceId));
  return {
    ...toJSON(team),
    workspaceId: toId(team.workspaceId),
    workspaceName: wsName,
    myRole: mem?.role || null,
    forbidden: false as const,
  };
}

/** Teams where the viewer can invite (owner or admin). For the Add-to-Team select. */
export async function listInvitableTeams(userId: string) {
  const mongoOk = await isMongoAvailable();
  let memberships: any[] = [];
  if (mongoOk) {
    await connectDB();
    memberships = await TeamMember.find({
      userId: new mongoose.Types.ObjectId(userId),
      role: { $in: ['owner', 'admin'] },
    }).lean();
  } else {
    memberships = Array.from(devStore.teamMembers.values()).filter(
      (m) => toId(m.userId) === userId && (m.role === 'owner' || m.role === 'admin')
    );
  }
  const out: any[] = [];
  for (const m of memberships) {
    const tid = toId(m.teamId);
    const team = mongoOk
      ? await Team.findById(tid).lean()
      : devStore.teams.get(tid);
    if (!team) continue;
    out.push({
      ...toJSON(team),
      workspaceId: toId(team.workspaceId),
      workspaceName: await workspaceName(toId(team.workspaceId)),
      myRole: m.role,
    });
  }
  out.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return out;
}

/**
 * Profile teams (§21): teams the profile user belongs to, filtered so a
 * viewer only sees teams they share a workspace with (or their own).
 */
export async function listProfileTeams(profileUserId: string, viewerId: string) {
  if (profileUserId !== viewerId) {
    const { canViewerSeeSection } = await import('./profileService');
    if (!(await canViewerSeeSection(profileUserId, viewerId, 'teams'))) return [];
  }
  const mongoOk = await isMongoAvailable();
  let memberships: any[] = [];  if (mongoOk) {
    await connectDB();
    memberships = await TeamMember.find({ userId: new mongoose.Types.ObjectId(profileUserId) }).lean();
  } else {
    memberships = Array.from(devStore.teamMembers.values()).filter(
      (m) => toId(m.userId) === profileUserId
    );
  }
  const isSelf = profileUserId === viewerId;
  const out: any[] = [];
  for (const m of memberships) {
    const tid = toId(m.teamId);
    const team = mongoOk ? await Team.findById(tid).lean() : devStore.teams.get(tid);
    if (!team) continue;
    if (!isSelf) {
      const viewerMem = await teamMembership(tid, viewerId);
      if (!viewerMem) {
        const wsMem = await workspaceMembership(viewerId, toId(team.workspaceId));
        if (!wsMem) continue;
      }
    }
    // Avatar preview: up to 4 member avatars
    let previewAvatars: string[] = [];
    if (mongoOk) {
      const mates = await TeamMember.find({ teamId: team._id }).limit(4).lean();
      const um = await batchUserMap(mates.map((x) => toId(x.userId)));
      previewAvatars = mates.map((x) => um.get(toId(x.userId))?.avatarUrl).filter(Boolean) as string[];
    } else {
      const mates = Array.from(devStore.teamMembers.values())
        .filter((x) => toId(x.teamId) === tid)
        .slice(0, 4);
      for (const x of mates) {
        const av = devStore.users.get(toId(x.userId))?.avatarUrl;
        if (av) previewAvatars.push(av);
      }
    }
    out.push({
      ...toJSON(team),
      workspaceId: toId(team.workspaceId),
      workspaceName: await workspaceName(toId(team.workspaceId)),
      myRole: m.role,
      previewAvatars,
    });
  }
  out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return out;
}

/**
 * Invite to team (§§14-15, §19): never adds directly. Only owners/admins
 * may invite. Duplicate-safe: already-member and already-pending are
 * explicit errors, never silent duplicates.
 */
export async function inviteToTeam(inviterId: string, teamId: string, input: InviteToTeamInput) {
  const mongoOk = await isMongoAvailable();
  let team: any = null;
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(teamId)) throw new Error('Team not found.');
    team = await Team.findById(teamId).lean();
  } else {
    team = devStore.teams.get(teamId) || null;
  }
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);

  const inviterMem = await teamMembership(tid, inviterId);
  if (!inviterMem || (inviterMem.role !== 'owner' && inviterMem.role !== 'admin')) {
    throw new Error('Only team owners and admins can invite.');
  }

  const targetId = await resolveUserId(input.username);
  if (!targetId) throw new Error('User not found.');
  const { isBlockedEither } = await import('./blockService');
  if (await isBlockedEither(inviterId, targetId)) {
    throw new Error('You cannot invite this user.');
  }
  const targetUsers = await batchUserMap([targetId, inviterId]);
  const target = targetUsers.get(targetId);
  const teamName = team.name || 'this team';

  const existingMember = await teamMembership(tid, targetId);
  if (existingMember) {
    throw new Error(`${target?.name || 'This user'} is already a member of ${teamName}.`);
  }

  // Existing pending invite? (§19) — sweep expiry first.
  if (mongoOk) {
    const pending = await TeamInvitation.findOne({ teamId: team._id, invitedUserId: new mongoose.Types.ObjectId(targetId), status: 'pending' });
    if (pending) {
      const swept = await expireIfNeeded(pending.toObject());
      if (swept.status === 'pending') {
        throw new Error(`An invitation is already pending for ${target?.name || 'this user'}.`);
      }
    }
  } else {
    for (const r of devStore.teamInvitations.values()) {
      if (toId(r.teamId) === tid && toId(r.invitedUserId) === targetId && r.status === 'pending') {
        const swept = await expireIfNeeded(r);
        if (swept.status === 'pending') {
          throw new Error(`An invitation is already pending for ${target?.name || 'this user'}.`);
        }
      }
    }
  }

  const doc = {
    teamId: tid,
    invitedUserId: targetId,
    invitedByUserId: inviterId,
    role: input.role || 'member',
    message: (input.message || '').trim().slice(0, 300),
    status: 'pending' as const,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  };

  let record: any;
  if (mongoOk) {
    try {
      const created = await TeamInvitation.create({
        teamId: team._id,
        invitedUserId: new mongoose.Types.ObjectId(targetId),
        invitedByUserId: new mongoose.Types.ObjectId(inviterId),
        role: doc.role,
        message: doc.message,
        status: 'pending',
        expiresAt: doc.expiresAt,
      });
      record = created.toObject();
    } catch (err: any) {
      throw err;
    }
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    record = { _id: id, id, ...doc, createdAt: new Date(), updatedAt: new Date() };
    devStore.teamInvitations.set(id, record);
  }

  const wsName = await workspaceName(toId(team.workspaceId));
  await notifyTeamInvite(targetId, inviterId, team.name || 'a team');
  return invitationShape(record, team, wsName, targetUsers.get(inviterId), target);
}

/** Incoming pending invitations for me (lazy expiry). */
export async function listIncomingTeamInvitations(userId: string) {
  const mongoOk = await isMongoAvailable();
  let rels: any[] = [];
  if (mongoOk) {
    await connectDB();
    rels = await TeamInvitation.find({ invitedUserId: new mongoose.Types.ObjectId(userId), status: 'pending' })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
  } else {
    rels = Array.from(devStore.teamInvitations.values())
      .filter((r) => toId(r.invitedUserId) === userId && r.status === 'pending')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 50);
  }
  const out: any[] = [];
  for (const r of rels) {
    const swept = await expireIfNeeded(r);
    if (swept.status !== 'pending') continue;
    const tid = toId(r.teamId);
    const team = mongoOk ? await Team.findById(tid).lean() : devStore.teams.get(tid);
    if (!team) continue;
    const users = await batchUserMap([toId(r.invitedByUserId), toId(r.invitedUserId)]);
    out.push(invitationShape(swept, team, await workspaceName(toId(team.workspaceId)), users.get(toId(r.invitedByUserId)), users.get(toId(r.invitedUserId))));
  }
  return out;
}

/** Pending outgoing invitations for a team (owner/admin only). */
export async function listOutgoingTeamInvitations(userId: string, teamId: string) {
  const mem = await teamMembership(teamId, userId);
  if (!mem || (mem.role !== 'owner' && mem.role !== 'admin')) {
    throw new Error('Only team owners and admins can view invitations.');
  }
  const mongoOk = await isMongoAvailable();
  let rels: any[] = [];
  if (mongoOk) {
    await connectDB();
    rels = await TeamInvitation.find({ teamId: new mongoose.Types.ObjectId(teamId), status: 'pending' })
      .sort({ createdAt: -1 })
      .lean();
  } else {
    rels = Array.from(devStore.teamInvitations.values())
      .filter((r) => toId(r.teamId) === teamId && r.status === 'pending')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
  const out: any[] = [];
  for (const r of rels) {
    const swept = await expireIfNeeded(r);
    if (swept.status !== 'pending') continue;
    const users = await batchUserMap([toId(r.invitedUserId), toId(r.invitedByUserId)]);
    out.push(invitationShape(swept, null, '', users.get(toId(r.invitedByUserId)), users.get(toId(r.invitedUserId))));
  }
  return out;
}

async function findInvitationById(invitationId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(invitationId)) return null;
    return await TeamInvitation.findById(invitationId).lean();
  }
  for (const r of devStore.teamInvitations.values()) {
    if (toId(r._id || r.id) === invitationId) return r;
  }
  return null;
}

/**
 * Accept (§§16-17): ONLY here is TeamMember created. Idempotent under
 * races via the unique team+user index.
 */
export async function acceptTeamInvitation(userId: string, invitationId: string) {
  let inv = await findInvitationById(invitationId);
  if (!inv || toId(inv.invitedUserId) !== userId) throw new Error('Invitation not found.');
  inv = await expireIfNeeded(inv);
  if (inv.status !== 'pending') {
    throw new Error(inv.status === 'expired' ? 'This invitation has expired.' : `This invitation is already ${inv.status}.`);
  }
  const tid = toId(inv.teamId);
  const mongoOk = await isMongoAvailable();

  const already = await teamMembership(tid, userId);
  if (!already) {
    if (mongoOk) {
      try {
        await TeamMember.create({ teamId: new mongoose.Types.ObjectId(tid), userId: new mongoose.Types.ObjectId(userId), role: inv.role || 'member', joinedAt: new Date() });
        await adjustMemberCount(tid, 1);
      } catch (err: any) {
        if (err?.code !== 11000) throw err;
      }
    } else {
      const mid = new mongoose.Types.ObjectId().toString();
      devStore.teamMembers.set(`${tid}:${userId}`, {
        _id: mid, id: mid, teamId: tid, userId, role: inv.role || 'member',
        joinedAt: new Date(), createdAt: new Date(), updatedAt: new Date(),
      });
      await adjustMemberCount(tid, 1);
    }
  }

  if (mongoOk) {
    await connectDB();
    await TeamInvitation.updateOne(
      { _id: new mongoose.Types.ObjectId(toId(inv._id || inv.id)) },
      { $set: { status: 'accepted', respondedAt: new Date() } }
    );
  } else {
    for (const [k, r] of devStore.teamInvitations.entries()) {
      if (toId(r._id || r.id) === toId(inv._id || inv.id)) {
        r.status = 'accepted';
        r.respondedAt = new Date();
        devStore.teamInvitations.set(k, r);
        break;
      }
    }
  }

  const team = mongoOk ? await Team.findById(tid).lean() : devStore.teams.get(tid);
  if (team) {
    // Profile-visible activity (§29) — the join itself is the event.
    try {
      const { emitActivity } = await import('./activityService');
      await emitActivity({
        workspaceId: toId(team.workspaceId),
        actorId: userId,
        verb: 'team.joined',
        entityType: 'team',
        entityId: tid,
        entityTitle: team.name || 'a team',
      });
    } catch {
      // best-effort
    }
    await notifyTeamAccepted(toId(inv.invitedByUserId), userId, team.name || 'a team');
  }
  return {
    ...invitationShape({ ...inv, status: 'accepted' }, team, team ? await workspaceName(toId(team.workspaceId)) : '', null, null),
    team: team ? { ...toJSON(team), workspaceId: toId(team.workspaceId) } : null,
  };
}

/** Decline (§18): nothing is added; invitation closes. */
export async function declineTeamInvitation(userId: string, invitationId: string) {
  const inv = await findInvitationById(invitationId);
  if (!inv || toId(inv.invitedUserId) !== userId) throw new Error('Invitation not found.');
  if (inv.status !== 'pending') throw new Error(`This invitation is already ${inv.status}.`);
  const tid = toId(inv.teamId);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamInvitation.updateOne(
      { _id: new mongoose.Types.ObjectId(toId(inv._id || inv.id)) },
      { $set: { status: 'declined', respondedAt: new Date() } }
    );
    const team = await Team.findById(tid).select('name').lean();
    await notifyTeamDeclined(toId(inv.invitedByUserId), userId, (team as any)?.name || 'a team');
  } else {
    for (const [k, r] of devStore.teamInvitations.entries()) {
      if (toId(r._id || r.id) === toId(inv._id || inv.id)) {
        r.status = 'declined';
        r.respondedAt = new Date();
        devStore.teamInvitations.set(k, r);
        break;
      }
    }
    const team = devStore.teams.get(tid);
    await notifyTeamDeclined(toId(inv.invitedByUserId), userId, team?.name || 'a team');
  }
  return { success: true };
}

/** Cancel a pending invitation (inviter or team owner/admin). */
export async function cancelTeamInvitation(userId: string, invitationId: string) {
  const inv = await findInvitationById(invitationId);
  if (!inv) throw new Error('Invitation not found.');
  const tid = toId(inv.teamId);
  const mem = await teamMembership(tid, userId);
  const isPrivileged = mem && (mem.role === 'owner' || mem.role === 'admin');
  if (toId(inv.invitedByUserId) !== userId && !isPrivileged) {
    throw new Error('Only the inviter or a team owner/admin can cancel this invitation.');
  }
  if (inv.status !== 'pending') throw new Error(`This invitation is already ${inv.status}.`);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamInvitation.updateOne(
      { _id: new mongoose.Types.ObjectId(toId(inv._id || inv.id)) },
      { $set: { status: 'cancelled', respondedAt: new Date() } }
    );
  } else {
    for (const [k, r] of devStore.teamInvitations.entries()) {
      if (toId(r._id || r.id) === toId(inv._id || inv.id)) {
        r.status = 'cancelled';
        r.respondedAt = new Date();
        devStore.teamInvitations.set(k, r);
        break;
      }
    }
  }
  return { success: true };
}

/** Team members with user shapes (viewer must see the team). */
export async function listTeamMembers(teamId: string, viewerId: string) {
  const team = await getTeam(teamId, viewerId);
  if (!team) throw new Error('Team not found.');
  if ((team as any).forbidden) throw new Error('You do not have access to this team.');
  const tid = toId((team as any)._id || (team as any).id);
  const mongoOk = await isMongoAvailable();
  let memberships: any[] = [];
  if (mongoOk) {
    await connectDB();
    memberships = await TeamMember.find({ teamId: new mongoose.Types.ObjectId(tid) })
      .sort({ joinedAt: 1 })
      .lean();
  } else {
    memberships = Array.from(devStore.teamMembers.values())
      .filter((m) => toId(m.teamId) === tid)
      .sort((a, b) => (a.joinedAt > b.joinedAt ? 1 : -1));
  }
  const um = await batchUserMap(memberships.map((m) => toId(m.userId)));
  const roleRank: Record<string, number> = { owner: 0, admin: 1, member: 2 };
  return memberships
    .map((m) => ({
      id: toId(m._id || m.id),
      teamId: tid,
      user: um.get(toId(m.userId)) || null,
      role: m.role,
      joinedAt: m.joinedAt,
    }))
    .sort((a, b) => (roleRank[a.role] ?? 9) - (roleRank[b.role] ?? 9));
}

/** Leave a team. Sole owners cannot leave (ownership transfer is a later step). */
export async function leaveTeam(userId: string, teamId: string) {
  const mem = await teamMembership(teamId, userId);
  if (!mem) throw new Error('You are not a member of this team.');
  if (mem.role === 'owner') {
    const mongoOk = await isMongoAvailable();
    let ownerCount = 0;
    if (mongoOk) {
      await connectDB();
      ownerCount = await TeamMember.countDocuments({ teamId: new mongoose.Types.ObjectId(teamId), role: 'owner' });
    } else {
      ownerCount = Array.from(devStore.teamMembers.values()).filter(
        (m) => toId(m.teamId) === teamId && m.role === 'owner'
      ).length;
    }
    if (ownerCount <= 1) {
      throw new Error('Transfer ownership to someone else before leaving this team.');
    }
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamMember.deleteOne({
      teamId: new mongoose.Types.ObjectId(teamId),
      userId: new mongoose.Types.ObjectId(userId),
    });
  } else {
    devStore.teamMembers.delete(`${teamId}:${userId}`);
  }
  await adjustMemberCount(teamId, -1);
  return { success: true };
}
