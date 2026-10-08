import { describe, it, expect, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import { createProject, getProjectById } from '../projectService';
import { createTeam, loadTeam } from '../teamService';
import {
  createRoadmap,
  createRoadmapItemFromTask,
  buildRoadmapExport,
  renderRoadmapExportSVG,
} from '../roadmapService';
import {
  createMilestone,
  getProjectMilestones,
  updateMilestone,
} from '../milestoneService';
import {
  createTask,
  addTaskDependency,
  getTaskDependencies,
  updateTask,
  getTaskById,
} from '../taskService';
import { createComment, getEntityComments } from '../commentService';
import {
  createMeeting,
  addActionItem,
  convertActionItemToTask,
  getMeetingById,
} from '../meetingService';
import {
  linkProjectRepository,
  addBranchToTask,
  addPullRequestToTask,
  handleGitHubWebhook,
  getTaskVcsInfo,
} from '../vcsService';
import {
  createRule,
  triggerAutomations,
} from '../automationService';
import {
  createOrUpdateDeployment,
  getTaskDeployments,
} from '../deploymentService';

describe('Section 17: Complete Real-World Klyro Workflow Integration Tests', () => {
  let wsId: string;
  let orgId: string;
  let userId: string;

  beforeEach(() => {
    wsId = new mongoose.Types.ObjectId().toString();
    orgId = new mongoose.Types.ObjectId().toString();
    userId = new mongoose.Types.ObjectId().toString();

    // 1. Seed user
    devStore.users.set(userId, {
      _id: userId,
      id: userId,
      username: 'fareed',
      name: 'Mohammed Fareed',
      email: 'fareed@klyro.io',
      accountType: 'team',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // 2. Seed workspace
    devStore.workspaces.set(wsId, {
      _id: wsId,
      id: wsId,
      name: 'Klyro Engineering',
      slug: 'klyro-engineering',
      ownerId: userId,
      plan: 'enterprise',
      kind: 'organization',
      taskSeq: 0,
      counters: { members: 1, projects: 0, storageBytes: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    devStore.workspaceMembers.set(`${wsId}:${userId}`, {
      id: `${wsId}:${userId}`,
      workspaceId: wsId,
      userId,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });

    // 3. Seed organization
    devStore.organizations.set(orgId, {
      _id: orgId,
      id: orgId,
      name: 'Klyro Organization',
      slug: 'klyro-organization',
      createdBy: userId,
      plan: 'enterprise',
      counters: { members: 1, teams: 0, projects: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    devStore.organizationMembers.set(`${orgId}:${userId}`, {
      id: `${orgId}:${userId}`,
      organizationId: orgId,
      userId,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
    });
  });

  it('executes full Section 17 lifecycle: Project -> Teams -> Roadmap -> Milestone -> Tasks DAG -> Comment -> Meeting & Action Item -> VCS -> Merged Automation -> Deployment -> 100% Milestone -> Roadmap Export', async () => {
    // =========================================================================
    // Step 1: Project Creation ("Klyro Platform", key KLY)
    // =========================================================================
    const project = await createProject(wsId, userId, {
      name: 'Klyro Platform',
      key: 'KLY',
      description: 'Core platform authentication and infrastructure',
      organizationId: orgId,
    });

    expect(project).toBeDefined();
    expect(project.name).toBe('Klyro Platform');
    expect(project.key).toBe('KLY');

    // Seed taskSeq to 139 so the first task created becomes KLY-140 matching Section 17 specs
    const projEntry = devStore.projects.get(project.id);
    expect(projEntry).toBeDefined();
    projEntry.taskSeq = 139;

    // =========================================================================
    // Step 2: Team Setup ("Front End Team" & "Back End Team")
    // =========================================================================
    const frontEndTeam = await createTeam(userId, {
      name: 'Front End Team',
      organizationId: orgId,
      workspaceId: wsId,
      description: 'Client apps and design system engineers',
      scope: 'organization',
      color: '#2563EB',
      icon: 'code',
      autoAddMembersToProjects: false,
    });
    expect(frontEndTeam.name).toBe('Front End Team');

    const backEndTeam = await createTeam(userId, {
      name: 'Back End Team',
      organizationId: orgId,
      workspaceId: wsId,
      description: 'API services and distributed backend engineers',
      scope: 'organization',
      color: '#10B981',
      icon: 'layers',
      autoAddMembersToProjects: false,
    });
    expect(backEndTeam.name).toBe('Back End Team');

    // =========================================================================
    // Step 3: Roadmap Creation ("Authentication")
    // =========================================================================
    const roadmap = await createRoadmap(
      project.id,
      {
        name: 'Authentication',
        description: 'Next-generation auth and identity roadmap',
      },
      { ownerId: userId }
    );
    expect(roadmap.name).toBe('Authentication');
    expect(roadmap.projectId).toBe(project.id);

    // =========================================================================
    // Step 4: Milestone Definition ("Authentication v2")
    // =========================================================================
    const milestoneDueDate = new Date(Date.now() + 14 * 86400000).toISOString();
    const milestone = await createMilestone(project.id, {
      title: 'Authentication v2',
      description: 'Full OAuth2, JWT refresh rotation, and UI integration',
      dueDate: milestoneDueDate,
      status: 'open',
    });
    expect(milestone.title).toBe('Authentication v2');
    expect(milestone.status).toBe('open');

    // =========================================================================
    // Step 5: Tasks Creation & Linear Dependency Chain with Circular Prevention
    // KLY-140: Database authentication model
    // KLY-141: Authentication API
    // KLY-142: Authentication UI
    // KLY-143: Testing
    // Linear dependencies: KLY-140 -> KLY-141 -> KLY-142 -> KLY-143
    // =========================================================================
    const task140 = await createTask(project.id, wsId, userId, {
      title: 'Database authentication model',
      milestoneId: milestone.id,
      status: 'todo',
      priority: 'high',
    });
    expect(task140.key).toBe('KLY-140');
    expect(task140.title).toBe('Database authentication model');

    const task141 = await createTask(project.id, wsId, userId, {
      title: 'Authentication API',
      milestoneId: milestone.id,
      status: 'todo',
      priority: 'high',
    });
    expect(task141.key).toBe('KLY-141');

    const task142 = await createTask(project.id, wsId, userId, {
      title: 'Authentication UI',
      milestoneId: milestone.id,
      status: 'todo',
      priority: 'medium',
    });
    expect(task142.key).toBe('KLY-142');

    const task143 = await createTask(project.id, wsId, userId, {
      title: 'Testing',
      milestoneId: milestone.id,
      status: 'todo',
      priority: 'medium',
    });
    expect(task143.key).toBe('KLY-143');

    // Establish linear dependencies
    // KLY-141 is blocked by KLY-140
    await addTaskDependency(task141.id, task140.id);
    // KLY-142 is blocked by KLY-141
    await addTaskDependency(task142.id, task141.id);
    // KLY-143 is blocked by KLY-142
    await addTaskDependency(task143.id, task142.id);

    // Verify circular dependency detection: KLY-140 cannot depend on KLY-143 (creates 140->141->142->143->140 cycle)
    await expect(addTaskDependency(task140.id, task143.id)).rejects.toThrow(
      /circular dependency detected/i
    );

    // Verify initial dependency blocking status for KLY-141 and KLY-142
    const deps141 = await getTaskDependencies(task141.id);
    expect(deps141.isBlocked).toBe(true);
    expect(deps141.unresolvedBlockersCount).toBe(1);
    expect(deps141.blockedBy[0].key).toBe('KLY-140');

    const deps142 = await getTaskDependencies(task142.id);
    expect(deps142.isBlocked).toBe(true);
    expect(deps142.unresolvedBlockersCount).toBe(1);
    expect(deps142.blockedBy[0].key).toBe('KLY-141');

    // Add tasks onto Roadmap Canvas as interactive items
    const rmItem140 = await createRoadmapItemFromTask(roadmap.id, task140.id, {
      laneId: 'backend',
      position: { x: 80, y: 120 },
    });
    const rmItem141 = await createRoadmapItemFromTask(roadmap.id, task141.id, {
      laneId: 'backend',
      position: { x: 300, y: 120 },
    });
    const rmItem142 = await createRoadmapItemFromTask(roadmap.id, task142.id, {
      laneId: 'frontend',
      position: { x: 520, y: 220 },
    });
    const rmItem143 = await createRoadmapItemFromTask(roadmap.id, task143.id, {
      laneId: 'core',
      position: { x: 740, y: 320 },
    });

    expect(rmItem140.type).toBe('task');
    expect(rmItem141.linkedTaskId).toBe(task141.id);
    expect(rmItem142.laneId).toBe('frontend');
    expect(rmItem143.title).toContain('KLY-143');

    // =========================================================================
    // Step 6: Chat / Comment Linked to Task KLY-141
    // Someone says: "We should use refresh token rotation."
    // =========================================================================
    const commentBody = 'We should use refresh token rotation.';
    const comment = await createComment('task', task141.id, userId, {
      body: commentBody,
    });
    expect(comment.body).toBe(commentBody);

    const taskComments = await getEntityComments('task', task141.id);
    expect(taskComments.length).toBe(1);
    expect(taskComments[0].body).toBe(commentBody);

    // =========================================================================
    // Step 7 & 8: Meeting Scheduling & Action Item -> Task KLY-144
    // Schedule: "Authentication Architecture Review"
    // Action item: "Implement refresh token rotation."
    // User confirms -> Creates KLY-144
    // =========================================================================
    const meeting = await createMeeting(wsId, userId, {
      title: 'Authentication Architecture Review',
      projectId: project.id,
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date(Date.now() + 3600000).toISOString(),
      timezone: 'UTC',
      participantIds: [userId],
      agenda: [
        {
          id: 'agenda-1',
          text: 'Review token refresh rotation security and revocation strategy',
          done: false,
          order: 0,
        },
      ],
      notes: 'Team agreed on rotating refresh tokens with 7-day TTL and sliding session.',
    });
    expect(meeting.title).toBe('Authentication Architecture Review');

    // Add action item to the meeting
    const actionItemText = 'Implement refresh token rotation.';
    await addActionItem(meeting.id, actionItemText, userId);

    const meetingAfterActionItem = await getMeetingById(meeting.id);
    expect(meetingAfterActionItem.actionItems?.length).toBe(1);
    const actionItem = meetingAfterActionItem.actionItems[0];
    expect(actionItem.text).toBe(actionItemText);
    expect(actionItem.done).toBe(false);

    // 1-click convert action item to task
    const conversionResult = await convertActionItemToTask(
      meeting.id,
      actionItem.id,
      project.id,
      userId
    );
    expect(conversionResult.success).toBe(true);

    const task144 = await getTaskById(conversionResult.taskId);
    expect(task144).toBeDefined();
    expect(task144.key).toBe('KLY-144');
    expect(task144.title).toBe(actionItemText);

    // Meeting action item should now be marked done and carry linked taskId
    const meetingAfterConversion = await getMeetingById(meeting.id);
    const updatedActionItem = meetingAfterConversion.actionItems[0];
    expect(updatedActionItem.done).toBe(true);
    expect(updatedActionItem.taskId).toBe(task144.id);

    // =========================================================================
    // Step 9 & 10: GitHub VCS Integration
    // Link repository: klyro/platform
    // Branch: feature/KLY-141-auth-api
    // PR #87: KLY-141 Authentication API
    // =========================================================================
    const repo = await linkProjectRepository(
      project.id,
      {
        fullName: 'klyro/platform',
        defaultBranch: 'main',
        isPrivate: true,
      },
      userId
    );
    expect(repo.fullName).toBe('klyro/platform');

    await addBranchToTask(task141.id, {
      name: 'feature/KLY-141-auth-api',
      url: 'https://github.com/klyro/platform/tree/feature/KLY-141-auth-api',
    });

    await addPullRequestToTask(task141.id, {
      number: 87,
      title: 'KLY-141 Authentication API',
      url: 'https://github.com/klyro/platform/pull/87',
      branch: 'feature/KLY-141-auth-api',
      state: 'open',
    });

    const vcsInfo = await getTaskVcsInfo(task141.id);
    expect(vcsInfo.branches.some((b) => b.name === 'feature/KLY-141-auth-api')).toBe(true);
    expect(vcsInfo.pullRequests.some((p) => p.number === 87)).toBe(true);

    // =========================================================================
    // Step 11 & 12: PR Merged Webhook & Automation Engine Execution
    // Automation: PR merged -> KLY-141 status flips to 'done' -> KLY-142 unblocks
    // =========================================================================
    await createRule(
      wsId,
      {
        name: 'Auto-complete task when PR merged',
        description: 'Move linked task to done when GitHub PR is merged',
        trigger: 'github.pr.merged',
        actions: [
          {
            type: 'update_task_status',
            params: { status: 'done' },
          },
          {
            type: 'add_comment',
            params: {
              body: 'Automated completion: PR #87 merged successfully.',
            },
          },
        ],
        enabled: true,
      },
      userId
    );

    // Trigger GitHub webhook for PR #87 merged
    const webhookResult = await handleGitHubWebhook('pull_request', {
      pull_request: {
        id: 878787,
        number: 87,
        title: 'KLY-141 Authentication API',
        body: 'Closes KLY-141 with complete OAuth2 and refresh token endpoints',
        html_url: 'https://github.com/klyro/platform/pull/87',
        state: 'closed',
        merged: true,
        merged_at: new Date().toISOString(),
        head: { ref: 'feature/KLY-141-auth-api' },
      },
    });

    expect(webhookResult.processedTasks).toContain('KLY-141');

    // Verify KLY-141 status transitioned to 'done'
    const updatedTask141 = await getTaskById(task141.id);
    expect(updatedTask141.status).toBe('done');

    // Verify KLY-142 is now unblocked
    const deps142AfterMerge = await getTaskDependencies(task142.id);
    expect(deps142AfterMerge.isBlocked).toBe(false);
    expect(deps142AfterMerge.unresolvedBlockersCount).toBe(0);

    // =========================================================================
    // Step 13: Deployment Tracking (Vercel Production Deployment)
    // Environment: production, Status: ready, linked to task and commit SHA
    // =========================================================================
    const deployment = await createOrUpdateDeployment(
      wsId,
      {
        workspaceId: wsId,
        projectId: project.id,
        provider: 'vercel',
        externalId: 'dpl_prod_auth_api_87',
        name: 'klyro-platform-auth',
        environment: 'production',
        status: 'ready',
        url: 'https://klyro-platform-prod.vercel.app',
        commitSha: 'c891ab487',
        commitMessage: 'Deploy authentication API for KLY-141',
        branch: 'feature/KLY-141-auth-api',
        creator: 'Mohammed Fareed',
      },
      userId
    );

    expect(deployment.environment).toBe('production');
    expect(deployment.status).toBe('ready');

    const deployments141 = await getTaskDeployments(task141.id);
    expect(deployments141.length).toBeGreaterThanOrEqual(1);
    expect(deployments141.some((d) => d.environment === 'production' && d.status === 'ready')).toBe(true);

    // =========================================================================
    // Step 14: Milestone Completion
    // All required tasks completed -> Progress 100% -> Milestone Completed
    // =========================================================================
    // Complete remaining tasks linked to Authentication v2 milestone (140, 142, 143)
    await updateTask(task140.id, { status: 'done' }, { actorId: userId });
    await updateTask(task142.id, { status: 'done' }, { actorId: userId });
    await updateTask(task143.id, { status: 'done' }, { actorId: userId });

    const milestones = await getProjectMilestones(project.id);
    const authMilestone = milestones.find((m) => m.id === milestone.id);
    expect(authMilestone).toBeDefined();
    expect(authMilestone.progress.total).toBe(4);
    expect(authMilestone.progress.done).toBe(4);
    expect(authMilestone.progress.percent).toBe(100);

    // Mark milestone completed
    const completedMilestone = await updateMilestone(milestone.id, { status: 'completed' });
    expect(completedMilestone.status).toBe('completed');
    expect(completedMilestone.completedAt).toBeDefined();

    // =========================================================================
    // Step 15: Roadmap Canvas Export Generation (SVG / Structured Data)
    // =========================================================================
    const exportPayload = await buildRoadmapExport(roadmap.id);
    expect(exportPayload.roadmap.id).toBe(roadmap.id);
    expect(exportPayload.roadmap.name).toBe('Authentication');
    expect(exportPayload.items.length).toBe(4);

    const svg = renderRoadmapExportSVG(exportPayload, {
      includeBackground: true,
      background: '#0F172A',
      includeBranding: true,
      includeTaskInfo: true,
    });

    expect(typeof svg).toBe('string');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('Authentication');
    expect(svg).toContain('KLY-140');
    expect(svg).toContain('KLY-141');
    expect(svg).toContain('KLY-142');
    expect(svg).toContain('KLY-143');
  });
});
