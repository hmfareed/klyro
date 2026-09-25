/**
 * Database Seed Script (Doc 09)
 * Creates: 1 super admin, 3 users, 1 workspace, 2 projects, tasks, milestones, labels, roadmap.
 * Run: node --import tsx packages/db/src/seed.ts
 */
import mongoose from 'mongoose';
import { connectDB } from './connect';
import {
  User,
  Workspace,
  WorkspaceMember,
  Project,
  ProjectMember,
  Task,
  Milestone,
  Label,
  Roadmap,
  RoadmapItem,
} from './models';

async function seed() {
  console.log('[SEED] Connecting to MongoDB...');
  await connectDB();
  console.log('[SEED] Connected. Clearing existing data...');

  // Clear all collections
  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    WorkspaceMember.deleteMany({}),
    Project.deleteMany({}),
    ProjectMember.deleteMany({}),
    Task.deleteMany({}),
    Milestone.deleteMany({}),
    Label.deleteMany({}),
    Roadmap.deleteMany({}),
    RoadmapItem.deleteMany({}),
  ]);

  console.log('[SEED] Creating users...');

  // Passwords are pre-hashed for "Password123!" using bcrypt cost 10
  const passwordHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

  const [superAdmin, alice, bob, carol] = await User.create([
    {
      email: 'admin@klyro.dev',
      passwordHash,
      username: 'admin',
      name: 'Super Admin',
      avatarUrl: '/avatars/system-1.png',
      platformRole: 'super_admin',
      status: 'active',
      skills: ['management', 'security'],
      interests: ['platform'],
      onboardingCompleted: true,
    },
    {
      email: 'alice@klyro.dev',
      passwordHash,
      username: 'alice',
      name: 'Alice Chen',
      headline: 'Full-Stack Engineer',
      avatarUrl: '/avatars/dev-1.png',
      platformRole: 'user',
      status: 'active',
      skills: ['typescript', 'react', 'node.js'],
      interests: ['frontend', 'ai'],
      onboardingCompleted: true,
    },
    {
      email: 'bob@klyro.dev',
      passwordHash,
      username: 'bob',
      name: 'Bob Williams',
      headline: 'Backend Developer',
      avatarUrl: '/avatars/dev-2.png',
      platformRole: 'user',
      status: 'active',
      skills: ['python', 'go', 'mongodb'],
      interests: ['backend', 'devops'],
      onboardingCompleted: true,
    },
    {
      email: 'carol@klyro.dev',
      passwordHash,
      username: 'carol',
      name: 'Carol Martinez',
      headline: 'Product Designer',
      avatarUrl: '/avatars/dev-3.png',
      platformRole: 'user',
      status: 'active',
      skills: ['figma', 'ux', 'css'],
      interests: ['design', 'frontend'],
      onboardingCompleted: true,
    },
  ]);

  console.log('[SEED] Creating workspace...');

  const workspace = await Workspace.create({
    name: 'Klyro Team',
    slug: 'klyro-team',
    ownerId: alice._id,
    plan: 'pro',
    counters: { members: 4, projects: 2, storageBytes: 0 },
  });

  await WorkspaceMember.create([
    { workspaceId: workspace._id, userId: alice._id, role: 'owner', status: 'active' },
    { workspaceId: workspace._id, userId: bob._id, role: 'admin', status: 'active' },
    { workspaceId: workspace._id, userId: carol._id, role: 'member', status: 'active' },
    { workspaceId: workspace._id, userId: superAdmin._id, role: 'member', status: 'active' },
  ]);

  console.log('[SEED] Creating projects...');

  const publicProject = await Project.create({
    workspaceId: workspace._id,
    ownerId: alice._id,
    name: 'Klyro Platform',
    slug: 'klyro-platform',
    key: 'KLY',
    description: 'The main Klyro platform — project management for software teams.',
    color: '#6366f1',
    icon: 'rocket',
    visibility: 'public',
    status: 'active',
    tags: ['typescript', 'nextjs', 'mongodb'],
    taskSeq: 0,
  });

  const privateProject = await Project.create({
    workspaceId: workspace._id,
    ownerId: alice._id,
    name: 'Internal Ops',
    slug: 'internal-ops',
    key: 'OPS',
    description: 'Internal operations and infrastructure management.',
    color: '#f59e0b',
    icon: 'settings',
    visibility: 'workspace',
    status: 'active',
    tags: ['infra', 'devops'],
    taskSeq: 0,
  });

  // Add project members
  await ProjectMember.create([
    { projectId: publicProject._id, workspaceId: workspace._id, userId: alice._id, role: 'owner' },
    { projectId: publicProject._id, workspaceId: workspace._id, userId: bob._id, role: 'maintainer' },
    { projectId: publicProject._id, workspaceId: workspace._id, userId: carol._id, role: 'contributor' },
    { projectId: privateProject._id, workspaceId: workspace._id, userId: alice._id, role: 'owner' },
    { projectId: privateProject._id, workspaceId: workspace._id, userId: bob._id, role: 'maintainer' },
  ]);

  console.log('[SEED] Creating labels...');

  const [bugLabel, featureLabel, choreLabel, uiLabel] = await Label.create([
    { projectId: publicProject._id, name: 'bug', color: '#ef4444' },
    { projectId: publicProject._id, name: 'feature', color: '#22c55e' },
    { projectId: publicProject._id, name: 'chore', color: '#6b7280' },
    { projectId: publicProject._id, name: 'ui', color: '#8b5cf6' },
  ]);

  console.log('[SEED] Creating milestones...');

  const [mvpMilestone, betaMilestone] = await Milestone.create([
    {
      projectId: publicProject._id,
      title: 'MVP Launch',
      description: 'Core features ready for beta testers.',
      dueDate: new Date('2027-01-15'),
      status: 'in_progress',
      order: 0,
      progress: { total: 6, done: 2, percent: 33 },
    },
    {
      projectId: publicProject._id,
      title: 'Public Beta',
      description: 'Open registration for all users.',
      dueDate: new Date('2027-03-01'),
      status: 'open',
      order: 1,
    },
  ]);

  console.log('[SEED] Creating tasks...');

  const tasks = [
    { title: 'Set up authentication', status: 'done', priority: 'high', type: 'task' },
    { title: 'Design landing page', status: 'done', priority: 'high', type: 'task' },
    { title: 'Build Kanban board UI', status: 'in_progress', priority: 'high', type: 'feature' },
    { title: 'Implement task CRUD API', status: 'in_progress', priority: 'urgent', type: 'task' },
    { title: 'Fix avatar upload bug', status: 'todo', priority: 'medium', type: 'bug' },
    { title: 'Add roadmap timeline view', status: 'todo', priority: 'medium', type: 'feature' },
    { title: 'Set up CI/CD pipeline', status: 'backlog', priority: 'low', type: 'chore' },
    { title: 'Write API documentation', status: 'backlog', priority: 'low', type: 'chore' },
  ];

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const seq = i + 1;
    await Task.create({
      projectId: publicProject._id,
      workspaceId: workspace._id,
      number: seq,
      key: `KLY-${seq}`,
      title: t.title,
      description: '',
      type: t.type,
      status: t.status,
      priority: t.priority,
      assigneeIds: [i % 2 === 0 ? alice._id : bob._id],
      reporterId: alice._id,
      labelIds: t.type === 'bug' ? [bugLabel._id] : t.type === 'feature' ? [featureLabel._id] : [],
      milestoneId: seq <= 6 ? mvpMilestone._id : undefined,
      boardOrder: `0|${String.fromCharCode(97 + i)}zzzzz:`,
      spentSeconds: 0,
    });
  }

  // Update project taskSeq
  await Project.updateOne({ _id: publicProject._id }, { $set: { taskSeq: tasks.length } });

  // Update progress
  await Project.updateOne({ _id: publicProject._id }, {
    $set: {
      'progress.percent': 25,
      'progress.counts': { total: 8, done: 2, inProgress: 2, blocked: 0, overdue: 0 },
      'counters.members': 3,
    },
  });

  console.log('[SEED] Creating roadmap...');

  const roadmap = await Roadmap.create({
    projectId: publicProject._id,
    name: 'Product Roadmap',
    description: 'High-level delivery plan for Klyro.',
    lanes: [
      { id: 'core', name: 'Core Platform', color: 'blue', order: 0 },
      { id: 'collab', name: 'Collaboration', color: 'green', order: 1 },
      { id: 'ai', name: 'AI & Intelligence', color: 'violet', order: 2 },
    ],
    viewDefaults: { mode: 'timeline', zoom: 'month', showDependencies: true, showIcons: true, showProgress: true },
  });

  await RoadmapItem.create([
    {
      roadmapId: roadmap._id, projectId: publicProject._id,
      type: 'milestone', title: 'MVP Launch', laneId: 'core',
      start: new Date('2027-01-15'), status: 'in_progress',
      icon: 'flag', color: 'blue', progress: 33,
      milestoneId: mvpMilestone._id,
    },
    {
      roadmapId: roadmap._id, projectId: publicProject._id,
      type: 'feature', title: 'Task Management', laneId: 'core',
      start: new Date('2026-10-01'), end: new Date('2026-11-15'), status: 'in_progress',
      icon: 'check-square', color: 'blue', progress: 50,
    },
    {
      roadmapId: roadmap._id, projectId: publicProject._id,
      type: 'feature', title: 'Realtime Chat', laneId: 'collab',
      start: new Date('2026-11-01'), end: new Date('2026-12-15'), status: 'planned',
      icon: 'message-circle', color: 'green', progress: 0,
    },
    {
      roadmapId: roadmap._id, projectId: publicProject._id,
      type: 'epic', title: 'AI Assistant', laneId: 'ai',
      start: new Date('2026-12-01'), end: new Date('2027-01-15'), status: 'planned',
      icon: 'sparkles', color: 'violet', progress: 0,
    },
    {
      roadmapId: roadmap._id, projectId: publicProject._id,
      type: 'release', title: 'v1.0.0', laneId: 'core',
      start: new Date('2027-01-15'), status: 'planned',
      icon: 'rocket', color: 'amber', progress: 0,
    },
  ]);

  console.log('[SEED] ✅ Seed complete!');
  console.log(`  Users: ${await User.countDocuments()}`);
  console.log(`  Workspaces: ${await Workspace.countDocuments()}`);
  console.log(`  Projects: ${await Project.countDocuments()}`);
  console.log(`  Tasks: ${await Task.countDocuments()}`);
  console.log(`  Milestones: ${await Milestone.countDocuments()}`);
  console.log(`  Labels: ${await Label.countDocuments()}`);
  console.log(`  Roadmaps: ${await Roadmap.countDocuments()}`);
  console.log(`  Roadmap Items: ${await RoadmapItem.countDocuments()}`);
  console.log('\n  Login credentials:');
  console.log('  Email: alice@klyro.dev');
  console.log('  Password: Password123!');
  console.log(`  Workspace slug: klyro-team`);

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[SEED] ❌ Error:', err);
  process.exit(1);
});
