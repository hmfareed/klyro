import mongoose from 'mongoose';
import { connectDB, Project, ProjectMember, Task, Roadmap, TeamMember, Comment, User, UserAchievement } from '@klyro/db';
import { ACHIEVEMENT_DEFINITIONS } from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { resolveUserId } from './followService';
import { notifyAchievement } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Live metric per achievement key (§§30-32). Every number derives from
 * real platform data — achievements are earned, never assigned.
 */
export async function computeAchievementProgress(userId: string, key: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const uid = oid(userId);
    switch (key) {
      case 'project-builder':
        return await Project.countDocuments({ ownerId: uid });
      case 'roadmap-creator':
        return await Roadmap.countDocuments({ ownerId: uid });
      case 'task-finisher':
        return await Task.countDocuments({ status: 'done', $or: [{ ownerId: uid }, { assigneeIds: uid }] });
      case 'team-player':
        return await TeamMember.countDocuments({ userId: uid });
      case 'launch-contributor': {
        const memberProjectIds = await ProjectMember.find({ userId: uid, status: 'active' }).select('projectId').lean();
        const ids = memberProjectIds.map((m) => m.projectId);
        return await Project.countDocuments({
          status: 'completed',
          $or: [{ ownerId: uid }, { _id: { $in: ids } }],
        });
      }
      case 'collaborator':
        return await Comment.countDocuments({ authorId: uid, deletedAt: null });
      default:
        throw new Error(`Unknown achievement: ${key}`);
    }
  }

  switch (key) {
    case 'project-builder': {
      let n = 0;
      for (const p of devStore.projects.values()) if (toId(p.ownerId) === userId) n++;
      return n;
    }
    case 'roadmap-creator': {
      let n = 0;
      for (const r of devStore.roadmaps.values()) if (toId(r.ownerId) === userId) n++;
      return n;
    }
    case 'task-finisher': {
      let n = 0;
      for (const t of devStore.tasks.values()) {
        if (t.status !== 'done') continue;
        if (toId(t.ownerId) === userId) { n++; continue; }
        if (Array.isArray(t.assigneeIds) && t.assigneeIds.map(toId).includes(userId)) n++;
      }
      return n;
    }
    case 'team-player': {
      let n = 0;
      for (const m of devStore.teamMembers.values()) if (toId(m.userId) === userId) n++;
      return n;
    }
    case 'launch-contributor': {
      const memberIds = new Set<string>();
      for (const m of devStore.projectMembers.values()) {
        if (toId(m.userId) === userId && (m.status || 'active') === 'active') memberIds.add(toId(m.projectId));
      }
      let n = 0;
      for (const p of devStore.projects.values()) {
        if (p.status !== 'completed') continue;
        if (toId(p.ownerId) === userId || memberIds.has(toId(p._id || p.id))) n++;
      }
      return n;
    }
    case 'collaborator': {
      // devStore comment creation is not persisted (pre-existing); count 0 honestly.
      return 0;
    }
    default:
      throw new Error(`Unknown achievement: ${key}`);
  }
}

async function readStored(userId: string): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await UserAchievement.find({ userId: oid(userId) }).lean();
    for (const r of rows) map.set((r as any).key, r);
    return map;
  }
  for (const r of devStore.userAchievements.values()) {
    if (toId(r.userId) === userId) map.set(r.key, r);
  }
  return map;
}

async function upsertStored(userId: string, key: string, patch: Record<string, any>) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await UserAchievement.updateOne({ userId: oid(userId), key }, { $set: patch }, { upsert: true });
    return;
  }
  const id = `${userId}:${key}`;
  const existing = devStore.userAchievements.get(id) || { _id: id, id, userId, key, progress: 0, completed: false, hidden: false };
  devStore.userAchievements.set(id, { ...existing, ...patch, updatedAt: new Date() });
}

/**
 * Profile achievements (§§31-33): recompute live, flip unlocks once with
 * earnedAt, and filter by visibility. Viewers only ever see completed,
 * non-hidden achievements (and nothing when the master switch is off).
 */
export async function getUserAchievements(targetUsernameOrId: string, viewerId: string) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  const isSelf = targetId === viewerId;

  const mongoOk = await isMongoAvailable();
  let target: any = null;
  if (mongoOk) {
    await connectDB();
    target = await User.findById(targetId).select('showAchievements').lean();
  } else {
    target = devStore.users.get(targetId) || null;
  }
  if (!target) throw new Error('User not found.');
  const showAchievements = (target as any).showAchievements !== false;
  if (!showAchievements && !isSelf) {
    return { data: [], newlyUnlocked: [], achievementsHidden: true as const };
  }
  if (!isSelf) {
    const { canViewerSeeSection } = await import('./profileService');
    if (!(await canViewerSeeSection(targetId, viewerId, 'achievements'))) {
      return { data: [], newlyUnlocked: [], achievementsHidden: true as const };
    }
  }

  const stored = await readStored(targetId);
  const newlyUnlocked: any[] = [];
  const all: any[] = [];

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const progress = await computeAchievementProgress(targetId, def.key);
    const prev = stored.get(def.key);
    const completed = progress >= def.target;
    let earnedAt = prev?.earnedAt || null;
    if (completed && !prev?.completed) {
      earnedAt = new Date();
      await notifyAchievement(targetId, def.key, def.name, def.description);
      if (isSelf) {
        newlyUnlocked.push({ ...def, progress, completed: true, earnedAt });
      }
    }
    if (!prev || prev.progress !== progress || Boolean(prev.completed) !== completed || (!prev.earnedAt && earnedAt)) {
      await upsertStored(targetId, def.key, { progress, completed, earnedAt });
    }
    all.push({
      ...def,
      progress,
      completed,
      earnedAt,
      hidden: Boolean(prev?.hidden),
    });
  }

  const data = isSelf ? all : all.filter((a) => a.completed && !a.hidden);
  return { data, newlyUnlocked, achievementsHidden: false as const, showAchievements };
}

/** Per-achievement visibility toggle (§33). Self only. */
export async function setAchievementHidden(userId: string, key: string, hidden: boolean) {
  const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.key === key);
  if (!def) throw new Error('Unknown achievement.');
  const stored = await readStored(userId);
  const prev = stored.get(key);
  await upsertStored(userId, key, {
    progress: prev?.progress ?? 0,
    completed: prev?.completed ?? false,
    earnedAt: prev?.earnedAt ?? null,
    hidden,
  });
  return { success: true, key, hidden };
}
