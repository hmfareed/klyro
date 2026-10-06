import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import {
  countPersonalInvitees,
  assertPersonalInviteQuota,
  PERSONAL_INVITE_LIMIT,
} from '../../userService';
import { assertSpaceInviteQuota } from '../projectService';

const oid = () => new mongoose.Types.ObjectId().toString();

function seedUser(id: string, accountType: 'personal' | 'team' = 'personal') {
  devStore.users.set(id, {
    _id: id,
    id,
    email: `${id}@test.co`,
    name: 'Test User',
    username: `user_${id.slice(-4)}`,
    accountType,
    skills: [],
    interests: [],
    onboardingCompleted: true,
    platformRole: 'user',
    status: 'active',
    counters: { followers: 0, following: 0, posts: 0, publicProjects: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function seedProject(id: string, ownerId: string, organizationId: string | null = null) {
  devStore.projects.set(id, {
    _id: id,
    id,
    workspaceId: 'ws-personal',
    ownerId,
    organizationId,
    name: `Space ${id.slice(-4)}`,
    counters: { members: 1 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function seedMember(projectId: string, userId: string, status = 'active') {
  devStore.projectMembers.set(`${projectId}:${userId}`, {
    id: `${projectId}:${userId}`,
    projectId,
    workspaceId: 'ws-personal',
    userId,
    role: 'contributor',
    status,
    joinedAt: new Date(),
  });
}

describe('personal invite quota', () => {
  it('allows up to PERSONAL_INVITE_LIMIT mates', async () => {
    expect(PERSONAL_INVITE_LIMIT).toBe(2);
    const owner = oid();
    seedUser(owner, 'personal');
    const s1 = oid();
    const s2 = oid();
    seedProject(s1, owner);
    seedProject(s2, owner);
    const mateA = oid();
    const mateB = oid();
    seedUser(mateA);
    seedUser(mateB);
    seedMember(s1, mateA);
    expect(await countPersonalInvitees(owner)).toBe(1);
    await assertPersonalInviteQuota(owner, mateB);
    seedMember(s2, mateB);
    expect(await countPersonalInvitees(owner)).toBe(2);
  });

  it('counts a mate in two spaces only once', async () => {
    const owner = oid();
    seedUser(owner, 'personal');
    const s1 = oid();
    const s2 = oid();
    seedProject(s1, owner);
    seedProject(s2, owner);
    const mate = oid();
    seedUser(mate);
    seedMember(s1, mate);
    seedMember(s2, mate);
    expect(await countPersonalInvitees(owner)).toBe(1);
  });

  it('ignores org-linked spaces, suspended members, and the owner', async () => {
    const owner = oid();
    seedUser(owner, 'personal');
    const orgSpace = oid();
    seedProject(orgSpace, owner, oid());
    const mate = oid();
    seedUser(mate);
    seedMember(orgSpace, mate);
    seedMember(orgSpace, owner, 'suspended');
    expect(await countPersonalInvitees(owner)).toBe(0);
  });

  it('throws 403 for the third mate', async () => {
    const owner = oid();
    seedUser(owner, 'personal');
    const s1 = oid();
    seedProject(s1, owner);
    seedMember(s1, oid());
    seedMember(s1, oid());
    await expect(assertPersonalInviteQuota(owner, oid())).rejects.toMatchObject({ status: 403 });
  });

  it('does not cap team-owned spaces', async () => {
    const owner = oid();
    seedUser(owner, 'team');
    const s1 = oid();
    seedProject(s1, owner);
    seedMember(s1, oid());
    seedMember(s1, oid());
    seedMember(s1, oid());
    await expect(assertSpaceInviteQuota(s1, oid())).resolves.toBeUndefined();
  });

  it('enforces the cap through assertSpaceInviteQuota on personal spaces', async () => {
    const owner = oid();
    seedUser(owner, 'personal');
    const s1 = oid();
    seedProject(s1, owner);
    seedMember(s1, oid());
    seedMember(s1, oid());
    await expect(assertSpaceInviteQuota(s1, oid())).rejects.toThrow(/up to 2 people/);
  });
});
