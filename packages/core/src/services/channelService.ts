import mongoose from 'mongoose';
import {
  connectDB,
  Channel,
  ChannelMember,
  Message,
  User,
  WorkspaceMember,
  ProjectMember,
  TeamMember,
} from '@klyro/db';
import type {
  ChannelResponse,
  ChannelMessageResponse,
  CreateChannelInput,
  UpdateChannelInput,
  SendChannelMessageInput,
  ChannelType,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ─── Default Channels Provisioning ──────────────────────────────────────────

/**
 * Ensures that a workspace has at least `#general` and `#random` public channels.
 */
export async function ensureDefaultWorkspaceChannels(
  workspaceId: string,
  creatorId: string
): Promise<void> {
  const mongoOk = await isMongoAvailable();
  const defaultChannels = [
    { name: 'general', topic: 'Company-wide announcements and work-based matters' },
    { name: 'random', topic: 'Non-work banter, water cooler chats, and jokes' },
  ];

  if (mongoOk) {
    await connectDB();
    for (const def of defaultChannels) {
      const slug = slugify(def.name);
      const existing = await Channel.findOne({
        workspaceId: oid(workspaceId),
        slug,
        type: 'workspace',
      });
      if (!existing) {
        const ch = await Channel.create({
          workspaceId: oid(workspaceId),
          name: def.name,
          slug,
          topic: def.topic,
          type: 'workspace',
          isPrivate: false,
          createdBy: oid(creatorId),
        });
        await ChannelMember.create({
          channelId: ch._id,
          userId: oid(creatorId),
          role: 'owner',
        });
      }
    }
  } else {
    for (const def of defaultChannels) {
      const slug = slugify(def.name);
      let found = false;
      for (const ch of devStore.channels.values()) {
        if (toId(ch.workspaceId) === workspaceId && ch.slug === slug && ch.type === 'workspace') {
          found = true;
          break;
        }
      }
      if (!found) {
        const chId = new mongoose.Types.ObjectId().toString();
        const ch = {
          _id: chId,
          id: chId,
          workspaceId,
          name: def.name,
          slug,
          topic: def.topic,
          type: 'workspace',
          isPrivate: false,
          createdBy: creatorId,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        devStore.channels.set(chId, ch);
        const memId = `${chId}:${creatorId}`;
        devStore.channelMembers.set(memId, {
          _id: memId,
          id: memId,
          channelId: chId,
          userId: creatorId,
          role: 'owner',
          joinedAt: new Date(),
        });
      }
    }
  }
}

/**
 * Ensures that a project has a `#general` discussion channel.
 */
export async function ensureDefaultProjectChannels(
  workspaceId: string,
  projectId: string,
  creatorId: string
): Promise<void> {
  const mongoOk = await isMongoAvailable();
  const slug = 'project-general';

  if (mongoOk) {
    await connectDB();
    const existing = await Channel.findOne({
      projectId: oid(projectId),
      type: 'project',
    });
    if (!existing) {
      const ch = await Channel.create({
        workspaceId: oid(workspaceId),
        projectId: oid(projectId),
        name: 'project-general',
        slug,
        topic: 'Project coordination and updates',
        type: 'project',
        isPrivate: false,
        createdBy: oid(creatorId),
      });
      await ChannelMember.create({
        channelId: ch._id,
        userId: oid(creatorId),
        role: 'owner',
      });
    }
  } else {
    let found = false;
    for (const ch of devStore.channels.values()) {
      if (toId(ch.projectId) === projectId && ch.type === 'project') {
        found = true;
        break;
      }
    }
    if (!found) {
      const chId = new mongoose.Types.ObjectId().toString();
      const ch = {
        _id: chId,
        id: chId,
        workspaceId,
        projectId,
        name: 'project-general',
        slug,
        topic: 'Project coordination and updates',
        type: 'project',
        isPrivate: false,
        createdBy: creatorId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devStore.channels.set(chId, ch);
      const memId = `${chId}:${creatorId}`;
      devStore.channelMembers.set(memId, {
        _id: memId,
        id: memId,
        channelId: chId,
        userId: creatorId,
        role: 'owner',
        joinedAt: new Date(),
      });
    }
  }
}

// ─── Channel Retrieval ────────────────────────────────────────────────────────

/**
 * Returns all accessible channels for a user in a workspace or project.
 */
export async function getChannels(
  userId: string,
  workspaceId: string,
  filters?: { projectId?: string | null; teamId?: string | null; type?: ChannelType }
): Promise<ChannelResponse[]> {
  await ensureDefaultWorkspaceChannels(workspaceId, userId);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    // Channels user is explicitly a member of
    const memberships = await ChannelMember.find({ userId: oid(userId) }).select('channelId lastReadAt').lean();
    const memberChannelIds = new Set(memberships.map((m) => toId(m.channelId)));
    const membershipMap = new Map(memberships.map((m) => [toId(m.channelId), m]));

    const query: any = { workspaceId: oid(workspaceId) };
    if (filters?.projectId) {
      query.projectId = oid(filters.projectId);
    }
    if (filters?.teamId) {
      query.teamId = oid(filters.teamId);
    }
    if (filters?.type) {
      query.type = filters.type;
    }

    // Accessible: either not private, or user is in channel members
    query.$or = [{ isPrivate: false }, { _id: { $in: Array.from(memberChannelIds).map(oid) } }];

    const channels = await Channel.find(query).sort({ type: 1, name: 1 }).lean();

    const results: ChannelResponse[] = [];
    for (const ch of channels) {
      const chId = toId(ch._id);
      const isMember = memberChannelIds.has(chId);
      const mem = membershipMap.get(chId);

      // Count unread
      let unreadCount = 0;
      if (isMember) {
        const unreadQ: any = { channelId: ch._id, deletedAt: null };
        if (mem?.lastReadAt) {
          unreadQ.createdAt = { $gt: mem.lastReadAt };
        }
        unreadCount = await Message.countDocuments(unreadQ);
      }

      const memberCount = await ChannelMember.countDocuments({ channelId: ch._id });

      let displayName = ch.name;
      if (ch.type === 'dm') {
        const otherMember = await ChannelMember.findOne({
          channelId: ch._id,
          userId: { $ne: oid(userId) },
        }).lean();
        if (otherMember) {
          const otherUser = await User.findById(otherMember.userId).select('name username').lean();
          if (otherUser) {
            displayName = (otherUser as any).name || (otherUser as any).username || ch.name;
          }
        }
      }

      results.push({
        id: chId,
        workspaceId: toId(ch.workspaceId),
        projectId: ch.projectId ? toId(ch.projectId) : null,
        teamId: ch.teamId ? toId(ch.teamId) : null,
        name: displayName,
        slug: ch.slug,
        topic: ch.topic || '',
        description: ch.description || '',
        type: ch.type as ChannelType,
        isPrivate: Boolean(ch.isPrivate),
        createdBy: toId(ch.createdBy),
        lastMessageAt: ch.lastMessageAt ? new Date(ch.lastMessageAt).toISOString() : null,
        messageCount: ch.messageCount || 0,
        unreadCount,
        isMember,
        memberCount,
        createdAt: new Date(ch.createdAt).toISOString(),
        updatedAt: new Date(ch.updatedAt).toISOString(),
      });
    }

    const seenDms = new Set<string>();
    const deduplicated: ChannelResponse[] = [];
    for (const ch of results) {
      if (ch.type === 'dm') {
        const key = ch.name.trim().toLowerCase();
        if (seenDms.has(key)) continue;
        seenDms.add(key);
      }
      deduplicated.push(ch);
    }
    return deduplicated;
  }

  // DevStore fallback: prune any duplicate DM channels across workspace in memory
  const seenDmChannels = new Map<string, string>();
  for (const [chId, ch] of Array.from(devStore.channels.entries())) {
    if (toId(ch.workspaceId) === workspaceId && ch.type === 'dm') {
      const key = (ch.slug || ch.name || '').toLowerCase();
      if (seenDmChannels.has(key)) {
        devStore.channels.delete(chId);
        for (const [memKey, m] of Array.from(devStore.channelMembers.entries())) {
          if (toId(m.channelId) === chId) {
            devStore.channelMembers.delete(memKey);
          }
        }
      } else {
        seenDmChannels.set(key, chId);
      }
    }
  }

  const userMemberships = new Map<string, any>();
  for (const m of devStore.channelMembers.values()) {
    if (toId(m.userId) === userId) {
      userMemberships.set(toId(m.channelId), m);
    }
  }

  const results: ChannelResponse[] = [];
  for (const ch of devStore.channels.values()) {
    if (toId(ch.workspaceId) !== workspaceId) continue;
    if (filters?.projectId && toId(ch.projectId) !== filters.projectId) continue;
    if (filters?.teamId && toId(ch.teamId) !== filters.teamId) continue;
    if (filters?.type && ch.type !== filters.type) continue;

    const chId = toId(ch._id || ch.id);
    const isMember = userMemberships.has(chId);
    if (ch.isPrivate && !isMember) continue;

    let memberCount = 0;
    for (const m of devStore.channelMembers.values()) {
      if (toId(m.channelId) === chId) memberCount++;
    }

    let displayName = ch.name;
    if (ch.type === 'dm') {
      for (const m of devStore.channelMembers.values()) {
        if (toId(m.channelId) === chId && toId(m.userId) !== userId) {
          const u = devStore.users.get(toId(m.userId));
          if (u?.name) displayName = u.name;
          break;
        }
      }
    }

    results.push({
      id: chId,
      workspaceId: toId(ch.workspaceId),
      projectId: ch.projectId ? toId(ch.projectId) : null,
      teamId: ch.teamId ? toId(ch.teamId) : null,
      name: displayName,
      slug: ch.slug,
      topic: ch.topic || '',
      description: ch.description || '',
      type: ch.type as ChannelType,
      isPrivate: Boolean(ch.isPrivate),
      createdBy: toId(ch.createdBy),
      lastMessageAt: ch.lastMessageAt ? new Date(ch.lastMessageAt).toISOString() : null,
      messageCount: ch.messageCount || 0,
      unreadCount: 0,
      isMember,
      memberCount,
      createdAt: new Date(ch.createdAt).toISOString(),
      updatedAt: new Date(ch.updatedAt).toISOString(),
    });
  }

  const seenDms = new Set<string>();
  const deduplicated: ChannelResponse[] = [];
  for (const ch of results) {
    if (ch.type === 'dm') {
      const key = ch.name.trim().toLowerCase();
      if (seenDms.has(key)) continue;
      seenDms.add(key);
    }
    deduplicated.push(ch);
  }
  return deduplicated.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Gets a single channel by ID with permission checks.
 */
export async function getChannelById(
  userId: string,
  channelId: string
): Promise<ChannelResponse | null> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (!isOid(channelId)) return null;

    const ch = await Channel.findById(channelId).lean();
    if (!ch) return null;

    const membership = await ChannelMember.findOne({
      channelId: oid(channelId),
      userId: oid(userId),
    }).lean();

    if (ch.isPrivate && !membership) {
      throw new Error('Forbidden: this channel is private.');
    }

    const memberCount = await ChannelMember.countDocuments({ channelId: oid(channelId) });

    let displayName = ch.name;
    if (ch.type === 'dm') {
      const otherMember = await ChannelMember.findOne({
        channelId: oid(channelId),
        userId: { $ne: oid(userId) },
      }).lean();
      if (otherMember) {
        const otherUser = await User.findById(otherMember.userId).select('name username').lean();
        if (otherUser) {
          displayName = (otherUser as any).name || (otherUser as any).username || ch.name;
        }
      }
    }

    return {
      id: toId(ch._id),
      workspaceId: toId(ch.workspaceId),
      projectId: ch.projectId ? toId(ch.projectId) : null,
      teamId: ch.teamId ? toId(ch.teamId) : null,
      name: displayName,
      slug: ch.slug,
      topic: ch.topic || '',
      description: ch.description || '',
      type: ch.type as ChannelType,
      isPrivate: Boolean(ch.isPrivate),
      createdBy: toId(ch.createdBy),
      lastMessageAt: ch.lastMessageAt ? new Date(ch.lastMessageAt).toISOString() : null,
      messageCount: ch.messageCount || 0,
      isMember: Boolean(membership),
      memberCount,
      createdAt: new Date(ch.createdAt).toISOString(),
      updatedAt: new Date(ch.updatedAt).toISOString(),
    };
  }

  const ch = devStore.channels.get(channelId);
  if (!ch) return null;

  const isMember = devStore.channelMembers.has(`${channelId}:${userId}`);
  if (ch.isPrivate && !isMember) {
    throw new Error('Forbidden: this channel is private.');
  }

  let displayName = ch.name;
  if (ch.type === 'dm') {
    for (const m of devStore.channelMembers.values()) {
      if (toId(m.channelId) === channelId && toId(m.userId) !== userId) {
        const u = devStore.users.get(toId(m.userId));
        if (u?.name) displayName = u.name;
        break;
      }
    }
  }

  return {
    id: channelId,
    workspaceId: toId(ch.workspaceId),
    projectId: ch.projectId ? toId(ch.projectId) : null,
    teamId: ch.teamId ? toId(ch.teamId) : null,
    name: displayName,
    slug: ch.slug,
    topic: ch.topic || '',
    description: ch.description || '',
    type: ch.type as ChannelType,
    isPrivate: Boolean(ch.isPrivate),
    createdBy: toId(ch.createdBy),
    lastMessageAt: ch.lastMessageAt ? new Date(ch.lastMessageAt).toISOString() : null,
    messageCount: ch.messageCount || 0,
    isMember,
    memberCount: 1,
    createdAt: new Date(ch.createdAt).toISOString(),
    updatedAt: new Date(ch.updatedAt).toISOString(),
  };
}

// ─── Channel Mutations ────────────────────────────────────────────────────────

/**
 * Creates a new channel.
 */
export async function createChannel(
  userId: string,
  input: CreateChannelInput
): Promise<ChannelResponse> {
  const mongoOk = await isMongoAvailable();
  const slug = slugify(input.name);

  if (mongoOk) {
    await connectDB();

    // If opening a 1:1 DM, check if a DM channel already exists between these 2 users
    if (input.type === 'dm' && input.memberIds?.length === 1) {
      const targetId = input.memberIds[0];
      if (isOid(targetId)) {
        const userMemberships = await ChannelMember.find({ userId: oid(userId) }).select('channelId').lean();
        const userChannelIds = userMemberships.map((m) => m.channelId);

        const targetMemberships = await ChannelMember.find({
          channelId: { $in: userChannelIds },
          userId: oid(targetId),
        }).select('channelId').lean();

        for (const tm of targetMemberships) {
          const dmCh = await Channel.findOne({
            _id: tm.channelId,
            workspaceId: oid(input.workspaceId),
            type: 'dm',
          });
          if (dmCh) {
            return (await getChannelById(userId, toId(dmCh._id)))!;
          }
        }
      }
    }

    const existing = await Channel.findOne({
      workspaceId: oid(input.workspaceId),
      slug,
      projectId: input.projectId ? oid(input.projectId) : null,
    });
    if (existing) {
      if (input.type === 'dm' || input.type === 'group') {
        const memberIds = [userId, ...(input.memberIds || [])];
        for (const mid of memberIds) {
          if (isOid(mid)) {
            const mExists = await ChannelMember.findOne({ channelId: existing._id, userId: oid(mid) });
            if (!mExists) {
              await ChannelMember.create({ channelId: existing._id, userId: oid(mid), role: 'member' });
            }
          }
        }
        return (await getChannelById(userId, toId(existing._id)))!;
      }
      throw new Error(`A channel with the name '#${slug}' already exists in this scope.`);
    }

    const ch = await Channel.create({
      workspaceId: oid(input.workspaceId),
      projectId: input.projectId ? oid(input.projectId) : null,
      teamId: input.teamId ? oid(input.teamId) : null,
      name: input.name.trim(),
      slug,
      topic: input.topic?.trim() || '',
      description: input.description?.trim() || '',
      type: input.type || 'workspace',
      isPrivate: Boolean(input.isPrivate),
      createdBy: oid(userId),
    });

    // Add creator as owner
    await ChannelMember.create({
      channelId: ch._id,
      userId: oid(userId),
      role: 'owner',
    });

    // If private and extra members supplied, add them
    if (input.isPrivate && input.memberIds?.length) {
      const extraMembers = input.memberIds
        .filter((id) => id !== userId && isOid(id))
        .map((id) => ({
          channelId: ch._id,
          userId: oid(id),
          role: 'member' as const,
        }));
      if (extraMembers.length) {
        await ChannelMember.insertMany(extraMembers);
      }
    }

    return (await getChannelById(userId, toId(ch._id)))!;
  }

  // devStore
  if (input.type === 'dm' && input.memberIds?.length === 1) {
    const targetId = input.memberIds[0];
    for (const c of devStore.channels.values()) {
      if (toId(c.workspaceId) === input.workspaceId && c.type === 'dm') {
        const cId = toId(c._id || c.id);
        const hasUser = devStore.channelMembers.has(`${cId}:${userId}`);
        const hasTarget = devStore.channelMembers.has(`${cId}:${targetId}`);
        if (hasUser && hasTarget) {
          return (await getChannelById(userId, cId))!;
        }
      }
    }
  }

  for (const c of devStore.channels.values()) {
    if (toId(c.workspaceId) === input.workspaceId && c.slug === slug) {
      if (input.type === 'dm' || input.type === 'group') {
        const cId = toId(c._id || c.id);
        devStore.channelMembers.set(`${cId}:${userId}`, {
          _id: `${cId}:${userId}`,
          id: `${cId}:${userId}`,
          channelId: cId,
          userId,
          role: 'owner',
          joinedAt: new Date(),
        });
        if (input.memberIds?.length) {
          for (const mid of input.memberIds) {
            devStore.channelMembers.set(`${cId}:${mid}`, {
              _id: `${cId}:${mid}`,
              id: `${cId}:${mid}`,
              channelId: cId,
              userId: mid,
              role: 'member',
              joinedAt: new Date(),
            });
          }
        }
        return (await getChannelById(userId, cId))!;
      }
      throw new Error(`A channel with the name '#${slug}' already exists in this scope.`);
    }
  }

  const chId = new mongoose.Types.ObjectId().toString();
  const ch = {
    _id: chId,
    id: chId,
    workspaceId: input.workspaceId,
    projectId: input.projectId || null,
    teamId: input.teamId || null,
    name: input.name.trim(),
    slug,
    topic: input.topic?.trim() || '',
    description: input.description?.trim() || '',
    type: input.type || 'workspace',
    isPrivate: Boolean(input.isPrivate),
    createdBy: userId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.channels.set(chId, ch);

  devStore.channelMembers.set(`${chId}:${userId}`, {
    _id: `${chId}:${userId}`,
    id: `${chId}:${userId}`,
    channelId: chId,
    userId,
    role: 'owner',
    joinedAt: new Date(),
  });

  if (input.isPrivate && input.memberIds?.length) {
    for (const mid of input.memberIds) {
      if (mid !== userId) {
        devStore.channelMembers.set(`${chId}:${mid}`, {
          _id: `${chId}:${mid}`,
          id: `${chId}:${mid}`,
          channelId: chId,
          userId: mid,
          role: 'member',
          joinedAt: new Date(),
        });
      }
    }
  }

  return (await getChannelById(userId, chId))!;
}

/**
 * Updates channel details (topic, description, name).
 */
export async function updateChannel(
  userId: string,
  channelId: string,
  input: UpdateChannelInput
): Promise<ChannelResponse> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const member = await ChannelMember.findOne({
      channelId: oid(channelId),
      userId: oid(userId),
      role: { $in: ['owner', 'admin'] },
    });
    if (!member) {
      throw new Error('Forbidden: only channel admins can update settings.');
    }

    const update: any = {};
    if (input.name) {
      update.name = input.name.trim();
      update.slug = slugify(input.name);
    }
    if (input.topic !== undefined) update.topic = input.topic.trim();
    if (input.description !== undefined) update.description = input.description.trim();
    if (input.isPrivate !== undefined) update.isPrivate = input.isPrivate;

    await Channel.findByIdAndUpdate(channelId, { $set: update });
    return (await getChannelById(userId, channelId))!;
  }

  const ch = devStore.channels.get(channelId);
  if (!ch) throw new Error('Channel not found');
  if (input.name) {
    ch.name = input.name.trim();
    ch.slug = slugify(input.name);
  }
  if (input.topic !== undefined) ch.topic = input.topic.trim();
  if (input.description !== undefined) ch.description = input.description.trim();
  devStore.channels.set(channelId, ch);

  return (await getChannelById(userId, channelId))!;
}

/**
 * Join a public channel.
 */
export async function joinChannel(userId: string, channelId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const ch = await Channel.findById(channelId);
    if (!ch) throw new Error('Channel not found.');
    if (ch.isPrivate) throw new Error('Cannot join private channel without an invite.');

    await ChannelMember.updateOne(
      { channelId: oid(channelId), userId: oid(userId) },
      { $setOnInsert: { role: 'member', joinedAt: new Date() } },
      { upsert: true }
    );
  } else {
    const key = `${channelId}:${userId}`;
    if (!devStore.channelMembers.has(key)) {
      devStore.channelMembers.set(key, {
        _id: key,
        id: key,
        channelId,
        userId,
        role: 'member',
        joinedAt: new Date(),
      });
    }
  }
}

/**
 * Leave a channel.
 */
export async function leaveChannel(userId: string, channelId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    await ChannelMember.deleteOne({ channelId: oid(channelId), userId: oid(userId) });
  } else {
    devStore.channelMembers.delete(`${channelId}:${userId}`);
  }
}

// ─── Channel Messages ─────────────────────────────────────────────────────────

function sanitizeMessageResponse(m: any, viewerId: string): ChannelMessageResponse {
  const reactions = (m.reactions || []).map((r: any) => ({
    emoji: r.emoji,
    userIds: (r.userIds || []).map(toId),
    count: (r.userIds || []).length,
    hasReacted: (r.userIds || []).some((uid: any) => toId(uid) === viewerId),
  }));

  return {
    id: toId(m._id || m.id),
    channelId: toId(m.channelId),
    senderId: toId(m.senderId),
    sender: m.sender
      ? {
          id: toId(m.sender._id || m.sender.id),
          name: m.sender.name || 'User',
          username: m.sender.username || '',
          avatarUrl: m.sender.avatarUrl || '',
        }
      : undefined,
    body: m.deletedAt ? 'This message was deleted.' : m.body,
    attachments: m.deletedAt ? [] : m.attachments || [],
    threadRootId: m.threadRootId ? toId(m.threadRootId) : null,
    replyCount: m.replyCount || 0,
    lastReplyAt: m.lastReplyAt ? new Date(m.lastReplyAt).toISOString() : null,
    reactions,
    mentions: (m.mentions || []).map(toId),
    editedAt: m.editedAt ? new Date(m.editedAt).toISOString() : null,
    deletedAt: m.deletedAt ? new Date(m.deletedAt).toISOString() : null,
    createdAt: new Date(m.createdAt).toISOString(),
    updatedAt: new Date(m.updatedAt).toISOString(),
  };
}

/**
 * Retrieves paginated messages from a channel (or thread).
 */
export async function getChannelMessages(
  userId: string,
  channelId: string,
  opts?: {
    threadRootId?: string | null;
    limit?: number;
    cursor?: string;
  }
): Promise<{ messages: ChannelMessageResponse[]; hasMore: boolean }> {
  const limit = Math.min(100, Math.max(1, opts?.limit || 50));
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const query: any = {
      channelId: oid(channelId),
      threadRootId: opts?.threadRootId ? oid(opts.threadRootId) : null,
    };

    if (opts?.cursor && isOid(opts.cursor)) {
      query._id = { $lt: oid(opts.cursor) };
    }

    const rows = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .populate('senderId', 'name username avatarUrl')
      .lean();

    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;

    const messages = slice
      .reverse()
      .map((r: any) =>
        sanitizeMessageResponse(
          {
            ...r,
            sender: r.senderId,
          },
          userId
        )
      );

    return { messages, hasMore };
  }

  // devStore fallback
  const all: any[] = [];
  for (const m of devStore.messages.values()) {
    if (toId(m.channelId) !== channelId) continue;
    if (opts?.threadRootId) {
      if (toId(m.threadRootId) !== opts.threadRootId) continue;
    } else {
      if (m.threadRootId) continue; // Only root messages
    }
    const sender = devStore.users.get(toId(m.senderId));
    all.push({ ...m, sender });
  }

  all.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return {
    messages: all.slice(-limit).map((m) => sanitizeMessageResponse(m, userId)),
    hasMore: all.length > limit,
  };
}

/**
 * Sends a message in a channel (or in a thread).
 */
export async function sendChannelMessage(
  userId: string,
  channelId: string,
  input: SendChannelMessageInput
): Promise<ChannelMessageResponse> {
  const mongoOk = await isMongoAvailable();

  // Extract @mentions from message body if not explicitly provided
  const mentionUsernames = Array.from(input.body.matchAll(/@([a-z0-9_-]+)/gi)).map((m) => m[1].toLowerCase());

  if (mongoOk) {
    await connectDB();
    const ch = await Channel.findById(channelId);
    if (!ch) throw new Error('Channel not found.');

    // Resolve mentions to user IDs
    let mentionIds: mongoose.Types.ObjectId[] = [];
    if (mentionUsernames.length > 0) {
      const mentionedUsers = await User.find({ username: { $in: mentionUsernames } }).select('_id').lean();
      mentionIds = mentionedUsers.map((u) => u._id as mongoose.Types.ObjectId);
    }

    const doc = await Message.create({
      channelId: oid(channelId),
      senderId: oid(userId),
      body: input.body.trim(),
      attachments: input.attachments || [],
      threadRootId: input.threadRootId ? oid(input.threadRootId) : null,
      mentions: mentionIds,
      reactions: [],
    });

    // Update Channel stats
    await Channel.findByIdAndUpdate(channelId, {
      $set: { lastMessageAt: new Date() },
      $inc: { messageCount: 1 },
    });

    // If it's a thread reply, update root message replyCount
    if (input.threadRootId) {
      await Message.findByIdAndUpdate(input.threadRootId, {
        $inc: { replyCount: 1 },
        $set: { lastReplyAt: new Date() },
      });
    }

    // Touch sender's lastRead
    await ChannelMember.updateOne(
      { channelId: oid(channelId), userId: oid(userId) },
      { $set: { lastReadMessageId: doc._id, lastReadAt: new Date() } }
    );

    const user = await User.findById(userId).select('name username avatarUrl').lean();

    return sanitizeMessageResponse(
      {
        ...doc.toObject(),
        sender: user,
      },
      userId
    );
  }

  // devStore fallback
  const id = new mongoose.Types.ObjectId().toString();
  const msg = {
    _id: id,
    id,
    channelId,
    senderId: userId,
    body: input.body.trim(),
    attachments: input.attachments || [],
    threadRootId: input.threadRootId || null,
    replyCount: 0,
    reactions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.messages.set(id, msg);

  const sender = devStore.users.get(userId);
  return sanitizeMessageResponse({ ...msg, sender }, userId);
}

/**
 * Edits a message body.
 */
export async function editChannelMessage(
  userId: string,
  channelId: string,
  messageId: string,
  body: string
): Promise<ChannelMessageResponse> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const msg = await Message.findOne({ _id: oid(messageId), channelId: oid(channelId) });
    if (!msg) throw new Error('Message not found.');
    if (toId(msg.senderId) !== userId) {
      throw new Error('Forbidden: you can only edit your own messages.');
    }

    msg.body = body.trim();
    msg.editedAt = new Date();
    await msg.save();

    const user = await User.findById(userId).select('name username avatarUrl').lean();
    return sanitizeMessageResponse({ ...msg.toObject(), sender: user }, userId);
  }

  const msg = devStore.messages.get(messageId);
  if (!msg) throw new Error('Message not found.');
  if (toId(msg.senderId) !== userId) throw new Error('Forbidden');
  msg.body = body.trim();
  msg.editedAt = new Date();
  devStore.messages.set(messageId, msg);

  const sender = devStore.users.get(userId);
  return sanitizeMessageResponse({ ...msg, sender }, userId);
}

/**
 * Soft deletes a message.
 */
export async function deleteChannelMessage(
  userId: string,
  channelId: string,
  messageId: string
): Promise<void> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const msg = await Message.findOne({ _id: oid(messageId), channelId: oid(channelId) });
    if (!msg) throw new Error('Message not found.');
    if (toId(msg.senderId) !== userId) {
      throw new Error('Forbidden: you can only delete your own messages.');
    }

    msg.deletedAt = new Date();
    await msg.save();
  } else {
    const msg = devStore.messages.get(messageId);
    if (msg) {
      msg.deletedAt = new Date();
      devStore.messages.set(messageId, msg);
    }
  }
}

/**
 * Toggles a reaction emoji on a message.
 */
export async function toggleChannelReaction(
  userId: string,
  channelId: string,
  messageId: string,
  emoji: string
): Promise<ChannelMessageResponse> {
  const cleanEmoji = emoji.trim();
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const msg = await Message.findOne({ _id: oid(messageId), channelId: oid(channelId) });
    if (!msg) throw new Error('Message not found.');

    msg.reactions = msg.reactions || [];
    let reactionGroup = msg.reactions.find((r) => r.emoji === cleanEmoji);

    if (!reactionGroup) {
      msg.reactions.push({ emoji: cleanEmoji, userIds: [oid(userId)] });
    } else {
      const idx = reactionGroup.userIds.findIndex((u) => toId(u) === userId);
      if (idx >= 0) {
        reactionGroup.userIds.splice(idx, 1);
        if (reactionGroup.userIds.length === 0) {
          msg.reactions = msg.reactions.filter((r) => r.emoji !== cleanEmoji);
        }
      } else {
        reactionGroup.userIds.push(oid(userId));
      }
    }

    await msg.save();
    const sender = await User.findById(msg.senderId).select('name username avatarUrl').lean();
    return sanitizeMessageResponse({ ...msg.toObject(), sender }, userId);
  }

  const msg = devStore.messages.get(messageId);
  if (!msg) throw new Error('Message not found.');
  msg.reactions = msg.reactions || [];
  let rGroup = msg.reactions.find((r: any) => r.emoji === cleanEmoji);
  if (!rGroup) {
    msg.reactions.push({ emoji: cleanEmoji, userIds: [userId] });
  } else {
    const idx = rGroup.userIds.indexOf(userId);
    if (idx >= 0) {
      rGroup.userIds.splice(idx, 1);
      if (rGroup.userIds.length === 0) {
        msg.reactions = msg.reactions.filter((r: any) => r.emoji !== cleanEmoji);
      }
    } else {
      rGroup.userIds.push(userId);
    }
  }
  devStore.messages.set(messageId, msg);
  const sender = devStore.users.get(msg.senderId);
  return sanitizeMessageResponse({ ...msg, sender }, userId);
}

/**
 * Marks a channel as read up to the latest message or specific message ID.
 */
export async function markChannelRead(
  userId: string,
  channelId: string,
  lastReadMessageId?: string
): Promise<void> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const update: any = { lastReadAt: new Date() };
    if (lastReadMessageId && isOid(lastReadMessageId)) {
      update.lastReadMessageId = oid(lastReadMessageId);
    }
    await ChannelMember.updateOne(
      { channelId: oid(channelId), userId: oid(userId) },
      { $set: update }
    );
  } else {
    const key = `${channelId}:${userId}`;
    const m = devStore.channelMembers.get(key);
    if (m) {
      m.lastReadAt = new Date();
      if (lastReadMessageId) m.lastReadMessageId = lastReadMessageId;
      devStore.channelMembers.set(key, m);
    }
  }
}
