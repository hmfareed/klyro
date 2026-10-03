import mongoose from 'mongoose';
import {
  connectDB,
  Team,
  TeamMember,
  TeamInvitation,
  Project,
  ProjectMember,
  ProjectTeam,
  User,
  Invitation,
  WorkspaceMember,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type {
  CreateSpaceTeamInput,
  InviteToSpaceTeamInput,
  SpaceTeamInviteOutcome,
  TeamRole,
} from '@klyro/types';
import { canReadProject, canUpdateProject, canManageTeamMembers } from '../security/authorization';
import { resolveUserId } from './followService';
import { notifyTeamInvite, notifyOrganizationInvite } from './notificationService';
import { recordAuditEvent } from '../security/auditService';
import { emitActivity } from './activityService';
import { generateCryptoToken, hashToken } from '../auth';
import { sendOrganizationInvitationEmail } from './emailService';

const INVITE_TTL_MS = 7 * 24 * 3600 * 1000; // 7 days

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeTeamName(name: string): string {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function slugify(name: string): string {
  const base = normalizeTeamName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'subteam';
}

function isEmail(str: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str.trim());
}

async function loadProject(projectId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(projectId)) return null;
    return await Project.findById(projectId).lean();
  }
  return devStore.projects.get(projectId) || null;
}

async function loadTeam(teamId: string): Promise<any | null> {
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

async function assertSpaceTeamNameAvailable(
  projectId: string,
  normalizedName: string,
  excludeTeamId?: string
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const clash = await Team.findOne({
      projectId: oid(projectId),
      scope: 'space',
      normalizedName,
      deletedAt: null,
      ...(excludeTeamId ? { _id: { $ne: oid(excludeTeamId) } } : {}),
    })
      .select('_id name')
      .lean();
    if (clash) {
      throw new Error(`A team named "${(clash as any).name}" already exists in this space.`);
    }
    return;
  }
  for (const t of devStore.teams.values()) {
    if (t.deletedAt || t.scope !== 'space') continue;
    if (toId(t.projectId) !== projectId) continue;
    if (excludeTeamId && toId(t._id || t.id) === excludeTeamId) continue;
    if (String(t.normalizedName || normalizeTeamName(t.name || '')) === normalizedName) {
      throw new Error(`A team named "${t.name}" already exists in this space.`);
    }
  }
}

async function buildUniqueSpaceTeamSlug(
  projectId: string,
  name: string,
  excludeTeamId?: string
): Promise<string> {
  const base = slugify(name);
  const mongoOk = await isMongoAvailable();
  const taken = new Set<string>();

  if (mongoOk) {
    await connectDB();
    const rows = await Team.find({
      projectId: oid(projectId),
      scope: 'space',
      deletedAt: null,
      ...(excludeTeamId ? { _id: { $ne: oid(excludeTeamId) } } : {}),
    })
      .select('slug')
      .lean();
    for (const r of rows as any[]) taken.add(r.slug);
  } else {
    for (const t of devStore.teams.values()) {
      if (t.deletedAt || t.scope !== 'space') continue;
      if (toId(t.projectId) !== projectId) continue;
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

async function batchUserMap(ids: string[]): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const users = await User.find({ _id: { $in: uniq.map(oid) } })
      .select('username name avatarUrl email jobTitle')
      .lean();
    for (const u of users) {
      const id = toId((u as any)._id);
      map.set(id, {
        id,
        username: (u as any).username || '',
        name: (u as any).name || 'User',
        avatarUrl: (u as any).avatarUrl || '',
        email: (u as any).email || '',
        jobTitle: (u as any).jobTitle || '',
      });
    }
    return map;
  }
  for (const id of uniq) {
    const u = devStore.users.get(id);
    if (u) {
      map.set(id, {
        id,
        username: u.username || '',
        name: u.name || 'User',
        avatarUrl: u.avatarUrl || '',
        email: u.email || '',
        jobTitle: u.jobTitle || '',
      });
    }
  }
  return map;
}

/**
 * Lists all sub-teams created under a given Space (Project).
 * Requires viewer to have read access to the space.
 */
export async function listSpaceTeams(viewerId: string, projectId: string) {
  const project = await loadProject(projectId);
  if (!project) throw new Error('Space not found.');
  if (!(await canReadProject(viewerId, project))) {
    throw new Error('You do not have access to this space.');
  }

  const pid = toId(project._id || project.id);
  const mongoOk = await isMongoAvailable();
  let teams: any[] = [];

  if (mongoOk) {
    await connectDB();
    teams = await Team.find({
      projectId: oid(pid),
      scope: 'space',
      deletedAt: null,
    })
      .sort({ createdAt: 1 })
      .lean();
  } else {
    teams = Array.from(devStore.teams.values()).filter(
      (t) => t.scope === 'space' && toId(t.projectId) === pid && !t.deletedAt
    );
    teams.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  // Enrich with viewer's role and member previews
  const out: any[] = [];
  for (const rawTeam of teams) {
    const t = toJSON(rawTeam);
    const tid = toId(t.id || t._id);

    let myRole: string | null = null;
    let memberAvatars: string[] = [];
    let memberCount = t.counters?.members ?? 0;

    if (mongoOk) {
      const myMem = await TeamMember.findOne({ teamId: oid(tid), userId: oid(viewerId) }).lean();
      if (myMem) myRole = (myMem as any).role;

      const mems = await TeamMember.find({ teamId: oid(tid) }).sort({ joinedAt: 1 }).limit(5).lean();
      const userIds = mems.map((m: any) => toId(m.userId));
      const uMap = await batchUserMap(userIds);
      memberAvatars = userIds.map((id) => uMap.get(id)?.avatarUrl || '').filter(Boolean);
      memberCount = await TeamMember.countDocuments({ teamId: oid(tid) });
    } else {
      const myMem = devStore.teamMembers.get(`${tid}:${viewerId}`);
      if (myMem) myRole = myMem.role;

      const mems = Array.from(devStore.teamMembers.values())
        .filter((m) => toId(m.teamId) === tid)
        .slice(0, 5);
      const userIds = mems.map((m) => toId(m.userId));
      const uMap = await batchUserMap(userIds);
      memberAvatars = userIds.map((id) => uMap.get(id)?.avatarUrl || '').filter(Boolean);
      memberCount = Array.from(devStore.teamMembers.values()).filter((m) => toId(m.teamId) === tid).length;
    }

    out.push({
      ...t,
      id: tid,
      myRole,
      memberCount,
      memberAvatars,
    });
  }

  return out;
}

/**
 * Creates a sub-team under a given space.
 * Enforces:
 * 1. Project must belong to an organization (org spaces only).
 * 2. Actor must have permission to update/manage the project.
 * 3. Initial lead/owner is assigned.
 * 4. Automatic link in ProjectTeam.
 * 5. Handles initial invites with "Accept first" requirement.
 */
export async function createSpaceTeam(actorId: string, projectId: string, input: CreateSpaceTeamInput) {
  const project = await loadProject(projectId);
  if (!project) throw new Error('Space not found.');

  // User Decision 2: Sub-teams are for organization spaces only
  const orgId = toId(project.organizationId);
  if (!orgId) {
    throw new Error('Sub-teams can only be created in organization spaces.');
  }

  if (!(await canUpdateProject(actorId, project))) {
    throw new Error('You do not have permission to create teams in this space.');
  }

  const pid = toId(project._id || project.id);
  const normalizedName = normalizeTeamName(input.name);
  if (normalizedName.length < 2) {
    throw new Error('Team name must be at least 2 characters.');
  }

  await assertSpaceTeamNameAvailable(pid, normalizedName);
  const slug = await buildUniqueSpaceTeamSlug(pid, normalizedName);

  const description = (input.description || '').trim().slice(0, 500);
  const color = input.color || '#2563EB';
  const icon = input.icon || 'code';
  const leadUserId = input.leadUserId && isOid(input.leadUserId) ? input.leadUserId : actorId;

  const mongoOk = await isMongoAvailable();
  let createdTeamId = '';
  let teamDoc: any = null;

  if (mongoOk) {
    await connectDB();
    const created = await Team.create({
      workspaceId: project.workspaceId ? oid(toId(project.workspaceId)) : null,
      organizationId: oid(orgId),
      scope: 'space',
      projectId: oid(pid),
      name: normalizedName,
      normalizedName,
      slug,
      description,
      color,
      icon,
      visibility: 'workspace',
      createdBy: oid(actorId),
      counters: { members: 1, projects: 1 },
    });
    createdTeamId = toId(created._id);
    teamDoc = created.toObject();

    // Assign owner/lead to TeamMember
    await TeamMember.create({
      teamId: created._id,
      organizationId: oid(orgId),
      userId: oid(leadUserId),
      role: 'owner',
      joinedAt: new Date(),
    });

    // Ensure lead is also a project member
    const pm = await ProjectMember.findOne({ projectId: oid(pid), userId: oid(leadUserId) }).lean();
    if (!pm) {
      await ProjectMember.create({
        projectId: oid(pid),
        workspaceId: project.workspaceId,
        userId: oid(leadUserId),
        role: 'contributor',
        status: 'active',
      });
      await Project.updateOne({ _id: oid(pid) }, { $inc: { 'counters.members': 1 } });
    }

    // Link ProjectTeam so task/project queries know this team contributes to the space
    await ProjectTeam.updateOne(
      { projectId: oid(pid), teamId: created._id },
      { $set: { role: 'contributor', createdBy: oid(actorId) } },
      { upsert: true }
    );
  } else {
    createdTeamId = new mongoose.Types.ObjectId().toString();
    teamDoc = {
      _id: createdTeamId,
      id: createdTeamId,
      workspaceId: toId(project.workspaceId) || null,
      organizationId: orgId,
      scope: 'space',
      projectId: pid,
      name: normalizedName,
      normalizedName,
      slug,
      description,
      color,
      icon,
      visibility: 'workspace',
      avatarUrl: '',
      createdBy: actorId,
      counters: { members: 1, projects: 1 },
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.teams.set(createdTeamId, teamDoc);

    const mid = new mongoose.Types.ObjectId().toString();
    devStore.teamMembers.set(`${createdTeamId}:${leadUserId}`, {
      _id: mid,
      id: mid,
      teamId: createdTeamId,
      organizationId: orgId,
      userId: leadUserId,
      role: 'owner',
      joinedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Ensure lead is project member in devStore
    const pmKey = `${pid}:${leadUserId}`;
    if (!devStore.projectMembers.has(pmKey)) {
      devStore.projectMembers.set(pmKey, {
        _id: pmKey,
        id: pmKey,
        projectId: pid,
        workspaceId: toId(project.workspaceId),
        userId: leadUserId,
        role: 'contributor',
        status: 'active',
        joinedAt: new Date(),
      });
      project.counters = project.counters || { members: 0, stars: 0, bookmarks: 0 };
      project.counters.members = (project.counters.members || 0) + 1;
      devStore.projects.set(pid, project);
    }

    const ptKey = `${pid}:${createdTeamId}`;
    devStore.projectTeams.set(ptKey, {
      _id: ptKey,
      projectId: pid,
      teamId: createdTeamId,
      role: 'contributor',
      createdBy: actorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Audit and activity
  await recordAuditEvent({
    userId: actorId,
    workspaceId: toId(project.workspaceId) || null,
    event: 'TEAM_CREATED',
    target: { type: 'team', id: createdTeamId, name: normalizedName },
    metadata: { scope: 'space', projectId: pid, organizationId: orgId },
  });

  await emitActivity({
    workspaceId: toId(project.workspaceId) || undefined,
    projectId: pid,
    actorId,
    verb: 'team.created',
    entityType: 'team',
    entityId: createdTeamId,
    entityTitle: normalizedName,
    meta: { scope: 'space', projectId: pid, spaceName: project.name },
  });

  // Handle initial invites if provided (User Decision 4: Accept first!)
  let inviteResults: SpaceTeamInviteOutcome[] = [];
  if (input.invites && input.invites.length > 0) {
    inviteResults = await inviteToSpaceTeam(actorId, createdTeamId, {
      invites: input.invites,
      role: input.inviteRole || 'member',
      message: '',
    });
  }

  return {
    ...toJSON(teamDoc),
    id: createdTeamId,
    myRole: leadUserId === actorId ? ('owner' as const) : null,
    inviteResults,
  };
}

/**
 * Dry-run preview of invite entries (email or username).
 * Allows UI chips to color-code what will happen before submission.
 */
export async function previewSpaceTeamInvites(
  actorId: string,
  teamId: string,
  invites: string[]
): Promise<SpaceTeamInviteOutcome[]> {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  const orgId = toId(team.organizationId);
  const pid = toId(team.projectId);

  const mongoOk = await isMongoAvailable();
  const outcomes: SpaceTeamInviteOutcome[] = [];

  for (const raw of invites) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (isEmail(trimmed)) {
      const emailLower = trimmed.toLowerCase();
      // Check if matches an existing user
      let matchedUser: any = null;
      if (mongoOk) {
        await connectDB();
        matchedUser = await User.findOne({ email: emailLower }).lean();
      } else {
        for (const u of devStore.users.values()) {
          if ((u.email || '').toLowerCase() === emailLower) {
            matchedUser = u;
            break;
          }
        }
      }

      if (matchedUser) {
        const uid = toId(matchedUser._id || matchedUser.id);
        const outcome = await evaluateUserInvite(uid, team, orgId, pid, trimmed);
        outcomes.push(outcome);
      } else {
        // Outside user: will get an organization invitation with teamIds and projectId
        outcomes.push({
          input: trimmed,
          status: 'invited',
          email: emailLower,
          channel: 'org_invite',
        });
      }
      continue;
    }

    // Username or ID
    const resolvedId = await resolveUserId(trimmed);
    if (!resolvedId) {
      outcomes.push({
        input: trimmed,
        status: 'skipped',
        reason: 'User not found in Klyro.',
      });
      continue;
    }

    const outcome = await evaluateUserInvite(resolvedId, team, orgId, pid, trimmed);
    outcomes.push(outcome);
  }

  return outcomes;
}

async function evaluateUserInvite(
  userId: string,
  team: any,
  orgId: string,
  projectId: string,
  input: string
): Promise<SpaceTeamInviteOutcome> {
  const tid = toId(team._id || team.id);
  const mongoOk = await isMongoAvailable();

  // 1. Is user already a member of this sub-team?
  let isTeamMember = false;
  if (mongoOk) {
    const mem = await TeamMember.findOne({ teamId: oid(tid), userId: oid(userId) }).lean();
    isTeamMember = Boolean(mem);
  } else {
    isTeamMember = devStore.teamMembers.has(`${tid}:${userId}`);
  }
  if (isTeamMember) {
    return { input, status: 'already_member' };
  }

  // 2. Is there a pending team invitation?
  let isPending = false;
  if (mongoOk) {
    const inv = await TeamInvitation.findOne({
      teamId: oid(tid),
      invitedUserId: oid(userId),
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }).lean();
    isPending = Boolean(inv);
  } else {
    for (const inv of devStore.teamInvitations.values()) {
      if (
        toId(inv.teamId) === tid &&
        toId(inv.invitedUserId) === userId &&
        inv.status === 'pending' &&
        new Date(inv.expiresAt).getTime() > Date.now()
      ) {
        isPending = true;
        break;
      }
    }
  }
  if (isPending) {
    return { input, status: 'already_invited' };
  }

  // 3. Is user a member of the organization?
  let isOrgMember = false;
  if (mongoOk) {
    const { OrganizationMember } = await import('@klyro/db');
    const orgMem = await OrganizationMember.findOne({
      organizationId: oid(orgId),
      userId: oid(userId),
      status: 'active',
    }).lean();
    isOrgMember = Boolean(orgMem);
  } else {
    const orgMem = devStore.organizationMembers.get(`${orgId}:${userId}`);
    isOrgMember = Boolean(orgMem && orgMem.status === 'active');
  }

  if (isOrgMember) {
    // Org member: sends sub-team invitation ("Accept first" rule)
    return {
      input,
      status: 'invited',
      targetUserId: userId,
      channel: 'team_invite',
    };
  }

  // Not in org: will receive full invitation (org + space + team)
  return {
    input,
    status: 'invited',
    targetUserId: userId,
    channel: 'org_invite',
  };
}

/**
 * Invites users or emails to a space sub-team.
 * Follows User Decision 4: "Accept first" (sends an invitation for the recipient to accept).
 */
export async function inviteToSpaceTeam(
  actorId: string,
  teamId: string,
  input: InviteToSpaceTeamInput
): Promise<SpaceTeamInviteOutcome[]> {
  const team = await loadTeam(teamId);
  if (!team) throw new Error('Team not found.');
  if (!(await canManageTeamMembers(actorId, team))) {
    throw new Error('You do not have permission to invite members to this team.');
  }

  const tid = toId(team._id || team.id);
  const orgId = toId(team.organizationId);
  const pid = toId(team.projectId);
  const teamName = team.name || 'this team';
  const role: TeamRole = input.role || 'member';
  const message = (input.message || '').trim().slice(0, 300);

  const mongoOk = await isMongoAvailable();
  const outcomes: SpaceTeamInviteOutcome[] = [];

  for (const raw of input.invites) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Handle email
    if (isEmail(trimmed)) {
      const emailLower = trimmed.toLowerCase();
      let matchedUser: any = null;
      if (mongoOk) {
        await connectDB();
        matchedUser = await User.findOne({ email: emailLower }).lean();
      } else {
        for (const u of devStore.users.values()) {
          if ((u.email || '').toLowerCase() === emailLower) {
            matchedUser = u;
            break;
          }
        }
      }

      if (matchedUser) {
        const uid = toId(matchedUser._id || matchedUser.id);
        const res = await dispatchUserInvite(actorId, uid, team, orgId, pid, role, message, trimmed);
        outcomes.push(res);
      } else {
        // External user by email: create organization invitation with teamIds & projectId
        const res = await dispatchExternalEmailInvite(actorId, emailLower, team, orgId, pid, role, message);
        outcomes.push(res);
      }
      continue;
    }

    // Handle username / userId
    const resolvedId = await resolveUserId(trimmed);
    if (!resolvedId) {
      outcomes.push({
        input: trimmed,
        status: 'skipped',
        reason: 'User not found in Klyro.',
      });
      continue;
    }

    const res = await dispatchUserInvite(actorId, resolvedId, team, orgId, pid, role, message, trimmed);
    outcomes.push(res);
  }

  return outcomes;
}

async function dispatchUserInvite(
  actorId: string,
  targetUserId: string,
  team: any,
  orgId: string,
  projectId: string,
  role: TeamRole,
  message: string,
  inputStr: string
): Promise<SpaceTeamInviteOutcome> {
  const tid = toId(team._id || team.id);
  const mongoOk = await isMongoAvailable();

  // Check if already a member
  let alreadyMember = false;
  if (mongoOk) {
    const m = await TeamMember.findOne({ teamId: oid(tid), userId: oid(targetUserId) }).lean();
    alreadyMember = Boolean(m);
  } else {
    alreadyMember = devStore.teamMembers.has(`${tid}:${targetUserId}`);
  }
  if (alreadyMember) {
    return { input: inputStr, status: 'already_member' };
  }

  // Check if pending
  let pendingInvite = false;
  if (mongoOk) {
    const inv = await TeamInvitation.findOne({
      teamId: oid(tid),
      invitedUserId: oid(targetUserId),
      status: 'pending',
    }).lean();
    if (inv && new Date((inv as any).expiresAt).getTime() > Date.now()) {
      pendingInvite = true;
    }
  } else {
    for (const inv of devStore.teamInvitations.values()) {
      if (
        toId(inv.teamId) === tid &&
        toId(inv.invitedUserId) === targetUserId &&
        inv.status === 'pending' &&
        new Date(inv.expiresAt).getTime() > Date.now()
      ) {
        pendingInvite = true;
        break;
      }
    }
  }
  if (pendingInvite) {
    return { input: inputStr, status: 'already_invited' };
  }

  // Check if already in the organization or workspace
  let inOrgOrWs = false;
  const workspaceId = toId(team.workspaceId);
  if (mongoOk) {
    if (orgId && isOid(orgId)) {
      const { OrganizationMember } = await import('@klyro/db');
      const om = await OrganizationMember.findOne({ organizationId: oid(orgId), userId: oid(targetUserId) }).lean();
      inOrgOrWs = Boolean(om);
    } else if (workspaceId && isOid(workspaceId)) {
      const wm = await WorkspaceMember.findOne({ workspaceId: oid(workspaceId), userId: oid(targetUserId) }).lean();
      inOrgOrWs = Boolean(wm);
    }
    if (!inOrgOrWs && projectId && isOid(projectId)) {
      const { ProjectMember } = await import('@klyro/db');
      const pm = await ProjectMember.findOne({ projectId: oid(projectId), userId: oid(targetUserId), status: 'active' }).lean();
      inOrgOrWs = Boolean(pm);
    }
  } else {
    if (orgId) {
      inOrgOrWs = Boolean(devStore.organizationMembers.get(`${orgId}:${targetUserId}`));
    } else if (workspaceId) {
      inOrgOrWs = Array.from(devStore.workspaceMembers.values()).some(
        (m) => toId(m.workspaceId) === workspaceId && toId(m.userId) === targetUserId
      );
    }
    if (!inOrgOrWs && projectId) {
      const pm = devStore.projectMembers.get(`${projectId}:${targetUserId}`);
      inOrgOrWs = Boolean(pm && (pm.status || 'active') === 'active');
    }
  }

  if (inOrgOrWs) {
    // Org/workspace member: create TeamInvitation
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    if (mongoOk) {
      await TeamInvitation.create({
        teamId: oid(tid),
        organizationId: isOid(orgId) ? oid(orgId) : undefined,
        invitedUserId: oid(targetUserId),
        invitedByUserId: oid(actorId),
        role,
        message,
        status: 'pending',
        expiresAt,
      });
    } else {
      const invId = new mongoose.Types.ObjectId().toString();
      devStore.teamInvitations.set(invId, {
        _id: invId,
        id: invId,
        teamId: tid,
        organizationId: orgId || null,
        invitedUserId: targetUserId,
        invitedByUserId: actorId,
        role,
        message,
        status: 'pending',
        expiresAt,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    await notifyTeamInvite(targetUserId, actorId, team.name || 'this team');
    return {
      input: inputStr,
      status: 'invited',
      targetUserId,
      channel: 'team_invite',
    };
  }

  // Not in org: create Organization Invitation with teamIds = [tid] and projectId
  const rawToken = generateCryptoToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 86400000);

  const scope = orgId ? 'organization' : 'workspace';
  if (mongoOk) {
    await Invitation.create({
      scope,
      organizationId: isOid(orgId) ? oid(orgId) : undefined,
      workspaceId: !orgId && isOid(workspaceId) ? oid(workspaceId) : undefined,
      projectId: isOid(projectId) ? oid(projectId) : undefined,
      teamIds: [oid(tid)],
      userId: oid(targetUserId),
      role: 'member',
      kind: 'user',
      tokenHash,
      maxUses: 1,
      usedCount: 0,
      expiresAt,
      status: 'pending',
      invitedBy: oid(actorId),
    });
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    devStore.invitations.set(id, {
      _id: id,
      id,
      scope,
      organizationId: orgId || null,
      workspaceId: !orgId ? workspaceId : null,
      projectId,
      teamIds: [tid],
      userId: targetUserId,
      role: 'member',
      kind: 'user',
      tokenHash,
      maxUses: 1,
      usedCount: 0,
      expiresAt,
      status: 'pending',
      invitedBy: actorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Notify user in-app
  const { Organization } = await import('@klyro/db');
  let orgName = 'Organization';
  if (mongoOk) {
    const org = await Organization.findById(orgId).select('name').lean();
    if (org) orgName = (org as any).name;
  } else {
    orgName = devStore.organizations.get(orgId)?.name || orgName;
  }

  await notifyOrganizationInvite(
    targetUserId,
    actorId,
    orgName,
    orgId,
    rawToken,
    'member',
    [team.name || 'Sub-team']
  );

  return {
    input: inputStr,
    status: 'invited',
    targetUserId,
    channel: 'org_invite',
  };
}

async function dispatchExternalEmailInvite(
  actorId: string,
  email: string,
  team: any,
  orgId: string,
  projectId: string,
  role: TeamRole,
  message: string
): Promise<SpaceTeamInviteOutcome> {
  const tid = toId(team._id || team.id);
  const mongoOk = await isMongoAvailable();

  const rawToken = generateCryptoToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const workspaceId = toId(team.workspaceId);
  const scope = orgId ? 'organization' : 'workspace';
  if (mongoOk) {
    await connectDB();
    await Invitation.create({
      scope,
      organizationId: isOid(orgId) ? oid(orgId) : undefined,
      workspaceId: !orgId && isOid(workspaceId) ? oid(workspaceId) : undefined,
      projectId: isOid(projectId) ? oid(projectId) : undefined,
      teamIds: [oid(tid)],
      email,
      role: 'member',
      kind: 'email',
      tokenHash,
      maxUses: 1,
      usedCount: 0,
      expiresAt,
      status: 'pending',
      invitedBy: oid(actorId),
    });
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    devStore.invitations.set(id, {
      _id: id,
      id,
      scope,
      organizationId: orgId || null,
      workspaceId: !orgId ? workspaceId : null,
      projectId,
      teamIds: [tid],
      email,
      role: 'member',
      kind: 'email',
      tokenHash,
      maxUses: 1,
      usedCount: 0,
      expiresAt,
      status: 'pending',
      invitedBy: actorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Send invitation email
  let inviterName = 'A team member';
  if (mongoOk) {
    const u = await User.findById(actorId).select('name username').lean();
    if (u) inviterName = (u as any).name || (u as any).username || inviterName;
  } else {
    const u = devStore.users.get(actorId);
    if (u) inviterName = u.name || u.username || inviterName;
  }

  let orgName = 'Organization';
  if (mongoOk) {
    const { Organization } = await import('@klyro/db');
    const org = await Organization.findById(orgId).select('name').lean();
    if (org) orgName = (org as any).name;
  } else {
    orgName = devStore.organizations.get(orgId)?.name || orgName;
  }

  try {
    await sendOrganizationInvitationEmail({
      to: email,
      inviterName,
      orgName,
      role: 'member',
      inviteUrl: `${appUrl}/invite/${rawToken}`,
      teamNames: [team.name || 'Sub-team'],
    });
  } catch (err: any) {
    console.error(`[spaceTeamService] Failed to send email invite to ${email}:`, err.message);
  }

  return {
    input: email,
    status: 'invited',
    email,
    channel: 'org_invite',
  };
}

/**
 * Membership nesting cleanup:
 * When a user is removed from a space, they are automatically removed from all sub-teams of that space.
 */
export async function onSpaceMemberRemoved(projectId: string, userId: string) {
  const pid = toId(projectId);
  const uid = toId(userId);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const subTeams = await Team.find({ projectId: oid(pid), scope: 'space' }).select('_id').lean();
    const teamIds = subTeams.map((t: any) => t._id);
    if (teamIds.length > 0) {
      await TeamMember.deleteMany({ teamId: { $in: teamIds }, userId: oid(uid) });
      await Team.updateMany({ _id: { $in: teamIds } }, { $inc: { 'counters.members': -1 } });
      await Team.updateMany({ _id: { $in: teamIds }, 'counters.members': { $lt: 0 } }, { $set: { 'counters.members': 0 } });
    }
  } else {
    for (const [key, mem] of devStore.teamMembers.entries()) {
      if (toId(mem.userId) === uid) {
        const team = devStore.teams.get(toId(mem.teamId));
        if (team && team.scope === 'space' && toId(team.projectId) === pid) {
          devStore.teamMembers.delete(key);
          team.counters = team.counters || { members: 0 };
          team.counters.members = Math.max(0, (team.counters.members || 1) - 1);
          devStore.teams.set(toId(team._id || team.id), team);
        }
      }
    }
  }
}

/**
 * When a space is deleted, soft-delete all its sub-teams.
 */
export async function onSpaceDeleted(projectId: string) {
  const pid = toId(projectId);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    await Team.updateMany(
      { projectId: oid(pid), scope: 'space' },
      { $set: { deletedAt: new Date() } }
    );
  } else {
    for (const team of devStore.teams.values()) {
      if (team.scope === 'space' && toId(team.projectId) === pid) {
        team.deletedAt = new Date();
      }
    }
  }
}
