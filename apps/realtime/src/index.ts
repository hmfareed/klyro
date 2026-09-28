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

  // ── Disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', (reason) => {
    unregisterUserSocket(userId, socket);
    console.log(`[realtime] User ${userId} disconnected (${reason})`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[realtime] Klyro Secure Realtime Socket.IO server running on port ${PORT}`);
});
