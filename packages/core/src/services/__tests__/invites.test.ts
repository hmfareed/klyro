import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import {
  addProjectMember,
  acceptProjectInvite,
  declineProjectInvite,
  getProjectInvitees,
} from '../projectService';

const oid = () => new mongoose.Types.ObjectId().toString();
const WS = 'ws-invites';

function seedOwner(id: string, accountType: 'personal' | 'team' = 'personal') {
  devStore.users.set(id, {
    _id: id,
    id,
    email: `${id}@test.co`,
    name: 'Owner',
    username: `owner_${id.slice(-4)}`,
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
  devStore.workspaces.set(WS, {
    _id: WS,
    id: WS,
    name: 'Invite WS',
    slug: 'invite-ws',
    ownerId: id,
    plan: 'free',
    kind: 'personal',
    taskSeq: 0,
    counters: { members: 1, projects: 1, storageBytes: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function seedMate(id: string, name: string) {
  devStore.users.set(id, {
    _id: id,
    id,
    email: `${id}@test.co`,
    name,
    username: `mate_${id.slice(-4)}`,
    accountType: 'personal',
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

function seedSpace(id: string, ownerId: string) {
  devStore.projects.set(id, {
    _id: id,
    id,
    workspaceId: WS,
    ownerId,
    organizationId: null,
    name: `Space ${id.slice(-4)}`,
    counters: { members: 1 },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

function spaceNotifs(userId: string, type: string) {
  return [...devStore.notifications.values()].filter(
    (n: any) => String(n.userId) === userId && n.type === type
  );
}

describe('space invite accept flow', () => {
  it('invites pend (no access, no count) and notify the mate', async () => {
    const owner = oid();
    seedOwner(owner);
    const space = oid();
    seedSpace(space, owner);
    const mate = oid();
    seedMate(mate, 'Mate One');

    const member: any = await addProjectMember(space, WS, mate, 'contributor', owner);
    expect(member.status).toBe('invited');
    expect(devStore.projects.get(space).counters.members).toBe(1);

    const pings = spaceNotifs(mate, 'SPACE_INVITATION');
    expect(pings).toHaveLength(1);
    expect(pings[0].status).toBe('pending');
  });

  it('accept flips active, counts, and tells the owner', async () => {
    const owner = oid();
    seedOwner(owner);
    const space = oid();
    seedSpace(space, owner);
    const mate = oid();
    seedMate(mate, 'Mate Two');

    await addProjectMember(space, WS, mate, 'contributor', owner);
    const accepted: any = await acceptProjectInvite(space, mate);
    expect(accepted.status).toBe('active');
    expect(devStore.projects.get(space).counters.members).toBe(2);

    const ownerPings = spaceNotifs(owner, 'SPACE_INVITATION_ACCEPTED');
    expect(ownerPings).toHaveLength(1);
    const mateNotes = spaceNotifs(mate, 'SPACE_INVITATION');
    expect(mateNotes[0].status).toBe('accepted');
  });

  it('decline removes the row and tells the owner', async () => {
    const owner = oid();
    seedOwner(owner);
    const space = oid();
    seedSpace(space, owner);
    const mate = oid();
    seedMate(mate, 'Mate Three');

    await addProjectMember(space, WS, mate, 'contributor', owner);
    await declineProjectInvite(space, mate);
    expect(devStore.projectMembers.get(`${space}:${mate}`)).toBeUndefined();

    const ownerPings = spaceNotifs(owner, 'SPACE_INVITATION_DECLINED');
    expect(ownerPings).toHaveLength(1);
  });

  it('duplicate invites are rejected while pending', async () => {
    const owner = oid();
    seedOwner(owner);
    const space = oid();
    seedSpace(space, owner);
    const mate = oid();
    seedMate(mate, 'Mate Four');

    await addProjectMember(space, WS, mate, 'contributor', owner);
    await expect(addProjectMember(space, WS, mate, 'contributor', owner)).rejects.toThrow(/pending/i);
    const invites = await getProjectInvitees(space);
    expect(invites.map((i: any) => String(i.userId))).toContain(mate);
  });

  it('pending invites do not consume quota, but the third accept is refused', async () => {
    const owner = oid();
    seedOwner(owner);
    const space = oid();
    seedSpace(space, owner);
    const a = oid();
    const b = oid();
    const c = oid();
    seedMate(a, 'A');
    seedMate(b, 'B');
    seedMate(c, 'C');

    await addProjectMember(space, WS, a, 'contributor', owner);
    await addProjectMember(space, WS, b, 'contributor', owner);
    // Pending mates are not members yet — a third invite still goes out.
    await addProjectMember(space, WS, c, 'contributor', owner);

    await acceptProjectInvite(space, a);
    await acceptProjectInvite(space, b);
    await expect(acceptProjectInvite(space, c)).rejects.toMatchObject({ status: 403 });
    // Still pending, still visible to the owner.
    expect((await getProjectInvitees(space)).map((i: any) => String(i.userId))).toContain(c);
  });
});
