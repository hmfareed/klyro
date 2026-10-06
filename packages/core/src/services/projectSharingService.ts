import mongoose from 'mongoose';
import { connectDB, Invitation, Project, ProjectMember } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { getProjectById, getProjectMembership } from './projectService';
import {
  generateUniqueProjectKey,
  hashProjectKey,
  isJoinProjectKey,
  resolveOwnerSegment,
} from './projectKey';

// Join Project via key: the project is the unit users join — members then
// see all its tasks and roadmaps. Keys look like KLY-<OWNER>-PROJ-<15 chars>
// stored as hashes only (Invitation.tokenHash), never raw.

const NEVER_EXPIRES_YEARS = 100;

function expiryDate(expiresInHours: number): Date {
  if (expiresInHours > 0) return new Date(Date.now() + expiresInHours * 3600_000);
  const d = new Date();
  d.setFullYear(d.getFullYear() + NEVER_EXPIRES_YEARS);
  return d;
}

export function isJoinTaskKey(key: string): boolean {
  return key.toUpperCase().trim().startsWith('KLY-TASK-');
}

// Create a join key. Only viewer/contributor/maintainer can be granted via
// key — ownership is never handed out to strangers.
export async function createProjectShareLink(
  projectId: string,
  workspaceId: string,
  createdBy: string,
  opts: { role?: string; expiresInHours?: number; maxUses?: number } = {}
) {
  const role = opts.role || 'contributor';
  if (!['viewer', 'contributor', 'maintainer'].includes(role)) {
    throw new Error('Join keys can only grant viewer, contributor, or maintainer.');
  }
  // Auto-generated, owner-namespaced, and guaranteed unique.
  const ownerSegment = await resolveOwnerSegment(projectId, createdBy);
  const { rawKey, tokenHash } = await generateUniqueProjectKey(ownerSegment);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const link = await Invitation.create({
      scope: 'project',
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: new mongoose.Types.ObjectId(projectId),
      role,
      tokenHash,
      kind: 'link',
      maxUses: opts.maxUses || 0,
      usedCount: 0,
      expiresAt: expiryDate(opts.expiresInHours || 0),
      status: 'pending',
      invitedBy: new mongoose.Types.ObjectId(createdBy),
    } as any);
    const json: any = toJSON(link.toObject());
    delete json.tokenHash;
    return { ...json, key: rawKey, inviteUrl: `/join/project/${rawKey}` };
  }

  const id = `pinv-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
  const link = {
    _id: id,
    id,
    scope: 'project',
    workspaceId,
    projectId,
    role,
    tokenHash,
    kind: 'link',
    maxUses: opts.maxUses || 0,
    usedCount: 0,
    expiresAt: expiryDate(opts.expiresInHours || 0),
    status: 'pending',
    invitedBy: createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.invitations.set(id, link);
  devStore.invitations.set(`hash:${tokenHash}`, link);
  const { tokenHash: _h, ...rest } = link;
  return { ...toJSON(rest), key: rawKey, inviteUrl: `/join/project/${rawKey}` };
}

export async function listProjectShareLinks(projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const links = await Invitation.find({
      scope: 'project',
      projectId: new mongoose.Types.ObjectId(projectId),
      kind: 'link',
    })
      .sort({ createdAt: -1 })
      .lean();
    return links.map((l: any) => {
      const { tokenHash, ...rest } = l;
      return toJSON(rest);
    });
  }
  const list: any[] = [];
  const seen = new Set<string>();
  for (const l of devStore.invitations.values()) {
    if (l.scope === 'project' && l.projectId === projectId && l.kind === 'link') {
      const id = l.id || l._id;
      if (seen.has(id)) continue;
      seen.add(id);
      const { tokenHash, ...rest } = l;
      list.push(rest);
    }
  }
  return list.map(toJSON);
}

export async function revokeProjectShareLink(linkId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const link = await Invitation.findByIdAndUpdate(
      linkId,
      { $set: { status: 'revoked' } },
      { new: true }
    ).lean();
    return link ? toJSON(link) : null;
  }
  const l = devStore.invitations.get(linkId);
  if (!l) return null;
  l.status = 'revoked';
  l.updatedAt = new Date();
  devStore.invitations.set(linkId, l);
  return toJSON(l);
}

// Regenerate: old keys die, existing members keep their membership.
export async function regenerateProjectKey(
  projectId: string,
  workspaceId: string,
  createdBy: string,
  opts: { role?: string; expiresInHours?: number; maxUses?: number } = {}
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Invitation.updateMany(
      {
        scope: 'project',
        projectId: new mongoose.Types.ObjectId(projectId),
        kind: 'link',
        status: 'pending',
      },
      { $set: { status: 'revoked' } }
    );
  } else {
    for (const l of devStore.invitations.values()) {
      if (l.scope === 'project' && l.projectId === projectId && l.kind === 'link' && l.status === 'pending') {
        l.status = 'revoked';
      }
    }
  }
  return createProjectShareLink(projectId, workspaceId, createdBy, opts);
}

function findDevLinkByHash(tokenHash: string) {
  const byHash = devStore.invitations.get(`hash:${tokenHash}`);
  if (byHash) return byHash;
  for (const l of devStore.invitations.values()) {
    if (l.tokenHash === tokenHash) return l;
  }
  return null;
}

async function loadProjectLink(rawKey: string) {
  const key = rawKey.toUpperCase().trim();
  if (!isJoinProjectKey(key)) {
    const err: any = new Error('This is not a project key. Project keys look like KLY-OWNER-PROJ-….');
    err.code = 'NOT_PROJECT_KEY';
    err.status = 400;
    throw err;
  }
  const tokenHash = hashProjectKey(key);
  const mongoOk = await isMongoAvailable();
  let link: any = null;
  if (mongoOk) {
    await connectDB();
    link = await Invitation.findOne({ tokenHash }).lean();
  } else {
    link = findDevLinkByHash(tokenHash);
  }
  if (!link || link.scope !== 'project') {
    const err: any = new Error('Invalid project key. Check the key and try again.');
    err.code = 'INVALID_KEY';
    err.status = 404;
    throw err;
  }
  if (link.status === 'revoked') {
    const err: any = new Error('This link is no longer active.');
    err.code = 'REVOKED';
    err.status = 410;
    throw err;
  }
  if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
    const err: any = new Error('This project key has expired.');
    err.code = 'EXPIRED';
    err.status = 410;
    throw err;
  }
  if (link.maxUses > 0 && link.useCount >= link.maxUses) {
    const err: any = new Error('This project key has reached its usage limit.');
    err.code = 'MAX_USES';
    err.status = 410;
    throw err;
  }
  return link;
}

// Validate a key and show the project before joining.
export async function previewJoinProject(rawKey: string, userId?: string) {
  const link = await loadProjectLink(rawKey);
  const projectId = link.projectId?.toString?.() || link.projectId;
  const project = await getProjectById(projectId);
  if (!project) {
    const err: any = new Error('Project not found.');
    err.code = 'PROJECT_GONE';
    err.status = 404;
    throw err;
  }
  let alreadyMember = false;
  if (userId) {
    const membership = await getProjectMembership(projectId, userId);
    alreadyMember = !!membership;
  }
  return {
    project: {
      id: project.id,
      name: project.name,
      key: project.key,
      description: (project.description || '').slice(0, 280),
      color: project.color,
      visibility: project.visibility,
    },
    role: link.role,
    alreadyMember,
  };
}

// Join: creates a ProjectMember. Joining never duplicates anything — the
// member simply gains access to the project's tasks and roadmaps.
export async function joinProjectByKey(userId: string, rawKey: string) {
  const preview = await previewJoinProject(rawKey, userId);
  const projectId = preview.project.id;

  const existing = await getProjectMembership(projectId, userId);
  if (existing) return { membership: existing, project: preview.project };

  // Personal space quota applies to key joins too (owner-side cap).
  const { assertSpaceInviteQuota } = await import('./projectService');
  await assertSpaceInviteQuota(projectId, userId);

  const link = await loadProjectLink(rawKey);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const session = await mongoose.startSession();
    try {
      let membership: any;
      await session.withTransaction(async () => {
        const fresh = await Invitation.findOneAndUpdate(
          { tokenHash: hashProjectKey(rawKey.toUpperCase().trim()) },
          { $inc: { usedCount: 1 } },
          { session, returnDocument: 'after' }
        );
        if (!fresh) throw new Error('Invalid project key.');
        if (fresh.status === 'revoked') throw new Error('This link is no longer active.');
        if (fresh.expiresAt && fresh.expiresAt.getTime() < Date.now()) throw new Error('This project key has expired.');
        if (fresh.maxUses > 0 && fresh.usedCount > fresh.maxUses) throw new Error('Usage limit reached.');
        if (fresh.maxUses === 1) {
          await Invitation.updateOne(
            { _id: fresh._id },
            { $set: { status: 'accepted', acceptedBy: new mongoose.Types.ObjectId(userId) } },
            { session }
          );
        }

        const already = await ProjectMember.findOne({
          projectId: new mongoose.Types.ObjectId(projectId),
          userId: new mongoose.Types.ObjectId(userId),
        }).session(session);
        if (already) {
          membership = already;
          return;
        }
        const project = await Project.findById(projectId).session(session);
        if (!project) throw new Error('Project not found.');
        const rows = await ProjectMember.create(
          [
            {
              projectId: new mongoose.Types.ObjectId(projectId),
              workspaceId: project.workspaceId,
              userId: new mongoose.Types.ObjectId(userId),
              role: (link.role || 'contributor') as any,
              status: 'active',
            },
          ],
          { session }
        );
        membership = rows[0];
        await Project.updateOne(
          { _id: new mongoose.Types.ObjectId(projectId) },
          { $inc: { 'counters.members': 1 } },
          { session }
        );
      });
      try {
        const joined = await getProjectById(projectId);
        const ownerId = String((joined as any)?.ownerId || '');
        if (ownerId && ownerId !== String(userId)) {
          const { notifySpaceMemberJoined } = await import('./notificationService');
          await notifySpaceMemberJoined(ownerId, userId, (joined as any)?.name || 'a space', projectId);
        }
      } catch {
        /* join persists even if the ping fails */
      }
      return { membership: toJSON(membership.toObject ? membership.toObject() : membership), project: preview.project };
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback
  const devLink = findDevLinkByHash(hashProjectKey(rawKey.toUpperCase().trim()));
  if (devLink) {
    devLink.usedCount = (devLink.usedCount || 0) + 1;
    if (devLink.maxUses === 1) {
      devLink.status = 'accepted';
      devLink.acceptedBy = userId;
    }
    devLink.updatedAt = new Date();
  }
  const key = `${projectId}:${userId}`;
  let member = devStore.projectMembers.get(key);
  if (!member) {
    const project = devStore.projects.get(projectId);
    member = {
      id: key,
      projectId,
      workspaceId: project?.workspaceId,
      userId,
      role: link.role || 'contributor',
      status: 'active',
      joinedAt: new Date(),
    };
    devStore.projectMembers.set(key, member);
    const p = devStore.projects.get(projectId);
    if (p?.counters) p.counters.members = (p.counters.members || 1) + 1;
    try {
      const ownerId = String((p as any)?.ownerId || '');
      if (ownerId && ownerId !== String(userId)) {
        const { notifySpaceMemberJoined } = await import('./notificationService');
        await notifySpaceMemberJoined(ownerId, userId, (p as any)?.name || 'a space', projectId);
      }
    } catch {
      /* join persists even if the ping fails */
    }
  }
  return { membership: toJSON(member), project: preview.project };
}

// Self-leave a project. The last owner cannot leave.
export async function leaveProject(projectId: string, userId: string) {
  const membership = await getProjectMembership(projectId, userId);
  if (!membership) throw new Error('You are not a member of this project.');
  if ((membership as any).role === 'owner') {
    const mongoOk = await isMongoAvailable();
    let ownerCount = 0;
    if (mongoOk) {
      await connectDB();
      ownerCount = await ProjectMember.countDocuments({
        projectId: new mongoose.Types.ObjectId(projectId),
        role: 'owner',
      });
    } else {
      for (const m of devStore.projectMembers.values()) {
        if (m.projectId === projectId && m.role === 'owner') ownerCount++;
      }
    }
    if (ownerCount <= 1) {
      const err: any = new Error('Transfer project ownership before leaving.');
      err.code = 'OWNER_MUST_TRANSFER';
      err.status = 400;
      throw err;
    }
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await ProjectMember.deleteOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    await Project.updateOne(
      { _id: new mongoose.Types.ObjectId(projectId) },
      { $inc: { 'counters.members': -1 } }
    );
    return { success: true };
  }
  devStore.projectMembers.delete(`${projectId}:${userId}`);
  const p = devStore.projects.get(projectId);
  if (p?.counters) p.counters.members = Math.max(1, (p.counters.members || 1) - 1);
  return { success: true };
}

// Every project the user is a member of — across workspaces. This is what
// makes a joined project (and its tasks + roadmaps) show up for outsiders.
export async function getUserProjects(userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const memberships = await ProjectMember.find({
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();
    const ids = memberships.map((m) => m.projectId);
    if (ids.length === 0) return [];
    const projects = await Project.find({ _id: { $in: ids } })
      .sort({ updatedAt: -1 })
      .lean();
    const roleById = new Map(
      memberships.map((m) => [m.projectId.toString(), (m as any).role])
    );
    return projects.map((p: any) => ({
      ...toJSON(p),
      myRole: roleById.get((p._id as any).toString()),
    }));
  }
  const list: any[] = [];
  for (const m of devStore.projectMembers.values()) {
    if (m.userId === userId && m.status === 'active') {
      const p = devStore.projects.get(m.projectId);
      if (p) list.push({ ...toJSON(p), myRole: m.role });
    }
  }
  return list;
}
