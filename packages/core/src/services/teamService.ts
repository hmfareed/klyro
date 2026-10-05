import mongoose from 'mongoose';
import { connectDB, Team, TeamMember, TeamInvitation, Workspace, WorkspaceMember, User, Project, ProjectTeam, Task, ActivityEvent } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type {
  CreateTeamInput,
  UpdateTeamInput,
  InviteToTeamInput,
  AddTeamMembersInput,
  UpdateTeamMemberRoleInput,
  TransferTeamOwnershipInput,
  AssignTeamProjectInput,
  ListTeamsQuery,
  TeamTasksQuery,
  TeamActivityQuery,
  TeamRole,
  TeamVisibility,
} from '@klyro/types';
import { resolveUserId } from './followService';
import {
  notifyTeamInvite,
  notifyTeamAccepted,
  notifyTeamDeclined,
  notifyTeamMemberAdded,
  notifyTeamMemberRemoved,
  notifyTeamRoleChanged,
  notifyTeamOwnershipTransferred,
} from './notificationService';
import { recordAuditEvent } from '../security/auditService';
import { emitActivity } from './activityService';
import { getOrganizationMembership } from './organizationService';

const INVITE_TTL_MS = 7 * 24 * 3600 * 1000; // 7 days (§15)

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

/** §11 — trim, then collapse repeated whitespace. */
function normalizeTeamName(name: string): string {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function slugify(name: string): string {
  const base = normalizeTeamName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'team';
}

function isExpired(inv: any): boolean {
  return Boolean(inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now());
}

/** Raw team loader. Soft-deleted teams are invisible to every read path. */
export async function loadTeam(teamId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId)) return null;
    return await Team.findOne({ _id: oid(teamId), deletedAt: null }).lean();
  }
  const t = devStore.teams.get(teamId);
  if (!t || t.deletedAt) return null;
  return t;
}

/** §53 — authorization is applied per action, always server-side (§74). */
async function requireTeamRole(
  teamId: string,
  userId: string,
  allowed: TeamRole[]
): Promise<{ team: any; membership: any }> {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const membership = await teamMembership(toId(team._id || team.id), userId);
  if (!membership || !allowed.includes(membership.role)) {
    throw new Error('You do not have permission to perform this action on this team.');
  }
  return { team, membership };
}

/** §11 — one team per normalized name per owning scope among live teams. */
async function assertTeamNameAvailable(
  organizationId: string,
  workspaceId: string,
  normalizedName: string,
  excludeTeamId?: string
) {
  const mongoOk = await isMongoAvailable();
  const scope: any = organizationId
    ? { organizationId: isOid(organizationId) ? oid(organizationId) : null }
    : { workspaceId: workspaceId && isOid(workspaceId) ? oid(workspaceId) : null };

  if (mongoOk) {
    await connectDB();
    const clash = await Team.findOne({
      ...scope,
      normalizedName,
      deletedAt: null,
      ...(excludeTeamId ? { _id: { $ne: oid(excludeTeamId) } } : {}),
    })
      .select('_id name')
      .lean();
    if (clash) throw new Error(`A team named "${clash.name}" already exists in this scope.`);
    return;
  }
  for (const t of devStore.teams.values()) {
    if (t.deletedAt) continue;
    const tOrg = toId(t.organizationId);
    const tWs = toId(t.workspaceId);
    if (organizationId ? tOrg !== organizationId : tWs !== workspaceId || tOrg) continue;
    if (excludeTeamId && toId(t._id || t.id) === excludeTeamId) continue;
    if (String(t.normalizedName || normalizeTeamName(t.name || '')) === normalizedName) {
      throw new Error(`A team named "${t.name}" already exists in this scope.`);
    }
  }
}

/** Builds a unique slug inside the owning scope. */
async function buildUniqueSlug(
  organizationId: string,
  workspaceId: string,
  name: string,
  excludeTeamId?: string
): Promise<string> {
  const base = slugify(name);
  const mongoOk = await isMongoAvailable();
  const scope: any = organizationId
    ? { organizationId: isOid(organizationId) ? oid(organizationId) : null }
    : { workspaceId: workspaceId && isOid(workspaceId) ? oid(workspaceId) : null };
  const taken = new Set<string>();

  if (mongoOk) {
    await connectDB();
    const rows = await Team.find({
      ...scope,
      deletedAt: null,
      ...(excludeTeamId ? { _id: { $ne: oid(excludeTeamId) } } : {}),
    })
      .select('slug')
      .lean();
    for (const r of rows as any[]) taken.add(r.slug);
  } else {
    for (const t of devStore.teams.values()) {
      if (t.deletedAt) continue;
      const tOrg = toId(t.organizationId);
      const tWs = toId(t.workspaceId);
      if (organizationId ? tOrg !== organizationId : tWs !== workspaceId || tOrg) continue;
      if (excludeTeamId && toId(t._id || t.id) === excludeTeamId) continue;
      taken.add(String(t.slug || slugify(t.name || '')));
    }
  }
  if (!taken.has(base)) return base;
  for (let n = 2; n < 500; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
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

/** §31 — projects whose primary team is this one. */
async function countTeamProjects(teamId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(teamId)) return 0;
    return await Project.countDocuments({ teamId: oid(teamId) });
  }
  let n = 0;
  for (const p of devStore.projects.values()) {
    if (toId(p.teamId) === teamId) n++;
  }
  return n;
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

/** §40 — the scope a team lives in. Organizations are canonical (§47). */
function teamScope(team: any): { organizationId: string | null; workspaceId: string | null } {
  return {
    organizationId: toId(team?.organizationId) || null,
    workspaceId: toId(team?.workspaceId) || null,
  };
}

async function organizationName(organizationId: string): Promise<string> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return '';
    const { Organization } = await import('@klyro/db');
    const org = await Organization.findById(organizationId).select('name').lean();
    return (org as any)?.name || '';
  }
  return devStore.organizations.get(organizationId)?.name || '';
}

/** Create a team inside an organization or workspace. Creator becomes owner. */
export async function createTeam(userId: string, input: CreateTeamInput) {
  const organizationId = input.organizationId || '';
  const workspaceId = input.workspaceId || '';

  // §47 — organization membership is the top-level access boundary.
  let effectiveWorkspaceId = workspaceId;
  let orgSettings: any = null;
  if (organizationId) {
    const orgMem = await getOrganizationMembership(organizationId, userId);
    if (!orgMem) throw new Error('You are not a member of this organization.');
    // §59 — the organization may require elevated roles to create teams.
    const { organizationPolicy } = await import('./organizationService');
    if (
      (await organizationPolicy(organizationId, 'onlyAdminsCreateTeams')) &&
      orgMem.role !== 'owner' &&
      orgMem.role !== 'admin'
    ) {
      throw new Error('Only organization admins can create teams.');
    }
    orgSettings = await loadOrganizationSettings(organizationId);
    // Keep a legacy personal-space link so existing consumers (profile pages,
    // activity feeds) that read team.workspaceId keep working.
    if (!effectiveWorkspaceId) {
      effectiveWorkspaceId = (await resolveDefaultWorkspaceId(userId)) || '';
    }
  } else {
    const membership = await workspaceMembership(userId, workspaceId);
    if (!membership) throw new Error('You are not a member of this workspace.');
  }

  const normalizedName = normalizeTeamName(input.name);
  if (normalizedName.length < 2) throw new Error('Team name must be at least 2 characters.');
  await assertTeamNameAvailable(organizationId, effectiveWorkspaceId, normalizedName);
  const slug = await buildUniqueSlug(organizationId, effectiveWorkspaceId, normalizedName);

  const description = (input.description || '').trim().slice(0, 500);
  const color = input.color || '#2563EB';
  const icon = input.icon || 'code';
  // §59 — teams inherit the organization's default visibility.
  const visibility: TeamVisibility =
    input.visibility || orgSettings?.defaultTeamVisibility || 'workspace';

  const mongoOk = await isMongoAvailable();
  const wsName = effectiveWorkspaceId ? await workspaceName(effectiveWorkspaceId) : '';
  const orgName = organizationId ? await organizationName(organizationId) : '';

  if (mongoOk) {
    await connectDB();
    let team: any;
    try {
      team = await Team.create({
        workspaceId: effectiveWorkspaceId && isOid(effectiveWorkspaceId) ? oid(effectiveWorkspaceId) : null,
        organizationId: organizationId && isOid(organizationId) ? oid(organizationId) : null,
        name: normalizedName,
        normalizedName,
        slug,
        description,
        color,
        icon,
        visibility,
        createdBy: oid(userId),
        counters: { members: 1, projects: 0 },
      });
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new Error(`A team named "${normalizedName}" already exists in this scope.`);
      }
      throw err;
    }
    try {
      await TeamMember.create({
        teamId: team._id,
        userId: oid(userId),
        role: 'owner',
        joinedAt: new Date(),
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }

    const tid = toId(team._id);
    if (organizationId) await adjustOrganizationTeamCount(organizationId, 1);
    await recordAuditEvent({
      userId,
      workspaceId: effectiveWorkspaceId || null,
      event: 'TEAM_CREATED',
      target: { type: 'team', id: tid, name: normalizedName },
      metadata: { visibility, icon, organizationId: organizationId || undefined },
    });
    await emitActivity({
      workspaceId: effectiveWorkspaceId || undefined,
      actorId: userId,
      verb: 'team.created',
      entityType: 'team',
      entityId: tid,
      entityTitle: normalizedName,
      meta: { visibility, organizationId: organizationId || undefined },
    });

    return {
      ...toJSON(team.toObject()),
      organizationId: organizationId || null,
      workspaceId: effectiveWorkspaceId || null,
      workspaceName: wsName,
      organizationName: orgName,
      myRole: 'owner' as const,
    };
  }

  const id = new mongoose.Types.ObjectId().toString();
  const team = {
    _id: id,
    id,
    organizationId: organizationId || null,
    workspaceId: effectiveWorkspaceId || null,
    name: normalizedName,
    normalizedName,
    slug,
    description,
    color,
    icon,
    visibility,
    avatarUrl: '',
    createdBy: userId,
    counters: { members: 1, projects: 0 },
    deletedAt: null,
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

  if (organizationId) await adjustOrganizationTeamCount(organizationId, 1);
  await recordAuditEvent({
    userId,
    workspaceId: effectiveWorkspaceId || null,
    event: 'TEAM_CREATED',
    target: { type: 'team', id, name: normalizedName },
    metadata: { visibility, icon, organizationId: organizationId || undefined },
  });
  await emitActivity({
    workspaceId: effectiveWorkspaceId || undefined,
    actorId: userId,
    verb: 'team.created',
    entityType: 'team',
    entityId: id,
    entityTitle: normalizedName,
    meta: { visibility, organizationId: organizationId || undefined },
  });

  return {
    ...toJSON(team),
    workspaceName: wsName,
    organizationName: orgName,
    myRole: 'owner' as const,
  };
}

async function loadOrganizationSettings(organizationId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return null;
    const { Organization } = await import('@klyro/db');
    const org = await Organization.findById(organizationId).select('settings').lean();
    return (org as any)?.settings || null;
  }
  return devStore.organizations.get(organizationId)?.settings || null;
}

async function adjustOrganizationTeamCount(organizationId: string, delta: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(organizationId)) return;
    const { Organization } = await import('@klyro/db');
    await Organization.updateOne({ _id: oid(organizationId) }, { $inc: { 'counters.teams': delta } });
    await Organization.updateOne(
      { _id: oid(organizationId), 'counters.teams': { $lt: 0 } },
      { $set: { 'counters.teams': 0 } }
    );
    return;
  }
  const org = devStore.organizations.get(organizationId);
  if (!org) return;
  org.counters = org.counters || { members: 0, teams: 0 };
  org.counters.teams = Math.max(0, (org.counters.teams || 0) + delta);
  devStore.organizations.set(organizationId, org);
}

/**
 * §42 General settings. Requires team owner/admin (§21/§54).
 * Changing the name re-runs §11 uniqueness and regenerates the slug.
 */
export async function updateTeam(userId: string, teamId: string, input: UpdateTeamInput) {
  const { team } = await requireTeamRole(teamId, userId, ['owner', 'admin']);
  const tid = toId(team._id || team.id);
  const { organizationId, workspaceId } = teamScope(team);
  const orgScope = organizationId ?? '';
  const wsScope = workspaceId ?? '';

  const set: Record<string, any> = {};
  if (input.name !== undefined) {
    const normalizedName = normalizeTeamName(input.name);
    if (normalizedName.length < 2) throw new Error('Team name must be at least 2 characters.');
    await assertTeamNameAvailable(orgScope, wsScope, normalizedName, tid);
    set.name = normalizedName;
    set.normalizedName = normalizedName;
    set.slug = await buildUniqueSlug(orgScope, wsScope, normalizedName, tid);
  }
  if (input.description !== undefined) set.description = input.description.trim().slice(0, 500);
  if (input.color !== undefined) set.color = input.color;
  if (input.icon !== undefined) set.icon = input.icon;
  if (input.visibility !== undefined) set.visibility = input.visibility;

  if (Object.keys(set).length === 0) throw new Error('Provide at least one field to update.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      await Team.updateOne({ _id: oid(tid), deletedAt: null }, { $set: set });
    } catch (err: any) {
      if (err?.code === 11000) throw new Error(`A team named "${set.name}" already exists in this scope.`);
      throw err;
    }
  } else {
    const stored = devStore.teams.get(tid);
    if (!stored) throw new Error('Team not found.');
    Object.assign(stored, set, { updatedAt: new Date() });
    devStore.teams.set(tid, stored);
  }

  await recordAuditEvent({
    userId,
    workspaceId: workspaceId || null,
    event: 'TEAM_UPDATED',
    target: { type: 'team', id: tid, name: set.name || team.name },
    metadata: { changed: Object.keys(set) },
  });
  await emitActivity({
    workspaceId: workspaceId || undefined,
    actorId: userId,
    verb: 'team.updated',
    entityType: 'team',
    entityId: tid,
    entityTitle: set.name || team.name || 'a team',
    meta: { changed: Object.keys(set) },
  });

  const updated = await loadTeam(tid);
  const role = (await teamMembership(tid, userId))?.role;
  return {
    ...toJSON(updated || { ...team, ...set }),
    organizationId,
    workspaceId,
    workspaceName: workspaceId ? await workspaceName(workspaceId) : '',
    organizationName: organizationId ? await organizationName(organizationId) : '',
    myRole: role as TeamRole | undefined,
  };
}

/**
 * §44/§45 — owner only. Soft-deletes the team and its memberships/invitations.
 * Projects, tasks, meetings, files and roadmaps are independent entities and
 * are deliberately left intact; only the primary-team pointer is cleared.
 */
export async function deleteTeam(userId: string, teamId: string) {
  const { team } = await requireTeamRole(teamId, userId, ['owner']);
  const tid = toId(team._id || team.id);
  const { organizationId, workspaceId } = teamScope(team);

  // §6.2 / §12 — blocked if the team owns active projects; must reassign or archive first.
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const activeProjects = await Project.find({
      $or: [{ ownerTeamId: oid(tid) }, { teamId: oid(tid) }],
      status: { $ne: 'archived' },
    }).select('_id name').lean();
    if (activeProjects.length > 0) {
      throw new Error(
        `Cannot delete team because it owns ${activeProjects.length} active project(s). Please reassign or archive those projects first.`
      );
    }
    const now = new Date();
    await Team.updateOne({ _id: oid(tid), deletedAt: null }, { $set: { deletedAt: now } });
    await TeamMember.deleteMany({ teamId: oid(tid) });
    await TeamInvitation.updateMany(
      { teamId: oid(tid), status: 'pending' },
      { $set: { status: 'cancelled', respondedAt: now, revokedAt: now } }
    );
    // §38 — join links are disabled, not resurrected if a slug is reused.
    const { TeamJoinLink } = await import('@klyro/db');
    await TeamJoinLink.updateMany({ teamId: oid(tid) }, { $set: { disabledAt: now } });
    await ProjectTeam.deleteMany({ teamId: oid(tid) });
    // §45 — projects survive; they simply lose the primary-team pointer.
    await Project.updateMany({ $or: [{ teamId: oid(tid) }, { ownerTeamId: oid(tid) }] }, { $set: { teamId: null, ownerTeamId: null } });
  } else {
    const activeProjects = [];
    for (const p of devStore.projects.values()) {
      if ((toId(p.ownerTeamId) === tid || toId(p.teamId) === tid) && p.status !== 'archived') {
        activeProjects.push(p);
      }
    }
    if (activeProjects.length > 0) {
      throw new Error(
        `Cannot delete team because it owns ${activeProjects.length} active project(s). Please reassign or archive those projects first.`
      );
    }
    for (const [k, v] of Array.from(devStore.teamMembers.entries())) {
      if (toId(v.teamId) === tid) devStore.teamMembers.delete(k);
    }
    for (const [k, v] of Array.from(devStore.teamInvitations.entries())) {
      if (toId(v.teamId) === tid && v.status === 'pending') {
        v.status = 'cancelled';
        v.respondedAt = new Date();
        v.revokedAt = new Date();
        devStore.teamInvitations.set(k, v);
      }
    }
    for (const [k, v] of Array.from(devStore.teamJoinLinks.entries())) {
      if (toId(v.teamId) === tid && !v.disabledAt) {
        v.disabledAt = new Date();
        devStore.teamJoinLinks.set(k, v);
      }
    }
    for (const [k, v] of Array.from(devStore.projectTeams.entries())) {
      if (toId(v.teamId) === tid) devStore.projectTeams.delete(k);
    }
    for (const p of devStore.projects.values()) {
      if (toId(p.teamId) === tid) {
        p.teamId = null;
        devStore.projects.set(toId(p._id || p.id), p);
      }
    }
    const stored = devStore.teams.get(tid);
    if (stored) {
      stored.deletedAt = new Date();
      devStore.teams.set(tid, stored);
    }
  }

  if (organizationId) await adjustOrganizationTeamCount(organizationId, -1);
  await recordAuditEvent({
    userId,
    workspaceId: workspaceId || null,
    event: 'TEAM_DELETED',
    target: { type: 'team', id: tid, name: team.name },
  });
  return { success: true, deletedAt: new Date().toISOString() };
}

/** Team details if viewer may see it (member or workspace member). */
export async function getTeam(teamId: string, viewerId: string) {
  const team = await loadTeam(teamId);
  if (!team) return null;

  const tid = toId(team._id || team.id);
  const { organizationId, workspaceId } = teamScope(team);

  // §13/§50 — a single authorization source of truth. Organization
  // membership is the top-level boundary; legacy teams fall back to the
  // personal workspace. Private teams stay hidden from non-members.
  const { canReadTeam } = await import('../security/authorization');
  if (!(await canReadTeam(viewerId, { ...team, _id: tid, id: tid }))) {
    return { forbidden: true as const };
  }

  const mem = await teamMembership(tid, viewerId);
  const wsName = workspaceId ? await workspaceName(workspaceId) : '';
  const orgName = organizationId ? await organizationName(organizationId) : '';
  const projects = await countTeamProjects(tid);
  return {
    ...toJSON(team),
    id: tid,
    organizationId,
    workspaceId,
    workspaceName: wsName,
    organizationName: orgName,
    myRole: mem?.role || null,
    counters: { members: team.counters?.members ?? 0, projects },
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
  // Solo personal accounts can never invite anyone.
  const { assertTeamAccountFor } = await import('../userService');
  await assertTeamAccountFor(inviterId);
  const mongoOk = await isMongoAvailable();
  const team = await loadTeam(teamId);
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

  // Also include scoped Invitation records (e.g. invited by email or invited to org with this team pre-assigned)
  if (mongoOk) {
    const { Invitation } = await import('@klyro/db');
    if (isOid(teamId)) {
      const orgInvs = await Invitation.find({
        teamIds: oid(teamId),
        status: 'pending',
        expiresAt: { $gt: new Date() },
      })
        .sort({ createdAt: -1 })
        .lean();

      const userIds = orgInvs.map((i: any) => toId(i.userId)).filter(Boolean);
      const inviterIds = orgInvs.map((i: any) => toId(i.invitedBy)).filter(Boolean);
      const uMap = await batchUserMap([...userIds, ...inviterIds]);

      for (const i of orgInvs as any[]) {
        const uid = toId(i.userId);
        const inviterId = toId(i.invitedBy);
        const u = uid ? uMap.get(uid) : null;
        const inviter = inviterId ? uMap.get(inviterId) : null;
        out.push({
          id: toId(i._id),
          teamId,
          invitedUserId: uid || undefined,
          invitedUser: u || (i.email ? { id: toId(i._id), name: i.email, username: i.email, email: i.email } : undefined),
          invitedByUserId: inviterId,
          invitedByUser: inviter,
          role: i.role || 'member',
          message: '',
          status: 'pending',
          expiresAt: i.expiresAt,
          respondedAt: null,
          createdAt: i.createdAt,
        });
      }
    }
  } else {
    for (const inv of devStore.invitations.values()) {
      const tIds = (inv.teamIds || []).map(toId);
      if (tIds.includes(teamId) && inv.status === 'pending' && new Date(inv.expiresAt).getTime() > Date.now()) {
        const uid = toId(inv.userId);
        const inviterId = toId(inv.invitedBy);
        const u = uid ? devStore.users.get(uid) : null;
        const inviter = inviterId ? devStore.users.get(inviterId) : null;
        out.push({
          id: toId(inv._id || inv.id),
          teamId,
          invitedUserId: uid || undefined,
          invitedUser: u ? memberShape(u) : (inv.email ? { id: toId(inv._id || inv.id), name: inv.email, username: inv.email, email: inv.email } : undefined),
          invitedByUserId: inviterId,
          invitedByUser: inviter ? memberShape(inviter) : undefined,
          role: inv.role || 'member',
          message: '',
          status: 'pending',
          expiresAt: inv.expiresAt,
          respondedAt: null,
          createdAt: inv.createdAt,
        });
      }
    }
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
    // If this is a space sub-team, ensure user is added to the space members (membership nesting invariant)
    if (team.scope === 'space' && team.projectId) {
      const pid = toId(team.projectId);
      if (mongoOk) {
        const { ProjectMember, Project } = await import('@klyro/db');
        const pmExists = await ProjectMember.findOne({ projectId: new mongoose.Types.ObjectId(pid), userId: new mongoose.Types.ObjectId(userId) }).lean();
        if (!pmExists) {
          const proj = await Project.findById(pid).lean();
          if (proj) {
            await ProjectMember.create({
              projectId: new mongoose.Types.ObjectId(pid),
              workspaceId: proj.workspaceId,
              userId: new mongoose.Types.ObjectId(userId),
              role: 'contributor',
              status: 'active',
            });
            await Project.updateOne({ _id: new mongoose.Types.ObjectId(pid) }, { $inc: { 'counters.members': 1 } });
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

    // Profile-visible activity (§29) — the join itself is the event.
    try {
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
  if (!inv) {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const { Invitation } = await import('@klyro/db');
      if (isOid(invitationId)) {
        const orgInv = await Invitation.findById(invitationId).lean();
        if (orgInv && orgInv.status === 'pending') {
          await Invitation.updateOne({ _id: oid(invitationId) }, { $set: { status: 'revoked' } });
          return { success: true };
        }
      }
    } else {
      const orgInv = devStore.invitations.get(invitationId);
      if (orgInv && orgInv.status === 'pending') {
        orgInv.status = 'revoked';
        devStore.invitations.set(invitationId, orgInv);
        return { success: true };
      }
    }
    throw new Error('Invitation not found.');
  }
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

/** Leave a team. Sole owners cannot leave (ownership transfer is required first). */
export async function leaveTeam(userId: string, teamId: string) {
  const mem = await teamMembership(teamId, userId);
  if (!mem) throw new Error('You are not a member of this team.');
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  if (mem.role === 'owner') {
    const mongoOk = await isMongoAvailable();
    let ownerCount = 0;
    if (mongoOk) {
      await connectDB();
      ownerCount = await TeamMember.countDocuments({ teamId: oid(teamId), role: 'owner' });
    } else {
      ownerCount = Array.from(devStore.teamMembers.values()).filter(
        (m) => toId(m.teamId) === teamId && m.role === 'owner'
      ).length;
    }
    if (ownerCount <= 1) {
      throw new Error('Transfer ownership to someone else before leaving this team.');
    }
  }
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamMember.deleteOne({ teamId: oid(tid), userId: oid(userId) });
  } else {
    for (const [k, v] of Array.from(devStore.teamMembers.entries())) {
      if (toId(v.teamId) === tid && toId(v.userId) === userId) devStore.teamMembers.delete(k);
    }
  }
  await adjustMemberCount(tid, -1);
  await emitActivity({
    workspaceId,
    actorId: userId,
    verb: 'team.member_removed',
    entityType: 'team',
    entityId: tid,
    entityTitle: team.name || 'a team',
    meta: { via: 'leave' },
  });
  return { success: true };
}

// ─── Membership management (§§21-22, 25, 29-30) ─────────────────────────────

/**
 * §10 / §25 — add people who are already active workspace members.
 * Unlike invitations this creates membership immediately, so it is
 * owner/admin only (§54). Existing members are skipped, not errors.
 */
export async function addTeamMembers(actorId: string, teamId: string, input: AddTeamMembersInput) {
  const { team } = await requireTeamRole(teamId, actorId, ['owner', 'admin']);
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const teamName = team.name || 'this team';

  const added: any[] = [];
  const skipped: { userId: string; reason: string }[] = [];

  for (const targetId of [...new Set(input.userIds)]) {
    const orgId = toId(team.organizationId);
    if (orgId) {
      const orgMem = await getOrganizationMembership(orgId, targetId);
      if (!orgMem) {
        skipped.push({ userId: targetId, reason: 'Not a member of this organization — send an invitation instead.' });
        continue;
      }
    } else {
      const wsMem = await workspaceMembership(targetId, workspaceId);
      if (!wsMem) {
        skipped.push({ userId: targetId, reason: 'Not a member of this workspace — send an invitation instead.' });
        continue;
      }
    }
    if (await teamMembership(tid, targetId)) {
      skipped.push({ userId: targetId, reason: 'Already a member of this team.' });
      continue;
    }
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      try {
        await TeamMember.create({
          teamId: oid(tid),
          userId: oid(targetId),
          organizationId: orgId && isOid(orgId) ? oid(orgId) : undefined,
          role: input.role || 'member',
          joinedAt: new Date(),
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          skipped.push({ userId: targetId, reason: 'Already a member of this team.' });
          continue;
        }
        throw err;
      }
    } else {
      const mid = new mongoose.Types.ObjectId().toString();
      devStore.teamMembers.set(`${tid}:${targetId}`, {
        _id: mid,
        id: mid,
        teamId: tid,
        organizationId: orgId || null,
        userId: targetId,
        role: input.role || 'member',
        joinedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    await adjustMemberCount(tid, 1);
    added.push({ userId: targetId, role: input.role || 'member' });

    // §7 — Auto-add rule: if autoAddMembersToProjects is on, auto-add as contributor on team's projects!
    if ((team as any).autoAddMembersToProjects) {
      if (mongoOk) {
        const teamProjects = await Project.find({
          $or: [{ ownerTeamId: oid(tid) }, { teamId: oid(tid) }],
          status: { $ne: 'archived' },
        }).select('_id workspaceId').lean();
        const { ProjectMember } = await import('@klyro/db');
        for (const tp of teamProjects as any[]) {
          const pExists = await ProjectMember.findOne({ projectId: tp._id, userId: oid(targetId) }).lean();
          if (!pExists) {
            await ProjectMember.create({
              projectId: tp._id,
              workspaceId: tp.workspaceId,
              userId: oid(targetId),
              role: 'contributor',
              status: 'active',
            });
            await Project.updateOne({ _id: tp._id }, { $inc: { 'counters.members': 1 } });
          }
        }
      } else {
        for (const p of devStore.projects.values()) {
          if ((toId(p.ownerTeamId) === tid || toId(p.teamId) === tid) && p.status !== 'archived') {
            const pmKey = `${toId(p._id || p.id)}:${targetId}`;
            if (!devStore.projectMembers.has(pmKey)) {
              devStore.projectMembers.set(pmKey, {
                _id: pmKey,
                id: pmKey,
                projectId: toId(p._id || p.id),
                workspaceId: toId(p.workspaceId),
                userId: targetId,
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

    await notifyTeamMemberAdded(targetId, actorId, teamName, tid, input.role || 'member');
    await recordAuditEvent({
      userId: actorId,
      workspaceId,
      event: 'TEAM_MEMBER_JOINED',
      target: { type: 'team', id: tid, name: teamName },
      metadata: { targetUserId: targetId, role: input.role || 'member', via: 'direct_add' },
    });
  }

  if (added.length > 0) {
    await emitActivity({
      workspaceId,
      actorId,
      verb: 'team.member_added',
      entityType: 'team',
      entityId: tid,
      entityTitle: teamName,
      meta: { count: added.length, role: input.role || 'member' },
    });
  }

  const users = await batchUserMap(added.map((a) => a.userId));
  return {
    added: added.map((a) => ({ ...a, user: users.get(a.userId) || null })),
    skipped,
  };
}

/** §21/§54 — change a member's role. Owner is never assignable here. */
export async function updateTeamMemberRole(
  actorId: string,
  teamId: string,
  targetUserId: string,
  input: UpdateTeamMemberRoleInput
) {
  const { team, membership: actorMem } = await requireTeamRole(teamId, actorId, ['owner', 'admin']);
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const teamName = team.name || 'this team';

  const target = await teamMembership(tid, targetUserId);
  if (!target) throw new Error('That person is not a member of this team.');
  if (target.role === 'owner') {
    throw new Error('Transfer ownership before changing the owner’s role.');
  }
  // An admin may not promote or demote another admin — only an owner can.
  if (actorMem.role === 'admin' && target.role === 'admin' && targetUserId !== actorId) {
    throw new Error('Only the team owner can change another admin’s role.');
  }
  if (target.role === input.role) {
    return { success: true, unchanged: true, role: target.role };
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamMember.updateOne({ teamId: oid(tid), userId: oid(targetUserId) }, { $set: { role: input.role } });
  } else {
    for (const [k, v] of Array.from(devStore.teamMembers.entries())) {
      if (toId(v.teamId) === tid && toId(v.userId) === targetUserId) {
        v.role = input.role;
        v.updatedAt = new Date();
        devStore.teamMembers.set(k, v);
        break;
      }
    }
  }

  await notifyTeamRoleChanged(targetUserId, actorId, teamName, tid, input.role);
  await recordAuditEvent({
    userId: actorId,
    workspaceId,
    event: 'TEAM_MEMBER_ROLE_CHANGED',
    target: { type: 'team', id: tid, name: teamName },
    metadata: { targetUserId, from: target.role, to: input.role },
  });
  await emitActivity({
    workspaceId,
    actorId,
    verb: 'team.role_changed',
    entityType: 'team',
    entityId: tid,
    entityTitle: teamName,
    meta: { targetUserId, from: target.role, to: input.role },
  });

  return { success: true, role: input.role };
}

/**
 * §29/§30 — remove a member. Never deletes the user, their workspace
 * account, their projects, tasks or comments. Assigned tasks stay assigned.
 */
export async function removeTeamMember(actorId: string, teamId: string, targetUserId: string) {
  const { team, membership: actorMem } = await requireTeamRole(teamId, actorId, ['owner', 'admin']);
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const teamName = team.name || 'this team';

  if (targetUserId === actorId) {
    throw new Error('Use “Leave team” to remove yourself.');
  }
  const target = await teamMembership(tid, targetUserId);
  if (!target) throw new Error('That person is not a member of this team.');
  if (target.role === 'owner') throw new Error('Transfer ownership before removing the team owner.');
  if (actorMem.role === 'admin' && target.role === 'admin') {
    throw new Error('Only the team owner can remove an admin.');
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamMember.deleteOne({ teamId: oid(tid), userId: oid(targetUserId) });
  } else {
    for (const [k, v] of Array.from(devStore.teamMembers.entries())) {
      if (toId(v.teamId) === tid && toId(v.userId) === targetUserId) devStore.teamMembers.delete(k);
    }
  }
  await adjustMemberCount(tid, -1);

  await notifyTeamMemberRemoved(targetUserId, actorId, teamName, tid);
  await recordAuditEvent({
    userId: actorId,
    workspaceId,
    event: 'TEAM_MEMBER_REMOVED',
    target: { type: 'team', id: tid, name: teamName },
    metadata: { targetUserId, role: target.role },
  });
  await emitActivity({
    workspaceId,
    actorId,
    verb: 'team.member_removed',
    entityType: 'team',
    entityId: tid,
    entityTitle: teamName,
    meta: { targetUserId, role: target.role },
  });

  return { success: true };
}

/**
 * §22 — transfer ownership. The previous owner becomes an admin so the team
 * is never left ownerless. Re-authentication is enforced by the route layer.
 */
export async function transferTeamOwnership(
  actorId: string,
  teamId: string,
  input: TransferTeamOwnershipInput
) {
  const { team, membership: actorMem } = await requireTeamRole(teamId, actorId, ['owner']);
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const teamName = team.name || 'this team';

  if (input.newOwnerId === actorId) throw new Error('You already own this team.');
  const target = await teamMembership(tid, input.newOwnerId);
  if (!target) throw new Error('The new owner must already be a member of this team.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TeamMember.updateOne({ teamId: oid(tid), userId: oid(input.newOwnerId) }, { $set: { role: 'owner' } });
    await TeamMember.updateOne({ teamId: oid(tid), userId: oid(actorId) }, { $set: { role: 'admin' } });
  } else {
    for (const [k, v] of Array.from(devStore.teamMembers.entries())) {
      if (toId(v.teamId) !== tid) continue;
      if (toId(v.userId) === input.newOwnerId) v.role = 'owner';
      if (toId(v.userId) === actorId) v.role = 'admin';
      v.updatedAt = new Date();
      devStore.teamMembers.set(k, v);
    }
  }

  await notifyTeamOwnershipTransferred(actorId, input.newOwnerId, teamName, tid);
  await recordAuditEvent({
    userId: actorId,
    workspaceId,
    event: 'TEAM_OWNERSHIP_TRANSFERRED',
    target: { type: 'team', id: tid, name: teamName },
    metadata: { newOwnerId: input.newOwnerId, previousOwnerId: actorId, previousRole: actorMem.role },
  });
  await emitActivity({
    workspaceId,
    actorId,
    verb: 'team.ownership_transferred',
    entityType: 'team',
    entityId: tid,
    entityTitle: teamName,
    meta: { newOwnerId: input.newOwnerId },
  });

  return { success: true, ownerId: input.newOwnerId };
}


// --- Teams directory (§§4-8) -------------------------------------------------

/** Up to 4 member avatar URLs, used by team cards (§8). */
async function teamPreviewAvatars(teamId: string): Promise<string[]> {
  const out: string[] = [];
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const mates = await TeamMember.find({ teamId: oid(teamId) }).limit(4).lean();
    if (mates.length === 0) return out;
    const um = await batchUserMap(mates.map((m) => toId(m.userId)));
    for (const m of mates) {
      const av = um.get(toId(m.userId))?.avatarUrl;
      if (av) out.push(av);
    }
    return out;
  }
  const mates = Array.from(devStore.teamMembers.values())
    .filter((m) => toId(m.teamId) === teamId)
    .slice(0, 4);
  for (const m of mates) {
    const av = devStore.users.get(toId(m.userId))?.avatarUrl;
    if (av) out.push(av);
  }
  return out;
}

async function teamPreviewMembers(teamId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const mates = await TeamMember.find({ teamId: oid(teamId) }).limit(6).lean();
    if (mates.length === 0) return [];
    const um = await batchUserMap(mates.map((m) => toId(m.userId)));
    return mates.map((m) => {
      const u = um.get(toId(m.userId));
      return {
        id: toId(m.userId),
        name: u?.name || 'User',
        username: u?.username || '',
        avatarUrl: u?.avatarUrl || '',
      };
    });
  }
  const mates = Array.from(devStore.teamMembers.values())
    .filter((m) => toId(m.teamId) === teamId)
    .slice(0, 6);
  return mates.map((m) => {
    const u = devStore.users.get(toId(m.userId));
    return {
      id: toId(m.userId),
      name: u?.name || 'User',
      username: u?.username || '',
      avatarUrl: u?.avatarUrl || '',
    };
  });
}

function teamMatchesQuery(team: any, membershipsByTeam: Map<string, any>, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  if ((team.name || '').toLowerCase().includes(needle)) return true;
  if ((team.description || '').toLowerCase().includes(needle)) return true;
  // §6 -- searching a member name surfaces their team.
  const mem = membershipsByTeam.get(toId(team._id || team.id));
  const names = mem?.__memberNames;
  if (Array.isArray(names) && names.some((n: string) => n.toLowerCase().includes(needle))) return true;
  return false;
}

/**
 * §4/§7 -- the workspace team directory. Everything is resolved server-side
 * (§6 forbids unrestricted client-side scanning of the workspace).
 * Private teams are filtered out for non-members, non-admins (§13).
 */
export async function listTeams(viewerId: string, query: ListTeamsQuery) {
  // §40/§47 — an organization scope takes precedence over a workspace.
  let organizationId = (query.organizationId || '') as string;
  let workspaceId = (organizationId
    ? ''
    : query.workspaceId || '') as string;

  let allOrgIds: string[] = [];
  if (organizationId === 'all' || (!organizationId && !workspaceId)) {
    const { listMyOrganizations } = await import('./organizationService');
    const myOrgs = await listMyOrganizations(viewerId);
    allOrgIds = myOrgs.map((o: any) => toId(o.organizationId || o.id || o._id)).filter(Boolean);
    if (allOrgIds.length === 0) {
      workspaceId = (await resolveDefaultWorkspaceId(viewerId)) || '';
    }
  }

  if (!organizationId && !workspaceId && allOrgIds.length === 0) {
    return { data: [], mine: [], other: [], organizationId: null, workspaceId: null, nextCursor: null };
  }

  // §47 — membership in the owning scope is required.
  let isScopeAdmin = false;
  let scopeName = '';
  if (organizationId && organizationId !== 'all') {
    const orgMem = await getOrganizationMembership(organizationId, viewerId);
    if (!orgMem) throw new Error('Organization not found.');
    isScopeAdmin = orgMem.role === 'owner' || orgMem.role === 'admin';
    scopeName = await organizationName(organizationId);
  } else if (workspaceId) {
    const wsMem = await workspaceMembership(viewerId, workspaceId);
    if (!wsMem) throw new Error('Workspace not found.');
    isScopeAdmin = wsMem.role === 'owner' || wsMem.role === 'admin';
    scopeName = await workspaceName(workspaceId);
  }

  // Viewer memberships, with denormalized member names for search (§6).
  const mongoOk = await isMongoAvailable();
  const membershipsByTeam = new Map<string, any>();
  const myTeamIds = new Set<string>();
  const managedTeamIds = new Set<string>();
  if (mongoOk) {
    await connectDB();
    const rows = await TeamMember.find({ userId: oid(viewerId) }).lean();
    for (const r of rows as any[]) {
      membershipsByTeam.set(toId(r.teamId), r);
      myTeamIds.add(toId(r.teamId));
      if (r.role === 'owner' || r.role === 'admin') managedTeamIds.add(toId(r.teamId));
    }
  } else {
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.userId) !== viewerId) continue;
      membershipsByTeam.set(toId(m.teamId), m);
      myTeamIds.add(toId(m.teamId));
      if (m.role === 'owner' || m.role === 'admin') managedTeamIds.add(toId(m.teamId));
    }
  }

  // Attach searchable member names.
  const candidateIds = [...membershipsByTeam.keys()];
  if (candidateIds.length > 0) {
    const um = await batchUserMap(candidateIds);
    for (const tid of candidateIds) {
      const row: any[] = [];
      const tm = mongoOk
        ? await TeamMember.find({ teamId: oid(tid) }).select('userId').lean()
        : Array.from(devStore.teamMembers.values()).filter((m) => toId(m.teamId) === tid);
      for (const t of tm as any[]) {
        const u = um.get(toId(t.userId));
        if (u) row.push(`${u.name} ${u.username}`);
      }
      membershipsByTeam.get(tid).__memberNames = row;
    }
  }

  let teams: any[] = [];
  if (allOrgIds.length > 0) {
    if (mongoOk) {
      await connectDB();
      teams = await Team.find({
        organizationId: { $in: allOrgIds.map(oid) },
        deletedAt: null,
      }).sort({ name: 1 }).lean();
    } else {
      teams = Array.from(devStore.teams.values())
        .filter((t) => !t.deletedAt && allOrgIds.includes(toId(t.organizationId)))
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }
  } else {
    const scopeFilter: any = organizationId
      ? { organizationId: isOid(organizationId) ? oid(organizationId) : null }
      : { workspaceId: isOid(workspaceId) ? oid(workspaceId) : null, organizationId: null };
    if (mongoOk) {
      await connectDB();
      teams = await Team.find({ ...scopeFilter, deletedAt: null }).sort({ name: 1 }).lean();
    } else {
      teams = Array.from(devStore.teams.values())
        .filter((t) => {
          if (t.deletedAt) return false;
          return organizationId
            ? toId(t.organizationId) === organizationId
            : toId(t.workspaceId) === workspaceId && !toId(t.organizationId);
        })
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }
  }

  // §13 -- private teams are invisible to non-members.
  const visible = teams.filter((t: any) => {
    const tid = toId(t._id || t.id);
    if (myTeamIds.has(tid)) return true;
    if (t.visibility === 'private') return isScopeAdmin;
    return true;
  });

  // §7 filters.
  let filtered = visible;
  if (query.filter === 'mine') filtered = visible.filter((t: any) => myTeamIds.has(toId(t._id || t.id)));
  else if (query.filter === 'managed')
    filtered = visible.filter((t: any) => managedTeamIds.has(toId(t._id || t.id)));
  else if (query.filter === 'recent')
    filtered = [...visible].sort(
      (a: any, b: any) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()
    );

  if (query.q) filtered = filtered.filter((t: any) => teamMatchesQuery(t, membershipsByTeam, query.q!));

  const start = query.cursor ? Math.max(0, filtered.findIndex((t: any) => toId(t._id || t.id) === query.cursor) + 1) : 0;
  const page = filtered.slice(start, start + query.limit);

  const shaped: any[] = [];
  for (const t of page) {
    const tid = toId(t._id || t.id);
    const tOrgId = toId(t.organizationId);
    shaped.push({
      ...toJSON(t),
      id: tid,
      organizationId: tOrgId || organizationId || null,
      workspaceId: toId(t.workspaceId) || null,
      organizationName: tOrgId ? await organizationName(tOrgId) : (organizationId ? scopeName : undefined),
      workspaceName: workspaceId ? scopeName : undefined,
      myRole: membershipsByTeam.get(tid)?.role || null,
      previewAvatars: await teamPreviewAvatars(tid),
      previewMembers: await teamPreviewMembers(tid),
      counters: { members: t.counters?.members ?? 0, projects: await countTeamProjects(tid) },
    });
  }

  // §4 -- the directory splits into "my teams" and "other teams".
  const mine = shaped.filter((t) => t.myRole);
  const other = shaped.filter((t) => !t.myRole);

  return {
    data: shaped,
    mine,
    other,
    organizationId: organizationId || null,
    organizationName: organizationId ? scopeName : undefined,
    workspaceId: workspaceId || null,
    workspaceName: workspaceId ? scopeName : undefined,
    nextCursor: start + query.limit < filtered.length ? shaped[shaped.length - 1]?.id ?? null : null,
  };
}

/** §6 -- permission-aware search returning both teams and people (§58). */
export async function searchTeams(
  viewerId: string,
  workspaceId: string | undefined,
  q: string,
  limit = 20,
  organizationId?: string
) {
  const orgId = organizationId || '';
  const wsId: string = orgId ? '' : workspaceId || (await resolveDefaultWorkspaceId(viewerId)) || '';
  if (!orgId && !wsId) return { teams: [], people: [] };

  const needle = q.trim().toLowerCase();
  const dir = await listTeams(viewerId, {
    workspaceId: wsId,
    organizationId: orgId || undefined,
    q: needle,
    filter: 'all',
    limit,
  });

  const teams = dir.data.filter((t: any) => (t.name || '').toLowerCase().includes(needle)).slice(0, limit);

  // §58 -- people matches, restricted to workspace members and their teams.
  const mongoOk = await isMongoAvailable();
  const people: any[] = [];
  const seen = new Set<string>();
  for (const t of dir.data) {
    const tm = mongoOk
      ? await TeamMember.find({ teamId: oid(t.id) }).select('userId').lean()
      : Array.from(devStore.teamMembers.values()).filter((m) => toId(m.teamId) === t.id);
    for (const m of tm as any[]) {
      const uid = toId(m.userId);
      if (seen.has(uid)) continue;
      seen.add(uid);
      const u = mongoOk
        ? (await User.findById(uid).select('username name avatarUrl headline jobTitle').lean())
        : devStore.users.get(uid);
      if (!u) continue;
      const hay = `${(u as any).name || ''} ${(u as any).username || ''}`.toLowerCase();
      if (!hay.includes(needle)) continue;
      people.push({ ...memberShape(u), teamId: t.id, teamName: t.name });
      if (people.length >= limit) break;
    }
    if (people.length >= limit) break;
  }

  return { teams, people };
}

/** First active workspace for the viewer -- used when no workspaceId is supplied. */
async function resolveDefaultWorkspaceId(viewerId: string): Promise<string | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const wm = await WorkspaceMember.findOne({ userId: oid(viewerId), status: 'active' }).lean();
    return wm ? toId((wm as any).workspaceId) : null;
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.userId) === viewerId && m.status === 'active') return toId(m.workspaceId);
  }
  return null;
}

// --- Team <-> Project relationship (§§31-33) -----------------------------------

async function teamProjectIds(teamId: string): Promise<string[]> {
  const ids = new Set<string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const primary = await Project.find({ teamId: oid(teamId) }).select('_id').lean();
    for (const p of primary as any[]) ids.add(toId(p._id));
    const joined = await ProjectTeam.find({ teamId: oid(teamId) }).select('projectId').lean();
    for (const p of joined as any[]) ids.add(toId(p.projectId));
  } else {
    for (const p of devStore.projects.values()) if (toId(p.teamId) === teamId) ids.add(toId(p._id || p.id));
    for (const p of devStore.projectTeams.values()) if (toId(p.teamId) === teamId) ids.add(toId(p.projectId));
  }
  return [...ids];
}

/** §31 -- projects for a team, each re-checked against the viewer's project access. */
export async function listTeamProjects(viewerId: string, teamId: string) {
  const { canReadProject } = await import('../security/authorization');
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const teamName = team.name || 'this team';

  const ids = await teamProjectIds(tid);
  if (ids.length === 0) return [];

  const mongoOk = await isMongoAvailable();
  let projects: any[] = [];
  if (mongoOk) {
    await connectDB();
    projects = await Project.find({ _id: { $in: ids.map((i) => oid(i)) } }).sort({ name: 1 }).lean();
  } else {
    projects = ids.map((i) => devStore.projects.get(i)).filter(Boolean) as any[];
    projects.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  const out: any[] = [];
  for (const p of projects) {
    const j = toJSON(p);
    const pid = toId(p._id || p.id);
    // §74 -- never leak a project the viewer cannot read.
    if (!(await canReadProject(viewerId, j))) continue;
    const isPrimary = toId(j.teamId) === tid;
    let teamRole: string | null = isPrimary ? 'owner' : null;
    if (!teamRole) {
      const pt = mongoOk
        ? await ProjectTeam.findOne({ projectId: oid(pid), teamId: oid(tid) }).lean()
        : Array.from(devStore.projectTeams.values()).find((x) => toId(x.projectId) === pid && toId(x.teamId) === tid);
      teamRole = pt ? (pt as any).role : null;
    }
    out.push({
      ...j,
      id: pid,
      teamRole,
      isPrimaryTeam: isPrimary,
      counters: { ...(j.counters || {}), members: j.counters?.members ?? 0 },
    });
  }
  void teamName;
  return out;
}

/** §32/§33 -- link a team to a project. Project update rights are required. */
export async function assignTeamToProject(actorId: string, projectId: string, input: AssignTeamProjectInput) {
  const { canUpdateProject, canReadTeam } = await import('../security/authorization');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(projectId)) throw new Error('Project not found.');
    const project = await Project.findById(projectId).lean();
    if (!project) throw new Error('Project not found.');
    if (!(await canUpdateProject(actorId, toJSON(project)))) {
      throw new Error('You do not have permission to manage this project.');
    }
    const team = await Team.findOne({ _id: oid(input.teamId), deletedAt: null }).lean();
    if (!team) throw new Error('Team not found.');
    if (!(await canReadTeam(actorId, toJSON(team)))) throw new Error('Team not found.');
    if (toId((team as any).workspaceId) !== toId((project as any).workspaceId)) {
      throw new Error('A team and a project must belong to the same workspace.');
    }

    await ProjectTeam.updateOne(
      { projectId: oid(projectId), teamId: oid(input.teamId) },
      { $set: { role: input.role, createdBy: oid(actorId) } },
      { upsert: true }
    );
    if (input.setAsPrimary) {
      await Project.updateOne({ _id: oid(projectId) }, { $set: { teamId: oid(input.teamId) } });
    }

    const tid = toId(input.teamId);
    await recordAuditEvent({
      userId: actorId,
      workspaceId: toId((project as any).workspaceId),
      event: 'TEAM_PROJECT_ADDED',
      target: { type: 'project', id: projectId, name: (project as any).name },
      metadata: { teamId: tid, teamName: (team as any).name, role: input.role, primary: !!input.setAsPrimary },
    });
    await emitActivity({
      workspaceId: toId((project as any).workspaceId),
      projectId,
      actorId,
      verb: 'team.project_added',
      entityType: 'team',
      entityId: tid,
      entityTitle: (team as any).name || 'a team',
      meta: { projectId, projectName: (project as any).name, role: input.role },
    });
    return { success: true, teamId: tid, role: input.role, isPrimary: !!input.setAsPrimary };
  }

  const project = devStore.projects.get(projectId);
  if (!project) throw new Error('Project not found.');
  if (!(await canUpdateProject(actorId, toJSON(project)))) {
    throw new Error('You do not have permission to manage this project.');
  }
  const team = devStore.teams.get(input.teamId);
  if (!team || team.deletedAt) throw new Error('Team not found.');
  if (!(await canReadTeam(actorId, toJSON(team)))) throw new Error('Team not found.');
  if (toId(team.workspaceId) !== toId(project.workspaceId)) {
    throw new Error('A team and a project must belong to the same workspace.');
  }

  const key = `${projectId}:${input.teamId}`;
  devStore.projectTeams.set(key, {
    _id: key,
    projectId,
    teamId: input.teamId,
    role: input.role,
    createdBy: actorId,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  if (input.setAsPrimary) {
    project.teamId = input.teamId;
    devStore.projects.set(projectId, project);
  }
  return { success: true, teamId: input.teamId, role: input.role, isPrimary: !!input.setAsPrimary };
}

/** §33 -- unlink. Projects themselves are never deleted (§45). */
export async function removeTeamFromProject(actorId: string, projectId: string, teamId: string) {
  const { canUpdateProject, canReadTeam } = await import('../security/authorization');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(projectId)) throw new Error('Project not found.');
    const project = await Project.findById(projectId).lean();
    if (!project) throw new Error('Project not found.');
    if (!(await canUpdateProject(actorId, toJSON(project)))) {
      throw new Error('You do not have permission to manage this project.');
    }
    const team = await Team.findOne({ _id: oid(teamId), deletedAt: null }).lean();
    if (!team || !(await canReadTeam(actorId, toJSON(team)))) throw new Error('Team not found.');

    await ProjectTeam.deleteOne({ projectId: oid(projectId), teamId: oid(teamId) });
    await Project.updateOne({ _id: oid(projectId), teamId: oid(teamId) }, { $set: { teamId: null } });

    await recordAuditEvent({
      userId: actorId,
      workspaceId: toId((project as any).workspaceId),
      event: 'TEAM_PROJECT_REMOVED',
      target: { type: 'project', id: projectId, name: (project as any).name },
      metadata: { teamId, teamName: (team as any).name },
    });
    await emitActivity({
      workspaceId: toId((project as any).workspaceId),
      projectId,
      actorId,
      verb: 'team.project_removed',
      entityType: 'team',
      entityId: teamId,
      entityTitle: (team as any).name || 'a team',
      meta: { projectId, projectName: (project as any).name },
    });
    return { success: true };
  }

  const project = devStore.projects.get(projectId);
  if (!project) throw new Error('Project not found.');
  if (!(await canUpdateProject(actorId, toJSON(project)))) {
    throw new Error('You do not have permission to manage this project.');
  }
  const team = devStore.teams.get(teamId);
  if (!team || team.deletedAt) throw new Error('Team not found.');
  if (!(await canReadTeam(actorId, toJSON(team)))) throw new Error('Team not found.');

  devStore.projectTeams.delete(`${projectId}:${teamId}`);
  if (toId(project.teamId) === teamId) {
    project.teamId = null;
    devStore.projects.set(projectId, project);
  }
  return { success: true };
}

// --- Team tasks (§34) --------------------------------------------------------

/**
 * §34 -- consumes the existing Task system (§71 forbids a separate engine).
 * Returns tasks from the team's projects plus tasks assigned to its members.
 */
export async function listTeamTasks(viewerId: string, teamId: string, query: TeamTasksQuery) {
  const { canReadTask } = await import('../security/authorization');
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);

  const memberIds = new Set<string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await TeamMember.find({ teamId: oid(tid) }).select('userId').lean();
    for (const r of rows as any[]) memberIds.add(toId(r.userId));
  } else {
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.teamId) === tid) memberIds.add(toId(m.userId));
    }
  }

  const projectIds = await teamProjectIds(tid);
  const limit = query.limit || 100;

  let tasks: any[] = [];
  if (mongoOk) {
    await connectDB();
    const or: any[] = [];
    if (projectIds.length > 0) or.push({ projectId: { $in: projectIds.map((i) => oid(i)) } });
    if (memberIds.size > 0) or.push({ assigneeIds: { $in: [...memberIds].map((i) => oid(i)) } });
    if (or.length === 0) return [];
    const filter: any = { $or: or, archivedAt: null, trashedAt: null };
    if (query.status) filter.status = query.status;
    if (query.assigneeId) filter.assigneeIds = oid(query.assigneeId);
    tasks = await Task.find(filter).sort({ updatedAt: -1 }).limit(limit).lean();
  } else {
    tasks = Array.from(devStore.tasks.values())
      .filter((t) => {
        if (t.archivedAt || t.trashedAt) return false;
        if (query.status && t.status !== query.status) return false;
        if (query.assigneeId) {
          const a = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
          if (!a.includes(query.assigneeId)) return false;
        }
        const inProject = t.projectId && projectIds.includes(toId(t.projectId));
        const assigned = Array.isArray(t.assigneeIds) && t.assigneeIds.some((x: any) => memberIds.has(toId(x)));
        return Boolean(inProject || assigned);
      })
      .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
      .slice(0, limit);
  }

  const out: any[] = [];
  for (const t of tasks) {
    const j = toJSON(t);
    // §74 -- a task is only listed if the viewer could open it directly.
    if (!(await canReadTask(viewerId, j))) continue;
    const assigneeIds = Array.isArray(j.assigneeIds) ? j.assigneeIds.map(toId) : [];
    out.push({
      id: toId(j._id || j.id),
      workspaceId: toId(j.workspaceId),
      projectId: j.projectId ? toId(j.projectId) : null,
      title: j.title,
      status: j.status,
      priority: j.priority || 'medium',
      assigneeIds,
      teamMember: assigneeIds.some((a: string) => memberIds.has(a)),
      dueDate: j.dueDate || null,
      updatedAt: j.updatedAt || null,
    });
  }
  return out;
}

// --- Team activity (§§39-40) -------------------------------------------------

/** Team activity reuses the existing activity system (§40), filtered by entity. */
export async function listTeamActivity(viewerId: string, teamId: string, query: TeamActivityQuery) {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);

  // The viewer must be allowed to see the team at all (§74).
  const seen = await getTeam(tid, viewerId);
  if (!seen || (seen as any).forbidden) throw new Error('You do not have access to this team.');

  const mongoOk = await isMongoAvailable();
  const limit = query.limit || 40;

  if (mongoOk) {
    await connectDB();
    if (!isOid(tid)) return { data: [], nextCursor: null };
    const filter: any = { entityType: 'team', entityId: oid(tid) };
    if (query.cursor && isOid(query.cursor)) filter._id = { $lt: oid(query.cursor) };
    const events = await ActivityEvent.find(filter).sort({ _id: -1 }).limit(limit + 1).lean();
    const hasMore = events.length > limit;
    const page = events.slice(0, limit);
    return {
      data: page.map((e: any) => ({
        id: toId(e._id),
        verb: e.verb,
        entityType: e.entityType,
        entityId: toId(e.entityId),
        entityTitle: e.entityTitle,
        actor: { id: toId(e.actor?.id), name: e.actor?.name || 'User', avatarUrl: e.actor?.avatarUrl || '' },
        meta: e.meta || {},
        createdAt: e.createdAt,
      })),
      nextCursor: hasMore && page.length > 0 ? toId(page[page.length - 1]._id) : null,
    };
  }

  const all = devStore.activityEvents
    .filter((e: any) => e.entityType === 'team' && toId(e.entityId) === tid)
    .sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const startIdx = query.cursor ? all.findIndex((e: any) => toId(e._id) === query.cursor) + 1 : 0;
  const page = all.slice(startIdx, startIdx + limit);
  return {
    data: page.map((e: any) => ({
      id: toId(e._id),
      verb: e.verb,
      entityType: e.entityType,
      entityId: toId(e.entityId),
      entityTitle: e.entityTitle,
      actor: { id: toId(e.actor?.id), name: e.actor?.name || 'User', avatarUrl: e.actor?.avatarUrl || '' },
      meta: e.meta || {},
      createdAt: e.createdAt,
    })),
    nextCursor: startIdx + limit < all.length && page.length > 0 ? toId(page[page.length - 1]._id) : null,
  };
}

/**
 * §23/§25 — workspace members who can still be added to this team.
 * Excludes current members and anyone with a pending invitation.
 */
export async function listInvitablePeople(actorId: string, teamId: string, searchQuery?: string) {
  const { team, membership } = await requireTeamRole(teamId, actorId, ['owner', 'admin']);
  const tid = toId(team._id || team.id);
  const workspaceId = toId(team.workspaceId);
  const orgId = toId(team.organizationId);
  const projectId = toId(team.projectId);

  const mongoOk = await isMongoAvailable();
  const existing = new Set<string>();
  const invited = new Set<string>();

  if (mongoOk) {
    await connectDB();
    const mems = await TeamMember.find({ teamId: oid(tid) }).select('userId').lean();
    for (const m of mems as any[]) existing.add(toId(m.userId));
    const invs = await TeamInvitation.find({ teamId: oid(tid), status: 'pending' }).select('invitedUserId').lean();
    for (const i of invs as any[]) invited.add(toId(i.invitedUserId));

    const needle = (searchQuery || '').trim().replace(/^@/, '');
    if (needle.length >= 1) {
      // Dynamic search across users by username, name, or email
      const rx = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matched = await User.find({
        status: 'active',
        $or: [{ username: rx }, { name: rx }, { email: rx }],
      })
        .select('username name email avatarUrl headline jobTitle isVerified')
        .limit(20)
        .lean();

      return (matched as any[])
        .filter((u) => !existing.has(toId(u._id)))
        .map((u) => ({
          ...memberShape(u),
          email: u.email || undefined,
          isPending: invited.has(toId(u._id)),
        }));
    }

    // Default load: gather all eligible members in the team's scope (organization, space, or workspace)
    const eligibleUserIds = new Set<string>();
    if (orgId && isOid(orgId)) {
      const { OrganizationMember } = await import('@klyro/db');
      const orgMembers = await OrganizationMember.find({ organizationId: oid(orgId), status: 'active' })
        .select('userId')
        .lean();
      for (const m of orgMembers as any[]) eligibleUserIds.add(toId(m.userId));
    }
    if (projectId && isOid(projectId)) {
      const { ProjectMember } = await import('@klyro/db');
      const projMembers = await ProjectMember.find({ projectId: oid(projectId), status: 'active' })
        .select('userId')
        .lean();
      for (const m of projMembers as any[]) eligibleUserIds.add(toId(m.userId));
    }
    if (workspaceId && isOid(workspaceId)) {
      const wsMembers = await WorkspaceMember.find({ workspaceId: oid(workspaceId), status: 'active' })
        .select('userId role')
        .lean();
      for (const m of wsMembers as any[]) eligibleUserIds.add(toId(m.userId));
    }

    const ids = Array.from(eligibleUserIds).filter((u) => !existing.has(u) && !invited.has(u));
    if (ids.length === 0) return [];
    const users = await User.find({ _id: { $in: ids.map((i) => oid(i)) } })
      .select('username name email avatarUrl headline jobTitle isVerified')
      .limit(50)
      .lean();
    return (users as any[])
      .map((u) => ({
        ...memberShape(u),
        email: u.email || undefined,
      }))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  // devStore fallback
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.teamId) === tid) existing.add(toId(m.userId));
  }
  for (const i of devStore.teamInvitations.values()) {
    if (toId(i.teamId) === tid && i.status === 'pending') invited.add(toId(i.invitedUserId));
  }

  const needle = (searchQuery || '').trim().replace(/^@/, '').toLowerCase();
  if (needle.length >= 1) {
    const out: any[] = [];
    for (const u of devStore.users.values()) {
      const uid = toId((u as any)._id || (u as any).id);
      if (existing.has(uid)) continue;
      const uname = (u.username || '').toLowerCase();
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      if (uname.includes(needle) || name.includes(needle) || email.includes(needle)) {
        out.push({
          ...memberShape(u),
          email: u.email || undefined,
          isPending: invited.has(uid),
        });
        if (out.length >= 20) break;
      }
    }
    return out;
  }

  const eligibleUserIds = new Set<string>();
  if (orgId) {
    for (const m of devStore.organizationMembers.values()) {
      if (toId(m.organizationId) === orgId && (m.status || 'active') === 'active') {
        eligibleUserIds.add(toId(m.userId));
      }
    }
  }
  if (projectId) {
    for (const m of devStore.projectMembers.values()) {
      if (toId(m.projectId) === projectId && (m.status || 'active') === 'active') {
        eligibleUserIds.add(toId(m.userId));
      }
    }
  }
  if (workspaceId) {
    for (const m of devStore.workspaceMembers.values()) {
      if (toId(m.workspaceId) === workspaceId && m.status === 'active') {
        eligibleUserIds.add(toId(m.userId));
      }
    }
  }

  const out: any[] = [];
  for (const uid of eligibleUserIds) {
    if (existing.has(uid) || invited.has(uid)) continue;
    const u = devStore.users.get(uid);
    if (!u) continue;
    out.push({
      ...memberShape(u),
      email: u.email || undefined,
    });
  }
  out.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  void membership;
  return out;
}
