import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import {
  createNote,
  listWorkspaceNotes,
  updateNote,
  deleteNote,
  convertNoteToTask,
} from '../noteService';
import { createGoal, listWorkspaceGoals, updateGoal, deleteGoal } from '../goalService';

const oid = () => new mongoose.Types.ObjectId().toString();
const WS = 'ws-notes';
const OWNER = 'user-notes-owner';

function seedWorkspace() {
  devStore.workspaces.set(WS, {
    _id: WS,
    id: WS,
    name: 'Notes WS',
    slug: 'notes-ws',
    ownerId: OWNER,
    plan: 'free',
    kind: 'personal',
    taskSeq: 0,
    counters: { members: 1, projects: 0, storageBytes: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('notes inbox', () => {
  it('creates, lists (pinned first), updates, and deletes', async () => {
    seedWorkspace();
    const a = await createNote(WS, OWNER, { title: 'First thought' });
    const b = await createNote(WS, OWNER, { title: 'Pinned idea', pinned: true });
    expect(a.title).toBe('First thought');
    const list = await listWorkspaceNotes(WS, OWNER);
    expect(list.map((n: any) => n.id)).toEqual([b.id, a.id]);

    const updated = await updateNote(a.id, OWNER, { body: 'more detail', pinned: true });
    expect(updated.body).toBe('more detail');
    expect(updated.pinned).toBe(true);

    await deleteNote(b.id, OWNER);
    const after = await listWorkspaceNotes(WS, OWNER);
    expect(after.map((n: any) => n.id)).toEqual([a.id]);
  });

  it('rejects blank titles and foreign owners', async () => {
    seedWorkspace();
    await expect(createNote(WS, OWNER, { title: '   ' })).rejects.toThrow();
    const n = await createNote(WS, OWNER, { title: 'Mine' });
    await expect(updateNote(n.id, 'someone-else', { title: 'Hijack' })).rejects.toThrow(/not found/i);
    await expect(deleteNote(n.id, 'someone-else')).rejects.toThrow(/not found/i);
  });

  it('converts a note into a task exactly once', async () => {
    seedWorkspace();
    const n = await createNote(WS, OWNER, { title: 'Build the thing', body: 'details here' });
    const first = await convertNoteToTask(n.id, OWNER, WS);
    expect(first.task.title).toBe('Build the thing');
    expect(first.note.convertedTaskId).toBeTruthy();
    const second = await convertNoteToTask(n.id, OWNER, WS);
    expect(String(second.task.id || (second.task as any)._id)).toBe(String(first.task.id || (first.task as any)._id));
    const tasks = [...devStore.tasks.values()].filter((t) => String((t as any).title) === 'Build the thing');
    expect(tasks).toHaveLength(1);
  });
});

describe('goals', () => {
  it('creates, lists active-first, completes, and deletes', async () => {
    seedWorkspace();
    const g1 = await createGoal(WS, OWNER, { title: 'Ship portfolio' });
    const g2 = await createGoal(WS, OWNER, { title: 'Learn piano' });
    expect(g1.status).toBe('active');
    await updateGoal(g2.id, OWNER, { status: 'done' });
    const list = await listWorkspaceGoals(WS, OWNER);
    expect(list[0].id).toBe(g1.id);
    expect(list.find((g: any) => g.id === g2.id)?.completedAt).toBeTruthy();
    await deleteGoal(g1.id, OWNER);
    expect((await listWorkspaceGoals(WS, OWNER)).map((g: any) => g.id)).toEqual([g2.id]);
  });

  it('validates input and ownership', async () => {
    seedWorkspace();
    await expect(createGoal(WS, OWNER, { title: '' })).rejects.toThrow();
    await expect(createGoal(WS, OWNER, { title: 'x', targetDate: 'not-a-date' })).rejects.toThrow(/valid/i);
    const g = await createGoal(WS, OWNER, { title: 'Mine' });
    await expect(updateGoal(g.id, 'intruder', { title: 'Nope' })).rejects.toThrow(/not found/i);
  });
});
