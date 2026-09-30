import mongoose from 'mongoose';
import {
  connectDB,
  Task,
  Project,
  Channel,
  User,
  WorkspaceMember,
  Milestone,
} from '@klyro/db';
import type {
  GlobalSearchResponse,
  GlobalSearchResultItem,
  GlobalSearchCategory,
} from '@klyro/types';
import { isMongoAvailable, devStore } from '../devStore';
import { canReadWorkspace } from '../security/authorization';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Static navigation + action entries. URLs target the Spaces shell
 * (`/spaces/**`); features not yet ported out of the legacy `/workspace` shell
 * fall back to `/workspace` rather than a deep link that silently no-ops.
 */
const STATIC_NAV_ITEMS: GlobalSearchResultItem[] = [
  { id: 'nav-dashboard', title: 'Home', subtitle: 'Overview & recent updates', url: '/spaces', category: 'navigation' },
  { id: 'nav-spaces', title: 'Spaces', subtitle: 'All your spaces', url: '/spaces', category: 'navigation' },
  { id: 'nav-projects', title: 'Projects', subtitle: 'Cross-space portfolio', url: '/projects', category: 'navigation' },
  { id: 'nav-people', title: 'People', subtitle: 'Everyone you work with', url: '/people', category: 'navigation' },
  { id: 'nav-settings', title: 'Settings', subtitle: 'Account, workspace and space settings', url: '/settings', category: 'navigation' },
  { id: 'nav-channels', title: 'Channels & Chat', subtitle: 'Real-time team communication', url: '/workspace', category: 'navigation' },
  { id: 'nav-roadmaps', title: 'Roadmaps', subtitle: 'Strategic timelines and milestones', url: '/workspace', category: 'navigation' },
  { id: 'nav-meetings', title: 'Meetings & Huddles', subtitle: 'Video calls and schedules', url: '/workspace', category: 'navigation' },
];

const STATIC_ACTIONS: GlobalSearchResultItem[] = [
  { id: 'action-new-task', title: 'Create new task', subtitle: 'Shortcut: C', url: '#action-new-task', category: 'action' },
  { id: 'action-new-project', title: 'Create new project', subtitle: 'Start a new project', url: '#action-new-project', category: 'action' },
  { id: 'action-new-channel', title: 'Create new channel', subtitle: 'Start a discussion channel', url: '#action-new-channel', category: 'action' },
  { id: 'action-open-ai', title: 'Ask Klyro AI', subtitle: 'Summarize, breakdown, or query project', url: '#action-open-ai', category: 'action' },
];

/**
 * Universal Global Search across Tasks, Projects, Channels, Roadmaps, People, and Commands.
 */
export async function globalSearch(
  userId: string,
  workspaceId: string,
  rawQuery: string,
  limit = 20
): Promise<GlobalSearchResponse> {
  const isAllowed = await canReadWorkspace(userId, workspaceId);
  if (!isAllowed) throw new Error('Forbidden: access to workspace denied.');

  const query = (rawQuery || '').trim();
  const qLower = query.toLowerCase();

  const results: Record<GlobalSearchCategory, GlobalSearchResultItem[]> = {
    action: [],
    navigation: [],
    task: [],
    project: [],
    channel: [],
    person: [],
    roadmap: [],
  };

  // If query is empty, return default actions and navigation
  if (!query) {
    results.action = STATIC_ACTIONS.slice(0, 4);
    results.navigation = STATIC_NAV_ITEMS.slice(0, 5);
    return {
      query,
      results,
      totalCount: results.action.length + results.navigation.length,
    };
  }

  // Filter static actions & navigation
  results.action = STATIC_ACTIONS.filter(
    (a) => a.title.toLowerCase().includes(qLower) || (a.subtitle && a.subtitle.toLowerCase().includes(qLower))
  );
  results.navigation = STATIC_NAV_ITEMS.filter(
    (n) => n.title.toLowerCase().includes(qLower) || (n.subtitle && n.subtitle.toLowerCase().includes(qLower))
  );

  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    // 1. Tasks: search by key or title or description
    const tasks = await Task.find({
      workspaceId: oid(workspaceId),
      $or: [{ key: regex }, { title: regex }, { description: regex }],
    })
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean();

    results.task = tasks.map((t) => ({
      id: toId(t._id),
      key: t.key,
      title: t.title,
      subtitle: `${t.key ? t.key + ' · ' : ''}${t.status || 'todo'} · ${t.priority || 'medium'}`,
      url: `/spaces/${toId(t.projectId)}/work-items/${toId(t._id)}`,
      category: 'task' as const,
      meta: { status: t.status, priority: t.priority },
    }));

    // 2. Projects: search by name, key, description
    const projects = await Project.find({
      workspaceId: oid(workspaceId),
      $or: [{ name: regex }, { key: regex }, { description: regex }],
    })
      .limit(6)
      .lean();

    results.project = projects.map((p) => ({
      id: toId(p._id),
      key: p.key,
      title: p.name,
      subtitle: p.key ? `Project ${p.key}` : p.description || 'Project',
      url: `/spaces/${toId(p._id)}`,
      category: 'project' as const,
    }));

    // 3. Channels: search by name, topic
    const channels = await Channel.find({
      workspaceId: oid(workspaceId),
      $or: [{ name: regex }, { topic: regex }],
    })
      .limit(6)
      .lean();

    results.channel = channels.map((c) => ({
      id: toId(c._id),
      title: `#${c.name}`,
      subtitle: c.topic || 'Channel',
      url: `/workspace`,
      category: 'channel' as const,
      meta: { isPrivate: c.isPrivate },
    }));

    // 4. People: search workspace members
    const members = await WorkspaceMember.find({ workspaceId: oid(workspaceId) })
      .populate('userId', 'name username avatarUrl jobTitle')
      .lean();

    const matchedUsers: any[] = [];
    for (const m of members) {
      const u: any = m.userId;
      if (!u) continue;
      if (u.name?.match(regex) || u.username?.match(regex) || u.jobTitle?.match(regex)) {
        matchedUsers.push(u);
      }
      if (matchedUsers.length >= 6) break;
    }

    results.person = matchedUsers.map((u) => ({
      id: toId(u._id),
      title: u.name || u.username,
      subtitle: `@${u.username}${u.jobTitle ? ' · ' + u.jobTitle : ''}`,
      url: `/u/${u.username}`,
      category: 'person' as const,
      meta: { avatarUrl: u.avatarUrl },
    }));

    // 5. Roadmaps / Milestones
    const milestones = await Milestone.find({
      workspaceId: oid(workspaceId),
      title: regex,
    })
      .limit(5)
      .lean();

    results.roadmap = milestones.map((m) => ({
      id: toId(m._id),
      title: m.title,
      subtitle: m.dueDate ? `Due ${new Date(m.dueDate).toLocaleDateString()}` : 'Milestone',
      url: `/workspace`,
      category: 'roadmap' as const,
    }));
  } else {
    // devStore fallback
    // Tasks
    for (const t of devStore.tasks.values()) {
      if (toId(t.workspaceId) !== workspaceId) continue;
      if (
        (t.key && t.key.toLowerCase().includes(qLower)) ||
        t.title.toLowerCase().includes(qLower) ||
        (t.description && t.description.toLowerCase().includes(qLower))
      ) {
        results.task.push({
          id: toId(t._id || t.id),
          key: t.key,
          title: t.title,
          subtitle: `${t.key ? t.key + ' · ' : ''}${t.status || 'todo'}`,
          url: `/spaces/${toId(t.projectId)}/work-items/${toId(t._id || t.id)}`,
          category: 'task',
        });
      }
      if (results.task.length >= 8) break;
    }

    // Projects
    for (const p of devStore.projects.values()) {
      if (toId(p.workspaceId) !== workspaceId) continue;
      if (p.name.toLowerCase().includes(qLower) || (p.key && p.key.toLowerCase().includes(qLower))) {
        results.project.push({
          id: toId(p._id || p.id),
          key: p.key,
          title: p.name,
          subtitle: p.key ? `Project ${p.key}` : 'Project',
          url: `/spaces/${toId(p._id || p.id)}`,
          category: 'project',
        });
      }
      if (results.project.length >= 6) break;
    }

    // Channels
    for (const c of devStore.channels.values()) {
      if (toId(c.workspaceId) !== workspaceId) continue;
      if (c.name.toLowerCase().includes(qLower) || (c.topic && c.topic.toLowerCase().includes(qLower))) {
        results.channel.push({
          id: toId(c._id || c.id),
          title: `#${c.name}`,
          subtitle: c.topic || 'Channel',
          url: `/workspace`,
          category: 'channel',
        });
      }
      if (results.channel.length >= 6) break;
    }

    // People
    for (const u of devStore.users.values()) {
      if (u.name?.toLowerCase().includes(qLower) || u.username?.toLowerCase().includes(qLower)) {
        results.person.push({
          id: toId(u._id || u.id),
          title: u.name || u.username,
          subtitle: `@${u.username}`,
          url: `/u/${u.username}`,
          category: 'person',
        });
      }
      if (results.person.length >= 6) break;
    }
  }

  const totalCount =
    results.action.length +
    results.navigation.length +
    results.task.length +
    results.project.length +
    results.channel.length +
    results.person.length +
    results.roadmap.length;

  return {
    query,
    results,
    totalCount,
  };
}
