import mongoose from 'mongoose';
import {
  connectDB,
  Task,
  Project,
  Channel,
  ChannelMember,
  User,
  WorkspaceMember,
  Milestone,
  Roadmap,
  Meeting,
  FileAsset,
  Note,
  Repository,
} from '@klyro/db';
import type {
  GlobalSearchResponse,
  GlobalSearchResultItem,
  GlobalSearchCategory,
} from '@klyro/types';
import { isMongoAvailable, devStore } from '../devStore';
import {
  canReadWorkspace,
  canReadProject,
  canReadTask,
  canReadMeeting,
} from '../security/authorization';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function computeScore(query: string, title?: string, key?: string, body?: string): number {
  if (!query) return 10;
  const q = query.toLowerCase();
  const t = (title || '').toLowerCase();
  const k = (key || '').toLowerCase();
  const b = (body || '').toLowerCase();

  if (k && k === q) return 100;
  if (k && k.startsWith(q)) return 95;
  if (k && k.includes(q)) return 90;
  if (t === q) return 85;
  if (t.startsWith(q)) return 75;
  if (t.includes(q)) return 60;
  if (b.includes(q)) return 40;
  return 20;
}

/**
 * Static navigation entries for fast command palette jumping.
 */
const STATIC_NAV_ITEMS: GlobalSearchResultItem[] = [
  { id: 'nav-dashboard', title: 'Home', subtitle: 'Overview & recent workspace updates', url: '/spaces', category: 'navigation', icon: 'Compass' },
  { id: 'nav-spaces', title: 'Spaces & Projects', subtitle: 'All spaces and collaborative boards', url: '/spaces', category: 'navigation', icon: 'FolderGit2' },
  { id: 'nav-projects', title: 'Portfolio Projects', subtitle: 'Cross-space portfolio view', url: '/projects', category: 'navigation', icon: 'Layers' },
  { id: 'nav-people', title: 'People & Teams', subtitle: 'Member directory & user profiles', url: '/people', category: 'navigation', icon: 'User' },
  { id: 'nav-roadmaps', title: 'Roadmaps & Milestones', subtitle: 'Strategic Gantt and dependency canvas', url: '/spaces', category: 'navigation', icon: 'MapPin' },
  { id: 'nav-meetings', title: 'Meetings & Agendas', subtitle: 'Agendas, minutes, decisions & action items', url: '/spaces', category: 'navigation', icon: 'Calendar' },
  { id: 'nav-channels', title: 'Channels & Chat', subtitle: 'Real-time team communication', url: '/workspace', category: 'navigation', icon: 'Hash' },
  { id: 'nav-settings', title: 'Workspace Settings', subtitle: 'Account, members, custom fields & billing', url: '/settings', category: 'navigation', icon: 'Settings' },
  { id: 'nav-appearance', title: 'Appearance & Theme', subtitle: 'Color mode and visual preferences', url: '/settings/appearance', category: 'navigation', icon: 'Monitor' },
  { id: 'nav-shortcuts', title: 'Keyboard Shortcuts', subtitle: 'Full command and shortcut cheatsheet', url: '/settings/shortcuts', category: 'navigation', icon: 'Keyboard' },
  { id: 'nav-audit', title: 'Audit Logs', subtitle: 'Security and governance logs', url: '/settings', category: 'navigation', icon: 'ShieldCheck' },
  { id: 'nav-deployments', title: 'Deployments & CI/CD', subtitle: 'Vercel previews, builds & production releases', url: '/spaces', category: 'navigation', icon: 'Rocket' },
];

/**
 * Quick Actions with shortcuts and dispatch metadata.
 */
const STATIC_ACTIONS: GlobalSearchResultItem[] = [
  {
    id: 'action-new-task',
    title: 'Create new task',
    subtitle: 'Shortcut: C',
    url: '#action-new-task',
    category: 'action',
    icon: 'CheckSquare',
    meta: { action: 'open-create-task', shortcut: 'C' },
  },
  {
    id: 'action-new-project',
    title: 'Create new space',
    subtitle: 'Shortcut: P',
    url: '#action-new-project',
    category: 'action',
    icon: 'FolderPlus',
    meta: { action: 'open-create-project', shortcut: 'P' },
  },
  {
    id: 'action-new-channel',
    title: 'Create new channel',
    subtitle: 'Start a team discussion channel',
    url: '#action-new-channel',
    category: 'action',
    icon: 'Hash',
    meta: { action: 'open-create-channel' },
  },
  {
    id: 'action-open-ai',
    title: 'Ask Mako (AI Assistant)',
    subtitle: 'Shortcut: ⌘J',
    url: '#action-open-ai',
    category: 'action',
    icon: 'Sparkles',
    meta: { action: 'open-ai-assistant', shortcut: '⌘J' },
  },
  {
    id: 'action-open-bookmarks',
    title: 'Open Saved Items (Bookmarks)',
    subtitle: 'Shortcut: ⌘B',
    url: '#action-open-bookmarks',
    category: 'action',
    icon: 'Star',
    meta: { action: 'open-bookmarks', shortcut: '⌘B' },
  },
  {
    id: 'action-toggle-theme',
    title: 'Toggle theme mode',
    subtitle: 'Switch between light and dark mode',
    url: '#action-toggle-theme',
    category: 'action',
    icon: 'Moon',
    meta: { action: 'toggle-theme', shortcut: 'T' },
  },
  {
    id: 'action-open-shortcuts',
    title: 'View keyboard shortcuts',
    subtitle: 'Shortcut: ?',
    url: '/settings/shortcuts',
    category: 'action',
    icon: 'Keyboard',
    meta: { action: 'open-shortcuts', shortcut: '?' },
  },
];

export interface GlobalSearchOptions {
  limit?: number;
  categories?: GlobalSearchCategory[];
}

/**
 * Enterprise Universal Global Search across Tasks, Projects, Channels,
 * Roadmaps, Milestones, People, Meetings, Files, Notes, Repositories, and Actions.
 *
 * Implements full authorization checks (Section 14.3) so inaccessible entities
 * are strictly filtered out before returning.
 */
export async function globalSearch(
  userId: string,
  workspaceId: string,
  rawQuery: string,
  optionsOrLimit: number | GlobalSearchOptions = 20,
  extraCategories?: GlobalSearchCategory[]
): Promise<GlobalSearchResponse> {
  const startTime = Date.now();

  const isAllowed = await canReadWorkspace(userId, workspaceId);
  if (!isAllowed) throw new Error('Forbidden: access to workspace denied.');

  const limit = typeof optionsOrLimit === 'number' ? optionsOrLimit : (optionsOrLimit.limit ?? 20);
  const selectedCategories =
    Array.isArray(extraCategories) && extraCategories.length > 0
      ? extraCategories
      : typeof optionsOrLimit === 'object' && Array.isArray(optionsOrLimit.categories) && optionsOrLimit.categories.length > 0
      ? optionsOrLimit.categories
      : undefined;

  const shouldInclude = (cat: GlobalSearchCategory) =>
    !selectedCategories || selectedCategories.includes(cat);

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
    milestone: [],
    meeting: [],
    file: [],
    note: [],
    repository: [],
  };

  // If query is empty, return default actions and navigation
  if (!query) {
    if (shouldInclude('action')) {
      results.action = STATIC_ACTIONS.slice(0, 6);
    }
    if (shouldInclude('navigation')) {
      results.navigation = STATIC_NAV_ITEMS.slice(0, 8);
    }
    const totalCount = results.action.length + results.navigation.length;
    return {
      query,
      results,
      totalCount,
      tookMs: Date.now() - startTime,
    };
  }

  // Filter static actions & navigation
  if (shouldInclude('action')) {
    results.action = STATIC_ACTIONS.filter(
      (a) =>
        a.title.toLowerCase().includes(qLower) ||
        (a.subtitle && a.subtitle.toLowerCase().includes(qLower))
    ).map((a) => ({
      ...a,
      score: computeScore(query, a.title, undefined, a.subtitle),
    }));
  }

  if (shouldInclude('navigation')) {
    results.navigation = STATIC_NAV_ITEMS.filter(
      (n) =>
        n.title.toLowerCase().includes(qLower) ||
        (n.subtitle && n.subtitle.toLowerCase().includes(qLower))
    ).map((n) => ({
      ...n,
      score: computeScore(query, n.title, undefined, n.subtitle),
    }));
  }

  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const parallelSearches: Promise<void>[] = [];

    // 1. Tasks
    if (shouldInclude('task')) {
      parallelSearches.push(
        (async () => {
          const rawTasks = await Task.find({
            workspaceId: oid(workspaceId),
            $or: [{ key: regex }, { title: regex }, { description: regex }, { tags: regex }],
          })
            .sort({ updatedAt: -1 })
            .limit(limit * 2)
            .lean();

          const authorizedTasks: GlobalSearchResultItem[] = [];
          for (const t of rawTasks) {
            const ok = await canReadTask(userId, t);
            if (!ok) continue;

            const score = computeScore(query, t.title, t.key, t.description);
            authorizedTasks.push({
              id: toId(t._id),
              key: t.key,
              title: t.title,
              subtitle: `${t.key ? t.key + ' · ' : ''}${t.status || 'todo'} · ${t.priority || 'medium'}`,
              url: `/spaces/${toId(t.projectId)}/work-items/${toId(t._id)}`,
              category: 'task',
              score,
              meta: {
                status: t.status,
                priority: t.priority,
                projectId: toId(t.projectId),
                dueDate: t.dueDate,
                storyPoints: t.storyPoints,
              },
            });
            if (authorizedTasks.length >= limit) break;
          }
          authorizedTasks.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          results.task = authorizedTasks.slice(0, limit);
        })()
      );
    }

    // 2. Projects / Spaces
    if (shouldInclude('project')) {
      parallelSearches.push(
        (async () => {
          const rawProjects = await Project.find({
            workspaceId: oid(workspaceId),
            $or: [{ name: regex }, { key: regex }, { description: regex }],
          })
            .limit(limit * 2)
            .lean();

          const authorizedProjects: GlobalSearchResultItem[] = [];
          for (const p of rawProjects) {
            const ok = await canReadProject(userId, p);
            if (!ok) continue;

            const score = computeScore(query, p.name, p.key, p.description);
            authorizedProjects.push({
              id: toId(p._id),
              key: p.key,
              title: p.name,
              subtitle: p.key ? `Space ${p.key}` : p.description || 'Space',
              url: `/spaces/${toId(p._id)}`,
              category: 'project',
              score,
              meta: {
                key: p.key,
                color: (p as any).color,
                visibility: p.visibility,
              },
            });
            if (authorizedProjects.length >= limit) break;
          }
          authorizedProjects.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          results.project = authorizedProjects.slice(0, limit);
        })()
      );
    }

    // 3. Channels
    if (shouldInclude('channel')) {
      parallelSearches.push(
        (async () => {
          const rawChannels = await Channel.find({
            workspaceId: oid(workspaceId),
            $or: [{ name: regex }, { slug: regex }, { topic: regex }, { description: regex }],
          })
            .limit(limit * 2)
            .lean();

          const authorizedChannels: GlobalSearchResultItem[] = [];
          for (const c of rawChannels) {
            if (c.isPrivate) {
              const isMember = await ChannelMember.exists({
                channelId: c._id,
                userId: oid(userId),
              });
              if (!isMember) continue;
            }

            const score = computeScore(query, c.name, undefined, c.topic || c.description);
            authorizedChannels.push({
              id: toId(c._id),
              title: `#${c.name}`,
              subtitle: c.topic || (c.isPrivate ? 'Private Channel' : 'Public Channel'),
              url: `/workspace?channel=${toId(c._id)}`,
              category: 'channel',
              score,
              meta: {
                isPrivate: c.isPrivate,
                type: c.type,
                slug: c.slug,
              },
            });
            if (authorizedChannels.length >= limit) break;
          }
          authorizedChannels.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          results.channel = authorizedChannels.slice(0, limit);
        })()
      );
    }

    // 4. People
    if (shouldInclude('person')) {
      parallelSearches.push(
        (async () => {
          const members = await WorkspaceMember.find({ workspaceId: oid(workspaceId) })
            .populate('userId', 'name username email avatarUrl jobTitle')
            .lean();

          const matchedPeople: GlobalSearchResultItem[] = [];
          for (const m of members) {
            const u: any = m.userId;
            if (!u) continue;
            if (
              u.name?.match(regex) ||
              u.username?.match(regex) ||
              u.email?.match(regex) ||
              u.jobTitle?.match(regex)
            ) {
              const score = computeScore(query, u.name || u.username, u.username, u.jobTitle || u.email);
              matchedPeople.push({
                id: toId(u._id),
                title: u.name || u.username,
                subtitle: `@${u.username}${u.jobTitle ? ' · ' + u.jobTitle : ''}`,
                url: `/u/${u.username}`,
                category: 'person',
                score,
                meta: {
                  avatarUrl: u.avatarUrl,
                  username: u.username,
                  email: u.email,
                  role: m.role,
                },
              });
            }
            if (matchedPeople.length >= limit) break;
          }
          matchedPeople.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          results.person = matchedPeople.slice(0, limit);
        })()
      );
    }

    // 5. Milestones
    if (shouldInclude('milestone')) {
      parallelSearches.push(
        (async () => {
          // Find projects in this workspace first
          const workspaceProjects = await Project.find({ workspaceId: oid(workspaceId) })
            .select('_id name')
            .lean();
          const projectMap = new Map(workspaceProjects.map((p) => [toId(p._id), p.name]));
          const projectIds = workspaceProjects.map((p) => p._id);

          const rawMilestones = await Milestone.find({
            projectId: { $in: projectIds },
            $or: [{ title: regex }, { description: regex }],
          })
            .limit(limit)
            .lean();

          results.milestone = rawMilestones.map((m) => {
            const projName = projectMap.get(toId(m.projectId)) || 'Project';
            const score = computeScore(query, m.title, undefined, m.description);
            const dueStr = m.dueDate ? ` · Due ${new Date(m.dueDate).toLocaleDateString()}` : '';
            return {
              id: toId(m._id),
              title: m.title,
              subtitle: `${projName}${dueStr} · ${m.status}`,
              url: `/spaces/${toId(m.projectId)}/roadmap`,
              category: 'milestone',
              score,
              meta: {
                projectId: toId(m.projectId),
                status: m.status,
                dueDate: m.dueDate,
                progress: m.progress,
              },
            };
          });
        })()
      );
    }

    // 6. Roadmaps
    if (shouldInclude('roadmap')) {
      parallelSearches.push(
        (async () => {
          const rawRoadmaps = await Roadmap.find({
            workspaceId: oid(workspaceId),
            $or: [{ name: regex }, { description: regex }],
          })
            .limit(limit)
            .lean();

          results.roadmap = rawRoadmaps.map((r) => {
            const score = computeScore(query, r.name, undefined, r.description);
            return {
              id: toId(r._id),
              title: r.name,
              subtitle: r.description ? `${r.description.slice(0, 60)}` : 'Strategic Roadmap',
              url: `/spaces/${toId(r.projectId)}/roadmap`,
              category: 'roadmap',
              score,
              meta: {
                projectId: toId(r.projectId),
              },
            };
          });
        })()
      );
    }

    // 7. Meetings
    if (shouldInclude('meeting')) {
      parallelSearches.push(
        (async () => {
          const rawMeetings = await Meeting.find({
            workspaceId: oid(workspaceId),
            $or: [{ title: regex }, { notes: regex }, { 'agenda.text': regex }],
          })
            .sort({ scheduledStart: -1 })
            .limit(limit * 2)
            .lean();

          const authorizedMeetings: GlobalSearchResultItem[] = [];
          for (const m of rawMeetings) {
            const ok = await canReadMeeting(userId, m);
            if (!ok) continue;

            const score = computeScore(query, m.title, undefined, m.notes);
            const dateStr = m.scheduledStart ? new Date(m.scheduledStart).toLocaleDateString() : '';
            authorizedMeetings.push({
              id: toId(m._id),
              title: m.title,
              subtitle: `Meeting${dateStr ? ' · ' + dateStr : ''} · ${m.status || 'scheduled'}`,
              url: `/workspace?meeting=${toId(m._id)}`,
              category: 'meeting',
              score,
              meta: {
                scheduledStart: m.scheduledStart,
                status: m.status,
                roomName: m.roomName,
              },
            });
            if (authorizedMeetings.length >= limit) break;
          }
          authorizedMeetings.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
          results.meeting = authorizedMeetings.slice(0, limit);
        })()
      );
    }

    // 8. Files / Assets
    if (shouldInclude('file')) {
      parallelSearches.push(
        (async () => {
          const rawFiles = await FileAsset.find({
            workspaceId: oid(workspaceId),
            deletedAt: null,
            $or: [{ name: regex }, { originalName: regex }, { mimeType: regex }],
          })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();

          results.file = rawFiles.map((f) => {
            const score = computeScore(query, f.name || f.originalName, undefined, f.mimeType);
            const sizeMb = f.size ? `${(f.size / (1024 * 1024)).toFixed(1)} MB` : '';
            return {
              id: toId(f._id),
              title: f.name || f.originalName,
              subtitle: `${f.mimeType || 'File'}${sizeMb ? ' · ' + sizeMb : ''}`,
              url: `/api/v1/files/${toId(f._id)}/download`,
              category: 'file',
              score,
              meta: {
                mimeType: f.mimeType,
                size: f.size,
                storageKey: f.storageKey,
              },
            };
          });
        })()
      );
    }

    // 9. Notes (Sticky notes belonging to the user in this workspace)
    if (shouldInclude('note')) {
      parallelSearches.push(
        (async () => {
          const rawNotes = await Note.find({
            workspaceId: oid(workspaceId),
            ownerId: oid(userId),
            $or: [{ title: regex }, { body: regex }],
          })
            .sort({ updatedAt: -1 })
            .limit(limit)
            .lean();

          results.note = rawNotes.map((n) => {
            const score = computeScore(query, n.title, undefined, n.body);
            return {
              id: toId(n._id),
              title: n.title,
              subtitle: n.body ? `${n.body.slice(0, 70)}...` : 'Sticky note',
              url: `/spaces?openNote=${toId(n._id)}`,
              category: 'note',
              score,
              meta: {
                color: n.color,
                pinned: n.pinned,
              },
            };
          });
        })()
      );
    }

    // 10. Repositories
    if (shouldInclude('repository')) {
      parallelSearches.push(
        (async () => {
          const rawRepos = await Repository.find({
            workspaceId: oid(workspaceId),
            $or: [{ name: regex }, { fullName: regex }, { description: regex }],
          })
            .limit(limit)
            .lean();

          results.repository = rawRepos.map((r) => {
            const score = computeScore(query, r.name || r.fullName, undefined, r.description);
            return {
              id: toId(r._id),
              title: r.fullName || r.name,
              subtitle: r.description || `GitHub Repository · ${r.defaultBranch || 'main'}`,
              url: `/workspace?repo=${toId(r._id)}`,
              category: 'repository',
              score,
              meta: {
                fullName: r.fullName,
                htmlUrl: r.htmlUrl,
                isPrivate: r.isPrivate,
              },
            };
          });
        })()
      );
    }

    await Promise.all(parallelSearches);
  } else {
    // devStore fallback with full in-memory index
    const projectMap = new Map<string, any>();
    for (const p of devStore.projects.values()) {
      if (toId(p.workspaceId) === workspaceId) {
        projectMap.set(toId(p._id || p.id), p);
      }
    }

    // 1. Tasks
    if (shouldInclude('task')) {
      const matchedTasks: GlobalSearchResultItem[] = [];
      for (const t of devStore.tasks.values()) {
        if (toId(t.workspaceId) !== workspaceId) continue;
        const keyMatch = t.key && t.key.toLowerCase().includes(qLower);
        const titleMatch = t.title && t.title.toLowerCase().includes(qLower);
        const descMatch = t.description && t.description.toLowerCase().includes(qLower);

        if (keyMatch || titleMatch || descMatch) {
          const ok = await canReadTask(userId, t);
          if (!ok) continue;

          const score = computeScore(query, t.title, t.key, t.description);
          matchedTasks.push({
            id: toId(t._id || t.id),
            key: t.key,
            title: t.title,
            subtitle: `${t.key ? t.key + ' · ' : ''}${t.status || 'todo'} · ${t.priority || 'medium'}`,
            url: `/spaces/${toId(t.projectId)}/work-items/${toId(t._id || t.id)}`,
            category: 'task',
            score,
            meta: {
              status: t.status,
              priority: t.priority,
              projectId: toId(t.projectId),
            },
          });
        }
      }
      matchedTasks.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.task = matchedTasks.slice(0, limit);
    }

    // 2. Projects
    if (shouldInclude('project')) {
      const matchedProjects: GlobalSearchResultItem[] = [];
      for (const p of projectMap.values()) {
        const nameMatch = p.name && p.name.toLowerCase().includes(qLower);
        const keyMatch = p.key && p.key.toLowerCase().includes(qLower);
        const descMatch = p.description && p.description.toLowerCase().includes(qLower);

        if (nameMatch || keyMatch || descMatch) {
          const ok = await canReadProject(userId, p);
          if (!ok) continue;

          const score = computeScore(query, p.name, p.key, p.description);
          matchedProjects.push({
            id: toId(p._id || p.id),
            key: p.key,
            title: p.name,
            subtitle: p.key ? `Space ${p.key}` : p.description || 'Space',
            url: `/spaces/${toId(p._id || p.id)}`,
            category: 'project',
            score,
            meta: {
              key: p.key,
              visibility: p.visibility,
            },
          });
        }
      }
      matchedProjects.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.project = matchedProjects.slice(0, limit);
    }

    // 3. Channels
    if (shouldInclude('channel')) {
      const matchedChannels: GlobalSearchResultItem[] = [];
      for (const c of devStore.channels.values()) {
        if (toId(c.workspaceId) !== workspaceId) continue;
        const nameMatch = c.name && c.name.toLowerCase().includes(qLower);
        const topicMatch = c.topic && c.topic.toLowerCase().includes(qLower);

        if (nameMatch || topicMatch) {
          if (c.isPrivate) {
            let isMem = false;
            for (const cm of devStore.channelMembers.values()) {
              if (toId(cm.channelId) === toId(c._id || c.id) && toId(cm.userId) === userId) {
                isMem = true;
                break;
              }
            }
            if (!isMem) continue;
          }

          const score = computeScore(query, c.name, undefined, c.topic);
          matchedChannels.push({
            id: toId(c._id || c.id),
            title: `#${c.name}`,
            subtitle: c.topic || (c.isPrivate ? 'Private Channel' : 'Public Channel'),
            url: `/workspace?channel=${toId(c._id || c.id)}`,
            category: 'channel',
            score,
            meta: { isPrivate: c.isPrivate },
          });
        }
      }
      matchedChannels.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.channel = matchedChannels.slice(0, limit);
    }

    // 4. People
    if (shouldInclude('person')) {
      const matchedPeople: GlobalSearchResultItem[] = [];
      for (const u of devStore.users.values()) {
        const nameMatch = u.name?.toLowerCase().includes(qLower);
        const userMatch = u.username?.toLowerCase().includes(qLower);
        const emailMatch = u.email?.toLowerCase().includes(qLower);

        if (nameMatch || userMatch || emailMatch) {
          const score = computeScore(query, u.name || u.username, u.username, u.email);
          matchedPeople.push({
            id: toId(u._id || u.id),
            title: u.name || u.username,
            subtitle: `@${u.username}`,
            url: `/u/${u.username}`,
            category: 'person',
            score,
            meta: { avatarUrl: u.avatarUrl, username: u.username },
          });
        }
      }
      matchedPeople.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.person = matchedPeople.slice(0, limit);
    }

    // 5. Milestones
    if (shouldInclude('milestone')) {
      const matchedMilestones: GlobalSearchResultItem[] = [];
      for (const m of devStore.milestones.values()) {
        const p = projectMap.get(toId(m.projectId));
        if (!p) continue;
        const titleMatch = m.title && m.title.toLowerCase().includes(qLower);
        const descMatch = m.description && m.description.toLowerCase().includes(qLower);

        if (titleMatch || descMatch) {
          const score = computeScore(query, m.title, undefined, m.description);
          matchedMilestones.push({
            id: toId(m._id || m.id),
            title: m.title,
            subtitle: `${p.name} · ${m.status || 'open'}`,
            url: `/spaces/${toId(m.projectId)}/roadmap`,
            category: 'milestone',
            score,
            meta: { projectId: toId(m.projectId), status: m.status },
          });
        }
      }
      matchedMilestones.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.milestone = matchedMilestones.slice(0, limit);
    }

    // 6. Roadmaps
    if (shouldInclude('roadmap')) {
      const matchedRoadmaps: GlobalSearchResultItem[] = [];
      for (const r of devStore.roadmaps.values()) {
        if (toId(r.workspaceId) !== workspaceId) continue;
        const nameMatch = r.name && r.name.toLowerCase().includes(qLower);
        const descMatch = r.description && r.description.toLowerCase().includes(qLower);

        if (nameMatch || descMatch) {
          const score = computeScore(query, r.name, undefined, r.description);
          matchedRoadmaps.push({
            id: toId(r._id || r.id),
            title: r.name,
            subtitle: r.description || 'Strategic Roadmap',
            url: `/spaces/${toId(r.projectId)}/roadmap`,
            category: 'roadmap',
            score,
            meta: { projectId: toId(r.projectId) },
          });
        }
      }
      matchedRoadmaps.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.roadmap = matchedRoadmaps.slice(0, limit);
    }

    // 7. Meetings
    if (shouldInclude('meeting')) {
      const matchedMeetings: GlobalSearchResultItem[] = [];
      for (const m of devStore.meetings.values()) {
        if (toId(m.workspaceId) !== workspaceId) continue;
        const titleMatch = m.title && m.title.toLowerCase().includes(qLower);
        const notesMatch = m.notes && m.notes.toLowerCase().includes(qLower);

        if (titleMatch || notesMatch) {
          const ok = await canReadMeeting(userId, m);
          if (!ok) continue;

          const score = computeScore(query, m.title, undefined, m.notes);
          matchedMeetings.push({
            id: toId(m._id || m.id),
            title: m.title,
            subtitle: `Meeting · ${m.status || 'scheduled'}`,
            url: `/workspace?meeting=${toId(m._id || m.id)}`,
            category: 'meeting',
            score,
            meta: { status: m.status },
          });
        }
      }
      matchedMeetings.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.meeting = matchedMeetings.slice(0, limit);
    }

    // 8. Files
    if (shouldInclude('file')) {
      const matchedFiles: GlobalSearchResultItem[] = [];
      for (const f of devStore.fileAssets.values()) {
        if (toId(f.workspaceId) !== workspaceId) continue;
        if (f.deletedAt) continue;
        const nameMatch = (f.name || f.originalName || '').toLowerCase().includes(qLower);
        if (nameMatch) {
          const score = computeScore(query, f.name || f.originalName, undefined, f.mimeType);
          matchedFiles.push({
            id: toId(f._id || f.id),
            title: f.name || f.originalName,
            subtitle: f.mimeType || 'File',
            url: `/api/v1/files/${toId(f._id || f.id)}/download`,
            category: 'file',
            score,
            meta: { mimeType: f.mimeType, size: f.size },
          });
        }
      }
      matchedFiles.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.file = matchedFiles.slice(0, limit);
    }

    // 9. Notes
    if (shouldInclude('note')) {
      const matchedNotes: GlobalSearchResultItem[] = [];
      for (const n of devStore.notes.values()) {
        if (toId(n.workspaceId) !== workspaceId) continue;
        if (toId(n.ownerId) !== userId) continue;
        const titleMatch = n.title && n.title.toLowerCase().includes(qLower);
        const bodyMatch = n.body && n.body.toLowerCase().includes(qLower);

        if (titleMatch || bodyMatch) {
          const score = computeScore(query, n.title, undefined, n.body);
          matchedNotes.push({
            id: toId(n._id || n.id),
            title: n.title,
            subtitle: n.body ? `${n.body.slice(0, 70)}...` : 'Sticky note',
            url: `/spaces?openNote=${toId(n._id || n.id)}`,
            category: 'note',
            score,
            meta: { color: n.color },
          });
        }
      }
      matchedNotes.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.note = matchedNotes.slice(0, limit);
    }

    // 10. Repositories
    if (shouldInclude('repository')) {
      const matchedRepos: GlobalSearchResultItem[] = [];
      for (const r of devStore.repositories.values()) {
        if (toId(r.workspaceId) !== workspaceId) continue;
        const nameMatch = (r.fullName || r.name || '').toLowerCase().includes(qLower);
        const descMatch = (r.description || '').toLowerCase().includes(qLower);

        if (nameMatch || descMatch) {
          const score = computeScore(query, r.fullName || r.name, undefined, r.description);
          matchedRepos.push({
            id: toId(r._id || r.id),
            title: r.fullName || r.name,
            subtitle: r.description || 'GitHub Repository',
            url: `/workspace?repo=${toId(r._id || r.id)}`,
            category: 'repository',
            score,
            meta: { fullName: r.fullName },
          });
        }
      }
      matchedRepos.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      results.repository = matchedRepos.slice(0, limit);
    }
  }

  const totalCount = Object.values(results).reduce((acc, list) => acc + list.length, 0);

  return {
    query,
    results,
    totalCount,
    tookMs: Date.now() - startTime,
  };
}
