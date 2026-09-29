import mongoose from 'mongoose';
import { connectDB, Conversation, ConversationMember, Message, MessageRequest, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { resolveUserId, getFollowRelationship } from './followService';
import { shareWorkspace, shareTeam } from './activityService';
import { notifyMessageRequest, notifyMessageAccepted, notifyMessage } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export type MessageChannel = 'direct' | 'request' | 'none';

function publicUserShape(u: any) {
  const j = toJSON(u);
  return {
    id: j.id,
    username: j.username || '',
    name: j.name || 'User',
    avatarUrl: j.avatarUrl || '',
    headline: j.headline || '',
  };
}

async function getUserLite(userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) return null;
    const u = await User.findById(userId).select('username name avatarUrl headline messagePermission').lean();
    return u ? { ...publicUserShape(u), messagePermission: (u as any).messagePermission || 'workspace' } : null;
  }
  const u = devStore.users.get(userId);
  return u ? { ...publicUserShape(u), messagePermission: u.messagePermission || 'workspace' } : null;
}

/**
 * DM workflow (§37): same workspace → direct; same team → direct;
 * mutual-follow lane → direct when the target follows the viewer;
 * otherwise a message request (§38); nobody → none. Permission is
 * always re-checked server-side on send (§65).
 */
export async function messageChannel(
  viewerId: string,
  targetUsernameOrId: string
): Promise<{ channel: MessageChannel; reason: string; isSelf: boolean }> {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === viewerId) return { channel: 'none', reason: 'self', isSelf: true };

  const target = await getUserLite(targetId);
  if (!target) throw new Error('User not found.');

  const { isBlockedEither } = await import('./blockService');
  if (await isBlockedEither(viewerId, targetId)) {
    return { channel: 'none' as const, reason: 'blocked', isSelf: false };
  }

  const perm = target.messagePermission || 'workspace';

  if (perm === 'everyone') return { channel: 'direct', reason: 'everyone', isSelf: false };
  if (perm === 'nobody') return { channel: 'none', reason: 'nobody', isSelf: false };
  if (perm === 'workspace') {
    if (await shareWorkspace(targetId, viewerId)) return { channel: 'direct', reason: 'workspace', isSelf: false };
    return { channel: 'request', reason: 'workspace', isSelf: false };
  }
  if (perm === 'team') {
    if (await shareTeam(targetId, viewerId)) return { channel: 'direct', reason: 'team', isSelf: false };
    return { channel: 'request', reason: 'team', isSelf: false };
  }
  // 'following' — people the target follows may message directly.
  const rel = await getFollowRelationship(targetId, viewerId);
  if (rel && !rel.isSelf && rel.isFollowing) return { channel: 'direct', reason: 'following', isSelf: false };
  return { channel: 'request', reason: 'following', isSelf: false };
}

async function memberIds(conversationId: string): Promise<string[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await ConversationMember.find({ conversationId: oid(conversationId) }).select('userId').lean();
    return rows.map((r) => toId(r.userId));
  }
  const out: string[] = [];
  for (const m of devStore.conversationMembers.values()) {
    if (toId(m.conversationId) === conversationId) out.push(toId(m.userId));
  }
  return out;
}

async function isMember(conversationId: string, userId: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(conversationId)) return false;
    const row = await ConversationMember.findOne({ conversationId: oid(conversationId), userId: oid(userId) })
      .select('_id')
      .lean();
    return Boolean(row);
  }
  for (const m of devStore.conversationMembers.values()) {
    if (toId(m.conversationId) === conversationId && toId(m.userId) === userId) return true;
  }
  return false;
}

/** Find the 1:1 conversation between two users, if any. */
export async function findDirectConversation(a: string, b: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const mine = await ConversationMember.find({ userId: oid(a) }).select('conversationId').lean();
    for (const m of mine) {
      const others = await ConversationMember.find({ conversationId: m.conversationId }).select('userId').lean();
      if (others.length === 2 && others.some((o) => toId(o.userId) === b)) {
        const conv = await Conversation.findOne({ _id: m.conversationId, type: 'direct' }).lean();
        if (conv) return conv;
      }
    }
    return null;
  }
  const mine = new Set<string>();
  for (const m of devStore.conversationMembers.values()) {
    if (toId(m.userId) === a) mine.add(toId(m.conversationId));
  }
  for (const cid of mine) {
    const members = new Set<string>();
    for (const m of devStore.conversationMembers.values()) {
      if (toId(m.conversationId) === cid) members.add(toId(m.userId));
    }
    if (members.size === 2 && members.has(b)) {
      const conv = devStore.conversations.get(cid);
      if (conv && (conv.type || 'direct') === 'direct') return conv;
    }
  }
  return null;
}

async function createDirectConversation(a: string, b: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const conv = await Conversation.create({ type: 'direct', createdBy: oid(a) });
    await ConversationMember.create([
      { conversationId: conv._id, userId: oid(a), role: 'member', joinedAt: new Date() },
      { conversationId: conv._id, userId: oid(b), role: 'member', joinedAt: new Date() },
    ]);
    return conv.toObject();
  }
  const id = new mongoose.Types.ObjectId().toString();
  const conv = { _id: id, id, type: 'direct', createdBy: a, createdAt: new Date(), updatedAt: new Date() };
  devStore.conversations.set(id, conv);
  for (const uid of [a, b]) {
    const mid = new mongoose.Types.ObjectId().toString();
    devStore.conversationMembers.set(`${id}:${uid}`, {
      _id: mid, id: mid, conversationId: id, userId: uid, role: 'member', joinedAt: new Date(),
    });
  }
  return conv;
}

/**
 * Open a DM (§36): existing thread or a fresh one when the channel
 * allows direct. Otherwise the caller must use a message request.
 */
export async function openDirectConversation(viewerId: string, targetUsernameOrId: string) {
  const targetId = await resolveUserId(targetUsernameOrId);
  if (!targetId) throw new Error('User not found.');
  const gate = await messageChannel(viewerId, targetUsernameOrId);
  if (gate.channel !== 'direct') {
    const err: any = new Error(
      gate.channel === 'none' ? 'This user is not accepting messages.' : 'Send a message request first.'
    );
    err.code = gate.channel === 'none' ? 'MESSAGE_NOT_ALLOWED' : 'REQUEST_REQUIRED';
    throw err;
  }
  const existing: any = await findDirectConversation(viewerId, targetId);
  if (existing) return { ...(toJSON(existing) as any), id: toId(existing._id || existing.id) };
  const created: any = await createDirectConversation(viewerId, targetId);
  return { ...(toJSON(created) as any), id: toId(created._id || created.id) };
}

function lastMessageShape(m: any) {
  if (!m) return null;
  return { id: toId(m._id || m.id), senderId: toId(m.senderId), body: m.body || '', createdAt: m.createdAt };
}

async function enrichConversation(conv: any, viewerId: string) {
  const cid = toId(conv._id || conv.id);
  const ids = await memberIds(cid);
  const otherId = ids.find((id) => id !== viewerId) || null;
  const other = otherId ? await getUserLite(otherId) : null;

  const mongoOk = await isMongoAvailable();
  let last: any = null;
  if (mongoOk) {
    await connectDB();
    last = await Message.findOne({ conversationId: oid(cid), deletedAt: null }).sort({ _id: -1 }).lean();
  } else {
    const msgs = Array.from(devStore.messages.values())
      .filter((m) => toId(m.conversationId) === cid && !m.deletedAt)
      .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());
    last = msgs[0] || null;
  }

  // Unread: messages after my lastReadAt from the other side.
  let unread = 0;
  let lastRead: any = null;
  if (mongoOk) {
    const mem = await ConversationMember.findOne({ conversationId: oid(cid), userId: oid(viewerId) }).select('lastReadAt').lean();
    lastRead = (mem as any)?.lastReadAt || null;
    const q: any = { conversationId: oid(cid), senderId: { $ne: oid(viewerId) }, deletedAt: null };
    if (lastRead) q.createdAt = { $gt: lastRead };
    unread = await Message.countDocuments(q);
  } else {
    for (const m of devStore.conversationMembers.values()) {
      if (toId(m.conversationId) === cid && toId(m.userId) === viewerId) {
        lastRead = m.lastReadAt || null;
        break;
      }
    }
    for (const m of devStore.messages.values()) {
      if (toId(m.conversationId) !== cid || m.deletedAt || toId(m.senderId) === viewerId) continue;
      if (!lastRead || new Date(m.createdAt) > new Date(lastRead)) unread++;
    }
  }

  return {
    id: cid,
    type: conv.type || 'direct',
    otherUser: other ? { id: other.id, username: other.username, name: other.name, avatarUrl: other.avatarUrl, headline: (other as any).headline || '' } : null,
    lastMessage: lastMessageShape(last),
    unread,
    lastMessageAt: conv.lastMessageAt || last?.createdAt || conv.updatedAt,
    createdAt: conv.createdAt,
  };
}

export async function listConversations(userId: string) {
  const mongoOk = await isMongoAvailable();
  let convs: any[] = [];
  if (mongoOk) {
    await connectDB();
    const memberships = await ConversationMember.find({ userId: oid(userId) }).select('conversationId').lean();
    const ids = memberships.map((m) => m.conversationId);
    if (ids.length > 0) {
      convs = await Conversation.find({ _id: { $in: ids } }).sort({ updatedAt: -1 }).limit(50).lean();
    }
  } else {
    const ids = new Set<string>();
    for (const m of devStore.conversationMembers.values()) {
      if (toId(m.userId) === userId) ids.add(toId(m.conversationId));
    }
    convs = Array.from(devStore.conversations.values())
      .filter((c) => ids.has(toId(c._id || c.id)))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 50);
  }
  const out: any[] = [];
  for (const c of convs) out.push(await enrichConversation(c, userId));
  return out;
}

export async function listMessages(conversationId: string, viewerId: string, limit = 30, cursor?: string) {
  if (!(await isMember(conversationId, viewerId))) throw new Error('Conversation not found.');
  const lim = Math.min(Math.max(limit, 1), 100);
  const mongoOk = await isMongoAvailable();
  let msgs: any[] = [];
  if (mongoOk) {
    await connectDB();
    const q: any = { conversationId: oid(conversationId), deletedAt: null };
    if (cursor && isOid(cursor)) q._id = { $lt: oid(cursor) };
    msgs = await Message.find(q).sort({ _id: -1 }).limit(lim + 1).lean();
  } else {
    msgs = Array.from(devStore.messages.values())
      .filter((m) => toId(m.conversationId) === conversationId && !m.deletedAt)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (cursor) {
      const idx = msgs.findIndex((m) => toId(m._id || m.id) === cursor);
      msgs = idx >= 0 ? msgs.slice(idx + 1) : msgs;
    }
    msgs = msgs.slice(0, lim + 1);
  }
  const hasMore = msgs.length > lim;
  const page = msgs.slice(0, lim);
  const senderIds = [...new Set(page.map((m) => toId(m.senderId)))];
  const senders = new Map<string, any>();
  for (const sid of senderIds) {
    const u = await getUserLite(sid);
    if (u) senders.set(sid, u);
  }
  const data = page
    .map((m) => ({
      id: toId(m._id || m.id),
      conversationId,
      senderId: toId(m.senderId),
      sender: senders.get(toId(m.senderId)) || undefined,
      body: m.body || '',
      createdAt: m.createdAt,
    }))
    .reverse();
  return { data, nextCursor: hasMore ? page[page.length - 1] && toId(page[page.length - 1]._id || page[page.length - 1].id) : null };
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  if (!(await isMember(conversationId, senderId))) throw new Error('Conversation not found.');
  const text = body.trim().slice(0, 5000);
  if (!text) throw new Error('Message is required.');
  const mongoOk = await isMongoAvailable();
  let msg: any;
  if (mongoOk) {
    await connectDB();
    const created = await Message.create({ conversationId: oid(conversationId), senderId: oid(senderId), body: text });
    msg = created.toObject();
    await Conversation.updateOne({ _id: oid(conversationId) }, { $set: { lastMessageAt: new Date() } });
    await ConversationMember.updateOne(
      { conversationId: oid(conversationId), userId: oid(senderId) },
      { $set: { lastReadAt: new Date() } }
    );
  } else {
    const id = new mongoose.Types.ObjectId().toString();
    msg = { _id: id, id, conversationId, senderId, body: text, createdAt: new Date(), updatedAt: new Date() };
    devStore.messages.set(id, msg);
    const conv = devStore.conversations.get(conversationId);
    if (conv) {
      conv.lastMessageAt = new Date();
      conv.updatedAt = new Date();
      devStore.conversations.set(conversationId, conv);
    }
    for (const m of devStore.conversationMembers.values()) {
      if (toId(m.conversationId) === conversationId && toId(m.userId) === senderId) {
        m.lastReadAt = new Date();
        devStore.conversationMembers.set(toId(m._id || m.id), m);
        break;
      }
    }
  }
  const sender = await getUserLite(senderId);
  const others = (await memberIds(conversationId)).filter((id) => id !== senderId);
  for (const otherId of others) {
    await notifyMessage(otherId, senderId, conversationId, text);
  }
  return {
    id: toId(msg._id || msg.id),
    conversationId,
    senderId,
    sender: sender || undefined,
    body: msg.body,
    createdAt: msg.createdAt,
  };
}

export async function markConversationRead(conversationId: string, userId: string) {
  if (!(await isMember(conversationId, userId))) throw new Error('Conversation not found.');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await ConversationMember.updateOne(
      { conversationId: oid(conversationId), userId: oid(userId) },
      { $set: { lastReadAt: new Date() } }
    );
    return { success: true };
  }
  for (const m of devStore.conversationMembers.values()) {
    if (toId(m.conversationId) === conversationId && toId(m.userId) === userId) {
      m.lastReadAt = new Date();
      devStore.conversationMembers.set(toId(m._id || m.id), m);
      break;
    }
  }
  return { success: true };
}

/** Message request (§38): external lane asks first with an opener. */
export async function createMessageRequest(fromId: string, targetUsername: string, body: string) {
  const targetId = await resolveUserId(targetUsername);
  if (!targetId) throw new Error('User not found.');
  if (targetId === fromId) throw new Error('You cannot message yourself.');
  const gate = await messageChannel(fromId, targetUsername);
  if (gate.channel === 'direct') {
    const err: any = new Error('You can message this user directly.');
    err.code = 'DIRECT_AVAILABLE';
    throw err;
  }
  if (gate.channel === 'none') throw new Error('This user is not accepting messages.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const existing = await MessageRequest.findOne({ fromUserId: oid(fromId), toUserId: oid(targetId), status: 'pending' }).lean();
    if (existing) return { ...(toJSON(existing) as any), deduped: true };
    const created = await MessageRequest.create({ fromUserId: oid(fromId), toUserId: oid(targetId), body: body.trim().slice(0, 2000), status: 'pending' });
    await notifyMessageRequest(targetId, fromId);
    return toJSON(created.toObject());
  }
  for (const r of devStore.messageRequests.values()) {
    if (toId(r.fromUserId) === fromId && toId(r.toUserId) === targetId && r.status === 'pending') {
      return { ...(toJSON(r) as any), deduped: true };
    }
  }
  const id = new mongoose.Types.ObjectId().toString();
  const record = { _id: id, id, fromUserId: fromId, toUserId: targetId, body: body.trim().slice(0, 2000), status: 'pending', createdAt: new Date(), updatedAt: new Date() };
  devStore.messageRequests.set(id, record);
  await notifyMessageRequest(targetId, fromId);
  return toJSON(record);
}

export async function listIncomingMessageRequests(userId: string) {
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await MessageRequest.find({ toUserId: oid(userId), status: 'pending' }).sort({ createdAt: -1 }).limit(50).lean();
  } else {
    rows = Array.from(devStore.messageRequests.values())
      .filter((r) => toId(r.toUserId) === userId && r.status === 'pending')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);
  }
  const out: any[] = [];
  for (const r of rows) {
    const from = await getUserLite(toId(r.fromUserId));
    out.push({
      id: toId(r._id || r.id),
      fromUser: from ? { id: from.id, username: from.username, name: from.name, avatarUrl: from.avatarUrl } : { id: toId(r.fromUserId), username: '', name: 'User' },
      body: r.body || '',
      status: r.status,
      createdAt: r.createdAt,
    });
  }
  return out;
}

async function findRequest(requestId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(requestId)) return null;
    return await MessageRequest.findById(requestId).lean();
  }
  for (const r of devStore.messageRequests.values()) {
    if (toId(r._id || r.id) === requestId) return r;
  }
  return null;
}

/** Accept (§38): the conversation is created here, seeded with the opener. */
export async function acceptMessageRequest(userId: string, requestId: string) {
  const req = await findRequest(requestId);
  if (!req || toId(req.toUserId) !== userId) throw new Error('Request not found.');
  if (req.status !== 'pending') throw new Error(`This request is already ${req.status}.`);
  const fromId = toId(req.fromUserId);

  let conv = await findDirectConversation(userId, fromId);
  if (!conv) conv = await createDirectConversation(userId, fromId);
  const cid = toId(conv._id || conv.id);
  await sendMessage(cid, fromId, req.body || 'Hello!');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await MessageRequest.updateOne({ _id: oid(toId(req._id || req.id)) }, { $set: { status: 'accepted', conversationId: oid(cid) } });
  } else {
    for (const [k, r] of devStore.messageRequests.entries()) {
      if (toId(r._id || r.id) === toId(req._id || req.id)) {
        r.status = 'accepted';
        r.conversationId = cid;
        devStore.messageRequests.set(k, r);
        break;
      }
    }
  }
  await notifyMessageAccepted(fromId, userId, cid);
  return { success: true, conversationId: cid };
}

export async function declineMessageRequest(userId: string, requestId: string) {
  const req = await findRequest(requestId);
  if (!req || toId(req.toUserId) !== userId) throw new Error('Request not found.');
  if (req.status !== 'pending') throw new Error(`This request is already ${req.status}.`);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await MessageRequest.updateOne({ _id: oid(toId(req._id || req.id)) }, { $set: { status: 'declined' } });
  } else {
    for (const [k, r] of devStore.messageRequests.entries()) {
      if (toId(r._id || r.id) === toId(req._id || req.id)) {
        r.status = 'declined';
        devStore.messageRequests.set(k, r);
        break;
      }
    }
  }
  return { success: true };
}

export async function cancelMessageRequest(userId: string, requestId: string) {
  const req = await findRequest(requestId);
  if (!req || toId(req.fromUserId) !== userId) throw new Error('Request not found.');
  if (req.status !== 'pending') throw new Error(`This request is already ${req.status}.`);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await MessageRequest.deleteOne({ _id: oid(toId(req._id || req.id)) });
  } else {
    for (const [k, r] of devStore.messageRequests.entries()) {
      if (toId(r._id || r.id) === toId(req._id || req.id)) {
        devStore.messageRequests.delete(k);
        break;
      }
    }
  }
  return { success: true };
}
