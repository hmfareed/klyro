import crypto from 'node:crypto';
import {
  connectDB,
  User,
  Workspace,
  WorkspaceMember,
  Project,
  ProjectMember,
  Task,
  Meeting,
  Roadmap,
  UserSession,
} from '@klyro/db';
import { isMongoAvailable, devStore } from '../devStore';
import { verifyPassword } from '../auth';
import { recordAuditEvent, getUserAuditTrail } from './auditService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

export interface UserDataExportBundle {
  exportMetadata: {
    formatVersion: string;
    exportedAt: string;
    description: string;
    legalNotice: string;
  };
  profile: {
    id: string;
    email: string;
    name: string;
    username: string;
    headline?: string;
    bio?: string;
    avatarUrl?: string;
    jobTitle?: string;
    company?: string;
    phone?: string;
    location?: string;
    website?: string;
    skills?: string[];
    interests?: string[];
    createdAt?: Date | string;
    updatedAt?: Date | string;
  };
  workspaces: Array<{
    id: string;
    name: string;
    slug?: string;
    role?: string;
    joinedAt?: Date | string;
  }>;
  projects: Array<{
    id: string;
    name: string;
    description?: string;
    workspaceId: string;
    role?: string;
    status?: string;
    createdAt?: Date | string;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    projectId?: string;
    dueDate?: Date | string;
    createdAt?: Date | string;
  }>;
  meetings: Array<{
    id: string;
    title: string;
    startTime?: Date | string;
    status?: string;
    workspaceId?: string;
    projectId?: string;
  }>;
  roadmaps: Array<{
    id: string;
    title: string;
    workspaceId?: string;
    createdAt?: Date | string;
  }>;
  securityActivityHistory: Array<any>;
}

/**
 * Compiles a GDPR Article 20 / CCPA data portability bundle for a user (§41).
 * Strictly omits password hashes, secret keys, recovery codes, and internal tokens.
 */
export async function exportUserData(
  userId: string,
  actorContext?: { ip?: string; userAgent?: string }
): Promise<UserDataExportBundle> {
  const mongoOk = await isMongoAvailable();

  let rawUser: any = null;
  let workspaces: any[] = [];
  let projects: any[] = [];
  let tasks: any[] = [];
  let meetings: any[] = [];
  let roadmaps: any[] = [];

  if (mongoOk) {
    await connectDB();
    rawUser = await User.findById(userId).lean();
    if (!rawUser) throw new Error('User not found.');

    // Workspaces via membership
    const memberships = await WorkspaceMember.find({ userId: rawUser._id }).lean();
    const wsIds = memberships.map((m) => m.workspaceId);
    const wsDocs = await Workspace.find({ _id: { $in: wsIds } }).lean();
    const wsMap = new Map(wsDocs.map((w) => [String(w._id), w]));

    workspaces = memberships.map((m) => {
      const w = wsMap.get(String(m.workspaceId));
      return {
        id: String(m.workspaceId),
        name: w?.name || 'Workspace',
        slug: w?.slug,
        role: m.role,
        joinedAt: m.createdAt,
      };
    });

    // Projects
    const pMemberships = await ProjectMember.find({ userId: rawUser._id }).lean();
    const pIds = pMemberships.map((pm) => pm.projectId);
    const pDocs = await Project.find({
      $or: [{ _id: { $in: pIds } }, { creatorId: rawUser._id }],
    }).lean();
    projects = pDocs.map((p) => ({
      id: String(p._id),
      name: p.name,
      description: p.description,
      workspaceId: String(p.workspaceId),
      status: p.status,
      createdAt: p.createdAt,
    }));

    // Tasks (created or assigned)
    const tDocs = await Task.find({
      $or: [
        { creatorId: rawUser._id },
        { assigneeId: rawUser._id },
        { assigneeIds: rawUser._id },
      ],
    }).lean();
    tasks = tDocs.map((t) => ({
      id: String(t._id),
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      projectId: t.projectId ? String(t.projectId) : undefined,
      dueDate: t.dueDate,
      createdAt: t.createdAt,
    }));

    // Meetings
    const mDocs = await Meeting.find({
      $or: [{ hostId: rawUser._id }, { 'participants.userId': rawUser._id }],
    }).lean();
    meetings = mDocs.map((m: any) => ({
      id: String(m._id),
      title: m.title,
      startTime: m.scheduledStart,
      status: m.status,
      workspaceId: m.workspaceId ? String(m.workspaceId) : undefined,
      projectId: m.projectId ? String(m.projectId) : undefined,
    }));

    // Roadmaps
    const rDocs = await Roadmap.find({
      $or: [{ ownerId: rawUser._id }, { creatorId: rawUser._id }],
    }).lean();
    roadmaps = rDocs.map((r: any) => ({
      id: String(r._id),
      title: r.name || r.title || 'Roadmap',
      workspaceId: r.workspaceId ? String(r.workspaceId) : undefined,
      createdAt: r.createdAt,
    }));
  } else {
    rawUser = devStore.users.get(userId);
    if (!rawUser) throw new Error('User not found.');

    // Workspaces
    for (const m of devStore.workspaceMembers.values()) {
      if (toId(m.userId) === userId) {
        const w = devStore.workspaces.get(toId(m.workspaceId));
        workspaces.push({
          id: toId(m.workspaceId),
          name: w?.name || 'Workspace',
          slug: w?.slug,
          role: m.role,
          joinedAt: m.createdAt,
        });
      }
    }

    // Projects
    for (const p of devStore.projects.values()) {
      if (toId(p.creatorId) === userId || toId(p.ownerId) === userId) {
        projects.push({
          id: toId(p._id),
          name: p.name,
          description: p.description,
          workspaceId: toId(p.workspaceId),
          status: p.status,
          createdAt: p.createdAt,
        });
      }
    }

    // Tasks
    for (const t of devStore.tasks.values()) {
      if (
        toId(t.creatorId) === userId ||
        toId(t.assigneeId) === userId ||
        (Array.isArray(t.assigneeIds) && t.assigneeIds.map(toId).includes(userId))
      ) {
        tasks.push({
          id: toId(t._id),
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          projectId: t.projectId ? toId(t.projectId) : undefined,
          dueDate: t.dueDate,
          createdAt: t.createdAt,
        });
      }
    }

    // Meetings
    for (const m of devStore.meetings.values()) {
      if (toId(m.hostId) === userId || toId(m.creatorId) === userId) {
        meetings.push({
          id: toId(m._id),
          title: m.title,
          startTime: m.startTime,
          status: m.status,
          workspaceId: m.workspaceId ? toId(m.workspaceId) : undefined,
          projectId: m.projectId ? toId(m.projectId) : undefined,
        });
      }
    }

    // Roadmaps
    for (const r of devStore.roadmaps.values()) {
      if (toId(r.creatorId) === userId) {
        roadmaps.push({
          id: toId(r._id),
          title: r.title,
          workspaceId: r.workspaceId ? toId(r.workspaceId) : undefined,
          createdAt: r.createdAt,
        });
      }
    }
  }

  // Security activity log
  const auditLogs = await getUserAuditTrail(userId, 50);

  // Record audit event for the export request (§41)
  await recordAuditEvent({
    userId,
    event: 'DATA_EXPORT_REQUESTED',
    actor: {
      userId,
      email: rawUser.email,
      ip: actorContext?.ip,
      userAgent: actorContext?.userAgent,
    },
    status: 'success',
  });

  return {
    exportMetadata: {
      formatVersion: '1.0',
      exportedAt: new Date().toISOString(),
      description: 'Personal data export generated by Klyro in compliance with GDPR Article 20 and CCPA.',
      legalNotice:
        'This file contains personal data associated with your Klyro user account. Authentication credentials and security keys have been excluded for safety.',
    },
    profile: {
      id: String(rawUser._id || rawUser.id),
      email: rawUser.email,
      name: rawUser.name,
      username: rawUser.username,
      headline: rawUser.headline,
      bio: rawUser.bio,
      avatarUrl: rawUser.avatarUrl,
      jobTitle: rawUser.jobTitle,
      company: rawUser.company,
      phone: rawUser.phone,
      location: rawUser.location,
      website: rawUser.website,
      skills: rawUser.skills,
      interests: rawUser.interests,
      createdAt: rawUser.createdAt,
      updatedAt: rawUser.updatedAt,
    },
    workspaces,
    projects,
    tasks,
    meetings,
    roadmaps,
    securityActivityHistory: auditLogs,
  };
}

/**
 * Permanently deletes or scrubs a user account (§39, §70, §73).
 * Requires password re-authentication when a password is set on the account.
 * Immediately revokes all active sessions, cleans up memberships, and anonymizes user PII.
 */
export async function deleteUserAccount(
  userId: string,
  password?: string,
  actorContext?: { ip?: string; userAgent?: string }
): Promise<{ success: boolean; message: string }> {
  const mongoOk = await isMongoAvailable();

  let user: any = null;
  if (mongoOk) {
    await connectDB();
    user = await User.findById(userId);
  } else {
    user = devStore.users.get(userId);
  }

  if (!user) {
    throw new Error('User account not found.');
  }

  // Re-authentication verification (§70)
  if (user.passwordHash) {
    if (!password) {
      throw new Error('Password re-authentication is required to delete your account.');
    }
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new Error('Incorrect password. Account deletion aborted.');
    }
  }

  const originalEmail = user.email;
  const scrubbedEmail = `deleted_${crypto.randomBytes(6).toString('hex')}@deleted.klyro.invalid`;
  const scrubbedUsername = `deleted_user_${crypto.randomBytes(4).toString('hex')}`;

  if (mongoOk) {
    // 1. Revoke all active sessions
    await UserSession.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    // 2. Remove memberships
    await WorkspaceMember.deleteMany({ userId: user._id });
    await ProjectMember.deleteMany({ userId: user._id });

    // 3. Scrub user document
    user.email = scrubbedEmail;
    user.username = scrubbedUsername;
    user.name = 'Deleted User';
    user.headline = '';
    user.bio = '';
    user.avatarUrl = '';
    user.coverImageUrl = '';
    user.jobTitle = '';
    user.company = '';
    user.phone = '';
    user.website = '';
    user.location = '';
    user.skills = [];
    user.interests = [];
    user.passwordHash = null;
    user.googleId = null;
    user.status = 'deleted';
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.twoFactor = {
      enabled: false,
      secretEncrypted: null,
      recoveryCodeHashes: [],
      confirmedAt: null,
    };
    user.passwordResetTokenHash = null;
    user.emailVerificationTokenHash = null;

    await user.save();
  } else {
    // DevStore cleanup
    for (const s of devStore.userSessions.values()) {
      if (toId(s.userId) === userId) {
        s.revokedAt = new Date();
        devStore.userSessions.set(s.jti, s);
      }
    }

    for (const [key, m] of devStore.workspaceMembers.entries()) {
      if (toId(m.userId) === userId) {
        devStore.workspaceMembers.delete(key);
      }
    }

    for (const [key, pm] of devStore.projectMembers.entries()) {
      if (toId(pm.userId) === userId) {
        devStore.projectMembers.delete(key);
      }
    }

    user.email = scrubbedEmail;
    user.username = scrubbedUsername;
    user.name = 'Deleted User';
    user.headline = '';
    user.bio = '';
    user.avatarUrl = '';
    user.coverImageUrl = '';
    user.jobTitle = '';
    user.company = '';
    user.phone = '';
    user.website = '';
    user.location = '';
    user.skills = [];
    user.interests = [];
    user.passwordHash = null;
    user.googleId = null;
    user.status = 'deleted';
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.twoFactor = {
      enabled: false,
      secretEncrypted: null,
      recoveryCodeHashes: [],
      confirmedAt: null,
    };
    user.passwordResetTokenHash = null;
    user.emailVerificationTokenHash = null;

    devStore.users.set(userId, user);
  }

  // Record audit log (§58)
  await recordAuditEvent({
    userId,
    event: 'ACCOUNT_DELETED',
    actor: {
      userId,
      email: originalEmail,
      ip: actorContext?.ip,
      userAgent: actorContext?.userAgent,
    },
    status: 'success',
  });

  return {
    success: true,
    message: 'Your account and personal data have been permanently deleted.',
  };
}
