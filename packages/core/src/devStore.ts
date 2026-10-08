import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB } from '@klyro/db';

export interface DevStore {
  users: Map<string, any>;
  onboardingProgress: Map<string, any>;
  userFollows: Map<string, any>;
  socialLinks: Map<string, any>;
  teams: Map<string, any>;
  teamMembers: Map<string, any>;
  teamInvitations: Map<string, any>;
  teamJoinLinks: Map<string, any>;
  projectTeams: Map<string, any>;
  organizations: Map<string, any>;
  organizationMembers: Map<string, any>;
  ssoConfigs: Map<string, any>;
  userAchievements: Map<string, any>;
  userSkills: Map<string, any>;
  conversations: Map<string, any>;
  conversationMembers: Map<string, any>;
  channels: Map<string, any>;
  channelMembers: Map<string, any>;
  messages: Map<string, any>;
  messageRequests: Map<string, any>;
  usernameHistory: Map<string, any>;
  hiddenProfileProjects: Map<string, any>;
  userSessions: Map<string, any>;
  userBlocks: Map<string, any>;
  userReports: Map<string, any>;
  notifications: Map<string, any>;
  workspaces: Map<string, any>;
  workspaceMembers: Map<string, any>;
  projects: Map<string, any>;
  projectMembers: Map<string, any>;
  tasks: Map<string, any>;
  taskAccesses: Map<string, any>;
  taskShareLinks: Map<string, any>;
  invitations: Map<string, any>;
  milestones: Map<string, any>;
  labels: Map<string, any>;
  roadmaps: Map<string, any>;
  roadmapItems: Map<string, any>;
  roadmapConnections: Map<string, any>;
  roadmapSnapshots: Map<string, any>;
  roadmapExportJobs: Map<string, any>;
  meetings: Map<string, any>;
  notes: Map<string, any>;
  goals: Map<string, any>;
  sprints: Map<string, any>;
  webhooks: Map<string, any>;
  webhookDeliveries: Map<string, any>;
  repositories: Map<string, any>;
  auditLogs: Map<string, any>;
  automationRules: Map<string, any>;
  automationExecutions: Map<string, any>;
  activityEvents: any[];
  taskHistory: any[];
  taskWatchers: Map<string, any>;
  workLogs: Map<string, any>;
  comments: Map<string, any>;
  customFieldDefinitions: Map<string, any>;
  fileAssets: Map<string, any>;
  attachments: Map<string, any>;
  bookmarks: Map<string, any>;
  deployments: Map<string, any>;
  figmaFiles: Map<string, any>;
  slackIntegrations: Map<string, any>;
}

const g = globalThis as unknown as {
  __klyro_dev_store?: DevStore;
  __klyro_mongo_status?: boolean;
  __klyro_save_timer?: any;
};

export function getLocalStorePath(): string {
  let curr = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (
      fs.existsSync(path.join(curr, 'pnpm-workspace.yaml')) ||
      fs.existsSync(path.join(curr, 'turbo.json'))
    ) {
      return path.join(curr, '.klyro-local-store.json');
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.join(process.cwd(), '.klyro-local-store.json');
}

function purgeSeededDemoData(store: DevStore) {
  // Purge legacy seeded dummy workspaces & projects while preserving user accounts
  store.workspaces.delete('ws-default-klyro');
  store.projects.delete('proj-klyro-platform');
  store.projects.delete('proj-mobile-app');
  store.projects.delete('proj-design-system');
  store.projects.delete('proj-backend-api');
  store.projects.delete('proj-ai-assistant');
  store.projects.delete('proj-marketing-site');

  // Purge any tasks belonging to purged projects or exact seeded dummy IDs
  const DUMMY_TASK_IDS = new Set(['task-1', 'task-2', 'task-3', 'task-4', 'task-5', 'task-6']);
  for (const [id, t] of store.tasks.entries()) {
    if (
      t.projectId === 'proj-klyro-platform' ||
      t.workspaceId === 'ws-default-klyro' ||
      DUMMY_TASK_IDS.has(id)
    ) {
      store.tasks.delete(id);
    }
  }

  // Purge dummy members
  for (const [id, m] of store.workspaceMembers.entries()) {
    if (m.workspaceId === 'ws-default-klyro' || m.userId === 'user-default-lead') {
      store.workspaceMembers.delete(id);
    }
  }

  for (const [id, p] of store.projectMembers.entries()) {
    if (p.userId === 'user-default-lead') {
      store.projectMembers.delete(id);
    }
  }

  // Deduplicate any duplicate DM channels
  const seenDms = new Set<string>();
  for (const [id, ch] of Array.from(store.channels.entries())) {
    if (ch.type === 'dm') {
      const key = `${ch.workspaceId}:${(ch.name || ch.slug || '').toLowerCase()}`;
      if (seenDms.has(key)) {
        store.channels.delete(id);
        for (const [memKey, m] of Array.from(store.channelMembers.entries())) {
          if (m.channelId === id) {
            store.channelMembers.delete(memKey);
          }
        }
      } else {
        seenDms.add(key);
      }
    }
  }
}

let isLoadingFromDisk = false;
let lastLoadedMtime = 0;

export function syncDevStoreFromDisk(force = false) {
  if (process.env.NODE_ENV === 'test') return;
  try {
    const filePath = getLocalStorePath();
    if (!fs.existsSync(filePath)) return;
    const stat = fs.statSync(filePath);
    if (!force && stat.mtimeMs <= lastLoadedMtime) return;
    lastLoadedMtime = stat.mtimeMs;
    if (g.__klyro_dev_store) {
      loadDevStoreFromDisk(g.__klyro_dev_store);
    }
  } catch {
    // Ignore sync errors
  }
}

function loadDevStoreFromDisk(store: DevStore) {
  if (process.env.NODE_ENV === 'test') return;
  isLoadingFromDisk = true;
  try {
    const filePath = getLocalStorePath();
    if (!fs.existsSync(filePath)) return;
    const stat = fs.statSync(filePath);
    lastLoadedMtime = stat.mtimeMs;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed.users)) {
      store.users.clear();
      for (const [k, v] of parsed.users) store.users.set(k, v);
    }
    if (Array.isArray((parsed as any).onboardingProgress)) {
      store.onboardingProgress.clear();
      for (const [k, v] of (parsed as any).onboardingProgress) store.onboardingProgress.set(k, v);
    }
    if (Array.isArray((parsed as any).userFollows)) {
      store.userFollows.clear();
      for (const [k, v] of (parsed as any).userFollows) store.userFollows.set(k, v);
    }
    if (Array.isArray((parsed as any).socialLinks)) {
      store.socialLinks.clear();
      for (const [k, v] of (parsed as any).socialLinks) store.socialLinks.set(k, v);
    }
    if (Array.isArray((parsed as any).teams)) {
      store.teams.clear();
      for (const [k, v] of (parsed as any).teams) store.teams.set(k, v);
    }
    if (Array.isArray((parsed as any).teamMembers)) {
      store.teamMembers.clear();
      for (const [k, v] of (parsed as any).teamMembers) store.teamMembers.set(k, v);
    }
    if (Array.isArray((parsed as any).teamInvitations)) {
      store.teamInvitations.clear();
      for (const [k, v] of (parsed as any).teamInvitations) store.teamInvitations.set(k, v);
    }
    if (Array.isArray((parsed as any).projectTeams)) {
      store.projectTeams.clear();
      for (const [k, v] of (parsed as any).projectTeams) store.projectTeams.set(k, v);
    }
    if (Array.isArray((parsed as any).teamJoinLinks)) {
      store.teamJoinLinks.clear();
      for (const [k, v] of (parsed as any).teamJoinLinks) store.teamJoinLinks.set(k, v);
    }
    if (Array.isArray((parsed as any).organizations)) {
      for (const [k, v] of (parsed as any).organizations) store.organizations.set(k, v);
    }
    if (Array.isArray((parsed as any).organizationMembers)) {
      for (const [k, v] of (parsed as any).organizationMembers) store.organizationMembers.set(k, v);
    }
    if (Array.isArray((parsed as any).ssoConfigs)) {
      for (const [k, v] of (parsed as any).ssoConfigs) store.ssoConfigs.set(k, v);
    }
    if (Array.isArray((parsed as any).userAchievements)) {
      for (const [k, v] of (parsed as any).userAchievements) store.userAchievements.set(k, v);
    }
    if (Array.isArray((parsed as any).userSkills)) {
      for (const [k, v] of (parsed as any).userSkills) store.userSkills.set(k, v);
    }
    if (Array.isArray((parsed as any).conversations)) {
      for (const [k, v] of (parsed as any).conversations) store.conversations.set(k, v);
    }
    if (Array.isArray((parsed as any).conversationMembers)) {
      for (const [k, v] of (parsed as any).conversationMembers) store.conversationMembers.set(k, v);
    }
    if (Array.isArray((parsed as any).channels)) {
      for (const [k, v] of (parsed as any).channels) store.channels.set(k, v);
    }
    if (Array.isArray((parsed as any).channelMembers)) {
      for (const [k, v] of (parsed as any).channelMembers) store.channelMembers.set(k, v);
    }
    if (Array.isArray((parsed as any).messages)) {
      for (const [k, v] of (parsed as any).messages) store.messages.set(k, v);
    }
    if (Array.isArray((parsed as any).messageRequests)) {
      for (const [k, v] of (parsed as any).messageRequests) store.messageRequests.set(k, v);
    }
    if (Array.isArray((parsed as any).usernameHistory)) {
      for (const [k, v] of (parsed as any).usernameHistory) store.usernameHistory.set(k, v);
    }
    if (Array.isArray((parsed as any).hiddenProfileProjects)) {
      for (const [k, v] of (parsed as any).hiddenProfileProjects) store.hiddenProfileProjects.set(k, v);
    }
    if (Array.isArray((parsed as any).userSessions)) {
      for (const [k, v] of (parsed as any).userSessions) store.userSessions.set(k, v);
    }
    if (Array.isArray((parsed as any).userBlocks)) {
      for (const [k, v] of (parsed as any).userBlocks) store.userBlocks.set(k, v);
    }
    if (Array.isArray((parsed as any).userReports)) {
      for (const [k, v] of (parsed as any).userReports) store.userReports.set(k, v);
    }
    if (Array.isArray((parsed as any).notifications)) {
      for (const [k, v] of (parsed as any).notifications) store.notifications.set(k, v);
    }
    if (Array.isArray(parsed.workspaces)) {
      for (const [k, v] of parsed.workspaces) store.workspaces.set(k, v);
    }
    if (Array.isArray(parsed.workspaceMembers)) {
      for (const [k, v] of parsed.workspaceMembers) store.workspaceMembers.set(k, v);
    }
    if (Array.isArray(parsed.projects)) {
      for (const [k, v] of parsed.projects) store.projects.set(k, v);
    }
    if (Array.isArray(parsed.projectMembers)) {
      for (const [k, v] of parsed.projectMembers) store.projectMembers.set(k, v);
    }
    if (Array.isArray(parsed.tasks)) {
      for (const [k, v] of parsed.tasks) store.tasks.set(k, v);
    }
    if (Array.isArray((parsed as any).taskAccesses)) {
      for (const [k, v] of (parsed as any).taskAccesses) store.taskAccesses.set(k, v);
    }
    if (Array.isArray((parsed as any).taskShareLinks)) {
      for (const [k, v] of (parsed as any).taskShareLinks) store.taskShareLinks.set(k, v);
    }
    if (Array.isArray((parsed as any).invitations)) {
      for (const [k, v] of (parsed as any).invitations) store.invitations.set(k, v);
    }
    if (Array.isArray(parsed.milestones)) {
      for (const [k, v] of parsed.milestones) store.milestones.set(k, v);
    }
    if (Array.isArray(parsed.labels)) {
      for (const [k, v] of parsed.labels) store.labels.set(k, v);
    }
    if (Array.isArray(parsed.roadmaps)) {
      for (const [k, v] of parsed.roadmaps) store.roadmaps.set(k, v);
    }
    if (Array.isArray(parsed.roadmapItems)) {
      for (const [k, v] of parsed.roadmapItems) store.roadmapItems.set(k, v);
    }
    if (Array.isArray(parsed.roadmapConnections)) {
      for (const [k, v] of parsed.roadmapConnections) store.roadmapConnections.set(k, v);
    }
    if (Array.isArray(parsed.roadmapSnapshots)) {
      for (const [k, v] of parsed.roadmapSnapshots) store.roadmapSnapshots.set(k, v);
    }
    if (Array.isArray((parsed as any).roadmapExportJobs)) {
      for (const [k, v] of (parsed as any).roadmapExportJobs) store.roadmapExportJobs.set(k, v);
    }
    if (Array.isArray(parsed.meetings)) {
      for (const [k, v] of parsed.meetings) store.meetings.set(k, v);
    }
    if (Array.isArray((parsed as any).notes)) {
      for (const [k, v] of (parsed as any).notes) store.notes.set(k, v);
    }
    if (Array.isArray((parsed as any).goals)) {
      for (const [k, v] of (parsed as any).goals) store.goals.set(k, v);
    }
    if (Array.isArray((parsed as any).sprints)) {
      for (const [k, v] of (parsed as any).sprints) store.sprints.set(k, v);
    }
    if (Array.isArray((parsed as any).webhooks)) {
      for (const [k, v] of (parsed as any).webhooks) store.webhooks.set(k, v);
    }
    if (Array.isArray((parsed as any).webhookDeliveries)) {
      for (const [k, v] of (parsed as any).webhookDeliveries) store.webhookDeliveries.set(k, v);
    }
    if (Array.isArray(parsed.activityEvents)) {
      store.activityEvents = parsed.activityEvents;
    }
    if (Array.isArray((parsed as any).taskHistory)) {
      store.taskHistory = (parsed as any).taskHistory;
    }
    if (Array.isArray((parsed as any).taskWatchers)) {
      for (const [k, v] of (parsed as any).taskWatchers) store.taskWatchers.set(k, v);
    }
    if (Array.isArray((parsed as any).workLogs)) {
      for (const [k, v] of (parsed as any).workLogs) store.workLogs.set(k, v);
    }
    if (Array.isArray((parsed as any).comments)) {
      for (const [k, v] of (parsed as any).comments) store.comments.set(k, v);
    }
    if (Array.isArray((parsed as any).customFieldDefinitions)) {
      for (const [k, v] of (parsed as any).customFieldDefinitions) store.customFieldDefinitions.set(k, v);
    }
    if (Array.isArray((parsed as any).fileAssets)) {
      for (const [k, v] of (parsed as any).fileAssets) store.fileAssets.set(k, v);
    }
    if (Array.isArray((parsed as any).attachments)) {
      for (const [k, v] of (parsed as any).attachments) store.attachments.set(k, v);
    }
    if (Array.isArray((parsed as any).bookmarks)) {
      for (const [k, v] of (parsed as any).bookmarks) store.bookmarks.set(k, v);
    }
    if (Array.isArray((parsed as any).deployments)) {
      for (const [k, v] of (parsed as any).deployments) store.deployments.set(k, v);
    }
    if (Array.isArray((parsed as any).figmaFiles)) {
      for (const [k, v] of (parsed as any).figmaFiles) store.figmaFiles.set(k, v);
    }
    if (Array.isArray((parsed as any).slackIntegrations)) {
      for (const [k, v] of (parsed as any).slackIntegrations) store.slackIntegrations.set(k, v);
    }
  } catch (err) {
    console.error('[devStore] Error loading local store from disk:', err);
  } finally {
    isLoadingFromDisk = false;
  }
}

export function saveDevStore() {
  if (process.env.NODE_ENV === 'test') return;
  const store = g.__klyro_dev_store;
  if (!store) return;
  try {
    const filePath = getLocalStorePath();
    const payload = {
      users: Array.from(store.users.entries()),
      onboardingProgress: Array.from(store.onboardingProgress.entries()),
      userFollows: Array.from(store.userFollows.entries()),
      socialLinks: Array.from(store.socialLinks.entries()),
      teams: Array.from(store.teams.entries()),
      teamMembers: Array.from(store.teamMembers.entries()),
      teamInvitations: Array.from(store.teamInvitations.entries()),
      projectTeams: Array.from(store.projectTeams.entries()),
      teamJoinLinks: Array.from(store.teamJoinLinks.entries()),
      organizations: Array.from(store.organizations.entries()),
      organizationMembers: Array.from(store.organizationMembers.entries()),
      ssoConfigs: Array.from(store.ssoConfigs.entries()),
      userAchievements: Array.from(store.userAchievements.entries()),
      userSkills: Array.from(store.userSkills.entries()),
      conversations: Array.from(store.conversations.entries()),
      conversationMembers: Array.from(store.conversationMembers.entries()),
      channels: Array.from(store.channels.entries()),
      channelMembers: Array.from(store.channelMembers.entries()),
      messages: Array.from(store.messages.entries()),
      messageRequests: Array.from(store.messageRequests.entries()),
      usernameHistory: Array.from(store.usernameHistory.entries()),
      hiddenProfileProjects: Array.from(store.hiddenProfileProjects.entries()),
      userSessions: Array.from(store.userSessions.entries()),
      userBlocks: Array.from(store.userBlocks.entries()),
      userReports: Array.from(store.userReports.entries()),
      notifications: Array.from(store.notifications.entries()),
      workspaces: Array.from(store.workspaces.entries()),
      workspaceMembers: Array.from(store.workspaceMembers.entries()),
      projects: Array.from(store.projects.entries()),
      projectMembers: Array.from(store.projectMembers.entries()),
      tasks: Array.from(store.tasks.entries()),
      taskAccesses: Array.from(store.taskAccesses.entries()),
      taskShareLinks: Array.from(store.taskShareLinks.entries()),
      invitations: Array.from(store.invitations.entries()),
      milestones: Array.from(store.milestones.entries()),
      labels: Array.from(store.labels.entries()),
      roadmaps: Array.from(store.roadmaps.entries()),
      roadmapItems: Array.from(store.roadmapItems.entries()),
      roadmapConnections: Array.from(store.roadmapConnections.entries()),
      roadmapSnapshots: Array.from(store.roadmapSnapshots.entries()),
      roadmapExportJobs: Array.from((store as any).roadmapExportJobs?.entries?.() ?? []),
      meetings: Array.from(store.meetings.entries()),
      notes: Array.from(store.notes.entries()),
      goals: Array.from(store.goals.entries()),
      sprints: Array.from(store.sprints.entries()),
      webhooks: Array.from(store.webhooks.entries()),
      webhookDeliveries: Array.from(store.webhookDeliveries.entries()),
      activityEvents: store.activityEvents,
      taskHistory: store.taskHistory,
      taskWatchers: Array.from(store.taskWatchers.entries()),
      workLogs: Array.from(store.workLogs.entries()),
      comments: Array.from(store.comments.entries()),
      customFieldDefinitions: Array.from(store.customFieldDefinitions.entries()),
      fileAssets: Array.from(store.fileAssets.entries()),
      attachments: Array.from(store.attachments.entries()),
      bookmarks: Array.from(store.bookmarks.entries()),
      deployments: Array.from(store.deployments.entries()),
      figmaFiles: Array.from(store.figmaFiles.entries()),
      slackIntegrations: Array.from(store.slackIntegrations.entries()),
    };
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.error('[devStore] Error saving local store to disk:', err);
  }
}

export function scheduleSaveDevStore() {
  if (process.env.NODE_ENV === 'test') return;
  if (isLoadingFromDisk) return;
  if (g.__klyro_save_timer) clearTimeout(g.__klyro_save_timer);
  g.__klyro_save_timer = setTimeout(() => {
    g.__klyro_save_timer = null;
    saveDevStore();
  }, 50);
}

function autoPersistMap<K, V>(map?: Map<K, V>): Map<K, V> {
  const m = map instanceof Map ? map : new Map<K, V>();
  if ((m as any).__autoPersist) return m;
  (m as any).__autoPersist = true;

  const origSet = m.set.bind(m);
  const origDelete = m.delete.bind(m);
  const origClear = m.clear.bind(m);

  m.set = function (key: K, value: V) {
    const res = origSet(key, value);
    if (!isLoadingFromDisk) scheduleSaveDevStore();
    return res;
  };

  m.delete = function (key: K) {
    const res = origDelete(key);
    if (!isLoadingFromDisk) scheduleSaveDevStore();
    return res;
  };

  m.clear = function () {
    origClear();
    if (!isLoadingFromDisk) scheduleSaveDevStore();
  };

  return m;
}

if (!g.__klyro_dev_store) {
  const store: DevStore = {
    users: autoPersistMap(new Map()),
    onboardingProgress: autoPersistMap(new Map()),
    userFollows: autoPersistMap(new Map()),
    socialLinks: autoPersistMap(new Map()),
    teams: autoPersistMap(new Map()),
    teamMembers: autoPersistMap(new Map()),
    teamInvitations: autoPersistMap(new Map()),
    projectTeams: autoPersistMap(new Map()),
    teamJoinLinks: autoPersistMap(new Map()),
    organizations: autoPersistMap(new Map()),
    organizationMembers: autoPersistMap(new Map()),
    ssoConfigs: autoPersistMap(new Map()),
    userAchievements: autoPersistMap(new Map()),
    userSkills: autoPersistMap(new Map()),
    conversations: autoPersistMap(new Map()),
    conversationMembers: autoPersistMap(new Map()),
    channels: autoPersistMap(new Map()),
    channelMembers: autoPersistMap(new Map()),
    messages: autoPersistMap(new Map()),
    messageRequests: autoPersistMap(new Map()),
    usernameHistory: autoPersistMap(new Map()),
    hiddenProfileProjects: autoPersistMap(new Map()),
    userSessions: autoPersistMap(new Map()),
    userBlocks: autoPersistMap(new Map()),
    userReports: autoPersistMap(new Map()),
    notifications: autoPersistMap(new Map()),
    workspaces: autoPersistMap(new Map()),
    workspaceMembers: autoPersistMap(new Map()),
    projects: autoPersistMap(new Map()),
    projectMembers: autoPersistMap(new Map()),
    tasks: autoPersistMap(new Map()),
    taskAccesses: autoPersistMap(new Map()),
    taskShareLinks: autoPersistMap(new Map()),
    invitations: autoPersistMap(new Map()),
    milestones: autoPersistMap(new Map()),
    labels: autoPersistMap(new Map()),
    roadmaps: autoPersistMap(new Map()),
    roadmapItems: autoPersistMap(new Map()),
    roadmapConnections: autoPersistMap(new Map()),
    roadmapSnapshots: autoPersistMap(new Map()),
    roadmapExportJobs: autoPersistMap(new Map()),
    meetings: autoPersistMap(new Map()),
    notes: autoPersistMap(new Map()),
    goals: autoPersistMap(new Map()),
    sprints: autoPersistMap(new Map()),
    webhooks: autoPersistMap(new Map()),
    webhookDeliveries: autoPersistMap(new Map()),
    repositories: autoPersistMap(new Map()),
    auditLogs: autoPersistMap(new Map()),
    automationRules: autoPersistMap(new Map()),
    automationExecutions: autoPersistMap(new Map()),
    activityEvents: [],
    taskHistory: [],
    taskWatchers: autoPersistMap(new Map()),
    workLogs: autoPersistMap(new Map()),
    comments: autoPersistMap(new Map()),
    customFieldDefinitions: autoPersistMap(new Map()),
    fileAssets: autoPersistMap(new Map()),
    attachments: autoPersistMap(new Map()),
    bookmarks: autoPersistMap(new Map()),
    deployments: autoPersistMap(new Map()),
    figmaFiles: autoPersistMap(new Map()),
    slackIntegrations: autoPersistMap(new Map()),
  };

  loadDevStoreFromDisk(store);
  purgeSeededDemoData(store);
  g.__klyro_dev_store = store;
} else {
  if (!(g.__klyro_dev_store as any).customFieldDefinitions) {
    (g.__klyro_dev_store as any).customFieldDefinitions = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).fileAssets) {
    (g.__klyro_dev_store as any).fileAssets = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).attachments) {
    (g.__klyro_dev_store as any).attachments = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).bookmarks) {
    (g.__klyro_dev_store as any).bookmarks = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).deployments) {
    (g.__klyro_dev_store as any).deployments = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).figmaFiles) {
    (g.__klyro_dev_store as any).figmaFiles = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).slackIntegrations) {
    (g.__klyro_dev_store as any).slackIntegrations = autoPersistMap(new Map());
  }
  if (!(g.__klyro_dev_store as any).notes) {
    (g.__klyro_dev_store as any).notes = autoPersistMap(new Map());
  }
  g.__klyro_dev_store.users = autoPersistMap(g.__klyro_dev_store.users);
  g.__klyro_dev_store.onboardingProgress = autoPersistMap(
    (g.__klyro_dev_store as any).onboardingProgress ?? new Map()
  );
  g.__klyro_dev_store.userFollows = autoPersistMap(
    (g.__klyro_dev_store as any).userFollows ?? new Map()
  );
  g.__klyro_dev_store.socialLinks = autoPersistMap(
    (g.__klyro_dev_store as any).socialLinks ?? new Map()
  );
  g.__klyro_dev_store.teams = autoPersistMap(
    (g.__klyro_dev_store as any).teams ?? new Map()
  );
  g.__klyro_dev_store.teamMembers = autoPersistMap(
    (g.__klyro_dev_store as any).teamMembers ?? new Map()
  );
  g.__klyro_dev_store.teamInvitations = autoPersistMap(
    (g.__klyro_dev_store as any).teamInvitations ?? new Map()
  );
  g.__klyro_dev_store.projectTeams = autoPersistMap(
    (g.__klyro_dev_store as any).projectTeams ?? new Map()
  );
  g.__klyro_dev_store.teamJoinLinks = autoPersistMap(
    (g.__klyro_dev_store as any).teamJoinLinks ?? new Map()
  );
  g.__klyro_dev_store.organizations = autoPersistMap(
    (g.__klyro_dev_store as any).organizations ?? new Map()
  );
  g.__klyro_dev_store.organizationMembers = autoPersistMap(
    (g.__klyro_dev_store as any).organizationMembers ?? new Map()
  );
  g.__klyro_dev_store.userAchievements = autoPersistMap(
    (g.__klyro_dev_store as any).userAchievements ?? new Map()
  );
  g.__klyro_dev_store.userSkills = autoPersistMap(
    (g.__klyro_dev_store as any).userSkills ?? new Map()
  );
  g.__klyro_dev_store.conversations = autoPersistMap(
    (g.__klyro_dev_store as any).conversations ?? new Map()
  );
  g.__klyro_dev_store.conversationMembers = autoPersistMap(
    (g.__klyro_dev_store as any).conversationMembers ?? new Map()
  );
  g.__klyro_dev_store.messages = autoPersistMap(
    (g.__klyro_dev_store as any).messages ?? new Map()
  );
  g.__klyro_dev_store.messageRequests = autoPersistMap(
    (g.__klyro_dev_store as any).messageRequests ?? new Map()
  );
  g.__klyro_dev_store.usernameHistory = autoPersistMap(
    (g.__klyro_dev_store as any).usernameHistory ?? new Map()
  );
  g.__klyro_dev_store.hiddenProfileProjects = autoPersistMap(
    (g.__klyro_dev_store as any).hiddenProfileProjects ?? new Map()
  );
  g.__klyro_dev_store.userSessions = autoPersistMap(
    (g.__klyro_dev_store as any).userSessions ?? new Map()
  );
  g.__klyro_dev_store.userBlocks = autoPersistMap(
    (g.__klyro_dev_store as any).userBlocks ?? new Map()
  );
  g.__klyro_dev_store.userReports = autoPersistMap(
    (g.__klyro_dev_store as any).userReports ?? new Map()
  );
  g.__klyro_dev_store.notifications = autoPersistMap(
    (g.__klyro_dev_store as any).notifications ?? new Map()
  );
  g.__klyro_dev_store.workspaces = autoPersistMap(g.__klyro_dev_store.workspaces);
  g.__klyro_dev_store.workspaceMembers = autoPersistMap(g.__klyro_dev_store.workspaceMembers);
  g.__klyro_dev_store.projects = autoPersistMap(g.__klyro_dev_store.projects);
  g.__klyro_dev_store.projectMembers = autoPersistMap(g.__klyro_dev_store.projectMembers);
  g.__klyro_dev_store.tasks = autoPersistMap(g.__klyro_dev_store.tasks);
  g.__klyro_dev_store.taskAccesses = autoPersistMap(
    (g.__klyro_dev_store as any).taskAccesses ?? new Map()
  );
  g.__klyro_dev_store.taskShareLinks = autoPersistMap(
    (g.__klyro_dev_store as any).taskShareLinks ?? new Map()
  );
  g.__klyro_dev_store.invitations = autoPersistMap(
    (g.__klyro_dev_store as any).invitations ?? new Map()
  );
  g.__klyro_dev_store.milestones = autoPersistMap(g.__klyro_dev_store.milestones);
  g.__klyro_dev_store.labels = autoPersistMap(g.__klyro_dev_store.labels);
  g.__klyro_dev_store.roadmaps = autoPersistMap(g.__klyro_dev_store.roadmaps);
  g.__klyro_dev_store.roadmapItems = autoPersistMap(g.__klyro_dev_store.roadmapItems);
  g.__klyro_dev_store.roadmapConnections = autoPersistMap(
    (g.__klyro_dev_store as any).roadmapConnections ?? new Map()
  );
  g.__klyro_dev_store.roadmapSnapshots = autoPersistMap(
    (g.__klyro_dev_store as any).roadmapSnapshots ?? new Map()
  );
  g.__klyro_dev_store.roadmapExportJobs = autoPersistMap(
    (g.__klyro_dev_store as any).roadmapExportJobs ?? new Map()
  );
  g.__klyro_dev_store.meetings = autoPersistMap(g.__klyro_dev_store.meetings);
  g.__klyro_dev_store.sprints = autoPersistMap(
    (g.__klyro_dev_store as any).sprints ?? new Map()
  );
  g.__klyro_dev_store.webhooks = autoPersistMap(
    (g.__klyro_dev_store as any).webhooks ?? new Map()
  );
  g.__klyro_dev_store.webhookDeliveries = autoPersistMap(
    (g.__klyro_dev_store as any).webhookDeliveries ?? new Map()
  );
  g.__klyro_dev_store.repositories = autoPersistMap(
    (g.__klyro_dev_store as any).repositories ?? new Map()
  );
  g.__klyro_dev_store.auditLogs = autoPersistMap(
    (g.__klyro_dev_store as any).auditLogs ?? new Map()
  );
  g.__klyro_dev_store.automationRules = autoPersistMap(
    (g.__klyro_dev_store as any).automationRules ?? new Map()
  );
  g.__klyro_dev_store.automationExecutions = autoPersistMap(
    (g.__klyro_dev_store as any).automationExecutions ?? new Map()
  );
  if (!Array.isArray(g.__klyro_dev_store.activityEvents)) {
    g.__klyro_dev_store.activityEvents = [];
  }
  if (!Array.isArray((g.__klyro_dev_store as any).taskHistory)) {
    (g.__klyro_dev_store as any).taskHistory = [];
  }
  g.__klyro_dev_store.taskWatchers = autoPersistMap(
    (g.__klyro_dev_store as any).taskWatchers ?? new Map()
  );
  g.__klyro_dev_store.workLogs = autoPersistMap(
    (g.__klyro_dev_store as any).workLogs ?? new Map()
  );
  g.__klyro_dev_store.comments = autoPersistMap(
    (g.__klyro_dev_store as any).comments ?? new Map()
  );

  loadDevStoreFromDisk(g.__klyro_dev_store);
  purgeSeededDemoData(g.__klyro_dev_store);
}

if (typeof process !== 'undefined' && process.on) {
  process.on('beforeExit', () => {
    saveDevStore();
  });
}

export const devStore = g.__klyro_dev_store;


let mongoCheckPromise: Promise<boolean> | null = null;
let lastCheckTime = 0;

export async function isMongoAvailable(): Promise<boolean> {
  const now = Date.now();
  if (g.__klyro_mongo_status !== undefined && now - lastCheckTime < 10000) {
    return g.__klyro_mongo_status;
  }

  if (mongoCheckPromise) {
    return mongoCheckPromise;
  }

  mongoCheckPromise = (async () => {
    try {
      const conn = await connectDB();
      const isUp = conn.connection.readyState === 1;
      g.__klyro_mongo_status = isUp;
      lastCheckTime = Date.now();
      return isUp;
    } catch {
      g.__klyro_mongo_status = false;
      lastCheckTime = Date.now();
      return false;
    } finally {
      mongoCheckPromise = null;
    }
  })();

  return mongoCheckPromise;
}

export function toJSON(doc: any) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id?.toString?.() ?? obj.id ?? _id, ...rest };
}
