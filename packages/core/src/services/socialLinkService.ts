import mongoose from 'mongoose';
import { connectDB, UserSocialLink } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { CreateSocialLinkInput, UpdateSocialLinkInput } from '@klyro/types';

const MAX_LINKS = 12;

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

async function nextSortOrder(userId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const top = await UserSocialLink.findOne({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ sortOrder: -1 })
      .select('sortOrder')
      .lean();
    return (top?.sortOrder ?? -1) + 1;
  }
  let max = -1;
  for (const l of devStore.socialLinks.values()) {
    if (toId(l.userId) === userId && typeof l.sortOrder === 'number' && l.sortOrder > max) {
      max = l.sortOrder;
    }
  }
  return max + 1;
}

/** List links for a profile. Owners see all; viewers see only visible. */
export async function listSocialLinks(profileUserId: string, viewerId?: string) {
  const isOwner = viewerId === profileUserId;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const query: any = { userId: new mongoose.Types.ObjectId(profileUserId) };
    if (!isOwner) query.isVisible = true;
    const links = await UserSocialLink.find(query).sort({ sortOrder: 1, createdAt: 1 }).lean();
    return links.map(toJSON);
  }
  const out: any[] = [];
  for (const l of devStore.socialLinks.values()) {
    if (toId(l.userId) !== profileUserId) continue;
    if (!isOwner && !l.isVisible) continue;
    out.push(l);
  }
  out.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return out.map(toJSON);
}

export async function createSocialLink(userId: string, input: CreateSocialLinkInput) {
  const mongoOk = await isMongoAvailable();
  const count = (await listSocialLinks(userId, userId)).length;
  if (count >= MAX_LINKS) throw new Error(`You can add at most ${MAX_LINKS} social links.`);

  const sortOrder = await nextSortOrder(userId);
  const doc = {
    userId,
    platform: input.platform,
    url: input.url.trim(),
    label: (input.label || '').trim().slice(0, 80),
    isVisible: input.isVisible ?? true,
    sortOrder,
  };

  if (mongoOk) {
    await connectDB();
    const created = await UserSocialLink.create({
      ...doc,
      userId: new mongoose.Types.ObjectId(userId),
    });
    return toJSON(created.toObject());
  }
  const id = new mongoose.Types.ObjectId().toString();
  const record = { _id: id, id, ...doc, createdAt: new Date(), updatedAt: new Date() };
  devStore.socialLinks.set(id, record);
  return toJSON(record);
}

export async function updateSocialLink(
  userId: string,
  linkId: string,
  input: UpdateSocialLinkInput
) {
  const patch: Record<string, any> = {};
  if (input.platform !== undefined) patch.platform = input.platform;
  if (input.url !== undefined) patch.url = input.url.trim();
  if (input.label !== undefined) patch.label = input.label.trim().slice(0, 80);
  if (input.isVisible !== undefined) patch.isVisible = input.isVisible;
  if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
  if (Object.keys(patch).length === 0) throw new Error('Nothing to update.');

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await UserSocialLink.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(linkId), userId: new mongoose.Types.ObjectId(userId) },
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) throw new Error('Social link not found.');
    return toJSON(updated);
  }
  const existing = devStore.socialLinks.get(linkId);
  if (!existing || toId(existing.userId) !== userId) throw new Error('Social link not found.');
  Object.assign(existing, patch, { updatedAt: new Date() });
  devStore.socialLinks.set(linkId, existing);
  return toJSON(existing);
}

export async function deleteSocialLink(userId: string, linkId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const res = await UserSocialLink.deleteOne({
      _id: new mongoose.Types.ObjectId(linkId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (res.deletedCount === 0) throw new Error('Social link not found.');
    return { success: true };
  }
  const existing = devStore.socialLinks.get(linkId);
  if (!existing || toId(existing.userId) !== userId) throw new Error('Social link not found.');
  devStore.socialLinks.delete(linkId);
  return { success: true };
}

/**
 * Connected accounts (§9) — derived from real OAuth bindings only.
 * A displayed social URL never implies access. Today only Google
 * binding exists on the User (googleId); others report not-connected
 * until their OAuth integrations land.
 */
export async function getConnectedAccounts(userId: string) {
  const mongoOk = await isMongoAvailable();
  let user: any = null;
  if (mongoOk) {
    await connectDB();
    const { User } = await import('@klyro/db');
    user = await User.findById(userId).select('googleId').lean();
  } else {
    user = devStore.users.get(userId) || null;
  }
  return [
    { provider: 'google', connected: Boolean(user?.googleId), label: 'Google' },
    { provider: 'github', connected: false, label: 'GitHub' },
    { provider: 'slack', connected: false, label: 'Slack' },
    { provider: 'figma', connected: false, label: 'Figma' },
  ];
}
