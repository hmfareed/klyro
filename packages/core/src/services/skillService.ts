import mongoose from 'mongoose';
import { connectDB, UserSkill, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { CreateSkillInput, UpdateSkillInput } from '@klyro/types';
import { resolveUserId } from './followService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function shape(row: any, legacy = false) {
  const j = toJSON(row);
  return {
    id: j.id,
    userId: toId(row.userId),
    name: row.name || '',
    proficiency: typeof row.proficiency === 'number' ? row.proficiency : null,
    experience: row.experience || '',
    description: row.description || '',
    legacy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Skills (§34 + §44): UserSkill rows first, then legacy User.skills strings
 * not present as rows (shown without proficiency). Never inferred.
 * Hidden entirely for viewers when the skills section is off.
 */
export async function listSkills(targetUsernameOrId: string, viewerId?: string) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  if (viewerId && viewerId !== targetId) {
    const { canViewerSeeSection } = await import('./profileService');
    if (!(await canViewerSeeSection(targetId, viewerId, 'skills'))) return [];
  }
  const mongoOk = await isMongoAvailable();

  let rows: any[] = [];
  let legacy: string[] = [];
  if (mongoOk) {
    await connectDB();
    rows = await UserSkill.find({ userId: oid(targetId) }).sort({ createdAt: 1 }).lean();
    const u = await User.findById(targetId).select('skills').lean();
    legacy = Array.isArray((u as any)?.skills) ? (u as any).skills : [];
  } else {
    for (const r of devStore.userSkills.values()) {
      if (toId(r.userId) === targetId) rows.push(r);
    }
    rows.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    legacy = devStore.users.get(targetId)?.skills || [];
  }

  const shaped: any[] = rows.map((r) => shape(r));
  const have = new Set(shaped.map((s) => s.name.toLowerCase()));
  for (const name of legacy) {
    const n = String(name || '').trim().slice(0, 40);
    if (n && !have.has(n.toLowerCase())) {
      shaped.push({ id: `legacy:${n.toLowerCase()}`, userId: targetId, name: n, proficiency: null, experience: '', description: '', legacy: true });
      have.add(n.toLowerCase());
    }
  }
  return shaped;
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

async function findRowByNameKey(userId: string, nameKey: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await UserSkill.findOne({ userId: oid(userId), nameKey }).lean();
  }
  for (const r of devStore.userSkills.values()) {
    if (toId(r.userId) === userId && r.nameKey === nameKey) return r;
  }
  return null;
}

export async function createSkill(userId: string, input: CreateSkillInput) {
  const name = input.name.trim().slice(0, 40);
  const nameKey = name.toLowerCase();
  const doc = {
    name,
    nameKey,
    proficiency: typeof input.proficiency === 'number' ? Math.min(100, Math.max(0, Math.round(input.proficiency))) : null,
    experience: (input.experience || '').trim().slice(0, 60),
    description: (input.description || '').trim().slice(0, 300),
  };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      const created = await UserSkill.create({ userId: oid(userId), ...doc });
      return shape(created.toObject());
    } catch (err: any) {
      if (err?.code === 11000) throw new Error(`"${name}" is already on your profile.`);
      throw err;
    }
  }
  for (const r of devStore.userSkills.values()) {
    if (toId(r.userId) === userId && r.nameKey === nameKey) {
      throw new Error(`"${name}" is already on your profile.`);
    }
  }
  const id = new mongoose.Types.ObjectId().toString();
  const record = { _id: id, id, userId, ...doc, createdAt: new Date(), updatedAt: new Date() };
  devStore.userSkills.set(id, record);
  return shape(record);
}

export async function updateSkill(userId: string, skillId: string, input: UpdateSkillInput) {
  if (String(skillId).startsWith('legacy:')) {
    const nameKey = String(skillId).slice('legacy:'.length).toLowerCase();
    // Rows may have synced since the list was read — prefer the row.
    const existingRow = await findRowByNameKey(userId, nameKey);
    if (existingRow) {
      return updateSkill(userId, toId(existingRow._id || existingRow.id), input);
    }
    // Promote a legacy string to a full row, then apply the patch.
    const created = await createSkill(userId, {
      name: String(skillId).slice('legacy:'.length),
      proficiency: input.proficiency ?? null,
      experience: input.experience || '',
      description: input.description || '',
    } as CreateSkillInput);
    if (input.name && input.name.trim().toLowerCase() !== created.name.toLowerCase()) {
      return updateSkill(userId, created.id, { name: input.name });
    }
    return created;
  }
  const patch: Record<string, any> = {};
  if (input.name !== undefined) {
    patch.name = input.name.trim().slice(0, 40);
    patch.nameKey = patch.name.toLowerCase();
    if (!patch.name) throw new Error('Skill name is required.');
  }
  if (input.proficiency !== undefined) {
    patch.proficiency = input.proficiency === null ? null : Math.min(100, Math.max(0, Math.round(input.proficiency)));
  }
  if (input.experience !== undefined) patch.experience = input.experience.trim().slice(0, 60);
  if (input.description !== undefined) patch.description = input.description.trim().slice(0, 300);
  if (Object.keys(patch).length === 0) throw new Error('Nothing to update.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    try {
      const updated = await UserSkill.findOneAndUpdate(
        { _id: oid(skillId), userId: oid(userId) },
        { $set: patch },
        { new: true }
      ).lean();
      if (!updated) throw new Error('Skill not found.');
      return shape(updated);
    } catch (err: any) {
      if (err?.code === 11000) throw new Error('That skill name is already on your profile.');
      throw err;
    }
  }
  const existing = devStore.userSkills.get(skillId);
  if (!existing || toId(existing.userId) !== userId) throw new Error('Skill not found.');
  if (patch.nameKey) {
    for (const r of devStore.userSkills.values()) {
      if (r !== existing && toId(r.userId) === userId && r.nameKey === patch.nameKey) {
        throw new Error('That skill name is already on your profile.');
      }
    }
  }
  Object.assign(existing, patch, { updatedAt: new Date() });
  devStore.userSkills.set(skillId, existing);
  return shape(existing);
}

export async function deleteSkill(userId: string, skillId: string) {
  if (String(skillId).startsWith('legacy:')) {
    // Legacy strings live on User.skills — remove it there.
    const mongoOk = await isMongoAvailable();
    const nameKey = String(skillId).slice('legacy:'.length);
    if (mongoOk) {
      await connectDB();
      const u = await User.findById(userId).select('skills').lean();
      const skills = ((u as any)?.skills || []).filter((s: string) => String(s).toLowerCase() !== nameKey);
      await User.updateOne({ _id: oid(userId) }, { $set: { skills } });
      return { success: true };
    }
    const u = devStore.users.get(userId);
    if (u) {
      u.skills = (u.skills || []).filter((s: string) => String(s).toLowerCase() !== nameKey);
      devStore.users.set(userId, u);
    }
    return { success: true };
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const res = await UserSkill.deleteOne({ _id: oid(skillId), userId: oid(userId) });
    if (res.deletedCount === 0) throw new Error('Skill not found.');
    return { success: true };
  }
  const existing = devStore.userSkills.get(skillId);
  if (!existing || toId(existing.userId) !== userId) throw new Error('Skill not found.');
  devStore.userSkills.delete(skillId);
  return { success: true };
}

/**
 * Legacy string[] writes (§34 bridge): upsert rows for new names so the
 * manager stays the source of truth. Never deletes rows.
 */
export async function syncLegacySkills(userId: string, names: string[]) {
  const clean = [...new Set(names.map((s) => String(s || '').trim().slice(0, 40)).filter(Boolean))];
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await User.updateOne({ _id: oid(userId) }, { $set: { skills: clean } });
    const existing = await UserSkill.find({ userId: oid(userId) }).select('nameKey').lean();
    const have = new Set(existing.map((r) => (r as any).nameKey));
    for (const name of clean) {
      if (!have.has(name.toLowerCase())) {
        await UserSkill.create({ userId: oid(userId), name, nameKey: name.toLowerCase() });
      }
    }
    return;
  }
  const u = devStore.users.get(userId);
  if (!u) return;
  u.skills = clean;
  devStore.users.set(userId, u);
  const have = new Set<string>();
  for (const r of devStore.userSkills.values()) {
    if (toId(r.userId) === userId) have.add(r.nameKey);
  }
  for (const name of clean) {
    if (!have.has(name.toLowerCase())) {
      const id = new mongoose.Types.ObjectId().toString();
      devStore.userSkills.set(id, {
        _id: id, id, userId, name, nameKey: name.toLowerCase(),
        proficiency: null, experience: '', description: '',
        createdAt: new Date(), updatedAt: new Date(),
      });
      have.add(name.toLowerCase());
    }
  }
}
