import mongoose from 'mongoose';
import {
  connectDB,
  User,
  WorkspaceMember,
  ProjectMember,
  Team,
  TeamMember,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { shareWorkspace, shareTeam } from './activityService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function personShape(u: any, extra?: Record<string, any>) {
  const j = toJSON(u);
  return {
    id: j.id,
    username: j.username || '',
    name: j.name || 'User',
    headline: j.headline || '',
    jobTitle: j.jobTitle || '',
    avatarUrl: j.avatarUrl || '',
    location: j.location || '',
    isVerified: Boolean(j.isVerified),
    ...(extra || {}),
  };
}

async function blockedIdSet(userId: string): Promise<Set<string>> {
  const set = new Set<string>([userId]);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { UserBlock } = await import('@klyro/db');
    const rows = await UserBlock.find({
      $or: [{ blockerId: oid(userId) }, { blockedId: oid(userId) }],
    })
      .select('blockerId blockedId')
      .lean();
    for (const r of rows) {
      set.add(toId(r.blockerId));
      set.add(toId(r.blockedId));
    }
    return set;
  }
  for (const r of devStore.userBlocks.values()) {
    if (toId(r.blockerId) === userId) set.add(toId(r.blockedId));
    if (toId(r.blockedId) === userId) set.add(toId(r.blockerId));
  }
  return set;
}

/** Workspace ids where the user is an active member (or owner). */
async function myWorkspaceIds(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await WorkspaceMember.find({ userId: oid(userId), status: 'active' }).select('workspaceId').lean();
    for (const r of rows) out.add(toId(r.workspaceId));
    const { Workspace } = await import('@klyro/db');
    const owned = await Workspace.find({ ownerId: oid(userId) }).select('_id').lean();
    for (const w of owned) out.add(toId((w as any)._id));
    return out;
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.userId) === userId && m.status === 'active') out.add(toId(m.workspaceId));
  }
  for (const [id, w] of devStore.workspaces.entries()) {
    if (toId(w.ownerId) === userId) out.add(id);
  }
  return out;
}

async function myProjectIds(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { Project } = await import('@klyro/db');
    const owned = await Project.find({ ownerId: oid(userId) }).select('_id').lean();
    for (const p of owned) out.add(toId((p as any)._id));
    const rows = await ProjectMember.find({ userId: oid(userId), status: 'active' }).select('projectId').lean();
    for (const r of rows) out.add(toId(r.projectId));
    return out;
  }
  for (const [id, p] of devStore.projects.entries()) {
    if (toId(p.ownerId) === userId) out.add(id);
  }
  for (const m of devStore.projectMembers.values()) {
    if (toId(m.userId) === userId && (m.status || 'active') === 'active') out.add(toId(m.projectId));
  }
  return out;
}

async function myTeamMap(userId: string): Promise<Map<string, string>> {
  // teamId -> team name for teams I belong to.
  const map = new Map<string, string>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await TeamMember.find({ userId: oid(userId) }).select('teamId').lean();
    const teams = await Team.find({ _id: { $in: rows.map((r) => r.teamId) } }).select('name').lean();
    for (const t of teams) map.set(toId((t as any)._id), (t as any).name || 'Team');
    return map;
  }
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.userId) === userId) {
      const t = devStore.teams.get(toId(m.teamId));
      if (t) map.set(toId(m.teamId), t.name || 'Team');
    }
  }
  return map;
}

async function enrichmentFor(userId: string, myTeams: Map<string, string>) {
  // Shared context chips: team names we share + workspace role elsewhere.
  const mongoOk = await isMongoAvailable();
  const sharedTeams: string[] = [];
  if (mongoOk) {
    await connectDB();
    const rows = await TeamMember.find({ userId: oid(userId) }).select('teamId').lean();
    for (const r of rows) {
      const name = myTeams.get(toId(r.teamId));
      if (name) sharedTeams.push(name);
    }
  } else {
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.userId) === userId) {
        const name = myTeams.get(toId(m.teamId));
        if (name) sharedTeams.push(name);
      }
    }
  }
  let skills: string[] = [];
  if (mongoOk) {
    const { UserSkill } = await import('@klyro/db');
    const rows = await UserSkill.find({ userId: oid(userId) }).select('name').limit(5).lean();
    skills = rows.map((r) => (r as any).name);
    if (skills.length === 0) {
      const u = await User.findById(userId).select('skills').lean();
      skills = (((u as any)?.skills || []) as string[]).slice(0, 5);
    }
  } else {
    for (const r of devStore.userSkills.values()) {
      if (toId(r.userId) === userId && skills.length < 5) skills.push(r.name);
    }
    if (skills.length === 0) {
      skills = (devStore.users.get(userId)?.skills || []).slice(0, 5);
    }
  }
  return { sharedTeams: sharedTeams.slice(0, 3), skills };
}

/**
 * People search (§52): users sharing a workspace, team, or project with
 * the viewer. Blocked pairs and self are excluded. Private-profile users
 * still appear as identity cards (name/avatar only) — their details are
 * gated at the profile itself.
 */
export async function searchPeople(viewerId: string, query: string, limit = 10) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return { data: [] };
  const lim = Math.min(Math.max(limit, 1), 20);

  const [wsIds, projIds, myTeams, blocked] = await Promise.all([
    myWorkspaceIds(viewerId),
    myProjectIds(viewerId),
    myTeamMap(viewerId),
    blockedIdSet(viewerId),
  ]);

  async function sharesContext(candidateId: string): Promise<boolean> {
    if (blocked.has(candidateId)) return false;
    if (await shareWorkspace(candidateId, viewerId)) return true;
    // shareWorkspace checks active membership rows; also accept owner's
    // implicit membership via myWorkspaceIds overlap.
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const [mine, theirs] = await Promise.all([
        WorkspaceMember.find({ userId: oid(viewerId), status: 'active' }).select('workspaceId').lean(),
        WorkspaceMember.find({ userId: oid(candidateId), status: 'active' }).select('workspaceId').lean(),
      ]);
      const mineSet = new Set(mine.map((m) => toId(m.workspaceId)));
      if (theirs.some((m) => mineSet.has(toId(m.workspaceId)))) return true;
      const myProjs = await ProjectMember.find({ userId: oid(viewerId), status: 'active' }).select('projectId').lean();
      const myProjSet = new Set(myProjs.map((m) => toId(m.projectId)));
      const theirProjs = await ProjectMember.find({ userId: oid(candidateId), status: 'active' }).select('projectId').lean();
      if (theirProjs.some((m) => myProjSet.has(toId(m.projectId)))) return true;
      if (await shareTeam(candidateId, viewerId)) return true;
      return false;
    }
    for (const m of devStore.workspaceMembers.values()) {
      if (toId(m.userId) === candidateId && m.status === 'active' && wsIds.has(toId(m.workspaceId))) return true;
    }
    const ws = [...devStore.workspaces.values()].find(
      (w) => toId(w.ownerId) === candidateId && wsIds.has(toId(w._id || w.id))
    );
    if (ws) return true;
    for (const m of devStore.projectMembers.values()) {
      if (toId(m.userId) === candidateId && (m.status || 'active') === 'active' && projIds.has(toId(m.projectId))) return true;
    }
    const owned = [...devStore.projects.values()].find(
      (p) => toId(p.ownerId) === candidateId && projIds.has(toId(p._id || p.id))
    );
    if (owned) return true;
    if (await shareTeam(candidateId, viewerId)) return true;
    return false;
  }

  const mongoOk = await isMongoAvailable();
  let candidates: any[] = [];
  if (mongoOk) {
    await connectDB();
    const rx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    candidates = await User.find({
      status: 'active',
      $or: [{ name: rx }, { username: rx }, { headline: rx }],
    })
      .select('username name headline jobTitle avatarUrl location isVerified')
      .limit(50)
      .lean();
  } else {
    for (const u of devStore.users.values()) {
      if ((u.status || 'active') !== 'active') continue;
      const hay = `${u.name || ''} ${u.username || ''} ${u.headline || ''}`.toLowerCase();
      if (hay.includes(q)) candidates.push(u);
      if (candidates.length >= 50) break;
    }
  }

  const out: any[] = [];
  for (const c of candidates) {
    const cid = toId((c as any)._id || (c as any).id);
    if (cid === viewerId || blocked.has(cid)) continue;
    if (!(await sharesContext(cid))) continue;
    const enrich = await enrichmentFor(cid, myTeams);
    out.push(personShape(c, enrich));
    if (out.length >= lim) break;
  }
  return { data: out };
}

/**
 * Global user search for invitations and mentions (§8, §13).
 * Searches by username, email, or name across the entire platform.
 */
export async function searchGlobalUsers(query: string, limit = 10, viewerId?: string) {
  const raw = query.trim().replace(/^@/, '');
  if (raw.length < 1) return { data: [] };
  const lim = Math.min(Math.max(limit, 1), 20);

  const mongoOk = await isMongoAvailable();
  let users: any[] = [];
  if (mongoOk) {
    await connectDB();
    const rx = new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    users = await User.find({
      status: 'active',
      $or: [{ username: rx }, { name: rx }, { email: rx }],
    })
      .select('username name email avatarUrl jobTitle headline isVerified')
      .limit(lim)
      .lean();
  } else {
    const qLower = raw.toLowerCase();
    for (const u of devStore.users.values()) {
      if ((u.status || 'active') !== 'active') continue;
      const match =
        (u.username || '').toLowerCase().includes(qLower) ||
        (u.name || '').toLowerCase().includes(qLower) ||
        (u.email || '').toLowerCase().includes(qLower);
      if (match) {
        users.push(u);
        if (users.length >= lim) break;
      }
    }
  }

  return {
    data: users
      .filter((u) => !viewerId || toId(u._id || u.id) !== viewerId)
      .map((u) => {
        const j = toJSON(u);
        return {
          id: j.id,
          name: j.name || 'User',
          username: j.username || '',
          email: j.email || '',
          avatarUrl: j.avatarUrl || '',
          jobTitle: j.jobTitle || j.headline || '',
          isVerified: Boolean(j.isVerified),
        };
      }),
  };
}

export interface DirectoryFilters {
  q?: string;
  role?: string;
  teamId?: string;
  skill?: string;
  location?: string;
  limit?: number;
  cursor?: string;
}

/**
 * Workspace people directory (§53) with Name / Role / Team / Skills /
 * Location filters. Viewer must belong to the workspace.
 */
export async function listWorkspacePeople(viewerId: string, workspaceId: string, filters: DirectoryFilters = {}) {
  const mongoOk = await isMongoAvailable();
  // Membership gate.
  let isMember = false;
  if (mongoOk) {
    await connectDB();
    if (!isOid(workspaceId)) throw new Error('Workspace not found.');
    const wm = await WorkspaceMember.findOne({ workspaceId: oid(workspaceId), userId: oid(viewerId), status: 'active' }).select('_id').lean();
    const { Workspace } = await import('@klyro/db');
    const ws = await Workspace.findById(workspaceId).select('ownerId').lean();
    isMember = Boolean(wm || (ws && toId((ws as any).ownerId) === viewerId));
  } else {
    for (const m of devStore.workspaceMembers.values()) {
      if (toId(m.workspaceId) === workspaceId && toId(m.userId) === viewerId && m.status === 'active') {
        isMember = true;
        break;
      }
    }
    const ws = devStore.workspaces.get(workspaceId);
    if (ws && toId(ws.ownerId) === viewerId) isMember = true;
  }
  if (!isMember) throw new Error('Workspace not found.');

  const lim = Math.min(Math.max(filters.limit || 30, 1), 50);
  const q = (filters.q || '').trim().toLowerCase();

  // Base member list with roles.
  let members: { userId: string; role: string }[] = [];
  if (mongoOk) {
    const rows = await WorkspaceMember.find({ workspaceId: oid(workspaceId), status: 'active' }).select('userId role').lean();
    members = rows.map((r) => ({ userId: toId(r.userId), role: (r as any).role }));
    const { Workspace } = await import('@klyro/db');
    const ws = await Workspace.findById(workspaceId).select('ownerId').lean();
    const ownerId = ws ? toId((ws as any).ownerId) : null;
    if (ownerId && !members.some((m) => m.userId === ownerId)) {
      members.unshift({ userId: ownerId, role: 'owner' });
    }
  } else {
    for (const m of devStore.workspaceMembers.values()) {
      if (toId(m.workspaceId) === workspaceId && m.status === 'active') {
        members.push({ userId: toId(m.userId), role: m.role });
      }
    }
    const ws = devStore.workspaces.get(workspaceId);
    if (ws && !members.some((m) => m.userId === toId(ws.ownerId))) {
      members.unshift({ userId: toId(ws.ownerId), role: 'owner' });
    }
  }

  if (filters.role) {
    members = members.filter((m) => m.role === filters.role);
  }

  // Team filter: keep members of the team (team must be in this workspace).
  if (filters.teamId) {
    let teamOk = false;
    const inTeam = new Set<string>();
    if (mongoOk) {
      const team = await Team.findById(filters.teamId).select('workspaceId').lean();
      if (team && toId((team as any).workspaceId) === workspaceId) {
        teamOk = true;
        const rows = await TeamMember.find({ teamId: oid(filters.teamId) }).select('userId').lean();
        for (const r of rows) inTeam.add(toId(r.userId));
      }
    } else {
      const team = devStore.teams.get(filters.teamId);
      if (team && toId(team.workspaceId) === workspaceId) {
        teamOk = true;
        for (const m of devStore.teamMembers.values()) {
          if (toId(m.teamId) === filters.teamId) inTeam.add(toId(m.userId));
        }
      }
    }
    if (!teamOk) return { data: [], nextCursor: null };
    members = members.filter((m) => inTeam.has(m.userId));
  }

  // User docs for the page.
  const userMap = new Map<string, any>();
  if (mongoOk) {
    const users = await User.find({ _id: { $in: members.map((m) => oid(m.userId)) }, status: 'active' })
      .select('username name headline jobTitle avatarUrl location skills isVerified')
      .lean();
    for (const u of users) userMap.set(toId((u as any)._id), u);
  } else {
    for (const m of members) {
      const u = devStore.users.get(m.userId);
      if (u && (u.status || 'active') === 'active') userMap.set(m.userId, u);
    }
  }

  // Skill names per member (rows first, legacy fallback).
  async function skillNames(uid: string): Promise<string[]> {
    if (mongoOk) {
      const { UserSkill } = await import('@klyro/db');
      const rows = await UserSkill.find({ userId: oid(uid) }).select('name').lean();
      if (rows.length > 0) return rows.map((r) => (r as any).name);
      const u = userMap.get(uid);
      return (((u as any)?.skills || []) as string[]).slice(0, 10);
    }
    const out: string[] = [];
    for (const r of devStore.userSkills.values()) {
      if (toId(r.userId) === uid) out.push(r.name);
    }
    if (out.length > 0) return out;
    return (userMap.get(uid)?.skills || []).slice(0, 10);
  }

  // Team names per member (workspace teams only).
  async function teamNames(uid: string): Promise<string[]> {
    const out: string[] = [];
    if (mongoOk) {
      const rows = await TeamMember.find({ userId: oid(uid) }).select('teamId').lean();
      for (const r of rows) {
        const t = await Team.findOne({ _id: r.teamId, workspaceId: oid(workspaceId) }).select('name').lean();
        if (t) out.push((t as any).name);
      }
      return out;
    }
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.userId) !== uid) continue;
      const t = devStore.teams.get(toId(m.teamId));
      if (t && toId(t.workspaceId) === workspaceId) out.push(t.name);
    }
    return out;
  }

  let data: any[] = [];
  for (const m of members) {
    const u = userMap.get(m.userId);
    if (!u) continue;
    if (q) {
      const hay = `${u.name || ''} ${u.username || ''} ${u.headline || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    if (filters.location && !(u.location || '').toLowerCase().includes(filters.location.toLowerCase())) continue;
    const skills = await skillNames(m.userId);
    if (filters.skill && !skills.some((s) => s.toLowerCase().includes(filters.skill!.toLowerCase()))) continue;
    const teams = await teamNames(m.userId);
    data.push({ ...personShape(u, { skills: skills.slice(0, 5), teams: teams.slice(0, 4) }), workspaceRole: m.role });
  }

  data.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  let start = 0;
  if (filters.cursor) {
    const idx = data.findIndex((d) => d.id === filters.cursor);
    start = idx >= 0 ? idx + 1 : 0;
  }
  const page = data.slice(start, start + lim);
  return { data: page, nextCursor: start + lim < data.length ? page[page.length - 1].id : null };
}

/** Teams of a workspace for filter dropdowns (members only). */
export async function listWorkspaceTeams(viewerId: string, workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  let isMember = false;
  let teams: any[] = [];
  if (mongoOk) {
    await connectDB();
    if (!isOid(workspaceId)) throw new Error('Workspace not found.');
    const wm = await WorkspaceMember.findOne({ workspaceId: oid(workspaceId), userId: oid(viewerId), status: 'active' }).select('_id').lean();
    const { Workspace } = await import('@klyro/db');
    const ws = await Workspace.findById(workspaceId).select('ownerId').lean();
    isMember = Boolean(wm || (ws && toId((ws as any).ownerId) === viewerId));
    if (!isMember) throw new Error('Workspace not found.');
    teams = await Team.find({ workspaceId: oid(workspaceId) }).sort({ name: 1 }).lean();
    const out: any[] = [];
    for (const t of teams) {
      const tid = toId((t as any)._id);
      const count = await TeamMember.countDocuments({ teamId: oid(tid) });
      out.push({ id: tid, name: (t as any).name, color: (t as any).color || '#2563EB', members: count });
    }
    return out;
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.workspaceId) === workspaceId && toId(m.userId) === viewerId && m.status === 'active') {
      isMember = true;
      break;
    }
  }
  const ws = devStore.workspaces.get(workspaceId);
  if (ws && toId(ws.ownerId) === viewerId) isMember = true;
  if (!isMember) throw new Error('Workspace not found.');
  const out: any[] = [];
  for (const t of devStore.teams.values()) {
    if (toId(t.workspaceId) !== workspaceId) continue;
    const tid = toId(t._id || t.id);
    let count = 0;
    for (const m of devStore.teamMembers.values()) {
      if (toId(m.teamId) === tid) count++;
    }
    out.push({ id: tid, name: t.name, color: t.color || '#2563EB', members: count });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
