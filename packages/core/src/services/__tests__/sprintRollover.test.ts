import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import { completeSprint, startSprint } from '../sprintService';

const oid = () => new mongoose.Types.ObjectId().toString();
const WS = 'ws-sprint';
const OWNER = 'user-sprint-owner';

function seedProject(pid: string) {
  devStore.projects.set(pid, {
    _id: pid,
    id: pid,
    workspaceId: WS,
    ownerId: OWNER,
    organizationId: null,
    name: `Sprint Space ${pid.slice(-4)}`,
    counters: { members: 1 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function seedSprint(id: string, projectId: string, status: 'planned' | 'active' = 'planned') {
  devStore.sprints.set(id, {
    _id: id,
    id,
    workspaceId: WS,
    projectId,
    name: `Sprint ${id.slice(-4)}`,
    goal: '',
    status,
    startDate: new Date(),
    endDate: new Date(Date.now() + 14 * 86400000),
    totalPoints: 0,
    completedPoints: 0,
    createdBy: OWNER,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function seedTask(id: string, projectId: string, sprintId: string | null, status: string, storyPoints = 0) {
  devStore.tasks.set(id, {
    _id: id,
    id,
    workspaceId: WS,
    projectId,
    sprintId,
    ownerId: OWNER,
    title: `Task ${id.slice(-4)}`,
    status,
    storyPoints,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('sprint lifecycle (dev store)', () => {
  it('starts a planned sprint', async () => {
    const pid = oid();
    seedProject(pid);
    const sid = oid();
    seedSprint(sid, pid, 'planned');
    const out: any = await startSprint(sid, OWNER);
    expect(out.status).toBe('active');
    expect(devStore.sprints.get(sid).status).toBe('active');
  });

  it('completes to backlog: done stay, open items return (sprintId cleared)', async () => {
    const pid = oid();
    seedProject(pid);
    const sid = oid();
    seedSprint(sid, pid, 'active');
    const doneId = oid();
    const openId = oid();
    const otherId = oid();
    seedTask(doneId, pid, sid, 'done', 3);
    seedTask(openId, pid, sid, 'in_progress', 5);
    seedTask(otherId, pid, null, 'backlog', 2);

    const out: any = await completeSprint(sid, OWNER, { moveRemainingTo: 'backlog' });
    expect(out.status).toBe('completed');
    expect(devStore.sprints.get(sid).status).toBe('completed');
    // Done items keep their sprint history; open ones go home.
    expect(devStore.tasks.get(doneId).sprintId).toBe(sid);
    expect(devStore.tasks.get(openId).sprintId).toBeNull();
    expect(devStore.tasks.get(otherId).sprintId).toBeNull();
  });

  it('completes into the next sprint: open items roll forward', async () => {
    const pid = oid();
    seedProject(pid);
    const s1 = oid();
    const s2 = oid();
    seedSprint(s1, pid, 'active');
    seedSprint(s2, pid, 'planned');
    const openId = oid();
    seedTask(openId, pid, s1, 'todo', 1);

    await completeSprint(s1, OWNER, { moveRemainingTo: s2 });
    expect(devStore.tasks.get(openId).sprintId).toBe(s2);
    expect(devStore.sprints.get(s2).status).toBe('planned');
  });
});
