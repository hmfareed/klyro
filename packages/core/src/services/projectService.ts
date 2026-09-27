import mongoose from 'mongoose';
import { connectDB, Project, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { createPrimaryProjectLink } from './projectKey';
import { emitActivity } from './activityService';

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function createProject(
  workspaceId: string,
  userId: string,
  input: {
    name: string;
    key: string;
    description?: string;
    icon?: string;
    color?: string;
    visibility?: string;
    tags?: string[];
    startDate?: string;
    targetDate?: string;
  }
) {
  const mongoOk = await isMongoAvailable();
  const slug = `${slugify(input.name)}-${Math.floor(100 + Math.random() * 900)}`;

  if (mongoOk) {
    await connectDB();
    const { ProjectMember, Workspace } = await import('@klyro/db');

    const session = await mongoose.startSession();
    try {
      let project: any;
      await session.withTransaction(async () => {
        const projects = await Project.create(
          [
            {
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              ownerId: new mongoose.Types.ObjectId(userId),
              name: input.name.trim(),
              slug,
              key: input.key.toUpperCase(),
              description: input.description || '',
              icon: input.icon || 'folder',
              color: input.color || '#6366f1',
              visibility: (input.visibility || 'workspace') as any,
              tags: input.tags || [],
              status: 'active',
              startDate: input.startDate ? new Date(input.startDate) : undefined,
              targetDate: input.targetDate ? new Date(input.targetDate) : undefined,
            },
          ],
          { session }
        );
        project = projects[0];

        // Add creator as project owner
        await ProjectMember.create(
          [
            {
              projectId: project._id,
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              userId: new mongoose.Types.ObjectId(userId),
              role: 'owner',
              status: 'active',
            },
          ],
          { session }
        );

        // Increment workspace project counter
        await Workspace.updateOne(
          { _id: new mongoose.Types.ObjectId(workspaceId) },
          { $inc: { 'counters.projects': 1 } },
          { session }
        );
      });

      // Permanent project key (KLY-<OWNER>-PROJ-<15>): auto-generated, unique.
      // Best-effort after commit — a failure here never fails project creation
      // (the Share dialog can generate it lazily).
      let joinKey: string | null = null;
      try {
        const ownerUser: any = await User.findById(userId).select('username').lean();
        const primary = await createPrimaryProjectLink(
          project._id.toString(),
          workspaceId,
          userId,
          ownerUser?.username || ''
        );
        joinKey = primary.key;
      } catch (err) {
        console.error('[project] Failed to mint primary project key:', err);
      }
      await emitActivity({
        workspaceId,
        actorId: userId,
        verb: 'project.created',
        entityType: 'project',
        entityId: project._id.toString(),
        entityTitle: project.name || 'a project',
      });
      return { ...toJSON(project), joinKey };
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback
  const id = new mongoose.Types.ObjectId().toString();
  const proj = {
    _id: id,
    id,
    workspaceId,
    ownerId: userId,
    name: input.name.trim(),
    slug,
    key: input.key.toUpperCase(),
    description: input.description || '',
    icon: input.icon || 'folder',
    color: input.color || '#6366f1',
    visibility: input.visibility || 'workspace',
    tags: input.tags || [],
    status: 'active',
    startDate: input.startDate ? new Date(input.startDate) : undefined,
    targetDate: input.targetDate ? new Date(input.targetDate) : undefined,
    taskSeq: 0,
    progress: {
      percent: 0,
      health: 'on_track',
      counts: { total: 0, done: 0, inProgress: 0, blocked: 0, overdue: 0 },
    },
    counters: { members: 1, stars: 0, bookmarks: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.projects.set(id, proj);
  devStore.projectMembers.set(`${id}:${userId}`, {
    id: `${id}:${userId}`,
    projectId: id,
    workspaceId,
    userId,
    role: 'owner',
    status: 'active',
    joinedAt: new Date(),
  });

  const ws = devStore.workspaces.get(workspaceId);
  if (ws?.counters) ws.counters.projects = (ws.counters.projects || 0) + 1;

  let joinKey: string | null = null;
  try {
    const primary = await createPrimaryProjectLink(
      id,
      workspaceId,
      userId,
      devStore.users.get(userId)?.username || ''
    );
    joinKey = primary.key;
  } catch (err) {
    console.error('[project] Failed to mint primary project key:', err);
  }

  await emitActivity({
    workspaceId,
    actorId: userId,
    verb: 'project.created',
    entityType: 'project',
    entityId: id,
    entityTitle: proj.name || 'a project',
  });
  return { ...toJSON(proj), joinKey };
}

export async function getProjectById(projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const project = await Project.findById(projectId).lean();
    return project ? toJSON(project) : null;
  }
  const p = devStore.projects.get(projectId);
  return p ? toJSON(p) : null;
}

export async function getProjectBySlug(workspaceId: string, slug: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const project = await Project.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      slug,
    }).lean();
    return project ? toJSON(project) : null;
  }

  for (const p of devStore.projects.values()) {
    if (p.slug === slug && p.workspaceId === workspaceId) {
      return toJSON(p);
    }
  }
  return null;
}

export async function getWorkspaceProjects(
  workspaceId: string,
  opts: { limit?: number; cursor?: string; status?: string; visibility?: string } = {}
) {
  const mongoOk = await isMongoAvailable();
  const { limit = 30, cursor, status, visibility } = opts;

  if (mongoOk) {
    await connectDB();
    const filter: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
    if (cursor) filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    if (status) filter.status = status;
    if (visibility) filter.visibility = visibility;

    const projects = await Project.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = projects.length > limit;
    const data = hasMore ? projects.slice(0, -1) : projects;

    return {
      data: data.map(toJSON),
      nextCursor: hasMore ? (data[data.length - 1] as any)._id.toString() : null,
    };
  }

  const list: any[] = [];
  for (const p of devStore.projects.values()) {
    if (p.workspaceId === workspaceId) {
      if (status && p.status !== status) continue;
      if (visibility && p.visibility !== visibility) continue;
      list.push(p);
    }
  }

  const hasMore = list.length > limit;
  const data = hasMore ? list.slice(0, -1) : list;
  return {
    data: data.map(toJSON),
    nextCursor: null,
  };
}

export async function updateProject(projectId: string, updates: Record<string, any>) {
  const mongoOk = await isMongoAvailable();
  if (updates.startDate) updates.startDate = new Date(updates.startDate);
  if (updates.targetDate) updates.targetDate = new Date(updates.targetDate);
  if (updates.startDate === null) updates.startDate = null;
  if (updates.targetDate === null) updates.targetDate = null;

  if (mongoOk) {
    await connectDB();
    const project = await Project.findByIdAndUpdate(
      projectId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return project ? toJSON(project) : null;
  }

  const p = devStore.projects.get(projectId);
  if (!p) return null;
  const updated = { ...p, ...updates, updatedAt: new Date() };
  devStore.projects.set(projectId, updated);
  return toJSON(updated);
}

export async function deleteProject(projectId: string, workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const {
      ProjectMember,
      Workspace,
      Task,
      TaskAccess,
      TaskShareLink,
      Comment,
      Roadmap,
      RoadmapItem,
      RoadmapConnection,
      RoadmapSnapshot,
      Milestone,
      Label,
      Invitation,
      Meeting,
    } = await import('@klyro/db');
    const pid = new mongoose.Types.ObjectId(projectId);

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Collect child ids for relation cleanup
        const tasks = await Task.find({ projectId: pid }).select('_id').session(session).lean();
        const taskIds = tasks.map((t) => t._id);
        const roadmaps = await Roadmap.find({ projectId: pid }).select('_id').session(session).lean();
        const roadmapIds = roadmaps.map((r) => r._id);
        const roadmapItems = await RoadmapItem.find({ projectId: pid }).select('_id').session(session).lean();
        const roadmapItemIds = roadmapItems.map((i) => i._id);
        const milestones = await Milestone.find({ projectId: pid }).select('_id').session(session).lean();
        const milestoneIds = milestones.map((m) => m._id);

        await TaskAccess.deleteMany({ taskId: { $in: taskIds } }, { session });
        await TaskShareLink.deleteMany({ taskId: { $in: taskIds } }, { session });
        await Task.deleteMany({ projectId: pid }, { session });

        await Comment.deleteMany(
          {
            $or: [
              { projectId: pid },
              { entityId: { $in: [...taskIds, ...roadmapIds, ...roadmapItemIds, ...milestoneIds] } },
            ],
          },
          { session }
        );

        await RoadmapConnection.deleteMany({ roadmapId: { $in: roadmapIds } }, { session });
        await RoadmapSnapshot.deleteMany({ roadmapId: { $in: roadmapIds } }, { session });
        await RoadmapItem.deleteMany({ projectId: pid }, { session });
        await Roadmap.deleteMany({ projectId: pid }, { session });

        await Milestone.deleteMany({ projectId: pid }, { session });
        await Label.deleteMany({ projectId: pid }, { session });
        await Invitation.deleteMany({ projectId: pid }, { session });
        await Meeting.updateMany({ projectId: pid }, { $unset: { projectId: '' } }, { session });

        await Project.findByIdAndDelete(projectId, { session });
        await ProjectMember.deleteMany({ projectId: pid }, { session });
        await Workspace.updateOne(
          { _id: new mongoose.Types.ObjectId(workspaceId) },
          { $inc: { 'counters.projects': -1 } },
          { session }
        );
      });
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback: purge everything belonging to the project.
  const taskIds = new Set<string>();
  for (const [id, t] of devStore.tasks.entries()) {
    if ((t.projectId?.toString?.() || t.projectId) === projectId) {
      taskIds.add(id);
      devStore.tasks.delete(id);
    }
  }
  for (const [k, a] of [...devStore.taskAccesses.entries()]) {
    if (taskIds.has(a.taskId)) devStore.taskAccesses.delete(k);
  }
  for (const [k, l] of [...devStore.taskShareLinks.entries()]) {
    if (taskIds.has(l.taskId)) devStore.taskShareLinks.delete(k);
  }

  const roadmapIds = new Set<string>();
  for (const [id, r] of devStore.roadmaps.entries()) {
    if ((r.projectId?.toString?.() || r.projectId) === projectId) {
      roadmapIds.add(id);
      devStore.roadmaps.delete(id);
    }
  }
  const roadmapItemIds = new Set<string>();
  for (const [id, i] of devStore.roadmapItems.entries()) {
    if ((i.projectId?.toString?.() || i.projectId) === projectId) {
      roadmapItemIds.add(id);
      devStore.roadmapItems.delete(id);
    }
  }
  for (const [id, c] of devStore.roadmapConnections.entries()) {
    if (roadmapIds.has(c.roadmapId)) devStore.roadmapConnections.delete(id);
  }
  for (const [id, s] of devStore.roadmapSnapshots.entries()) {
    if (roadmapIds.has(s.roadmapId)) devStore.roadmapSnapshots.delete(id);
  }

  const milestoneIds = new Set<string>();
  for (const [id, m] of devStore.milestones.entries()) {
    if ((m.projectId?.toString?.() || m.projectId) === projectId) {
      milestoneIds.add(id);
      devStore.milestones.delete(id);
    }
  }
  for (const [id, l] of devStore.labels.entries()) {
    if ((l.projectId?.toString?.() || l.projectId) === projectId) devStore.labels.delete(id);
  }
  for (const [k, inv] of [...devStore.invitations.entries()]) {
    if (inv.projectId === projectId) devStore.invitations.delete(k);
  }
  for (const m of devStore.meetings.values()) {
    if ((m.projectId?.toString?.() || m.projectId) === projectId) m.projectId = undefined;
  }

  devStore.projects.delete(projectId);
  for (const [k, m] of devStore.projectMembers.entries()) {
    if (m.projectId === projectId) devStore.projectMembers.delete(k);
  }
  const ws = devStore.workspaces.get(workspaceId);
  if (ws?.counters) ws.counters.projects = Math.max(0, (ws.counters.projects || 1) - 1);
  return { success: true };
}

export async function getProjectMembers(projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { ProjectMember } = await import('@klyro/db');

    const members = await ProjectMember.find({
      projectId: new mongoose.Types.ObjectId(projectId),
      status: 'active',
    }).lean();

    const userIds = members.map((m) => m.userId);
    const users = await User.find({ _id: { $in: userIds } })
      .select('email username name avatarUrl skills status')
      .lean();

    const userMap = new Map(users.map((u) => [(u as any)._id.toString(), u]));

    return members.map((m) => {
      const user = userMap.get(m.userId.toString());
      return {
        ...toJSON(m),
        user: user ? toJSON(user) : null,
      };
    });
  }

  const list: any[] = [];
  for (const m of devStore.projectMembers.values()) {
    if (m.projectId === projectId && m.status === 'active') {
      const u = devStore.users.get(m.userId) || {
        id: m.userId,
        name: 'Project Contributor',
        avatarUrl: '/avatars/dev-1.png',
      };
      list.push({ ...toJSON(m), user: u });
    }
  }
  return list;
}

export async function addProjectMember(
  projectId: string,
  workspaceId: string,
  userId: string,
  role: string = 'contributor'
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { ProjectMember } = await import('@klyro/db');

    const existing = await ProjectMember.findOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (existing) throw new Error('User is already a member of this project');

    const session = await mongoose.startSession();
    try {
      let member: any;
      await session.withTransaction(async () => {
        const members = await ProjectMember.create(
          [
            {
              projectId: new mongoose.Types.ObjectId(projectId),
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              userId: new mongoose.Types.ObjectId(userId),
              role: role as any,
              status: 'active',
            },
          ],
          { session }
        );
        member = members[0];

        await Project.updateOne(
          { _id: new mongoose.Types.ObjectId(projectId) },
          { $inc: { 'counters.members': 1 } },
          { session }
        );
      });
      return toJSON(member);
    } finally {
      await session.endSession();
    }
  }

  const key = `${projectId}:${userId}`;
  const member = {
    id: key,
    projectId,
    workspaceId,
    userId,
    role,
    status: 'active',
    joinedAt: new Date(),
  };
  devStore.projectMembers.set(key, member);
  const p = devStore.projects.get(projectId);
  if (p?.counters) p.counters.members = (p.counters.members || 1) + 1;
  return toJSON(member);
}

export async function updateProjectMemberRole(projectId: string, userId: string, role: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { ProjectMember } = await import('@klyro/db');

    const member = await ProjectMember.findOneAndUpdate(
      {
        projectId: new mongoose.Types.ObjectId(projectId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      { $set: { role } },
      { new: true }
    ).lean();
    return member ? toJSON(member) : null;
  }

  const key = `${projectId}:${userId}`;
  const member = devStore.projectMembers.get(key);
  if (!member) return null;
  member.role = role;
  devStore.projectMembers.set(key, member);
  return toJSON(member);
}

export async function removeProjectMember(projectId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { ProjectMember } = await import('@klyro/db');

    const member = await ProjectMember.findOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (!member) throw new Error('Member not found');
    if (member.role === 'owner') {
      const ownerCount = await ProjectMember.countDocuments({
        projectId: new mongoose.Types.ObjectId(projectId),
        role: 'owner',
      });
      if (ownerCount <= 1) throw new Error('Cannot remove the last project owner');
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await ProjectMember.deleteOne({ _id: member._id }, { session });
        await Project.updateOne(
          { _id: new mongoose.Types.ObjectId(projectId) },
          { $inc: { 'counters.members': -1 } },
          { session }
        );
      });
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  const key = `${projectId}:${userId}`;
  devStore.projectMembers.delete(key);
  const p = devStore.projects.get(projectId);
  if (p?.counters) p.counters.members = Math.max(1, (p.counters.members || 1) - 1);
  return { success: true };
}

export async function getProjectMembership(projectId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { ProjectMember } = await import('@klyro/db');

    const member = await ProjectMember.findOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();
    return member ? toJSON(member) : null;
  }

  const key = `${projectId}:${userId}`;
  const member = devStore.projectMembers.get(key);
  if (member) return toJSON(member);

  const p = devStore.projects.get(projectId);
  if (p && p.ownerId === userId) {
    return {
      id: key,
      projectId,
      workspaceId: p.workspaceId,
      userId,
      role: 'owner',
      status: 'active',
    };
  }
  return null;
}
