import mongoose from 'mongoose';
import { connectDB, Note } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { UpdateNoteInput } from '@klyro/types';

/** What direct callers may pass (routes send zod-defaulted payloads). */
export type CreateNoteOptions = {
  title: string;
  body?: string;
  color?: string;
  pinned?: boolean;
};

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function shape(raw: any): any {
  const j = toJSON(raw);
  return {
    ...j,
    workspaceId: j.workspaceId?.toString?.() ?? j.workspaceId,
    ownerId: j.ownerId?.toString?.() ?? j.ownerId,
    convertedTaskId: j.convertedTaskId?.toString?.() ?? j.convertedTaskId ?? null,
  };
}

export async function createNote(workspaceId: string, ownerId: string, input: CreateNoteOptions) {
  const title = input.title.trim().slice(0, 200);
  if (!title) throw new Error('Write something first.');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const note = await Note.create({
      workspaceId: oid(workspaceId),
      ownerId: oid(ownerId),
      title,
      body: (input.body || '').slice(0, 5000),
      color: input.color || '#FEF3C7',
      pinned: Boolean(input.pinned),
    });
    return shape(note.toObject());
  }
  const id = new mongoose.Types.ObjectId().toString();
  const note = {
    _id: id,
    id,
    workspaceId,
    ownerId,
    title,
    body: (input.body || '').slice(0, 5000),
    color: input.color || '#FEF3C7',
    pinned: Boolean(input.pinned),
    convertedTaskId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.notes.set(id, note);
  return shape(note);
}

export async function listWorkspaceNotes(workspaceId: string, ownerId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const notes = await Note.find({
      workspaceId: oid(workspaceId),
      ownerId: oid(ownerId),
    })
      .sort({ pinned: -1, updatedAt: -1 })
      .lean();
    return notes.map(shape);
  }
  const list: any[] = [];
  for (const n of devStore.notes.values()) {
    if (String(n.workspaceId) === workspaceId && String(n.ownerId) === ownerId) list.push(n);
  }
  list.sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
  return list.map(shape);
}

export async function updateNote(noteId: string, ownerId: string, input: UpdateNoteInput) {
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (input.title !== undefined) {
    const t = input.title.trim().slice(0, 200);
    if (!t) throw new Error('Write something first.');
    patch.title = t;
  }
  if (input.body !== undefined) patch.body = input.body.slice(0, 5000);
  if (input.color !== undefined) patch.color = input.color;
  if (input.pinned !== undefined) patch.pinned = Boolean(input.pinned);

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const note = await Note.findOneAndUpdate(
      { _id: oid(noteId), ownerId: oid(ownerId) },
      { $set: patch },
      { new: true }
    ).lean();
    if (!note) throw new Error('Note not found.');
    return shape(note);
  }
  const note = devStore.notes.get(noteId);
  if (!note || String(note.ownerId) !== ownerId) throw new Error('Note not found.');
  const next = { ...note, ...patch };
  devStore.notes.set(noteId, next);
  return shape(next);
}

export async function deleteNote(noteId: string, ownerId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const res = await Note.deleteOne({ _id: oid(noteId), ownerId: oid(ownerId) });
    if (res.deletedCount === 0) throw new Error('Note not found.');
    return { success: true };
  }
  const note = devStore.notes.get(noteId);
  if (!note || String(note.ownerId) !== ownerId) throw new Error('Note not found.');
  devStore.notes.delete(noteId);
  return { success: true };
}

/**
 * Triage a note into a standalone personal task. The note is kept and
 * stamped with the created task id (idempotent — converting twice reuses
 * the first task instead of duplicating).
 */
export async function convertNoteToTask(noteId: string, ownerId: string, workspaceId: string) {
  const mongoOk = await isMongoAvailable();
  let note: any = null;
  if (mongoOk) {
    await connectDB();
    note = await Note.findOne({ _id: oid(noteId), ownerId: oid(ownerId) }).lean();
  } else {
    note = devStore.notes.get(noteId) || null;
    if (note && String(note.ownerId) !== ownerId) note = null;
  }
  if (!note) throw new Error('Note not found.');
  if (note.convertedTaskId) {
    const { getTaskById } = await import('./taskService');
    try {
      const existing = await getTaskById(note.convertedTaskId.toString());
      if (existing) return { note: shape(note), task: existing };
    } catch {
      /* task gone — create a fresh one below */
    }
  }
  const { createWorkspaceTask } = await import('./taskService');
  const task = await createWorkspaceTask(workspaceId, ownerId, {
    title: note.title,
    description: note.body || '',
  } as any);
  const taskId = (task as any)?.id || (task as any)?._id?.toString();
  if (mongoOk) {
    await Note.updateOne(
      { _id: oid(noteId) },
      { $set: { convertedTaskId: oid(taskId), updatedAt: new Date() } }
    );
    note = await Note.findById(noteId).lean();
  } else {
    note = { ...note, convertedTaskId: taskId, updatedAt: new Date() };
    devStore.notes.set(noteId, note);
  }
  return { note: shape(note), task };
}
