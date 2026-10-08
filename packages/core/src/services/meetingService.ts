import mongoose from 'mongoose';
import * as crypto from 'node:crypto';
import { connectDB, Meeting, Task, User } from '@klyro/db';
import { SignJWT } from 'jose';
import { CreateMeetingInput, UpdateMeetingInput } from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { createTask } from './taskService';

/**
 * Generates a cryptographically secure, unguessable meeting room name.
 * Uses 16 bytes (128 bits) of randomness — NOT timestamp-based.
 * Format: klyro-<32 hex chars>  (e.g. klyro-a3f8c2d1...)
 */
function generateSecureMeetingRoomName(): string {
  return `klyro-${crypto.randomBytes(16).toString('hex')}`;
}

export async function getWorkspaceMeetings(
  workspaceId: string,
  options?: { projectId?: string; status?: string }
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const query: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
    if (options?.projectId) query.projectId = new mongoose.Types.ObjectId(options.projectId);
    if (options?.status) query.status = options.status;

    const meetings = await Meeting.find(query)
      .sort({ scheduledStart: 1 })
      .lean();
    return meetings.map(toJSON);
  }

  const list: any[] = [];
  for (const m of devStore.meetings.values()) {
    if (m.workspaceId === workspaceId) {
      if (options?.projectId && m.projectId !== options.projectId) continue;
      if (options?.status && m.status !== options.status) continue;
      list.push(m);
    }
  }

  return list.sort((a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime()).map(toJSON);
}

export async function getProjectMeetings(projectId: string) {  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const meetings = await Meeting.find({
      projectId: new mongoose.Types.ObjectId(projectId),
    })
      .sort({ scheduledStart: 1 })
      .lean();
    return meetings.map(toJSON);
  }

  const list: any[] = [];
  for (const m of devStore.meetings.values()) {
    if (m.projectId === projectId) {
      list.push(m);
    }
  }
  return list.sort((a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime()).map(toJSON);
}

/**
 * Meetings connected to a work item (via action items carrying its taskId).
 * Sorted upcoming-first. Permission filtering happens at the route layer
 * through the parent task's read gate.
 */
export async function listTaskMeetings(taskId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) return [];
    const oid = new mongoose.Types.ObjectId(taskId);
    const meetings = await Meeting.find({ 'actionItems.taskId': oid })
      .sort({ scheduledStart: -1 })
      .lean();
    return meetings.map(toJSON);
  }
  const list: any[] = [];
  for (const m of devStore.meetings.values()) {
    if ((m.actionItems || []).some((a: any) => String(a.taskId) === String(taskId))) {
      list.push(m);
    }
  }
  return list
    .sort((a, b) => +new Date(b.scheduledStart) - +new Date(a.scheduledStart))
    .map(toJSON);
}

/**
 * Link a work item to a meeting by adding an action item that carries the
 * taskId. Returns the updated meeting.
 */
export async function linkTaskToMeeting(
  meetingId: string,
  taskId: string,
  text: string
): Promise<any> {
  const label = text.trim().slice(0, 300) || 'Linked work item';
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const m = await Meeting.findById(meetingId);
    if (!m) throw new Error('Meeting not found.');
    const item = {
      id: new mongoose.Types.ObjectId().toString(),
      text: label,
      taskId: new mongoose.Types.ObjectId(taskId),
      done: false,
    };
    (m as any).actionItems = [...((m as any).actionItems || []), item];
    await m.save();
    return toJSON(m.toObject());
  }
  const m = devStore.meetings.get(meetingId);
  if (!m) throw new Error('Meeting not found.');
  const item = {
    id: `ai-${Date.now()}`,
    text: label,
    taskId,
    done: false,
  };
  m.actionItems = [...(m.actionItems || []), item];
  devStore.meetings.set(meetingId, { ...m, updatedAt: new Date() });
  return toJSON(m);
}

export async function createMeeting(
  workspaceId: string,
  hostId: string,
  input: CreateMeetingInput
) {
  const mongoOk = await isMongoAvailable();
  const roomName = input.roomName || generateSecureMeetingRoomName();
  const mongoParticipants = [
    {
      userId: new mongoose.Types.ObjectId(hostId),
      role: 'host' as const,
      status: 'accepted' as const,
    },
    ...input.participantIds
      .filter((id) => id !== hostId)
      .map((id) => ({
        userId: new mongoose.Types.ObjectId(id),
        role: 'participant' as const,
        status: 'accepted' as const,
      })),
  ];

  if (mongoOk) {
    await connectDB();
    const meeting = await Meeting.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
      title: input.title.trim(),
      scheduledStart: new Date(input.scheduledStart),
      scheduledEnd: new Date(input.scheduledEnd),
      timezone: input.timezone || 'UTC',
      hostId: new mongoose.Types.ObjectId(hostId),
      participants: mongoParticipants,
      status: 'scheduled',
      roomName,
      notes: input.notes || '',
      agenda: input.agenda || [],
      actionItems: [],
    });
    return toJSON(meeting);
  }

  const devParticipants = [
    {
      userId: hostId,
      role: 'host' as const,
      status: 'accepted' as const,
    },
    ...input.participantIds
      .filter((id) => id !== hostId)
      .map((id) => ({
        userId: id,
        role: 'participant' as const,
        status: 'accepted' as const,
      })),
  ];

  const id = new mongoose.Types.ObjectId().toString();
  const meeting = {
    _id: id,
    id,
    workspaceId,
    projectId: input.projectId,
    title: input.title.trim(),
    scheduledStart: new Date(input.scheduledStart),
    scheduledEnd: new Date(input.scheduledEnd),
    timezone: input.timezone || 'UTC',
    hostId,
    participants: devParticipants,
    status: 'scheduled',
    roomName,
    notes: input.notes || '',
    agenda: input.agenda || [],
    actionItems: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.meetings.set(id, meeting);
  return toJSON(meeting);
}

export async function getMeetingById(meetingId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const meeting = await Meeting.findById(meetingId).lean();
    return meeting ? toJSON(meeting) : null;
  }
  const meeting = devStore.meetings.get(meetingId);
  return meeting ? toJSON(meeting) : null;
}

export async function updateMeeting(meetingId: string, input: UpdateMeetingInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updates: any = { ...input };
    if (input.scheduledStart) updates.scheduledStart = new Date(input.scheduledStart);
    if (input.scheduledEnd) updates.scheduledEnd = new Date(input.scheduledEnd);
    if (input.projectId !== undefined) {
      updates.projectId = input.projectId ? new mongoose.Types.ObjectId(input.projectId) : null;
    }

    const updated = await Meeting.findByIdAndUpdate(
      meetingId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const m = devStore.meetings.get(meetingId);
  if (!m) return null;
  const updated = {
    ...m,
    ...input,
    scheduledStart: input.scheduledStart ? new Date(input.scheduledStart) : m.scheduledStart,
    scheduledEnd: input.scheduledEnd ? new Date(input.scheduledEnd) : m.scheduledEnd,
    projectId: input.projectId !== undefined ? input.projectId : m.projectId,
    updatedAt: new Date(),
  };
  devStore.meetings.set(meetingId, updated);
  return toJSON(updated);
}

export async function deleteMeeting(meetingId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Meeting.findByIdAndDelete(meetingId);
    return { success: true };
  }

  devStore.meetings.delete(meetingId);
  return { success: true };
}

export async function startMeeting(meetingId: string) {
  const updated = await updateMeeting(meetingId, { status: 'live' });
  if (updated) {
    import('./automationService')
      .then(({ triggerAutomations }) => {
        triggerAutomations({
          type: 'meeting.started',
          workspaceId: (updated as any).workspaceId?.toString?.() || (updated as any).workspaceId,
          projectId: (updated as any).projectId?.toString?.() || (updated as any).projectId,
          data: { meeting: updated },
        }).catch(() => {});
      })
      .catch(() => {});
  }
  return updated;
}

export async function endMeeting(meetingId: string) {
  const updated = await updateMeeting(meetingId, { status: 'ended' });
  // Fire-and-forget post-meeting AI intelligence synthesis (§12, Phase 2)
  if (updated) {
    import('./aiMeetingService')
      .then(({ generateMeetingSummary }) => {
        const hostId = (updated as any).hostId?.toString() || 'system';
        generateMeetingSummary(hostId, meetingId, true).catch(() => {});
      })
      .catch(() => {});
  }
  return updated;
}

export async function addAgendaItem(meetingId: string, text: string) {
  const m = await getMeetingById(meetingId);
  if (!m) return null;

  const agenda = m.agenda || [];
  const newItem = {
    id: new mongoose.Types.ObjectId().toString(),
    text: text.trim(),
    done: false,
    order: agenda.length,
  };

  agenda.push(newItem);
  return updateMeeting(meetingId, { agenda });
}

export async function toggleAgendaItem(meetingId: string, agendaId: string) {
  const m = await getMeetingById(meetingId);
  if (!m) return null;

  const agenda = (m.agenda || []).map((item: any) =>
    item.id === agendaId ? { ...item, done: !item.done } : item
  );

  return updateMeeting(meetingId, { agenda });
}

export async function addActionItem(
  meetingId: string,
  text: string,
  assigneeId?: string,
  dueDate?: Date
) {
  const m = await getMeetingById(meetingId);
  if (!m) return null;

  const actionItems = m.actionItems || [];
  const newItem = {
    id: new mongoose.Types.ObjectId().toString(),
    text: text.trim(),
    assigneeId,
    dueDate,
    done: false,
  };

  actionItems.push(newItem);
  return updateMeeting(meetingId, { actionItems });
}

export async function convertActionItemToTask(
  meetingId: string,
  actionItemId: string,
  projectId: string,
  userId: string
) {
  const m = await getMeetingById(meetingId);
  if (!m) throw new Error('Meeting not found');

  const actionItem = (m.actionItems || []).find((a: any) => a.id === actionItemId);
  if (!actionItem) throw new Error('Action item not found');

  const task = await createTask(projectId, m.workspaceId.toString(), userId, {
    title: actionItem.text,
    description: `Generated from meeting "${m.title}"`,
    dueDate: actionItem.dueDate ? new Date(actionItem.dueDate).toISOString() : undefined,
  });

  const taskId = task.id || task._id;

  // Update action item with linked taskId
  const updatedActionItems = (m.actionItems || []).map((a: any) =>
    a.id === actionItemId ? { ...a, taskId, done: true } : a
  );
  await updateMeeting(meetingId, { actionItems: updatedActionItems });

  return { success: true, taskId };
}

/**
 * Generates a signed WebRTC LiveKit Access Token for joining a meeting room.
 */
export async function generateMeetingLiveKitToken(
  userId: string,
  meetingId: string
): Promise<{ token: string; serverUrl: string; roomName: string }> {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const { canReadMeeting } = await import('../security/authorization');
  const allowed = await canReadMeeting(userId, meeting);
  if (!allowed) throw new Error('Forbidden: you do not have access to this meeting.');

  let userName = 'Participant';
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findById(userId).select('name username').lean();
    if (user) userName = (user as any).name || (user as any).username || 'Participant';
  } else {
    const user = devStore.users.get(userId);
    if (user) userName = user.name || user.username || 'Participant';
  }

  const isHost = (meeting.hostId?.toString?.() || meeting.hostId) === userId;
  const apiKey = process.env.LIVEKIT_API_KEY || 'dev_livekit_key_klyro';
  const apiSecret = process.env.LIVEKIT_API_SECRET || 'dev_livekit_secret_klyro_minimum_32_characters';
  const serverUrl = process.env.LIVEKIT_URL || 'wss://livekit.klyro.dev';

  const secretKey = new TextEncoder().encode(apiSecret);
  const now = Math.floor(Date.now() / 1000);

  const token = await new SignJWT({
    name: userName,
    video: {
      room: meeting.roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: isHost,
    },
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(apiKey)
    .setSubject(userId)
    .setIssuedAt(now)
    .setNotBefore(now - 10)
    .setExpirationTime(now + 6 * 3600) // 6 hours
    .sign(secretKey);

  // If meeting was scheduled and host joins, set status to live
  if (meeting.status === 'scheduled' && isHost) {
    await startMeeting(meetingId);
  }

  return {
    token,
    serverUrl,
    roomName: meeting.roomName,
  };
}

/**
 * Creates an instant huddle / live meeting immediately.
 */
export async function createInstantMeeting(
  userId: string,
  workspaceId: string,
  options?: { projectId?: string; title?: string }
) {
  const roomName = generateSecureMeetingRoomName();
  const title =
    options?.title ||
    `Instant Huddle (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
  const now = new Date();
  const end = new Date(now.getTime() + 60 * 60 * 1000);

  const meeting = await createMeeting(workspaceId, userId, {
    title,
    projectId: options?.projectId,
    roomName,
    scheduledStart: now.toISOString(),
    scheduledEnd: end.toISOString(),
    timezone: 'UTC',
    notes: '',
    agenda: [],
    participantIds: [userId],
  });

  const meetingId = meeting.id || meeting._id;
  await updateMeeting(meetingId, { status: 'live' });
  return meeting;
}

/**
 * Resolves a meeting by its unguessable, opaque roomName.
 */
export async function getMeetingByRoomName(roomName: string) {
  if (!roomName) return null;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const meeting = await Meeting.findOne({ roomName }).lean();
    return meeting ? toJSON(meeting) : null;
  }
  for (const m of devStore.meetings.values()) {
    if (m.roomName === roomName) {
      return toJSON(m);
    }
  }
  return null;
}

/**
 * Toggles meeting lock status (§12.3, §12.4).
 * Only the meeting host or co-host can lock/unlock the meeting.
 */
export async function toggleMeetingLock(
  meetingId: string,
  userId: string,
  locked?: boolean
) {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const hostId = meeting.hostId?.toString?.() || meeting.hostId;
  const isHost = hostId === userId;
  const isCoHost = (meeting.participants || []).some(
    (p: any) => (p.userId?.toString?.() || p.userId) === userId && p.role === 'co-host'
  );

  if (!isHost && !isCoHost) {
    throw new Error('Forbidden: Only the meeting host or co-host can toggle meeting lock.');
  }

  const nextLocked = locked !== undefined ? locked : !meeting.isLocked;
  return updateMeeting(meetingId, { isLocked: nextLocked });
}

/**
 * Adds an incoming user to the waiting room queue when a meeting is locked (§12.3).
 */
export async function joinWaitingRoom(
  meetingId: string,
  userId: string,
  userName: string
) {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const mongoOk = await isMongoAvailable();
  const existingWaiting = meeting.waitingParticipants || [];
  if (existingWaiting.some((w: any) => (w.userId?.toString?.() || w.userId) === userId)) {
    return meeting;
  }

  if (mongoOk) {
    await connectDB();
    const updated = await Meeting.findByIdAndUpdate(
      meetingId,
      {
        $push: {
          waitingParticipants: {
            userId: new mongoose.Types.ObjectId(userId),
            name: userName,
            requestedAt: new Date(),
          },
        },
      },
      { new: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const devWaiting = [
    ...existingWaiting,
    { userId, name: userName, requestedAt: new Date() },
  ];
  return updateMeeting(meetingId, { waitingParticipants: devWaiting } as any);
}

/**
 * Admits or denies a participant from the waiting room (§12.3, §12.4).
 * Host or co-host action.
 */
export async function admitWaitingParticipant(
  meetingId: string,
  hostId: string,
  targetUserId: string,
  admit: boolean
) {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const actualHostId = meeting.hostId?.toString?.() || meeting.hostId;
  const isHost = actualHostId === hostId;
  const isCoHost = (meeting.participants || []).some(
    (p: any) => (p.userId?.toString?.() || p.userId) === hostId && p.role === 'co-host'
  );

  if (!isHost && !isCoHost) {
    throw new Error('Forbidden: Only host or co-host can admit or deny waiting participants.');
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const targetOid = new mongoose.Types.ObjectId(targetUserId);

    if (admit) {
      const existingParticipant = (meeting.participants || []).find(
        (p: any) => (p.userId?.toString?.() || p.userId) === targetUserId
      );

      const updateOp: any = {
        $pull: { waitingParticipants: { userId: targetOid } },
      };

      if (!existingParticipant) {
        updateOp.$push = {
          participants: {
            userId: targetOid,
            role: 'participant',
            status: 'joined',
          },
        };
      } else {
        updateOp.$set = { 'participants.$[elem].status': 'joined' };
      }

      const updated = await Meeting.findByIdAndUpdate(
        meetingId,
        updateOp,
        existingParticipant ? { arrayFilters: [{ 'elem.userId': targetOid }], new: true } : { new: true }
      ).lean();
      return updated ? toJSON(updated) : null;
    } else {
      const updated = await Meeting.findByIdAndUpdate(
        meetingId,
        { $pull: { waitingParticipants: { userId: targetOid } } },
        { new: true }
      ).lean();
      return updated ? toJSON(updated) : null;
    }
  }

  // devStore fallback
  const waiting = (meeting.waitingParticipants || []).filter(
    (w: any) => (w.userId?.toString?.() || w.userId) !== targetUserId
  );
  let participants = [...(meeting.participants || [])];
  if (admit) {
    const existingIdx = participants.findIndex(
      (p: any) => (p.userId?.toString?.() || p.userId) === targetUserId
    );
    if (existingIdx >= 0) {
      participants[existingIdx] = { ...participants[existingIdx], status: 'joined' };
    } else {
      participants.push({ userId: targetUserId, role: 'participant', status: 'joined' });
    }
  }

  const updated = {
    ...meeting,
    waitingParticipants: waiting,
    participants,
    updatedAt: new Date(),
  };
  devStore.meetings.set(meetingId, updated);
  return toJSON(updated);
}

/**
 * Updates meeting recording metadata (§12.3).
 * Host or co-host action.
 */
export async function updateMeetingRecording(
  meetingId: string,
  hostId: string,
  action: 'start' | 'stop',
  recordingUrl?: string,
  duration?: number
) {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const actualHostId = meeting.hostId?.toString?.() || meeting.hostId;
  const isHost = actualHostId === hostId;
  const isCoHost = (meeting.participants || []).some(
    (p: any) => (p.userId?.toString?.() || p.userId) === hostId && p.role === 'co-host'
  );

  if (!isHost && !isCoHost) {
    throw new Error('Forbidden: Only host or co-host can manage recording.');
  }

  const recording = {
    status: (action === 'start' ? 'recording' : 'saved') as 'recording' | 'saved',
    recordingUrl: recordingUrl || meeting.recording?.recordingUrl,
    duration: duration || meeting.recording?.duration,
    startedAt: action === 'start' ? new Date().toISOString() : meeting.recording?.startedAt,
    stoppedAt: action === 'stop' ? new Date().toISOString() : undefined,
  };

  return updateMeeting(meetingId, { recording });
}

/**
 * Resolves lobby context for a user entering via roomName (§12.2).
 */
export async function getMeetingLobbyDetails(
  roomName: string,
  userId: string
) {
  const meeting = await getMeetingByRoomName(roomName);
  if (!meeting) return null;

  const hostId = meeting.hostId?.toString?.() || meeting.hostId;
  const isHost = hostId === userId;
  const isCoHost = (meeting.participants || []).some(
    (p: any) => (p.userId?.toString?.() || p.userId) === userId && p.role === 'co-host'
  );
  const inWaitingRoom = (meeting.waitingParticipants || []).some(
    (w: any) => (w.userId?.toString?.() || w.userId) === userId
  );

  return {
    meeting,
    isHost,
    isCoHost,
    isLocked: Boolean(meeting.isLocked),
    inWaitingRoom,
  };
}

