import mongoose from 'mongoose';
import { connectDB, Workspace, WorkspaceMember, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function createWorkspace(userId: string, name: string, kind: 'personal' | 'team' = 'team') {
  const mongoOk = await isMongoAvailable();
  const slug = `${slugify(name)}-${Math.floor(100 + Math.random() * 900)}`;

  if (mongoOk) {
    await connectDB();
    const session = await mongoose.startSession();
    try {
      let workspace: any;
      await session.withTransaction(async () => {
        [workspace] = await Workspace.create(
          [
            {
              name: name.trim(),
              slug,
              ownerId: new mongoose.Types.ObjectId(userId),
              plan: 'free',
              kind,
              counters: { members: 1, projects: 0, storageBytes: 0 },
            },
          ],
          { session }
        );

        await WorkspaceMember.create(
          [
            {
              workspaceId: workspace._id,
              userId: new mongoose.Types.ObjectId(userId),
              role: 'owner',
              status: 'active',
            },
          ],
          { session }
        );
      });
      return toJSON(workspace);
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback
  const id = new mongoose.Types.ObjectId().toString();
  const ws = {
    _id: id,
    id,
    name: name.trim(),
    slug,
    ownerId: userId,
    plan: 'free',
    kind,
    counters: { members: 1, projects: 0, storageBytes: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.workspaces.set(id, ws);
  devStore.workspaceMembers.set(`${id}:${userId}`, {
    id: `${id}:${userId}`,
    workspaceId: id,
    userId,
    role: 'owner',
    status: 'active',
    joinedAt: new Date(),
  });
  return toJSON(ws);
}

export async function getWorkspaceById(workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const ws = await Workspace.findById(workspaceId).lean();
    return ws ? toJSON(ws) : null;
  }
  const ws = devStore.workspaces.get(workspaceId);
  return ws ? toJSON(ws) : null;
}

/** True when this is a solo personal workspace — no invites, no sharing. */
export async function isPersonalWorkspace(workspaceId: string): Promise<boolean> {
  const ws: any = await getWorkspaceById(workspaceId);
  return ws?.kind === 'personal';
}

/** Throws when the workspace is solo-personal (invites/sharing forbidden). */
export async function assertWorkspaceCanInvite(workspaceId: string): Promise<void> {
  if (await isPersonalWorkspace(workspaceId)) {
    throw new Error('Personal workspaces are solo-only and cannot invite others.');
  }
}

export async function getUserWorkspaces(userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const memberships = await WorkspaceMember.find({
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();

    const workspaceIds = memberships.map((m) => m.workspaceId);
    let workspaces = await Workspace.find({
      $or: [
        { _id: { $in: workspaceIds } },
        { ownerId: new mongoose.Types.ObjectId(userId) },
      ],
    })
      .sort({ updatedAt: -1 })
      .lean();

    if (workspaces.length === 0) {
      const user = await User.findById(userId).lean();
      const wsName = user?.name ? `${user.name.split(' ')[0]}'s Workspace` : 'Personal Workspace';
      const newWs = await createWorkspace(userId, wsName);
      return [newWs];
    }

    return workspaces.map(toJSON);
  }

  const list: any[] = [];
  for (const m of devStore.workspaceMembers.values()) {
    if (m.userId === userId && m.status === 'active') {
      const ws = devStore.workspaces.get(m.workspaceId);
      if (ws) list.push(ws);
    }
  }

  for (const ws of devStore.workspaces.values()) {
    if (ws.ownerId === userId && !list.some((w) => (w.id || w._id) === (ws.id || ws._id))) {
      list.push(ws);
    }
  }

  if (list.length === 0) {
    const user = devStore.users.get(userId);
    const wsName = user?.name ? `${user.name}'s Workspace` : 'Personal Workspace';
    const newWs = await createWorkspace(userId, wsName);
    return [newWs];
  }

  return list.map(toJSON);
}

export async function updateWorkspace(workspaceId: string, updates: Record<string, any>) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const ws = await Workspace.findByIdAndUpdate(
      workspaceId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return ws ? toJSON(ws) : null;
  }

  const ws = devStore.workspaces.get(workspaceId);
  if (!ws) return null;
  const updated = { ...ws, ...updates, updatedAt: new Date() };
  devStore.workspaces.set(workspaceId, updated);
  return toJSON(updated);
}

export async function deleteWorkspace(workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { Project, Task, Roadmap, Meeting } = await import('@klyro/db');
    const wsOid = new mongoose.Types.ObjectId(workspaceId);
    await Workspace.findByIdAndDelete(workspaceId);
    await WorkspaceMember.deleteMany({ workspaceId: wsOid });
    await Project.deleteMany({ workspaceId: wsOid });
    await Task.deleteMany({ workspaceId: wsOid });
    await Roadmap.deleteMany({ workspaceId: wsOid });
    await Meeting.deleteMany({ workspaceId: wsOid });
    return { success: true };
  }

  devStore.workspaces.delete(workspaceId);
  for (const [k, m] of devStore.workspaceMembers.entries()) {
    if (m.workspaceId === workspaceId) {
      devStore.workspaceMembers.delete(k);
    }
  }
  for (const [k, p] of devStore.projects.entries()) {
    if (p.workspaceId === workspaceId) {
      devStore.projects.delete(k);
    }
  }
  for (const [k, t] of devStore.tasks.entries()) {
    if (t.workspaceId === workspaceId) {
      devStore.tasks.delete(k);
    }
  }
  for (const [k, r] of devStore.roadmaps.entries()) {
    if (r.workspaceId === workspaceId) {
      devStore.roadmaps.delete(k);
    }
  }
  for (const [k, mt] of devStore.meetings.entries()) {
    if (mt.workspaceId === workspaceId) {
      devStore.meetings.delete(k);
    }
  }
  return { success: true };
}

export async function getWorkspaceMembers(workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { User } = await import('@klyro/db');
    const members = await WorkspaceMember.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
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

  const members: any[] = [];
  for (const m of devStore.workspaceMembers.values()) {
    if (m.workspaceId === workspaceId && m.status === 'active') {
      const u = devStore.users.get(m.userId) || {
        id: m.userId,
        name: 'Team Member',
        email: 'member@klyro.dev',
        avatarUrl: '/avatars/dev-1.png',
      };
      members.push({ ...toJSON(m), user: u });
    }
  }
  return members;
}

export async function updateMemberRole(workspaceId: string, userId: string, role: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const member = await WorkspaceMember.findOneAndUpdate(
      {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      { $set: { role } },
      { new: true }
    ).lean();
    return member ? toJSON(member) : null;
  }

  const key = `${workspaceId}:${userId}`;
  const member = devStore.workspaceMembers.get(key);
  if (!member) return null;
  member.role = role;
  devStore.workspaceMembers.set(key, member);
  return toJSON(member);
}

export async function removeMember(workspaceId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const member = await WorkspaceMember.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (!member) throw new Error('Member not found');
    if (member.role === 'owner') throw new Error('Cannot remove workspace owner');

    await WorkspaceMember.deleteOne({ _id: member._id });
    await Workspace.findByIdAndUpdate(workspaceId, { $inc: { 'counters.members': -1 } });
    return { success: true };
  }

  const key = `${workspaceId}:${userId}`;
  devStore.workspaceMembers.delete(key);
  const ws = devStore.workspaces.get(workspaceId);
  if (ws?.counters) ws.counters.members = Math.max(1, ws.counters.members - 1);
  return { success: true };
}

export async function getWorkspaceMembership(workspaceId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const member = await WorkspaceMember.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();
    return member ? toJSON(member) : null;
  }

  const key = `${workspaceId}:${userId}`;
  const member = devStore.workspaceMembers.get(key);
  if (member) return toJSON(member);

  const ws = devStore.workspaces.get(workspaceId);
  if (ws && ws.ownerId === userId) {
    return {
      id: key,
      workspaceId,
      userId,
      role: 'owner',
      status: 'active',
    };
  }
  return null;
}
