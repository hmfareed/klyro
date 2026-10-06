import mongoose from 'mongoose';
import { connectDB, Notification, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { getNotificationSettings } from './securityService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export type NotificationEventKey =
  | 'teamInvitations'
  | 'spaceInvitations'
  | 'followRequests'
  | 'newFollowers'
  | 'messageRequests'
  | 'messages'
  | 'achievementUnlocked'
  | 'projectActivity'
  | 'roadmapActivity'
  | 'mentions';

export interface NotifyInput {
  userId: string;
  event: NotificationEventKey;
  type: string;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  projectId?: string;
  workspaceId?: string;
  title: string;
  body?: string;
  url?: string;
  groupKey?: string;
  status?: 'pending' | 'accepted' | 'declined' | null;
}

/**
 * Step 10 (§63): the single write path for in-app notifications.
 * Honors the recipient's event toggles + in-app channel (§47).
 * Never throws — delivery must not break the triggering action.
 */
export async function notify(input: NotifyInput): Promise<string | null> {
  try {
    if (!input.userId) return null;
    if (input.actorId && input.actorId === input.userId) return null;
    const prefs = await getNotificationSettings(input.userId);
    if (prefs.events[input.event] === false) return null;
    if (prefs.channels.inApp === false) return null;

      const notifStatus =
        input.status !== undefined
          ? input.status
          : input.type === 'ORGANIZATION_INVITATION' || input.type === 'SPACE_INVITATION'
            ? 'pending'
            : null;

    const doc = {
      userId: input.userId,
      type: input.type,
      actorId: input.actorId,
      entityType: input.entityType,
      entityId: input.entityId,
      projectId: input.projectId,
      workspaceId: input.workspaceId,
      title: input.title.slice(0, 140),
      body: (input.body || '').slice(0, 300),
      url: (input.url || '').slice(0, 300),
      groupKey: input.groupKey,
      status: notifStatus,
    };

    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const created = await Notification.create({
        ...doc,
        userId: oid(input.userId),
        actorId: input.actorId && isOid(input.actorId) ? oid(input.actorId) : undefined,
        entityId: input.entityId && isOid(input.entityId) ? oid(input.entityId) : undefined,
        projectId: input.projectId && isOid(input.projectId) ? oid(input.projectId) : undefined,
        workspaceId: input.workspaceId && isOid(input.workspaceId) ? oid(input.workspaceId) : undefined,
      });
      return toId(created._id);
    }
    const id = new mongoose.Types.ObjectId().toString();
    devStore.notifications.set(id, {
      _id: id,
      id,
      ...doc,
      readAt: null,
      seenAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return id;
  } catch (err) {
    console.error('[notifications] emit failed:', err);
    return null;
  }
}

async function actorName(userId?: string): Promise<{ name: string; username: string }> {
  if (!userId) return { name: 'Someone', username: '' };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(userId)) return { name: 'Someone', username: '' };
    const u = await User.findById(userId).select('name username').lean();
    return { name: (u as any)?.name || 'Someone', username: (u as any)?.username || '' };
  }
  const u = devStore.users.get(userId);
  return { name: u?.name || 'Someone', username: u?.username || '' };
}

function profileUrl(username: string): string {
  return username ? `/u/${username}` : '/u/me';
}

// ---- Follow (§§12, 63) ----
export async function notifyNewFollower(targetId: string, followerId: string) {
  const a = await actorName(followerId);
  await notify({
    userId: targetId,
    event: 'newFollowers',
    type: 'NEW_FOLLOWER',
    actorId: followerId,
    entityType: 'user',
    entityId: followerId,
    title: `${a.name} started following you`,
    body: '',
    url: profileUrl(a.username),
    groupKey: `NEW_FOLLOWER:${followerId}`,
  });
}

export async function notifyFollowRequest(targetId: string, followerId: string) {
  const a = await actorName(followerId);
  await notify({
    userId: targetId,
    event: 'followRequests',
    type: 'FOLLOW_REQUESTED',
    actorId: followerId,
    entityType: 'user',
    entityId: followerId,
    title: `${a.name} wants to follow you`,
    body: 'Accept or decline the request.',
    url: profileUrl(a.username),
    groupKey: `FOLLOW_REQUESTED:${followerId}`,
  });
}

export async function notifyFollowAccepted(requesterId: string, accepterId: string) {
  const a = await actorName(accepterId);
  await notify({
    userId: requesterId,
    event: 'followRequests',
    type: 'FOLLOW_ACCEPTED',
    actorId: accepterId,
    entityType: 'user',
    entityId: accepterId,
    title: `${a.name} accepted your follow request`,
    body: '',
    url: profileUrl(a.username),
    groupKey: `FOLLOW_ACCEPTED:${accepterId}`,
  });
}

// ---- Messaging (§§37-38, 63) ----
export async function notifyMessageRequest(targetId: string, fromId: string) {
  const a = await actorName(fromId);
  await notify({
    userId: targetId,
    event: 'messageRequests',
    type: 'MESSAGE_REQUESTED',
    actorId: fromId,
    entityType: 'user',
    entityId: fromId,
    title: `New message request from ${a.name}`,
    body: '',
    url: '/messages',
    groupKey: `MESSAGE_REQUESTED:${fromId}`,
  });
}

export async function notifyMessageAccepted(requesterId: string, accepterId: string, conversationId: string) {
  const a = await actorName(accepterId);
  await notify({
    userId: requesterId,
    event: 'messageRequests',
    type: 'MESSAGE_ACCEPTED',
    actorId: accepterId,
    entityType: 'conversation',
    entityId: conversationId,
    title: `${a.name} accepted your message request`,
    body: '',
    url: `/messages?conversation=${conversationId}`,
    groupKey: `MESSAGE_ACCEPTED:${conversationId}`,
  });
}

export async function notifyMessage(recipientId: string, senderId: string, conversationId: string, snippet: string) {
  const a = await actorName(senderId);
  await notify({
    userId: recipientId,
    event: 'messages',
    type: 'NEW_MESSAGE',
    actorId: senderId,
    entityType: 'conversation',
    entityId: conversationId,
    title: `${a.name} sent you a message`,
    body: snippet.slice(0, 120),
    url: `/messages?conversation=${conversationId}`,
  });
}

// ---- Teams (§§16-17, 63) ----
function teamUrl(teamId: string): string {
  return teamId ? `/workspace?view=Teams&team=${teamId}` : '/workspace?view=Teams';
}

export async function notifyTeamInvite(inviteeId: string, inviterId: string, teamName: string) {
  const a = await actorName(inviterId);
  await notify({
    userId: inviteeId,
    event: 'teamInvitations',
    type: 'TEAM_INVITATION_CREATED',
    actorId: inviterId,
    entityType: 'team',
    title: `${a.name} invited you to ${teamName}`,
    body: 'Accept or decline the invitation.',
    url: '/u/me',
    groupKey: `TEAM_INVITATION_CREATED:${inviterId}:${teamName}`,
  });
}

export async function notifyTeamAccepted(inviterId: string, inviteeId: string, teamName: string) {
  const a = await actorName(inviteeId);
  await notify({
    userId: inviterId,
    event: 'teamInvitations',
    type: 'TEAM_INVITATION_ACCEPTED',
    actorId: inviteeId,
    entityType: 'team',
    title: `${a.name} accepted your invitation to ${teamName}`,
    body: '',
    url: '/u/me',
    groupKey: `TEAM_INVITATION_ACCEPTED:${inviteeId}:${teamName}`,
  });
}

export async function notifyTeamDeclined(inviterId: string, inviteeId: string, teamName: string) {
  const a = await actorName(inviteeId);
  await notify({
    userId: inviterId,
    event: 'teamInvitations',
    type: 'TEAM_INVITATION_DECLINED',
    actorId: inviteeId,
    entityType: 'team',
    title: `${a.name} declined your invitation to ${teamName}`,
    body: '',
    url: '/u/me',
    groupKey: `TEAM_INVITATION_DECLINED:${inviteeId}:${teamName}`,
  });
}

  /** Space invitation: invited mate gets a pending notification with accept/decline. */
  export async function notifySpaceInvite(
    inviteeId: string,
    inviterId: string,
    spaceName: string,
    projectId: string,
    workspaceId?: string
  ) {
    const a = await actorName(inviterId);
    await notify({
      userId: inviteeId,
      event: 'spaceInvitations',
      type: 'SPACE_INVITATION',
      actorId: inviterId,
      entityType: 'project',
      entityId: projectId,
      projectId,
      workspaceId,
      title: `${a.name} invited you to ${spaceName}`,
      body: 'Accept or decline the invitation.',
      url: `/workspace?project=${projectId}`,
      groupKey: `SPACE_INVITATION:${projectId}:${inviteeId}`,
    });
  }

  export async function notifySpaceInviteAccepted(
    inviterId: string,
    inviteeId: string,
    spaceName: string,
    projectId: string
  ) {
    const a = await actorName(inviteeId);
    await notify({
      userId: inviterId,
      event: 'spaceInvitations',
      type: 'SPACE_INVITATION_ACCEPTED',
      actorId: inviteeId,
      entityType: 'project',
      entityId: projectId,
      projectId,
      title: `${a.name} accepted your invitation to ${spaceName}`,
      body: '',
      url: `/workspace?project=${projectId}`,
      groupKey: `SPACE_INVITATION_ACCEPTED:${projectId}:${inviteeId}`,
    });
  }

  export async function notifySpaceInviteDeclined(
    inviterId: string,
    inviteeId: string,
    spaceName: string,
    projectId: string
  ) {
    const a = await actorName(inviteeId);
    await notify({
      userId: inviterId,
      event: 'spaceInvitations',
      type: 'SPACE_INVITATION_DECLINED',
      actorId: inviteeId,
      entityType: 'project',
      entityId: projectId,
      projectId,
      title: `${a.name} declined your invitation to ${spaceName}`,
      body: '',
      url: `/workspace?project=${projectId}`,
      groupKey: `SPACE_INVITATION_DECLINED:${projectId}:${inviteeId}`,
    });
  }

  /** Someone joined a space via key/link — the owner hears about it. */
  export async function notifySpaceMemberJoined(
    ownerId: string,
    joinerId: string,
    spaceName: string,
    projectId: string
  ) {
    if (String(ownerId) === String(joinerId)) return;
    const a = await actorName(joinerId);
    await notify({
      userId: ownerId,
      event: 'spaceInvitations',
      type: 'SPACE_MEMBER_JOINED',
      actorId: joinerId,
      entityType: 'project',
      entityId: projectId,
      projectId,
      title: `${a.name} joined ${spaceName}`,
      body: 'They used a space key to join.',
      url: `/workspace?project=${projectId}`,
      groupKey: `SPACE_MEMBER_JOINED:${projectId}:${joinerId}`,
    });
  }

  /** Flip matching space-invite notifications (invitee + project) to accepted/declined. */
  export async function updateSpaceInviteNotifications(
    userId: string,
    projectId: string,
    status: 'accepted' | 'declined',
    bodyText?: string
  ) {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const updateDoc: any = { status, readAt: new Date() };
      if (bodyText) updateDoc.body = bodyText;
      await Notification.updateMany(
        { userId: new mongoose.Types.ObjectId(userId), type: 'SPACE_INVITATION', projectId: new mongoose.Types.ObjectId(projectId) },
        { $set: updateDoc }
      );
    } else {
      for (const [, n] of devStore.notifications.entries()) {
        if (String((n as any).userId) === userId && (n as any).type === 'SPACE_INVITATION' && String((n as any).projectId) === projectId) {
          (n as any).status = status;
          (n as any).readAt = new Date();
          if (bodyText) (n as any).body = bodyText;
        }
      }
    }
  }

/** Organization invitation notification (§8 & in-app flow). */
export async function notifyOrganizationInvite(
  inviteeId: string,
  inviterId: string,
  orgName: string,
  orgId: string,
  token: string,
  role = 'member',
  teamNames?: string[]
) {
  const a = await actorName(inviterId);
  const teamText = teamNames && teamNames.length > 0 ? ` with pre-assignment to ${teamNames.join(', ')}` : '';
  await notify({
    userId: inviteeId,
    event: 'teamInvitations',
    type: 'ORGANIZATION_INVITATION',
    actorId: inviterId,
    entityType: 'organization',
    entityId: orgId,
    title: `${a.name} invited you to join ${orgName}`,
    body: `Invited as ${role}${teamText}. Click to accept and auto-join.`,
    url: `/invite/${token}`,
    groupKey: `ORGANIZATION_INVITATION:${orgId}:${inviteeId}`,
    status: 'pending',
  });
}

/** Organization invitation accepted notification back to inviter/sender. */
export async function notifyOrganizationAccepted(
  inviterId: string,
  inviteeId: string,
  orgName: string,
  orgId: string
) {
  const a = await actorName(inviteeId);
  await notify({
    userId: inviterId,
    event: 'teamInvitations',
    type: 'ORGANIZATION_INVITATION_ACCEPTED',
    actorId: inviteeId,
    entityType: 'organization',
    entityId: orgId,
    title: `${a.name} accepted your invitation to join ${orgName}`,
    body: `${a.name} is now a member of ${orgName}.`,
    url: `/organizations/${orgId}/admin`,
    groupKey: `ORGANIZATION_INVITATION_ACCEPTED:${orgId}:${inviteeId}`,
  });
}

/** Organization invitation declined notification back to inviter/sender. */
export async function notifyOrganizationDeclined(
  inviterId: string,
  inviteeId: string,
  orgName: string,
  orgId: string
) {
  const a = await actorName(inviteeId);
  await notify({
    userId: inviterId,
    event: 'teamInvitations',
    type: 'ORGANIZATION_INVITATION_DECLINED',
    actorId: inviteeId,
    entityType: 'organization',
    entityId: orgId,
    title: `${a.name} declined your invitation to join ${orgName}`,
    body: `${a.name} declined the invitation to join ${orgName}.`,
    url: `/organizations/${orgId}/admin`,
    groupKey: `ORGANIZATION_INVITATION_DECLINED:${orgId}:${inviteeId}`,
  });
}

/** Update status of invitation notification(s) matching a token when accepted or declined. */
export async function updateNotificationStatusByInviteToken(
  token: string,
  status: 'accepted' | 'declined',
  bodyText?: string
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updateDoc: any = { status, readAt: new Date() };
    if (bodyText) updateDoc.body = bodyText;
    await Notification.updateMany(
      { url: { $regex: token } },
      { $set: updateDoc }
    );
  } else {
    for (const [id, n] of devStore.notifications.entries()) {
      if (n.url && n.url.includes(token)) {
        n.status = status;
        n.readAt = new Date();
        if (bodyText) n.body = bodyText;
        devStore.notifications.set(id, n);
      }
    }
  }
}

/** §25 — workspace members added directly (not via invitation). */
export async function notifyTeamMemberAdded(targetId: string, actorId: string, teamName: string, teamId: string, role: string) {
  const a = await actorName(actorId);
  await notify({
    userId: targetId,
    event: 'teamInvitations',
    type: 'TEAM_MEMBER_ADDED',
    actorId,
    entityType: 'team',
    entityId: teamId,
    title: `${a.name} added you to ${teamName}`,
    body: `You are now a ${role} of this team.`,
    url: teamUrl(teamId),
    groupKey: `TEAM_MEMBER_ADDED:${teamId}:${targetId}`,
  });
}

/** §29 — removed from a team. The workspace account is untouched. */
export async function notifyTeamMemberRemoved(targetId: string, actorId: string, teamName: string, teamId: string) {
  const a = await actorName(actorId);
  await notify({
    userId: targetId,
    event: 'teamInvitations',
    type: 'TEAM_MEMBER_REMOVED',
    actorId,
    entityType: 'team',
    entityId: teamId,
    title: `${a.name} removed you from ${teamName}`,
    body: 'Your workspace account and your tasks were not changed.',
    url: teamUrl(teamId),
    groupKey: `TEAM_MEMBER_REMOVED:${teamId}:${targetId}`,
  });
}

export async function notifyTeamRoleChanged(targetId: string, actorId: string, teamName: string, teamId: string, role: string) {
  const a = await actorName(actorId);
  await notify({
    userId: targetId,
    event: 'teamInvitations',
    type: 'TEAM_ROLE_CHANGED',
    actorId,
    entityType: 'team',
    entityId: teamId,
    title: `Your role in ${teamName} is now ${role}`,
    body: `${a.name} updated your team role.`,
    url: teamUrl(teamId),
    groupKey: `TEAM_ROLE_CHANGED:${teamId}:${targetId}`,
  });
}

export async function notifyTeamOwnershipTransferred(prevOwnerId: string, newOwnerId: string, teamName: string, teamId: string) {
  const a = await actorName(newOwnerId);
  await notify({
    userId: prevOwnerId,
    event: 'teamInvitations',
    type: 'TEAM_OWNERSHIP_TRANSFERRED',
    actorId: newOwnerId,
    entityType: 'team',
    entityId: teamId,
    title: `${a.name} is now the owner of ${teamName}`,
    body: 'You are now an admin of this team.',
    url: teamUrl(teamId),
    groupKey: `TEAM_OWNERSHIP_TRANSFERRED:${teamId}:${prevOwnerId}`,
  });
  await notify({
    userId: newOwnerId,
    event: 'teamInvitations',
    type: 'TEAM_OWNERSHIP_TRANSFERRED',
    entityId: teamId,
    title: `You are now the owner of ${teamName}`,
    body: 'The previous owner is now an admin.',
    url: teamUrl(teamId),
    groupKey: `TEAM_OWNERSHIP_TRANSFERRED:${teamId}:${newOwnerId}`,
  });
}

/** §23/§52 — someone asked to join via a request-to-join link. */
export async function notifyTeamJoinRequest(adminId: string, requesterId: string, teamName: string) {
  const a = await actorName(requesterId);
  await notify({
    userId: adminId,
    event: 'teamInvitations',
    type: 'TEAM_JOIN_REQUEST',
    actorId: requesterId,
    entityType: 'team',
    title: `${a.name} requested to join ${teamName}`,
    body: 'Approve or reject this request.',
    url: '/workspace',
  });
}

/** §52 — outcome of a join request. */
export async function notifyTeamJoinRequestResolved(
  requesterId: string,
  actorId: string,
  teamName: string,
  approved: boolean
) {
  const a = await actorName(actorId);
  await notify({
    userId: requesterId,
    event: 'teamInvitations',
    type: approved ? 'TEAM_JOIN_REQUEST_APPROVED' : 'TEAM_JOIN_REQUEST_REJECTED',
    actorId,
    entityType: 'team',
    title: approved
      ? `${a.name} approved your request to join ${teamName}`
      : `${a.name} declined your request to join ${teamName}`,
    body: approved ? `You are now a member of ${teamName}.` : '',
    url: '/workspace',
  });
}

// ---- Achievements (§32, §63) ----
export async function notifyAchievement(userId: string, key: string, name: string, description: string) {
  await notify({
    userId,
    event: 'achievementUnlocked',
    type: 'ACHIEVEMENT_UNLOCKED',
    entityType: 'achievement',
    entityId: key,
    title: `You unlocked ${name}`,
    body: description,
    url: '/u/me',
    groupKey: `ACHIEVEMENT_UNLOCKED:${key}`,
  });
}

// ---- Mentions (§63) ----
export async function notifyMention(
  userId: string,
  actorId: string,
  context: { entityType: string; entityTitle: string; projectId?: string; workspaceId?: string; entityId?: string }
) {
  const a = await actorName(actorId);
  await notify({
    userId,
    event: 'mentions',
    type: 'PROFILE_MENTIONED',
    actorId,
    entityType: context.entityType,
    title: `${a.name} mentioned you`,
    body: context.entityTitle,
    url: context.projectId
      ? context.entityType === 'task'
        ? `/spaces/${context.projectId}/work-items/${context.entityId ?? ''}`
        : `/spaces/${context.projectId}`
      : '/spaces',
    groupKey: `PROFILE_MENTIONED:${actorId}:${context.entityTitle}`,
  });
}

// ---- Work activity (§63) ----
export async function notifyTaskCompleted(
  ownerId: string,
  actorId: string,
  task: { id: string; title: string; projectId?: string; workspaceId?: string }
) {
  await notify({
    userId: ownerId,
    event: 'projectActivity',
    type: 'TASK_COMPLETED',
    actorId,
    entityType: 'task',
    entityId: task.id,
    projectId: task.projectId,
    workspaceId: task.workspaceId,
    title: `Task completed: ${task.title}`,
    body: '',
    url: task.projectId ? `/spaces/${task.projectId}/work-items/${task.id}` : '/spaces',
    groupKey: `TASK_COMPLETED:${task.id}`,
  });
}

export async function notifyComment(
  stakeholderId: string,
  authorId: string,
  task: { id: string; title: string; projectId?: string; workspaceId?: string }
) {
  const a = await actorName(authorId);
  await notify({
    userId: stakeholderId,
    event: 'projectActivity',
    type: 'COMMENT_CREATED',
    actorId: authorId,
    entityType: 'task',
    entityId: task.id,
    projectId: task.projectId,
    workspaceId: task.workspaceId,
    title: `${a.name} commented on ${task.title}`,
    body: '',
    url: task.projectId ? `/spaces/${task.projectId}/work-items/${task.id}` : '/spaces',
    groupKey: `COMMENT_CREATED:${authorId}:${task.id}`,
  });
}

export async function notifyRoadmap(
  ownerId: string,
  actorId: string,
  roadmap: { id: string; name: string; projectId?: string; workspaceId?: string },
  verb: 'created' | 'updated'
) {
  const a = await actorName(actorId);
  await notify({
    userId: ownerId,
    event: 'roadmapActivity',
    type: verb === 'created' ? 'ROADMAP_CREATED' : 'ROADMAP_UPDATED',
    actorId,
    entityType: 'roadmap',
    entityId: roadmap.id,
    projectId: roadmap.projectId,
    workspaceId: roadmap.workspaceId,
    title: verb === 'created' ? `${a.name} created ${roadmap.name}` : `${a.name} updated ${roadmap.name}`,
    body: '',
    url: roadmap.projectId ? `/spaces/${roadmap.projectId}` : '/workspace',
    groupKey: `ROADMAP_${verb === 'created' ? 'CREATED' : 'UPDATED'}:${roadmap.id}`,
  });
}

// ---- Center reads (§64) ----
function shapeNotification(n: any, actorMap: Map<string, any>) {
  const j = toJSON(n);
  const actorId = n.actorId ? toId(n.actorId) : null;
  const actor = (actorId && actorMap.get(actorId)) || null;
  return {
    id: j.id,
    type: n.type,
    title: n.title || '',
    body: n.body || '',
    url: n.url || '',
    entityType: n.entityType,
    read: Boolean(n.readAt),
    seen: Boolean(n.seenAt),
    status: n.status || null,
    actor: actor
      ? { id: actor.id, name: actor.name, username: actor.username, avatarUrl: actor.avatarUrl }
      : actorId
        ? { id: actorId, name: 'Someone', username: '', avatarUrl: '' }
        : null,
    createdAt: n.createdAt,
  };
}

export async function listNotifications(userId: string, limit = 20, cursor?: string, unreadOnly = false) {
  const lim = Math.min(Math.max(limit, 1), 50);
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    const q: any = { userId: oid(userId) };
    if (unreadOnly) q.readAt = null;
    if (cursor && isOid(cursor)) q._id = { $lt: oid(cursor) };
    rows = await Notification.find(q).sort({ _id: -1 }).limit(lim + 1).lean();
  } else {
    rows = Array.from(devStore.notifications.values())
      .filter((n) => toId(n.userId) === userId && (!unreadOnly || !n.readAt))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (cursor) {
      const idx = rows.findIndex((n) => toId(n._id || n.id) === cursor);
      rows = idx >= 0 ? rows.slice(idx + 1) : rows;
    }
    rows = rows.slice(0, lim + 1);
  }
  const hasMore = rows.length > lim;
  const page = rows.slice(0, lim);

  const actorIds = [...new Set(page.map((n) => (n.actorId ? toId(n.actorId) : null)).filter(Boolean))] as string[];
  const actorMap = new Map<string, any>();
  if (actorIds.length > 0) {
    if (mongoOk) {
      const users = await User.find({ _id: { $in: actorIds.filter(isOid).map(oid) } })
        .select('name username avatarUrl')
        .lean();
      for (const u of users) {
        const j = toJSON(u);
        actorMap.set(j.id, { id: j.id, name: j.name, username: j.username, avatarUrl: j.avatarUrl });
      }
    } else {
      for (const aid of actorIds) {
        const u = devStore.users.get(aid);
        if (u) actorMap.set(aid, { id: aid, name: u.name, username: u.username, avatarUrl: u.avatarUrl });
      }
    }
  }

  return {
    data: page.map((n) => shapeNotification(n, actorMap)),
    nextCursor: hasMore ? toId(page[page.length - 1]._id || page[page.length - 1].id) : null,
  };
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await Notification.countDocuments({ userId: oid(userId), readAt: null });
  }
  let n = 0;
  for (const row of devStore.notifications.values()) {
    if (toId(row.userId) === userId && !row.readAt) n++;
  }
  return n;
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(notificationId)) throw new Error('Notification not found.');
    const res = await Notification.updateOne(
      { _id: oid(notificationId), userId: oid(userId), readAt: null },
      { $set: { readAt: new Date(), seenAt: new Date() } }
    );
    if (res.matchedCount === 0) throw new Error('Notification not found.');
    return { success: true };
  }
  const row = devStore.notifications.get(notificationId);
  if (!row || toId(row.userId) !== userId) throw new Error('Notification not found.');
  row.readAt = row.readAt || new Date();
  row.seenAt = row.seenAt || new Date();
  devStore.notifications.set(notificationId, row);
  return { success: true };
}

export async function markAllNotificationsRead(userId: string) {
  const now = new Date();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Notification.updateMany({ userId: oid(userId), readAt: null }, { $set: { readAt: now, seenAt: now } });
    return { success: true };
  }
  for (const row of devStore.notifications.values()) {
    if (toId(row.userId) === userId && !row.readAt) {
      row.readAt = now;
      row.seenAt = row.seenAt || now;
      devStore.notifications.set(toId(row._id || row.id), row);
    }
  }
  return { success: true };
}

export async function markNotificationsSeen(userId: string) {
  const now = new Date();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Notification.updateMany({ userId: oid(userId), seenAt: null }, { $set: { seenAt: now } });
    return { success: true };
  }
  for (const row of devStore.notifications.values()) {
    if (toId(row.userId) === userId && !row.seenAt) {
      row.seenAt = now;
      devStore.notifications.set(toId(row._id || row.id), row);
    }
  }
  return { success: true };
}
