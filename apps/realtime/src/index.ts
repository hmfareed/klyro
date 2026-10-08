import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import { jwtVerify } from 'jose';
import {
  canReadWorkspace,
  canReadProject,
  canReadTask,
  canReadMeeting,
  canUpdateTask,
  getProjectById,
  getTaskById,
  getMeetingById,
  getChannelById,
  sendChannelMessage,
  editChannelMessage,
  deleteChannelMessage,
  toggleChannelReaction,
  markChannelRead,
  updateMeeting,
} from '@klyro/core';

const PORT = process.env.PORT || 4000;
const httpServer = createServer();

const allowedOrigins = [
  process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  'http://localhost:3000',
];

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      // In production, reject unknown origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('CORS origin not allowed by Klyro Realtime'));
      }
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// ─── Socket Registry for Session Revocation Disconnect (§18, §21) ───────────
// Maps userId -> Set of active Sockets
const userSockets = new Map<string, Set<Socket>>();

function registerUserSocket(userId: string, socket: Socket) {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId)!.add(socket);
}

function unregisterUserSocket(userId: string, socket: Socket) {
  const set = userSockets.get(userId);
  if (set) {
    set.delete(socket);
    if (set.size === 0) userSockets.delete(userId);
  }
}

/**
 * Disconnects all active realtime sockets for a user when their session is revoked.
 */
export function disconnectUserSessions(userId: string, reason = 'Session revoked') {
  const set = userSockets.get(userId);
  if (set) {
    for (const socket of set) {
      socket.emit('session:revoked', { reason });
      socket.disconnect(true);
    }
    userSockets.delete(userId);
  }
}

// ─── 1. Authentication Middleware (§18) ──────────────────────────────────────
io.use(async (socket, next) => {
  try {
    // 1. Extract token from auth handshake or cookie header
    let token = socket.handshake.auth?.token;

    if (!token && socket.handshake.headers.cookie) {
      const match = socket.handshake.headers.cookie.match(/klyro_session=([^;]+)/);
      if (match) token = match[1];
    }

    if (!token) {
      return next(new Error('Unauthorized: Authentication token is required to connect to Klyro Realtime.'));
    }

    // 2. Verify JWT signature with AUTH_SECRET or REALTIME_JWT_SECRET
    const secretKey = process.env.REALTIME_JWT_SECRET || process.env.AUTH_SECRET;
    if (!secretKey) {
      return next(new Error('Server configuration error: Realtime JWT secret is missing.'));
    }

    const secret = new TextEncoder().encode(secretKey);
    let payload: any = null;

    try {
      const verified = await jwtVerify(token, secret);
      payload = verified.payload;
    } catch {
      // Fallback: try AUTH_SECRET if different
      if (process.env.AUTH_SECRET && process.env.AUTH_SECRET !== secretKey) {
        const authSecret = new TextEncoder().encode(process.env.AUTH_SECRET);
        const verified = await jwtVerify(token, authSecret);
        payload = verified.payload;
      } else {
        return next(new Error('Unauthorized: Invalid or expired authentication token.'));
      }
    }

    if (!payload?.sub) {
      return next(new Error('Unauthorized: Token subject is missing.'));
    }

    // Store verified identity on socket instance
    socket.data.userId = payload.sub;
    socket.data.email = payload.email;
    socket.data.jti = payload.jti;
    socket.data.name = payload.name;
    socket.data.messageCount = 0;
    socket.data.windowStart = Date.now();

    next();
  } catch (err: any) {
    console.error('[realtime:auth] Authentication failed for socket:', socket.id, err.message);
    next(new Error('Unauthorized: Authentication verification failed.'));
  }
});

// ─── 2. Connection Handler & Room Authorization (§19, §20) ───────────────────
io.on('connection', (socket) => {
  const userId = socket.data.userId;
  registerUserSocket(userId, socket);

  console.log(`[realtime] User ${userId} connected on socket ${socket.id}`);

  // Join user's private notification channel
  socket.join(`user:${userId}`);

  // ── Rate limiter for socket events (anti-abuse §20) ────────────────────────
  function isRateLimited(): boolean {
    const now = Date.now();
    if (now - socket.data.windowStart > 60000) {
      socket.data.windowStart = now;
      socket.data.messageCount = 0;
    }
    socket.data.messageCount++;
    return socket.data.messageCount > 120; // 120 messages per minute per socket
  }

  // ── Room Join Authorization (§19) ──────────────────────────────────────────
  socket.on(
    'room:join',
    async (
      data: { type: 'workspace' | 'project' | 'task' | 'meeting'; id: string },
      callback?: (res: { success: boolean; error?: string }) => void
    ) => {
      try {
        if (isRateLimited()) {
          callback?.({ success: false, error: 'Rate limit exceeded.' });
          return;
        }

        const { type, id } = data || {};
        if (!type || !id) {
          callback?.({ success: false, error: 'Invalid room join payload.' });
          return;
        }

        let isAuthorized = false;

        if (type === 'workspace') {
          isAuthorized = await canReadWorkspace(userId, id);
        } else if (type === 'project') {
          const project = await getProjectById(id);
          isAuthorized = project ? await canReadProject(userId, project) : false;
        } else if (type === 'task') {
          const task = await getTaskById(id);
          isAuthorized = task ? await canReadTask(userId, task) : false;
        } else if (type === 'meeting') {
          const meeting = await getMeetingById(id);
          isAuthorized = meeting ? await canReadMeeting(userId, meeting) : false;
        } else if (type === 'channel') {
          try {
            const channel = await getChannelById(userId, id);
            isAuthorized = Boolean(channel);
          } catch {
            isAuthorized = false;
          }
        }

        if (!isAuthorized) {
          console.warn(`[realtime:authz] User ${userId} denied access to room ${type}:${id}`);
          callback?.({ success: false, error: `Forbidden: No access to ${type} ${id}` });
          return;
        }

        const roomName = `${type}:${id}`;
        socket.join(roomName);
        callback?.({ success: true });
      } catch (err: any) {
        console.error('[realtime:room:join] Error:', err);
        callback?.({ success: false, error: 'Internal server error while joining room.' });
      }
    }
  );

  // ── Room Leave ─────────────────────────────────────────────────────────────
  socket.on('room:leave', (data: { type: string; id: string }) => {
    if (data?.type && data?.id) {
      socket.leave(`${data.type}:${data.id}`);
    }
  });

  // ── Channel Chat: Typing Indicator ─────────────────────────────────────────
  socket.on('channel:typing', (data: { channelId: string }) => {
    if (data?.channelId) {
      socket.to(`channel:${data.channelId}`).emit('channel:typing', {
        channelId: data.channelId,
        userId,
      });
    }
  });

  // ── Channel Chat: Send Message ─────────────────────────────────────────────
  socket.on(
    'message:send',
    async (
      payload: {
        channelId: string;
        body: string;
        attachments?: any[];
        threadRootId?: string | null;
        mentions?: string[];
        clientId?: string;
      },
      callback?: (res: { success: boolean; data?: any; error?: string }) => void
    ) => {
      try {
        if (isRateLimited()) {
          callback?.({ success: false, error: 'Rate limit exceeded.' });
          return;
        }
        const { channelId, body, attachments, threadRootId, mentions, clientId } = payload || {};
        if (!channelId || !body?.trim()) {
          callback?.({ success: false, error: 'channelId and body are required.' });
          return;
        }

        const msg = await sendChannelMessage(userId, channelId, {
          body,
          attachments,
          threadRootId,
          mentions,
          clientId,
        });

        // Broadcast to channel room
        io.to(`channel:${channelId}`).emit('message:new', {
          ...msg,
          clientId,
        });

        callback?.({ success: true, data: msg });
      } catch (err: any) {
        console.error('[realtime:message:send] Error:', err);
        callback?.({ success: false, error: err.message || 'Failed to send message.' });
      }
    }
  );

  // ── Channel Chat: Edit Message ─────────────────────────────────────────────
  socket.on(
    'message:edit',
    async (
      payload: { channelId: string; messageId: string; body: string },
      callback?: (res: { success: boolean; data?: any; error?: string }) => void
    ) => {
      try {
        if (isRateLimited()) return;
        const { channelId, messageId, body } = payload || {};
        if (!channelId || !messageId || !body?.trim()) return;

        const updated = await editChannelMessage(userId, channelId, messageId, body);
        io.to(`channel:${channelId}`).emit('message:updated', updated);
        callback?.({ success: true, data: updated });
      } catch (err: any) {
        callback?.({ success: false, error: err.message || 'Failed to edit message.' });
      }
    }
  );

  // ── Channel Chat: Delete Message ───────────────────────────────────────────
  socket.on(
    'message:delete',
    async (
      payload: { channelId: string; messageId: string },
      callback?: (res: { success: boolean; error?: string }) => void
    ) => {
      try {
        if (isRateLimited()) return;
        const { channelId, messageId } = payload || {};
        if (!channelId || !messageId) return;

        await deleteChannelMessage(userId, channelId, messageId);
        io.to(`channel:${channelId}`).emit('message:deleted', { channelId, messageId });
        callback?.({ success: true });
      } catch (err: any) {
        callback?.({ success: false, error: err.message || 'Failed to delete message.' });
      }
    }
  );

  // ── Channel Chat: Toggle Reaction ──────────────────────────────────────────
  socket.on(
    'reaction:toggle',
    async (
      payload: { channelId: string; messageId: string; emoji: string },
      callback?: (res: { success: boolean; data?: any; error?: string }) => void
    ) => {
      try {
        if (isRateLimited()) return;
        const { channelId, messageId, emoji } = payload || {};
        if (!channelId || !messageId || !emoji) return;

        const updated = await toggleChannelReaction(userId, channelId, messageId, emoji);
        io.to(`channel:${channelId}`).emit('reaction:updated', {
          channelId,
          messageId,
          reactions: updated.reactions,
        });
        callback?.({ success: true, data: updated });
      } catch (err: any) {
        callback?.({ success: false, error: err.message || 'Failed to toggle reaction.' });
      }
    }
  );

  // ── Channel Chat: Mark Read ────────────────────────────────────────────────
  socket.on('channel:read', async (payload: { channelId: string; lastReadMessageId?: string }) => {
    try {
      if (payload?.channelId) {
        await markChannelRead(userId, payload.channelId, payload.lastReadMessageId);
      }
    } catch (err) {
      console.error('[realtime:channel:read] Error:', err);
    }
  });

  // ── Task Update Broadcast (§20) ───────────────────────────────────────────
  socket.on('task:update', async (payload: { taskId: string; changes: any }) => {
    try {
      if (isRateLimited()) return;
      const { taskId, changes } = payload || {};
      if (!taskId) return;

      const task = await getTaskById(taskId);
      if (!task) return;

      const allowed = await canUpdateTask(userId, task);
      if (!allowed) {
        socket.emit('error:forbidden', { message: 'You do not have permission to update this task.' });
        return;
      }

      // Broadcast update only to authorized rooms
      if (task.projectId) {
        socket.to(`project:${task.projectId}`).emit('task:updated', { taskId, changes, updatedBy: userId });
      }
      if (task.workspaceId) {
        socket.to(`workspace:${task.workspaceId}`).emit('task:updated', { taskId, changes, updatedBy: userId });
      }
    } catch (err) {
      console.error('[realtime:task:update] Error:', err);
    }
  });

  // ── Meeting Realtime & WebRTC Signaling (§35, §39, §79) ───────────────────
  socket.on('meeting:join', async (data: { meetingId: string; userName?: string }) => {
    try {
      if (isRateLimited()) return;
      const { meetingId, userName } = data || {};
      if (!meetingId) return;

      const meeting = await getMeetingById(meetingId);
      if (!meeting) return;
      const allowed = await canReadMeeting(userId, meeting);
      if (!allowed) {
        socket.emit('error:forbidden', { message: 'No access to this meeting.' });
        return;
      }

      const room = `meeting:${meetingId}`;
      socket.join(room);
      console.log(`[realtime] User ${userId} (${userName || socket.data.name}) joined meeting room ${room}`);

      // Broadcast join to others in meeting
      socket.to(room).emit('meeting:participant-joined', {
        meetingId,
        userId,
        userName: userName || socket.data.name || 'Participant',
        socketId: socket.id,
        joinedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('[realtime:meeting:join] Error:', err);
    }
  });

  socket.on('meeting:leave', (data: { meetingId: string }) => {
    if (!data?.meetingId) return;
    const room = `meeting:${data.meetingId}`;
    socket.leave(room);
    socket.to(room).emit('meeting:participant-left', {
      meetingId: data.meetingId,
      userId,
      socketId: socket.id,
    });
  });

  // WebRTC mesh signaling between participants (Offer / Answer / ICE Candidate)
  socket.on(
    'meeting:signal',
    (data: { meetingId: string; targetUserId?: string; targetSocketId?: string; signal: any }) => {
      if (!data?.meetingId || !data.signal) return;
      if (data.targetSocketId) {
        io.to(data.targetSocketId).emit('meeting:signal', {
          meetingId: data.meetingId,
          fromUserId: userId,
          fromSocketId: socket.id,
          signal: data.signal,
        });
      } else if (data.targetUserId) {
        socket.to(`user:${data.targetUserId}`).emit('meeting:signal', {
          meetingId: data.meetingId,
          fromUserId: userId,
          fromSocketId: socket.id,
          signal: data.signal,
        });
      } else {
        // Broadcast signal to everyone else in the meeting room
        socket.to(`meeting:${data.meetingId}`).emit('meeting:signal', {
          meetingId: data.meetingId,
          fromUserId: userId,
          fromSocketId: socket.id,
          signal: data.signal,
        });
      }
    }
  );

  // In-Meeting Chat (§39)
  socket.on('meeting:chat', (data: { meetingId: string; text: string; userName?: string }) => {
    try {
      if (isRateLimited()) return;
      if (!data?.meetingId || !data.text?.trim()) return;

      const chatMsg = {
        id: `mc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        meetingId: data.meetingId,
        senderId: userId,
        senderName: data.userName || socket.data.name || 'Participant',
        text: data.text.trim(),
        timestamp: new Date().toISOString(),
      };

      io.to(`meeting:${data.meetingId}`).emit('meeting:chat-message', chatMsg);
    } catch (err) {
      console.error('[realtime:meeting:chat] Error:', err);
    }
  });

  // Hand Raise & Reactions
  socket.on('meeting:raise-hand', (data: { meetingId: string; raised: boolean }) => {
    if (!data?.meetingId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:hand-raised', {
      meetingId: data.meetingId,
      userId,
      raised: Boolean(data.raised),
    });
  });

  // Screen Share Status
  socket.on('meeting:screen-share', (data: { meetingId: string; sharing: boolean }) => {
    if (!data?.meetingId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:screen-share-changed', {
      meetingId: data.meetingId,
      userId,
      sharing: Boolean(data.sharing),
    });
  });

  // Live Notes Sync
  socket.on('meeting:notes', async (data: { meetingId: string; notes: string }) => {
    if (!data?.meetingId) return;
    socket.to(`meeting:${data.meetingId}`).emit('meeting:notes-updated', {
      meetingId: data.meetingId,
      notes: data.notes,
      updatedBy: userId,
    });
    try {
      await updateMeeting(data.meetingId, { notes: data.notes });
    } catch (err) {
      console.error('[realtime:meeting:notes] Error updating notes:', err);
    }
  });

  // Host Controls: End Meeting for All (§32, §12.4)
  socket.on('meeting:end', async (data: { meetingId: string }) => {
    try {
      if (!data?.meetingId) return;
      const meeting = await getMeetingById(data.meetingId);
      if (!meeting) return;

      const hostId = meeting.hostId?.toString?.() || meeting.hostId;
      if (hostId !== userId) {
        socket.emit('error:forbidden', { message: 'Only the host can end the meeting for all.' });
        return;
      }

      await updateMeeting(data.meetingId, { status: 'ended' });
      io.to(`meeting:${data.meetingId}`).emit('meeting:ended', { meetingId: data.meetingId });
    } catch (err) {
      console.error('[realtime:meeting:end] Error:', err);
    }
  });

  // Host Controls: Lock/Unlock Meeting (§12.3, §12.4)
  socket.on('meeting:lock', async (data: { meetingId: string; locked: boolean }) => {
    try {
      if (!data?.meetingId) return;
      io.to(`meeting:${data.meetingId}`).emit('meeting:lock-changed', {
        meetingId: data.meetingId,
        isLocked: Boolean(data.locked),
      });
    } catch (err) {
      console.error('[realtime:meeting:lock] Error:', err);
    }
  });

  // Waiting Room: User Knocking (§12.2, §12.3)
  socket.on('meeting:waiting-request', (data: { meetingId: string; name: string }) => {
    if (!data?.meetingId) return;
    socket.to(`meeting:${data.meetingId}`).emit('meeting:waiting-user-arrived', {
      meetingId: data.meetingId,
      userId,
      name: data.name || socket.data.name || 'Guest',
      requestedAt: new Date().toISOString(),
    });
  });

  // Host Controls: Admit Waiting User (§12.3, §12.4)
  socket.on('meeting:admit', (data: { meetingId: string; targetUserId: string }) => {
    if (!data?.meetingId || !data?.targetUserId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:admitted', {
      meetingId: data.meetingId,
      userId: data.targetUserId,
    });
  });

  // Host Controls: Mute Participant (§12.4)
  socket.on('meeting:host-mute', (data: { meetingId: string; targetUserId: string }) => {
    if (!data?.meetingId || !data?.targetUserId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:force-muted', {
      meetingId: data.meetingId,
      targetUserId: data.targetUserId,
    });
  });

  // Host Controls: Remove Participant (§12.4)
  socket.on('meeting:host-remove', (data: { meetingId: string; targetUserId: string }) => {
    if (!data?.meetingId || !data?.targetUserId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:removed', {
      meetingId: data.meetingId,
      targetUserId: data.targetUserId,
    });
  });

  // Host Controls: Recording Toggle (§12.3, §12.4)
  socket.on('meeting:recording', (data: { meetingId: string; status: 'recording' | 'saved' | 'idle' }) => {
    if (!data?.meetingId) return;
    io.to(`meeting:${data.meetingId}`).emit('meeting:recording-changed', {
      meetingId: data.meetingId,
      status: data.status,
    });
  });

  // ── Disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', (reason) => {
    unregisterUserSocket(userId, socket);
    console.log(`[realtime] User ${userId} disconnected (${reason})`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[realtime] Klyro Secure Realtime Socket.IO server running on port ${PORT}`);
});
