import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateDailyStandup,
  generateSprintDigest,
  detectIntent,
  sendAiChatMessage,
  streamAiChatMessage,
} from '../index';
import { devStore } from '../../devStore';

describe('AI Standup & Sprint Digest Generator (Option 3)', () => {
  const workspaceId = 'ws-test-digest-1';
  const projectId = 'proj-test-digest-1';
  const user1 = 'user-standup-lead';
  const user2 = 'user-standup-eng';

  beforeEach(() => {
    // Clear and seed test store
    devStore.tasks.clear();
    devStore.sprints.clear();
    devStore.projectMembers.clear();
    devStore.users.clear();

    // Seed users
    devStore.users.set(user1, {
      _id: user1,
      id: user1,
      name: 'Farhan Lead',
      email: 'farhan@klyro.io',
    });
    devStore.users.set(user2, {
      _id: user2,
      id: user2,
      name: 'Elena Engineer',
      email: 'elena@klyro.io',
    });

    // Seed project members
    devStore.projectMembers.set('pm-1', {
      _id: 'pm-1',
      projectId,
      userId: user1,
      role: 'owner',
    });
    devStore.projectMembers.set('pm-2', {
      _id: 'pm-2',
      projectId,
      userId: user2,
      role: 'contributor',
    });

    // Seed Sprint
    const now = Date.now();
    devStore.sprints.set('sprint-101', {
      _id: 'sprint-101',
      id: 'sprint-101',
      projectId,
      workspaceId,
      name: 'Sprint 24: Core Platform',
      status: 'active',
      startDate: new Date(now - 4 * 86400000).toISOString(),
      endDate: new Date(now + 6 * 86400000).toISOString(),
    });

    // Seed Tasks
    // User 1 tasks
    devStore.tasks.set('t-1', {
      _id: 't-1',
      id: 't-1',
      workspaceId,
      projectId,
      sprintId: 'sprint-101',
      assigneeId: user1,
      key: 'KLY-101',
      title: 'SSE Streaming Endpoint',
      status: 'done',
      storyPoints: 5,
      updatedAt: new Date(),
    });
    devStore.tasks.set('t-2', {
      _id: 't-2',
      id: 't-2',
      workspaceId,
      projectId,
      sprintId: 'sprint-101',
      assigneeId: user1,
      key: 'KLY-102',
      title: 'Sprint Digest Backend Service',
      status: 'in_progress',
      priority: 'high',
      storyPoints: 8,
      vcsCommits: [{ sha: 'c1103a2', message: 'feat: sse streaming' }],
      vcsPullRequests: [{ prNumber: 30, title: 'feat: sse streaming', status: 'open' }],
      updatedAt: new Date(),
    });

    // User 2 tasks
    devStore.tasks.set('t-3', {
      _id: 't-3',
      id: 't-3',
      workspaceId,
      projectId,
      sprintId: 'sprint-101',
      assigneeId: user2,
      key: 'KLY-103',
      title: 'Figma Canvas Zoom Controller',
      status: 'done',
      storyPoints: 3,
      updatedAt: new Date(),
    });
    devStore.tasks.set('t-4', {
      _id: 't-4',
      id: 't-4',
      workspaceId,
      projectId,
      sprintId: 'sprint-101',
      assigneeId: user2,
      key: 'KLY-104',
      title: 'Database Sharding Infrastructure',
      status: 'blocked',
      priority: 'urgent',
      storyPoints: 8,
      blockedBy: ['t-ext'],
      updatedAt: new Date(),
    });
  });

  describe('Personal Daily Standup', () => {
    it('generates user scope standup with completed, in-flight, and citations', async () => {
      const result = await generateDailyStandup(user1, workspaceId, projectId, { scope: 'user' });

      expect(result.scope).toBe('user');
      expect(result.yesterday.length).toBeGreaterThanOrEqual(1);
      expect(result.yesterday[0].key).toBe('KLY-101');
      expect(result.today.length).toBeGreaterThanOrEqual(1);
      expect(result.today[0].key).toBe('KLY-102');
      expect(result.summaryText).toContain('**Yesterday:**');
      expect(result.summaryText).toContain('**Today:**');
      expect(result.summaryText).toContain('KLY-101');
      expect(result.citations).toBeDefined();
      expect(result.citations!.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Team Standup Digest', () => {
    it('generates per-member breakdown and aggregates team blockers', async () => {
      const result = await generateDailyStandup(user1, workspaceId, projectId, { scope: 'team' });

      expect(result.scope).toBe('team');
      expect(result.teamMembers).toBeDefined();
      expect(result.teamMembers!.length).toBe(2);

      const farhan = result.teamMembers!.find((m) => m.userId === user1);
      expect(farhan).toBeDefined();
      expect(farhan!.userName).toBe('Farhan Lead');
      expect(farhan!.yesterday.length).toBe(1);
      expect(farhan!.today.length).toBe(1);

      const elena = result.teamMembers!.find((m) => m.userId === user2);
      expect(elena).toBeDefined();
      expect(elena!.userName).toBe('Elena Engineer');
      expect(elena!.blockers.length).toBe(1);
      expect(elena!.blockers[0].key).toBe('KLY-104');

      expect(result.blockers.length).toBeGreaterThanOrEqual(1);
      expect(result.summaryText).toContain('Team Standup Digest');
      expect(result.summaryText).toContain('Farhan Lead');
      expect(result.summaryText).toContain('Elena Engineer');
      expect(result.summaryText).toContain('KLY-104');
    });
  });

  describe('Sprint Digest & Health Analyzer', () => {
    it('computes accurate velocity, burndown status, and rollover risks', async () => {
      const digest = await generateSprintDigest(user1, workspaceId, projectId, 'sprint-101');

      expect(digest.sprintName).toBe('Sprint 24: Core Platform');
      expect(digest.totalPoints).toBe(24); // 5 + 8 + 3 + 8
      expect(digest.completedPoints).toBe(8); // 5 + 3
      expect(digest.remainingPoints).toBe(16);
      expect(digest.totalTasks).toBe(4);
      expect(digest.completedTasks).toBe(2);
      expect(digest.remainingTasks).toBe(2);
      expect(digest.progressPercent).toBe(33); // 8/24 = 33%
      expect(digest.daysRemaining).toBeGreaterThanOrEqual(5);
      expect(['on_track', 'at_risk', 'behind']).toContain(digest.burndownStatus);

      // Rollover risks: t-2 has 8 pts (high effort), t-4 is blocked & urgent
      expect(digest.rolloverRisks.length).toBeGreaterThanOrEqual(2);
      const blockedRisk = digest.rolloverRisks.find((r) => r.key === 'KLY-104');
      expect(blockedRisk).toBeDefined();
      expect(blockedRisk!.reason).toContain('blocked');

      // Completed highlights
      expect(digest.completedHighlights.length).toBe(2);

      // VCS activity
      expect(digest.recentCommitsCount).toBe(1);
      expect(digest.openPrsCount).toBe(1);

      // Actionable recommendations
      expect(digest.recommendations.length).toBeGreaterThanOrEqual(3);
    });

    it('generates sprint standup via generateDailyStandup with sprint scope', async () => {
      const result = await generateDailyStandup(user1, workspaceId, projectId, {
        scope: 'sprint',
        sprintId: 'sprint-101',
      });

      expect(result.scope).toBe('sprint');
      expect(result.sprintDigest).toBeDefined();
      expect(result.sprintDigest!.sprintName).toBe('Sprint 24: Core Platform');
      expect(result.summaryText).toContain('Sprint Digest: Sprint 24: Core Platform');
      expect(result.summaryText).toContain('Completed Highlights');
      expect(result.summaryText).toContain('Rollover Risks');
      expect(result.citations!.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Intent Detection & Chat Integration', () => {
    it('accurately identifies sprint_digest vs standup intents', () => {
      expect(detectIntent('Give me a sprint digest')).toBe('sprint_digest');
      expect(detectIntent('What is our sprint status and burndown?')).toBe('sprint_digest');
      expect(detectIntent('How is the sprint health looking?')).toBe('sprint_digest');

      expect(detectIntent('Generate my daily standup')).toBe('standup');
      expect(detectIntent('What did the team do yesterday?')).toBe('standup');
      expect(detectIntent('Prepare scrum update')).toBe('standup');
    });

    it('responds to sprint_digest via sendAiChatMessage with citations', async () => {
      const response = await sendAiChatMessage(user1, {
        message: 'Give me a sprint digest for this project',
        workspaceId,
        projectId,
      });

      expect(response.intent).toBe('sprint_digest');
      expect(response.answer).toContain('Sprint Digest');
      expect(response.answer).toContain('Tactical Recommendations');
      expect(response.citations).toBeDefined();
      expect(response.citations!.length).toBeGreaterThanOrEqual(1);
    });

    it('streams team standup via streamAiChatMessage', async () => {
      const chunks: string[] = [];
      const response = await streamAiChatMessage(
        user1,
        {
          message: 'Generate team standup update',
          workspaceId,
          projectId,
          stream: true,
        },
        async (event) => {
          if (event.type === 'chunk') chunks.push(event.text);
        }
      );

      expect(response.intent).toBe('standup');
      expect(response.answer).toContain('Team Standup');
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.join('')).toBe(response.answer);
    });
  });
});
