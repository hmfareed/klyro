import mongoose from 'mongoose';
import { connectDB } from '@klyro/db';

export interface DevStore {
  users: Map<string, any>;
  workspaces: Map<string, any>;
  workspaceMembers: Map<string, any>;
  projects: Map<string, any>;
  projectMembers: Map<string, any>;
  tasks: Map<string, any>;
  milestones: Map<string, any>;
  labels: Map<string, any>;
  roadmaps: Map<string, any>;
  roadmapItems: Map<string, any>;
  activityEvents: any[];
}

const g = globalThis as unknown as { __klyro_dev_store?: DevStore; __klyro_mongo_status?: boolean };

if (!g.__klyro_dev_store) {
  g.__klyro_dev_store = {
    users: new Map(),
    workspaces: new Map(),
    workspaceMembers: new Map(),
    projects: new Map(),
    projectMembers: new Map(),
    tasks: new Map(),
    milestones: new Map(),
    labels: new Map(),
    roadmaps: new Map(),
    roadmapItems: new Map(),
    activityEvents: [],
  };
} else {
  // If previously seeded with dummy data, purge all seeded demo entities while preserving user accounts
  g.__klyro_dev_store.workspaces.delete('ws-default-klyro');
  g.__klyro_dev_store.projects.delete('proj-klyro-platform');
  g.__klyro_dev_store.projects.delete('proj-mobile-app');
  g.__klyro_dev_store.projects.delete('proj-design-system');
  g.__klyro_dev_store.projects.delete('proj-backend-api');
  g.__klyro_dev_store.projects.delete('proj-ai-assistant');
  g.__klyro_dev_store.projects.delete('proj-marketing-site');

  // Purge any tasks belonging to purged projects
  for (const [id, t] of g.__klyro_dev_store.tasks.entries()) {
    if (
      t.projectId === 'proj-klyro-platform' ||
      t.workspaceId === 'ws-default-klyro' ||
      id.startsWith('task-1') ||
      id.startsWith('task-2') ||
      id.startsWith('task-3') ||
      id.startsWith('task-4') ||
      id.startsWith('task-5') ||
      id.startsWith('task-6')
    ) {
      g.__klyro_dev_store.tasks.delete(id);
    }
  }

  // Purge any dummy members
  for (const [id, m] of g.__klyro_dev_store.workspaceMembers.entries()) {
    if (m.workspaceId === 'ws-default-klyro' || m.userId === 'user-default-lead') {
      g.__klyro_dev_store.workspaceMembers.delete(id);
    }
  }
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
