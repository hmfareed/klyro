import mongoose from 'mongoose';
import { connectDB, User, UserBlock, UserReport, TeamInvitation, MessageRequest } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { resolveUserId, unfollowUser } from './followService';
import type { ReportReason } from '@klyro/types';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function blockKey(blockerId: string, blockedId: string): string {
  return `${blockerId}:${blockedId}`;
}

async function hasBlock(blockerId: string, blockedId: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const row = await UserBlock.findOne({
      blockerId: oid(blockerId),
      blockedId: oid(blockedId),
    })
      .select('_id')
      .lean();
    return Boolean(row);
  }
  return devStore.userBlocks.has(blockKey(blockerId, blockedId));
}

/** True when either user blocked the other — enforcement is bidirectional. */
export async function isBlockedEither(a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const row = await UserBlock.findOne({
      $or: [
        { blockerId: oid(a), blockedId: oid(b) },
        { blockerId: oid(b), blockedId: oid(a) },
      ],
    })
      .select('_id')
      .lean();
    return Boolean(row);
  }
  return (
    devStore.userBlocks.has(blockKey(a, b)) || devStore.userBlocks.has(blockKey(b, a))
  );
}

export async function getBlockStatus(viewerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === viewerId) return { blockedByMe: false, blockedByThem: false, isSelf: true };
  const [byMe, byThem] = await Promise.all([
    hasBlock(viewerId, targetId),
    hasBlock(targetId, viewerId),
  ]);
  return { blockedByMe: byMe, blockedByThem: byThem, isSelf: false };
}

async function severPair(a: string, b: string): Promise<{ follows: number; teamInvites: number; messageRequests: number }> {
  let follows = 0;
  for (const [viewer, target] of [[a, b], [b, a]] as const) {
    try {
      const res = await unfollowUser(viewer, target);
      if (res.wasActive) follows++;
    } catch {
      // already not following — nothing to sever
    }
  }

  let teamInvites = 0;
  let messageRequests = 0;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const tRes = await TeamInvitation.updateMany(
      {
        status: 'pending',
        $or: [
          { invitedUserId: oid(a), invitedByUserId: oid(b) },
          { invitedUserId: oid(b), invitedByUserId: oid(a) },
        ],
      },
      { $set: { status: 'cancelled', respondedAt: new Date() } }
    );
    teamInvites = (tRes as any).modifiedCount ?? 0;
    const mRes = await MessageRequest.updateMany(
      {
        status: 'pending',
        $or: [
          { fromUserId: oid(a), toUserId: oid(b) },
          { fromUserId: oid(b), toUserId: oid(a) },
        ],
      },
      { $set: { status: 'declined' } }
    );
    messageRequests = (mRes as any).modifiedCount ?? 0;
  } else {
    for (const r of devStore.teamInvitations.values()) {
      const pair =
        (toId(r.invitedUserId) === a && toId(r.invitedByUserId) === b) ||
        (toId(r.invitedUserId) === b && toId(r.invitedByUserId) === a);
      if (pair && r.status === 'pending') {
        r.status = 'cancelled';
        r.respondedAt = new Date();
        teamInvites++;
      }
    }
    for (const r of devStore.messageRequests.values()) {
      const pair =
        (toId(r.fromUserId) === a && toId(r.toUserId) === b) ||
        (toId(r.fromUserId) === b && toId(r.toUserId) === a);
      if (pair && r.status === 'pending') {
        r.status = 'declined';
        messageRequests++;
      }
    }
  }
  return { follows, teamInvites, messageRequests };
}

/**
 * Block (§49): records the direction, severs follows/requests/invites
 * between the pair, and disables future ones both ways. Existing
 * team/project memberships are deliberately left untouched.
 */
export async function blockUser(blockerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === blockerId) throw new Error('You cannot block yourself.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      await UserBlock.create({ blockerId: oid(blockerId), blockedId: oid(targetId) });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }
  } else {
    const key = blockKey(blockerId, targetId);
    if (!devStore.userBlocks.has(key)) {
      devStore.userBlocks.set(key, {
        _id: key,
        id: key,
        blockerId,
        blockedId: targetId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }
  const severed = await severPair(blockerId, targetId);
  return { blocked: true, ...severed };
}

export async function unblockUser(blockerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await UserBlock.deleteOne({ blockerId: oid(blockerId), blockedId: oid(targetId) });
    return { success: true };
  }
  devStore.userBlocks.delete(blockKey(blockerId, targetId));
  return { success: true };
}

export async function listBlockedUsers(userId: string) {
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await UserBlock.find({ blockerId: oid(userId) }).sort({ createdAt: -1 }).lean();
  } else {
    rows = Array.from(devStore.userBlocks.values())
      .filter((r) => toId(r.blockerId) === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  const out: any[] = [];
  for (const r of rows) {
    const bid = toId(r.blockedId);
    let user: any = null;
    if (mongoOk) {
      const u = await User.findById(bid).select('username name avatarUrl').lean();
      if (u) {
        const j = toJSON(u);
        user = { id: j.id, username: j.username || '', name: j.name || 'User', avatarUrl: j.avatarUrl || '' };
      }
    } else {
      const u = devStore.users.get(bid);
      if (u) user = { id: bid, username: u.username || '', name: u.name || 'User', avatarUrl: u.avatarUrl || '' };
    }
    out.push({ id: toId(r._id || r.id), user, createdAt: r.createdAt });
  }
  return out;
}

/**
 * Report (§50): queues for admin review. An identical pending report
 * dedupes instead of multiplying.
 */
export async function reportUser(
  reporterId: string,
  targetUsernameOrId: string,
  input: { reason: ReportReason; details?: string }
) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === reporterId) throw new Error('You cannot report yourself.');
  const details = (input.details || '').trim().slice(0, 2000);

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const existing = await UserReport.findOne({
      reporterId: oid(reporterId),
      reportedUserId: oid(targetId),
      reason: input.reason,
      status: 'pending',
    }).lean();
    if (existing) return { ...(toJSON(existing) as any), deduped: true };
    const created = await UserReport.create({
      reporterId: oid(reporterId),
      reportedUserId: oid(targetId),
      reason: input.reason,
      details,
      status: 'pending',
    });
    return toJSON(created.toObject());
  }
  for (const r of devStore.userReports.values()) {
    if (
      toId(r.reporterId) === reporterId &&
      toId(r.reportedUserId) === targetId &&
      r.reason === input.reason &&
      r.status === 'pending'
    ) {
      return { ...(toJSON(r) as any), deduped: true };
    }
  }
  const id = new mongoose.Types.ObjectId().toString();
  const record = {
    _id: id,
    id,
    reporterId,
    reportedUserId: targetId,
    reason: input.reason,
    details,
    status: 'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.userReports.set(id, record);
  return toJSON(record);
}
