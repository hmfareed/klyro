import mongoose from 'mongoose';
import { connectDB, User, UserFollow } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { notifyNewFollower, notifyFollowRequest, notifyFollowAccepted } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function followKey(followerId: string, followingId: string): string {
  return `${followerId}:${followingId}`;
}

async function resolveUserId(usernameOrId: string, viewerId?: string): Promise<string | null> {
  const raw = usernameOrId.trim().replace(/^@/, '');
  if (viewerId && raw.toLowerCase() === 'me') {
    return viewerId;
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (mongoose.Types.ObjectId.isValid(raw)) {
      const byId = await User.findById(raw).select('_id').lean();
      if (byId) return toId((byId as any)._id);
    }
    const byName = await User.findOne({ username: raw.toLowerCase() }).select('_id').lean();
    if (byName) return toId((byName as any)._id);
    // Old profile URLs keep resolving (§43) — current holder always wins above.
    const { resolveUsernameHistory } = await import('./profileService');
    return await resolveUsernameHistory(raw);
  }
  if (devStore.users.has(raw)) return raw;
  const lower = raw.toLowerCase();
  for (const [id, u] of devStore.users.entries()) {
    if ((u.username || '').toLowerCase() === lower) return id;
  }
  const { resolveUsernameHistory } = await import('./profileService');
  return await resolveUsernameHistory(raw);
}

async function adjustCounters(userId: string, field: 'followers' | 'following', delta: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await User.updateOne(
      { _id: new mongoose.Types.ObjectId(userId) },
      { $inc: { [`counters.${field}`]: delta } }
    );
    // Clamp at zero (counter could drift under races)
    await User.updateOne(
      { _id: new mongoose.Types.ObjectId(userId), [`counters.${field}`]: { $lt: 0 } },
      { $set: { [`counters.${field}`]: 0 } }
    );
    return;
  }
  const u = devStore.users.get(userId);
  if (u) {
    u.counters = u.counters || { followers: 0, following: 0, posts: 0, publicProjects: 0 };
    u.counters[field] = Math.max(0, (u.counters[field] || 0) + delta);
    devStore.users.set(userId, u);
  }
}

async function findFollow(followerId: string, followingId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await UserFollow.findOne({
      followerId: new mongoose.Types.ObjectId(followerId),
      followingId: new mongoose.Types.ObjectId(followingId),
    }).lean();
  }
  return devStore.userFollows.get(followKey(followerId, followingId)) || null;
}

/** Relationship of viewer -> target. */
export async function getFollowRelationship(viewerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) return null;
  if (targetId === viewerId) return { isFollowing: false, status: null, isSelf: true };
  const rel = await findFollow(viewerId, targetId);
  if (!rel) return { isFollowing: false, status: null, isSelf: false };
  return {
    isFollowing: rel.status === 'active',
    status: rel.status,
    isSelf: false,
    createdAt: rel.createdAt,
  };
}

/**
 * Follow workflow (§12): public/workspace-visible target -> active;
 * private target -> pending request. Duplicate-safe.
 */
export async function followUser(viewerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === viewerId) throw new Error('You cannot follow yourself.');

  const { isBlockedEither } = await import('./blockService');
  if (await isBlockedEither(viewerId, targetId)) {
    throw new Error('You cannot follow this user.');
  }

  const existing = await findFollow(viewerId, targetId);
  if (existing) {
    return {
      ...toJSON(existing),
      followerId: toId(existing.followerId),
      followingId: toId(existing.followingId),
      deduped: true,
    };
  }

  const mongoOk = await isMongoAvailable();
  let visibility = 'workspace';
  if (mongoOk) {
    await connectDB();
    const target = await User.findById(targetId).select('profileVisibility').lean();
    visibility = (target as any)?.profileVisibility || 'workspace';
  } else {
    visibility = devStore.users.get(targetId)?.profileVisibility || 'workspace';
  }
  const status = visibility === 'private' ? 'pending' : 'active';

  let record: any;
  if (mongoOk) {
    await connectDB();
    try {
      const created = await UserFollow.create({
        followerId: new mongoose.Types.ObjectId(viewerId),
        followingId: new mongoose.Types.ObjectId(targetId),
        status,
      });
      record = created.toObject();
    } catch (err: any) {
      if (err?.code === 11000) {
        const dup = await findFollow(viewerId, targetId);
        return { ...toJSON(dup), deduped: true };
      }
      throw err;
    }
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    record = {
      _id: id,
      id,
      followerId: viewerId,
      followingId: targetId,
      status,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.userFollows.set(followKey(viewerId, targetId), record);
  }

  if (status === 'active') {
    await adjustCounters(targetId, 'followers', 1);
    await adjustCounters(viewerId, 'following', 1);
    await notifyNewFollower(targetId, viewerId);
  } else {
    await notifyFollowRequest(targetId, viewerId);
  }
  return { ...toJSON(record), followerId: viewerId, followingId: targetId };
}

/** Unfollow, or cancel a pending request. Counter-safe. */
export async function unfollowUser(viewerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  const existing = await findFollow(viewerId, targetId);
  if (!existing) return { success: true, wasActive: false };

  const wasActive = existing.status === 'active';
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await UserFollow.deleteOne({
      followerId: new mongoose.Types.ObjectId(viewerId),
      followingId: new mongoose.Types.ObjectId(targetId),
    });
  } else {
    devStore.userFollows.delete(followKey(viewerId, targetId));
  }
  if (wasActive) {
    await adjustCounters(targetId, 'followers', -1);
    await adjustCounters(viewerId, 'following', -1);
  }
  return { success: true, wasActive };
}

function publicUserShape(u: any) {
  const j = toJSON(u);
  return {
    id: j.id,
    username: j.username || '',
    name: j.name || 'User',
    headline: j.headline || '',
    jobTitle: j.jobTitle || '',
    avatarUrl: j.avatarUrl || '',
    isVerified: Boolean(j.isVerified),
  };
}

async function batchUserMap(ids: string[]): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  if (ids.length === 0) return map;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const users = await User.find({ _id: { $in: ids.map((i) => new mongoose.Types.ObjectId(i)) } })
      .select('username name headline jobTitle avatarUrl isVerified')
      .lean();
    for (const u of users) map.set(toId((u as any)._id), publicUserShape(u));
    return map;
  }
  for (const id of ids) {
    const u = devStore.users.get(id);
    if (u) map.set(id, publicUserShape(u));
  }
  return map;
}

/**
 * Followers / Following lists (§13) with cursor pagination.
 * cursor = last record id; limit 1..50.
 */
export async function listFollowers(
  targetUsernameOrId: string,
  viewerId: string,
  limit = 20,
  cursor?: string
) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  if (targetId !== viewerId) {
    const { canViewerSeeSection } = await import('./profileService');
    if (!(await canViewerSeeSection(targetId, viewerId, 'followers'))) {
      const err: any = new Error('Followers list is private');
      err.status = 403;
      throw err;
    }
  }
  const lim = Math.min(Math.max(limit, 1), 50);
  const mongoOk = await isMongoAvailable();

  let rels: any[];
  if (mongoOk) {
    await connectDB();
    const query: any = {
      followingId: new mongoose.Types.ObjectId(targetId),
      status: 'active',
    };
    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      query._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    }
    rels = await UserFollow.find(query).sort({ _id: -1 }).limit(lim + 1).lean();
  } else {
    rels = Array.from(devStore.userFollows.values())
      .filter((r) => toId(r.followingId) === targetId && r.status === 'active')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (cursor) {
      const idx = rels.findIndex((r) => toId(r._id || r.id) === cursor);
      rels = idx >= 0 ? rels.slice(idx + 1) : rels;
    }
    rels = rels.slice(0, lim + 1);
  }

  const hasMore = rels.length > lim;
  const page = rels.slice(0, lim);
  const userMap = await batchUserMap(page.map((r) => toId(r.followerId)));
  // Viewer-follows-each-row flags (for Follow buttons in the list)
  const viewerFlags = new Map<string, boolean>();
  if (!mongoOk) {
    for (const r of page) {
      const fid = toId(r.followerId);
      viewerFlags.set(fid, devStore.userFollows.has(followKey(viewerId, fid)) &&
        (devStore.userFollows.get(followKey(viewerId, fid))?.status === 'active'));
    }
  } else {
    await connectDB();
    const rows = await UserFollow.find({
      followerId: new mongoose.Types.ObjectId(viewerId),
      followingId: { $in: page.map((r) => r.followerId) },
      status: 'active',
    })
      .select('followingId')
      .lean();
    const set = new Set(rows.map((r) => toId(r.followingId)));
    for (const r of page) viewerFlags.set(toId(r.followerId), set.has(toId(r.followerId)));
  }

  return {
    data: page.map((r) => ({
      id: toId(r._id || r.id),
      status: r.status,
      createdAt: r.createdAt,
      user: userMap.get(toId(r.followerId)) || null,
      viewerIsFollowing: viewerFlags.get(toId(r.followerId)) || false,
    })),
    nextCursor: hasMore ? toId(page[page.length - 1]._id || page[page.length - 1].id) : null,
  };
}

export async function listFollowing(
  targetUsernameOrId: string,
  viewerId: string,
  limit = 20,
  cursor?: string
) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  if (targetId !== viewerId) {
    const { canViewerSeeSection } = await import('./profileService');
    if (!(await canViewerSeeSection(targetId, viewerId, 'following'))) {
      const err: any = new Error('Following list is private');
      err.status = 403;
      throw err;
    }
  }
  const lim = Math.min(Math.max(limit, 1), 50);
  const mongoOk = await isMongoAvailable();

  let rels: any[];
  if (mongoOk) {
    await connectDB();
    const query: any = {
      followerId: new mongoose.Types.ObjectId(targetId),
      status: 'active',
    };
    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      query._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    }
    rels = await UserFollow.find(query).sort({ _id: -1 }).limit(lim + 1).lean();
  } else {
    rels = Array.from(devStore.userFollows.values())
      .filter((r) => toId(r.followerId) === targetId && r.status === 'active')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (cursor) {
      const idx = rels.findIndex((r) => toId(r._id || r.id) === cursor);
      rels = idx >= 0 ? rels.slice(idx + 1) : rels;
    }
    rels = rels.slice(0, lim + 1);
  }

  const hasMore = rels.length > lim;
  const page = rels.slice(0, lim);
  const userMap = await batchUserMap(page.map((r) => toId(r.followingId)));
  const viewerFlags = new Map<string, boolean>();
  if (!mongoOk) {
    for (const r of page) {
      const fid = toId(r.followingId);
      viewerFlags.set(fid, devStore.userFollows.has(followKey(viewerId, fid)) &&
        (devStore.userFollows.get(followKey(viewerId, fid))?.status === 'active'));
    }
  } else {
    await connectDB();
    const rows = await UserFollow.find({
      followerId: new mongoose.Types.ObjectId(viewerId),
      followingId: { $in: page.map((r) => r.followingId) },
      status: 'active',
    })
      .select('followingId')
      .lean();
    const set = new Set(rows.map((r) => toId(r.followingId)));
    for (const r of page) viewerFlags.set(toId(r.followingId), set.has(toId(r.followingId)));
  }

  return {
    data: page.map((r) => ({
      id: toId(r._id || r.id),
      status: r.status,
      createdAt: r.createdAt,
      user: userMap.get(toId(r.followingId)) || null,
      viewerIsFollowing: viewerFlags.get(toId(r.followingId)) || false,
    })),
    nextCursor: hasMore ? toId(page[page.length - 1]._id || page[page.length - 1].id) : null,
  };
}

/** Pending follow requests received by me (§12). */
export async function listFollowRequests(userId: string, limit = 20) {
  const lim = Math.min(Math.max(limit, 1), 50);
  const mongoOk = await isMongoAvailable();
  let rels: any[];
  if (mongoOk) {
    await connectDB();
    rels = await UserFollow.find({
      followingId: new mongoose.Types.ObjectId(userId),
      status: 'pending',
    })
      .sort({ createdAt: -1 })
      .limit(lim)
      .lean();
  } else {
    rels = Array.from(devStore.userFollows.values())
      .filter((r) => toId(r.followingId) === userId && r.status === 'pending')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, lim);
  }
  const userMap = await batchUserMap(rels.map((r) => toId(r.followerId)));
  return rels.map((r) => ({
    id: toId(r._id || r.id),
    status: r.status,
    createdAt: r.createdAt,
    user: userMap.get(toId(r.followerId)) || null,
  }));
}

async function setRequestStatus(userId: string, requestId: string, accept: boolean) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(requestId)) throw new Error('Request not found.');
    const req = await UserFollow.findOne({
      _id: new mongoose.Types.ObjectId(requestId),
      followingId: new mongoose.Types.ObjectId(userId),
      status: 'pending',
    });
    if (!req) throw new Error('Request not found.');
    if (accept) {
      req.status = 'active';
      await req.save();
      await adjustCounters(userId, 'followers', 1);
      await adjustCounters(toId(req.followerId), 'following', 1);
      await notifyFollowAccepted(toId(req.followerId), userId);
      return { ...toJSON(req.toObject()), accepted: true };
    }
    await req.deleteOne();
    return { success: true, accepted: false };
  }
  let foundKey: string | null = null;
  let found: any = null;
  for (const [k, r] of devStore.userFollows.entries()) {
    if (toId(r._id || r.id) === requestId && toId(r.followingId) === userId && r.status === 'pending') {
      foundKey = k;
      found = r;
      break;
    }
  }
  if (!found || !foundKey) throw new Error('Request not found.');
  if (accept) {
    found.status = 'active';
    found.updatedAt = new Date();
    devStore.userFollows.set(foundKey, found);
    await adjustCounters(userId, 'followers', 1);
    await adjustCounters(toId(found.followerId), 'following', 1);
    await notifyFollowAccepted(toId(found.followerId), userId);
    return { ...toJSON(found), accepted: true };
  }
  devStore.userFollows.delete(foundKey);
  return { success: true, accepted: false };
}

export async function acceptFollowRequest(userId: string, requestId: string) {
  return setRequestStatus(userId, requestId, true);
}

export async function declineFollowRequest(userId: string, requestId: string) {
  return setRequestStatus(userId, requestId, false);
}

export { resolveUserId };
